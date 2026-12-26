'use strict';

// 《打工人摸鱼大作战》微信小游戏入口
// 纯 Canvas 2D + 微信原生小游戏接口实现，零网页依赖
const { GAME_META, CONFIG } = require('./src/config');
const { createStorage } = require('./src/storage');
const { createAdManager } = require('./src/ad');
const { createAudioManager } = require('./src/audio');
const { createGameEngine } = require('./src/engine');
const { createRenderer } = require('./src/renderer');

function bootMiniGame(wxApi, rafFn) {
  const api = wxApi || wx;
  const raf = rafFn !== undefined ? rafFn : (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null);

  // 1. 获取屏幕信息、刘海屏安全区与右上角微信胶囊位置
  const sys = api.getSystemInfoSync();
  const dpr = Math.min(sys.pixelRatio || 2, 2);
  const width = sys.windowWidth || 375;
  const height = sys.windowHeight || 667;
  const safeArea = sys.safeArea || { top: 24, bottom: height };
  let menuRect = { top: safeArea.top + 4, bottom: safeArea.top + 36, left: width - 98 };
  try {
    if (typeof api.getMenuButtonBoundingClientRect === 'function') {
      const r = api.getMenuButtonBoundingClientRect();
      if (r && r.width > 0) menuRect = r;
    }
  } catch (e) {}

  const layout = {
    width: width,
    height: height,
    dpr: dpr,
    safeTop: Math.max(12, safeArea.top || 20),
    safeBottom: Math.max(12, height - (safeArea.bottom || height)),
    capsuleLeft: menuRect.left || (width - 98),
    capsuleBottom: menuRect.bottom || (safeArea.top + 36),
    playAreaHeight: Math.floor(height * (CONFIG.screenPlayAreaRatio || 0.75))
  };

  // 2. 创建微信主屏 Canvas（物理像素缩放，保证高清不模糊）
  const canvas = api.createCanvas();
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx && typeof ctx.scale === 'function') {
    ctx.scale(dpr, dpr);
  }

  // 3. 初始化本地存档、音效管理器、广告管理器、游戏核心状态机、纯 Canvas 渲染器
  const storage = createStorage(api);
  const audioManager = createAudioManager(api);
  const adManager = createAdManager(api, storage, { audio: audioManager });
  if (typeof adManager.preloadAds === 'function') adManager.preloadAds();
  const engine = createGameEngine(storage, api, { audio: audioManager }, adManager);
  const renderer = createRenderer(canvas, layout, api);

  // 4. 开启右上角分享菜单与被动分享回调（纯粹晒图炫耀，不与任何奖励绑定）
  try {
    if (typeof api.showShareMenu === 'function') {
      api.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage', 'shareTimeline'] });
    }
    if (typeof api.onShareAppMessage === 'function') {
      api.onShareAppMessage(function () {
        const s = engine.state;
        if (typeof storage.trackEvent === 'function') {
          storage.trackEvent('share_click', { passive: true, salary: Math.floor(s.salary || 0) });
        }
        const who = s.playerName || '打工人';
        return {
          title: s.titleInfo
            ? who + ' 在《' + GAME_META.title + '》赚到 ¥' + Math.floor(s.salary) + '（' + s.titleInfo.title + '），不服来战！'
            : who + ' 邀请你挑战《' + GAME_META.title + '》，按住摸鱼、松手装忙，不服来战！'
        };
      });
    }
  } catch (e) {}

  // 导出 Canvas 海报临时图片（用于结算页晒摸鱼工资条）
  function exportSharePoster(onDone) {
    try {
      if (canvas && typeof canvas.toTempFilePath === 'function') {
        canvas.toTempFilePath({
          x: 0,
          y: 0,
          width: canvas.width,
          height: canvas.height,
          destWidth: Math.min(750, canvas.width),
          destHeight: Math.min(1334, canvas.height),
          fileType: 'png',
          quality: 0.9,
          success: function (res) {
            if (onDone) onDone((res && res.tempFilePath) || null);
          },
          fail: function () {
            if (onDone) onDone(null);
          }
        });
        return;
      }
    } catch (e) {}
    if (onDone) onDone(null);
  }

  // 5. 微信原生键盘输入花名（结算留名 & 命名弹窗 & 排行榜改名，限 6 字）
  let keyboardActive = false;
  function openNameKeyboard() {
    if (typeof api.showKeyboard === 'function') {
      keyboardActive = true;
      try {
        const defVal = engine.state.phase === 'NAME_MODAL'
          ? (engine.state.nameDraft || '工位战神')
          : (engine.state.playerName || '工位战神');
        api.showKeyboard({
          defaultValue: defVal,
          maxLength: 6,
          multiple: false,
          confirmHold: false,
          confirmType: 'done'
        });
      } catch (e) {
        keyboardActive = false;
        if (engine.state.phase === 'NAME_MODAL') engine.rollRandomName();
        else engine.cycleQuickName();
      }
    } else {
      if (engine.state.phase === 'NAME_MODAL') engine.rollRandomName();
      else engine.cycleQuickName();
    }
  }

  function applyTypedName(res) {
    if (!keyboardActive) return;
    keyboardActive = false;
    const val = (res && typeof res.value === 'string') ? res.value.trim() : '';
    if (val) {
      if (engine.state.phase === 'NAME_MODAL') {
        engine.setNameDraft(val);
      } else {
        engine.state.playerName = storage.setName(val, true);
      }
    }
    try {
      if (typeof api.hideKeyboard === 'function') api.hideKeyboard();
    } catch (e) {}
  }

  try {
    if (typeof api.onKeyboardConfirm === 'function') api.onKeyboardConfirm(applyTypedName);
    if (typeof api.onKeyboardComplete === 'function') api.onKeyboardComplete(applyTypedName);
  } catch (e) {}

  // 6. 统一触控事件分发（上 75% 任意按住摸鱼/松手装忙，下 25% 区域按钮仅松手可切）
  let holdingAction = false;
  let lastPhase = engine.state.phase;

  function handleButtonHit(hit) {
    const s = engine.state;
    if (hit.id === 'cancelMockAd') { adManager.cancelMock(); return true; }
    if (hit.id === 'resumeCheckpoint') { return engine.resumeFromCheckpoint(); }
    if (hit.id === 'startGame') { engine.openPreRunBuffOrStart(s.levelIdx); return true; }
    if (hit.id === 'startGameDirect') { engine.startLevel(s.levelIdx); return true; }
    if (hit.id === 'openRulesModal') { s.returnPhase = s.phase; s.phase = 'RULES'; return true; }
    if (hit.id === 'dismissZoneTutorial') { return engine.dismissZoneTutorial(); }
    if (hit.id === 'acceptComboSaveAd') { engine.acceptComboSaveAd(); return true; }
    if (hit.id === 'declineComboSave') { engine.declineComboSave(); return true; }
    if (hit.id === 'lunchAllInAd') { engine.chooseLunchAllInAd(); return true; }
    if (hit.id === 'trySkinFromResult') { engine.requestSkinTrialAd(hit.data); return true; }
    if (hit.id === 'claimCheckinDoubleAd') { engine.claimDailyCheckinDoubleAd(); return true; }
    if (hit.id === 'retryChallengeAd') { engine.retryChallengeAd(); return true; }
    if (hit.id === 'prevLevel') { engine.selectLevelDelta(-1); return true; }
    if (hit.id === 'nextLevelSelect') { engine.selectLevelDelta(1); return true; }
    if (hit.id === 'openNameModal') { engine.openNameModal(s.phase); return true; }
    if (hit.id === 'rollRandomName') { engine.rollRandomName(); return true; }
    if (hit.id === 'pickPresetName') { engine.pickPresetName(hit.data); return true; }
    if (hit.id === 'confirmNameModal') { engine.confirmNameModal(); return true; }
    if (hit.id === 'closeNameModal') { engine.closeNameModal(); return true; }
    if (hit.id === 'tapKeyMash') { return engine.tapKeyMash(); }
    if (hit.id === 'openLevels') { s.returnPhase = s.phase; s.phase = 'LEVELS'; return true; }
    if (hit.id === 'openShop') { s.returnPhase = s.phase; s.phase = 'SHOP'; return true; }
    if (hit.id === 'openCodex') { s.returnPhase = s.phase; s.phase = 'CODEX'; return true; }
    if (hit.id === 'openRank') { s.returnPhase = s.phase; s.phase = 'RANK'; return true; }
    if (hit.id === 'openDaily') { s.returnPhase = s.phase; s.phase = 'DAILY'; return true; }
    if (hit.id === 'openWardrobe') { s.returnPhase = s.phase; s.phase = 'WARDROBE'; return true; }
    if (hit.id === 'openGear') { s.returnPhase = s.phase; s.phase = 'GEAR'; return true; }
    if (hit.id === 'openBuffModal') { s.returnPhase = s.phase; s.phase = 'BUFF_MODAL'; return true; }
    if (hit.id === 'openUltModal') { return engine.openUltModal(); }
    if (hit.id === 'castUlt') { return engine.castUlt(hit.data); }
    if (hit.id === 'castL1TrialUlt') { return engine.castL1TrialUlt(); }
    if (hit.id === 'setDailyTab') { return engine.setDailyTab(hit.data); }
    if (hit.id === 'setWardrobeTab') { return engine.setWardrobeTab(hit.data); }
    if (hit.id === 'claimCheckin') { return engine.claimDailyCheckin(); }
    if (hit.id === 'startDailyChallenge') { return engine.startDailyChallenge(); }
    if (hit.id === 'closeUltModal') { engine.closeUltModal(); return true; }
    if (hit.id === 'startEndless') { return engine.startEndless(); }
    if (hit.id === 'tapSceneEgg') { return engine.tapSceneEgg(hit.data); }
    if (hit.id === 'tapClap') { return engine.tapClap(); }
    if (hit.id === 'skipTutorial') { return engine.skipTutorialToLevel2(); }
    if (hit.id === 'gearTab') { engine.setGearTab(hit.data); return true; }
    if (hit.id === 'buyGear') { engine.buyGearUpgrade(hit.data); return true; }
    if (hit.id === 'buyConsumable') { engine.buyConsumable(hit.data); return true; }
    if (hit.id === 'toggleConsumable') { engine.toggleArmConsumable(hit.data); return true; }
    if (hit.id === 'claimRedPacket') { return engine.claimPantryRedPacket(); }
    if (hit.id === 'catchBadge') { return engine.catchRunningBadge(); }
    if (hit.id === 'openNpcChat') { return engine.openNpcChat(); }
    if (hit.id === 'pickNpcChat') { return engine.chooseNpcChatOption(hit.data); }
    if (hit.id === 'pickLunchChoice') { return engine.chooseLunchChoice(hit.data); }
    if (hit.id === 'closeModal' || hit.id === 'closeDebugStats') { s.phase = s.returnPhase || 'MENU'; return true; }
    if (hit.id === 'toggleMute') { engine.toggleMute(); return true; }
    if (hit.id === 'tapVersion') { engine.tapVersionForDebug(); return true; }
    if (hit.id === 'pickLevel') { engine.startLevel(hit.data); return true; }
    if (hit.id === 'buyUp') { storage.buyUpgrade(hit.data); return true; }
    if (hit.id === 'pickOpeningBuff') { engine.requestOpeningBuffAd(hit.data); return true; }
    if (hit.id === 'clearOpeningBuff') { engine.clearOpeningBuff(); return true; }
    if (hit.id === 'trySkinAd') { engine.requestSkinTrialAd(hit.data); return true; }
    if (hit.id === 'equipSkin') { engine.equipSkin(hit.data); return true; }
    if (hit.id === 'toggleWardrobePose') { return engine.toggleWardrobePose(); }
    if (hit.id === 'selectTitle') { engine.selectTitle(hit.data); return true; }
    if (hit.id === 'pause') { holdingAction = false; engine.pauseGame(true); return true; }
    if (hit.id === 'resume') { s.phase = 'PLAYING'; return true; }
    if (hit.id === 'restart') { engine.startLevel(s.levelIdx); return true; }
    if (hit.id === 'nextLevel') {
      adManager.showInterstitial('level_transition');
      engine.startLevel(s.levelIdx + 1);
      return true;
    }
    if (hit.id === 'toMenu') {
      adManager.hideBanner();
      s.phase = 'MENU';
      if (typeof engine.syncSkinFromStorage === 'function') engine.syncSkinFromStorage();
      if (typeof storage.flush === 'function') storage.flush();
      holdingAction = false;
      engine.setPressing(false);
      return true;
    }
    if (hit.id === 'zone') { return engine.switchZone(hit.data); }
    if (hit.id === 'feedEvo') { engine.feedFishEvolution(); return true; }
    if (hit.id === 'extract') { engine.switchZone(0); return true; }
    if (hit.id === 'pickRogue') { engine.chooseRogueCard(hit.data); return true; }
    if (hit.id === 'pickDialogue') { engine.chooseDialogue(hit.data); return true; }
    if (hit.id === 'dismissFake') { engine.dismissFakeEnding(); return true; }
    if (hit.id === 'reviveAd') { engine.acceptReviveAd(); return true; }
    if (hit.id === 'declineRevive') { engine.declineRevive(); return true; }
    if (hit.id === 'doubleSalaryAd') { engine.watchDoubleSalaryAd(); return true; }
    if (hit.id === 'editName') { openNameKeyboard(); return true; }
    if (hit.id === 'saveRank') { engine.saveResultToLeaderboard(s.playerName); return true; }
    if (hit.id === 'shareRun') { engine.shareCurrentRun(); return true; }
    if (hit.id === 'sharePoster') {
      exportSharePoster(function (posterPath) {
        engine.shareCurrentRun(posterPath);
      });
      return true;
    }
    return false;
  }

  api.onTouchStart(function (e) {
    audioManager.unlock();
    const touch = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]);
    if (!touch) return;
    const x = touch.clientX;
    const y = touch.clientY;
    const hit = renderer.hitTest(x, y);

    // 福利/广告遮罩或真广告播放期间锁定游戏操作
    if (typeof adManager.isBusy === 'function' ? adManager.isBusy() : !!adManager.getMockState()) {
      if (adManager.getMockState() && hit && hit.id === 'cancelMockAd') {
        adManager.cancelMock();
      }
      return;
    }

    if (engine.state.phase === 'MENU' && typeof engine.playWelcomeBackVoiceOnce === 'function') {
      engine.playWelcomeBackVoiceOnce();
    }

    if (engine.state.phase === 'CATCH_FREEZE') {
      holdingAction = false;
      engine.dismissCatchFreeze();
      return;
    }

    if (engine.state.phase === 'OFFWORK_ANIM') {
      holdingAction = false;
      engine.skipOffworkAnim();
      return;
    }

    // 0.6~0.7 秒防误触输入锁：刚弹出的选择框需要全新触摸且解锁后才响应
    if ((engine.state.phase === 'ROGUE' || engine.state.phase === 'REVIVE_PROMPT' || engine.state.phase === 'COMBO_SAVE_PROMPT' || engine.state.phase === 'ZONE_TUTORIAL' || engine.state.phase === 'NPC_CHAT' || engine.state.phase === 'ULT_MODAL' || engine.state.phase === 'LUNCH_CHOICE') && engine.state.popupLockTimer > 0) {
      holdingAction = false;
      return;
    }

    if (engine.state.phase === 'PLAYING') {
      if (engine.state.l1IntroOverlay) {
        engine.dismissL1Intro();
      }
      if (hit && hit.id === 'zone') {
        // 全新点击直接切区（自动释放装忙），长按拖入下 25% 仅走 onTouchMove 依然防误触
        holdingAction = false;
        engine.setPressing(false);
        engine.switchZone(hit.data);
        return;
      }
      if (hit && hit.id === 'openNpcChat') {
        holdingAction = false;
        engine.setPressing(false);
        engine.openNpcChat();
        return;
      }
      if (hit && hit.id !== 'action') {
        handleButtonHit(hit);
        return;
      }
      const activePlayH = engine.state.zonesUnlocked ? layout.playAreaHeight : Math.floor(layout.height * 0.79);
      if (y < activePlayH || (hit && hit.id === 'action')) {
        holdingAction = true;
        engine.setPressing(true);
      }
      return;
    }

    holdingAction = false;
    if (hit) {
      handleButtonHit(hit);
    }
  });

  if (typeof api.onTouchMove === 'function') {
    api.onTouchMove(function (e) {
      if (engine.state.phase !== 'PLAYING' || !holdingAction) return;
      const touch = e && e.touches && e.touches[0];
      if (!touch) return;
      // 长按摸鱼期间手指滑动到下 25% 区域也绝不切区，仅保持按住状态
      engine.setPressing(true);
    });
  }

  function releaseTouch() {
    if (holdingAction || engine.state.rawPressing) {
      holdingAction = false;
      engine.setPressing(false);
    }
  }
  api.onTouchEnd(releaseTouch);
  if (typeof api.onTouchCancel === 'function') api.onTouchCancel(releaseTouch);
  if (typeof api.onKeyDown === 'function') {
    api.onKeyDown(function (e) {
      const code = e && (e.code || e.key);
      if (code === 'KeyF' || code === 'KeyJ' || code === 'Enter' || code === 'f' || code === 'F' || code === 'j' || code === 'J') {
        audioManager.unlock();
        engine.tapKeyMash();
      }
    });
  }

  // 切后台自动存盘与暂停，保护玩家不被白白抓包；切回与音频中断恢复自动续播 BGM
  if (typeof api.onHide === 'function') {
    api.onHide(function () {
      if (typeof engine.saveCheckpointNow === 'function') engine.saveCheckpointNow(false);
      if (typeof storage.flush === 'function') storage.flush();
      audioManager.stopBgm(false);
      if (engine.state.phase === 'PLAYING') {
        engine.state.phase = 'PAUSED';
        holdingAction = false;
        engine.setPressing(false);
      }
    });
  }
  if (typeof api.onShow === 'function') {
    api.onShow(function () {
      if (typeof audioManager.resumeFromInterruption === 'function') {
        audioManager.resumeFromInterruption();
      }
    });
  }
  if (typeof api.onAudioInterruptionEnd === 'function') {
    api.onAudioInterruptionEnd(function () {
      if (typeof audioManager.resumeFromInterruption === 'function') {
        audioManager.resumeFromInterruption();
      }
    });
  }

  // 7. 主循环（60fps 平滑渲染 + 驱动模拟广告倒计时 + BGM 启停 + 结算 Banner 切换）
  let lastNow = Date.now();
  function tick(dtOverride) {
    const now = Date.now();
    const dt = typeof dtOverride === 'number' ? dtOverride : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    adManager.step(dt);
    engine.state.mockAd = adManager.getMockState();
    const adActive = typeof adManager.isBusy === 'function'
      ? adManager.isBusy()
      : !!(engine.state.mockAd && engine.state.mockAd.active);
    if (!adActive) {
      engine.step(dt);
    }
    if (engine.state.phase !== 'PLAYING') {
      holdingAction = false;
      if (engine.state.rawPressing) engine.setPressing(false);
    }

    if (engine.state.phase === 'PLAYING' && !adActive) {
      audioManager.startBgm();
    } else {
      audioManager.stopBgm();
    }

    if (engine.state.phase !== lastPhase) {
      if (engine.state.phase === 'RESULT') {
        adManager.showBanner('result', layout);
      } else if (engine.state.phase === 'PLAYING' || engine.state.phase === 'MENU') {
        adManager.hideBanner();
      }
      lastPhase = engine.state.phase;
    }

    renderer.render(engine.state, storage);
  }

  function loop() {
    tick();
    raf(loop);
  }

  // 立刻首帧渲染并启动循环
  renderer.render(engine.state, storage);
  if (rafFn !== null) {
    raf(loop);
  }

  return {
    engine: engine,
    storage: storage,
    renderer: renderer,
    adManager: adManager,
    audioManager: audioManager,
    layout: layout,
    tick: tick,
    exportSharePoster: exportSharePoster
  };
}

// 微信真机与开发者工具直接运行时自动启动；Node 无头测试时可导入 bootMiniGame
let _bootedInstance = null;
if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
  _bootedInstance = bootMiniGame(wx, requestAnimationFrame);
}

module.exports = { bootMiniGame, getBootedInstance: function () { return _bootedInstance; } };
