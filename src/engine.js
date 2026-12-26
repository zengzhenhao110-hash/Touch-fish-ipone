'use strict';

const {
  GAME_META, ENABLE_V4_LEGACY, FEATURE_FLAGS, CONFIG, ZONES, LEVELS,
  BOSS_PROFILES, NPC_PROFILES,
  RANDOM_EVENTS, LIGHT_ROGUE_CARDS, OPENING_BUFFS, SKINS, TITLES,
  CHECKIN_REWARDS, DAILY_CHALLENGES, SLACK_CODEX,
  ULT_SKILLS, ENDLESS_SCENES,
  CATCH_QUOTES, CATCH_QUOTES_BY_SCENE, BOSS_SPEECH, PLAYER_SPEECH, NPC_CHAT_POOL, NPC_CHAT_POOL_BY_ID,
  DAILY_RULES, ROGUE_CARDS, GOSSIP_CARDS, DIALOGUES, TASKS,
  FISH_EVOS, UPGRADES, DANMAKU_POOL, QUICK_NAMES
} = require('./config');

const ZONE_BG_KEYS = ['bg_desk', 'bg_colleague', 'bg_pantry', 'bg_rest'];

function randRange(a, b) {
  return a + Math.random() * (b - a);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function formatClock(elapsed, duration) {
  const ratio = duration > 0 ? clamp(elapsed / duration, 0, 1) : 0;
  const split = CONFIG.finalSprintProgress || 0.82;
  // 0..0.82 映射 09:00..17:30（510分钟），0.82..1.00 映射 17:30..18:00（30分钟冲刺）
  const mins = ratio <= split
    ? Math.floor((ratio / split) * 510)
    : 510 + Math.floor(((ratio - split) / Math.max(0.01, 1 - split)) * 30);
  const hh = String(9 + Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return hh + ':' + mm;
}

function computeClockText(elapsed, duration, lv, lunchBreakLeft, lunchBreakTotal, phase, lunchDone) {
  if (lv && lv.id >= 2) {
    if (phase === 'LUNCH_CHOICE') {
      return '12:00';
    }
    if (lunchBreakLeft > 0) {
      const lr = clamp(1 - lunchBreakLeft / Math.max(0.1, lunchBreakTotal || 6.5), 0, 1);
      const mins = 180 + Math.floor(lr * 120); // 12:00 -> 14:00
      return String(9 + Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    }
    const ratio = duration > 0 ? clamp(elapsed / duration, 0, 1) : 0;
    const lunchP = CONFIG.lunchProgress || 0.333;
    const split = CONFIG.finalSprintProgress || 0.82;
    if (!lunchDone && ratio >= lunchP) {
      return '12:00';
    }
    let mins = 0;
    if (ratio < lunchP) {
      mins = Math.floor((ratio / lunchP) * 180); // 09:00 -> 12:00
    } else if (ratio <= split) {
      mins = 300 + Math.floor(((ratio - lunchP) / Math.max(0.01, split - lunchP)) * 210); // 14:00 -> 17:30
    } else {
      mins = 510 + Math.floor(((ratio - split) / Math.max(0.01, 1 - split)) * 30); // 17:30 -> 18:00
    }
    return String(9 + Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  }
  return formatClock(elapsed, duration);
}

function getZoneName(lv, z) {
  if (z === 0) return (lv && lv.zone0Name) || '工位';
  return (ZONES[z] && ZONES[z].name) || '工位';
}

function computeTitle(won, zoneTimes, salary, target) {
  const total = zoneTimes[0] + zoneTimes[1] + zoneTimes[2] + zoneTimes[3];
  const shares = total > 0.2 ? zoneTimes.map(function (v) { return v / total; }) : [1, 0, 0, 0];
  let maxIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (shares[i] > shares[maxIdx]) maxIdx = i;
  }
  const activeZones = shares.filter(function (s) { return s >= 0.14; }).length;

  let title = '带薪摸鱼王';
  let quote = '老吴巡逻八百回，我的工位报表稳如泰山！';
  if (activeZones >= 3 && shares[maxIdx] < 0.48) {
    title = salary >= target ? '六边形摸鱼战士' : '职场端水大师';
    quote = '工位同事茶水休息区雨露均沾，时间管理大师！';
  } else if (maxIdx === 0) {
    title = salary >= target * 1.2 ? '带薪摸鱼王' : '工位潜伏影帝';
    quote = '切 Excel 零帧起手，老板永远看不穿显示器头！';
  } else if (maxIdx === 1) {
    title = salary >= target * 1.1 ? '工位好搭子' : '职场人气王';
    quote = '同事一声掩护，直接帮我躲过老吴死亡凝视！';
  } else if (maxIdx === 2) {
    title = salary >= target * 1.1 ? '茶水间情报员' : '天选吃瓜人';
    quote = '老板还没迈步，我已经听出真回头还是假动作！';
  } else {
    title = salary >= target ? '休息区搜打撤专家' : '带薪放空达人';
    quote = '在老吴推门前一秒携款撤回工位，心跳拉满！';
  }
  if (!won) {
    title = '连滚带爬';
    quote = '被抓满 3 次请去约谈了，下局一定稳住手速！';
  }
  return { title: title, quote: quote, shares: shares, maxIdx: maxIdx };
}

function createGameEngine(storage, wxApi, callbacks, adManager, audioManager) {
  const cb = callbacks || {};
  const ad = adManager || (cb && cb.adManager) || null;
  const audio = audioManager || (cb && cb.audio) || null;

  const initialCp = typeof storage.getRunCheckpoint === 'function' ? storage.getRunCheckpoint() : null;
  const initialLvIdx = initialCp
    ? clamp(initialCp.levelIdx, 0, LEVELS.length - 1)
    : (typeof storage.getResumeLevelIdx === 'function'
      ? storage.getResumeLevelIdx()
      : clamp((storage.get().unlockedLevel || 1) - 1, 0, LEVELS.length - 1));

  const state = {
    phase: 'MENU', // MENU / LEVELS / SHOP / CODEX / RANK / DAILY / WARDROBE / DEBUG_STATS / PLAYING / ROGUE / CATCH_FREEZE / REVIVE_PROMPT / PAUSED / RESULT
    returnPhase: 'MENU',
    levelIdx: initialLvIdx,
    totalTime: 0,
    elapsed: 0,
    saveToastTimer: 0,
    saveToastText: '进度已自动存档',
    checkpointAutoSaveAcc: 0,
    welcomeVoicePlayed: false,
    adMode: (ad && typeof ad.getMode === 'function') ? ad.getMode() : 'REVIEW_FREE',
    adCtaPrefix: (ad && typeof ad.getCtaPrefix === 'function') ? ad.getCtaPrefix() : '🎁 免费领',
    adDebugSummary: (ad && typeof ad.getAdDebugSummary === 'function') ? ad.getAdDebugSummary() : null,
    dailyRule: DAILY_RULES[0],
    enableV4Legacy: ENABLE_V4_LEGACY,

    // 四大合规区域与瞬移过渡
    zone: 0,
    zoneVisualX: 0,
    zoneTimes: [0, 0, 0, 0],
    visitedZones: [true, false, false, false],
    hopAnim: 0,
    zonesUnlocked: false,

    // 三条核心数值：老板怀疑值 / 班味浓度 / 工作进度
    suspicion: 0,
    banwei: 0,
    maxBanwei: 0,
    workProgress: 0,

    // 经济、暂存摸鱼袋与被抓次数（3 次结束）
    salary: 0,
    pocketCash: 0,
    extractedTotal: 0,
    caughtCount: 0,
    catchCooldown: 0,
    wantedStars: 0,

    // 工位宠物鱼进化与鱼干
    fishCount: 0,
    fishStock: 0,
    fishEvoLv: 1,
    evoFlash: 0,

    // 同事区互助与掩护冷却
    colleagueFavor: 0,
    colleagueBuffMult: 1.0,
    coughCharges: 0,
    coughUnlocked: false,
    dialogueDone: { 30: false, 65: false },
    activeDialogueKey: 30,
    colleagueCoverCooldown: 0,
    colleagueCoverMaxCooldown: CONFIG.colleagueCoverCooldown,
    colleagueCoverReady: true,
    colleagueCoverSaves: 0,

    // 茶水间听八卦与老板动向预判
    gossipGauge: 0,
    gossipIds: [],
    intelLeft: 0,
    pantrySlackTime: 0,
    pantryIntelLeft: 0,
    bossPlannedFakeout: false,
    bossPredictionText: '',

    // 休息区警觉槽
    restAlert: 0,

    // 构筑三选一（V1 单局最多 1 次轻量化卡片）
    rogueIds: [],
    rogueMilestones: [false, false],
    rogueChoices: [],
    rogueRound: 0,
    lightRogueDone: false,
    lightRogueIds: [],

    // 每日任务同步 & 完美装忙次数
    tasks: [],
    dodgedStares: 0,

    // 连摸 8 秒翻倍 & Fever
    feverGauge: 0,
    feverLeft: 0,
    comboTier: 1,
    slackStreak: 0,
    streakDoubleThreshold: CONFIG.streakDoubleSec,
    streakDoubleActive: false,
    streakProgress: 0,

    zoneTransition: null,
    walkMove: null,
    npcChatCount: 0,
    eggClaimCount: 0,
    walkSwitchCount: 0,
    dailyTab: 'tasks',
    wardrobeTab: 'skins',
    wardrobePreviewPose: 'slack',
    l1WelcomeTeaDropped: false,
    l1CameoTriggered: false,
    l1Cameo: null,
    l1SprintBannerShown: false,
    l1TrialUltAvailable: false,
    l1TrialUltUsed: false,
    l1FirstClearGiftJustGranted: false,
    dailyChallengeActive: null,
    challengeRewardJustGranted: 0,
    codexToast: null,
    rewardBurst: null,
    resultAnimElapsed: 0,
    universalEggTimer: 5.5,
    clockText: '09:00',
    bossAwayRounds: 0,
    npcBond: { npc_colleague: 0, npc_intern: 0, npc_pantry_gossip: 0, npc_hr_sister: 0, npc_rest_cat: 0, npc_train_steward: 0, npc_print_tech: 0, npc_canteen_auntie: 0, npc_delivery_bro: 0, npc_camp_coach: 0, npc_live_host: 0, npc_wfh_dog: 0, npc_gala_mc: 0 },
    npcChatUsed: {},
    chatSpeedBoostLeft: 0,
    chatSpeedBoostMult: 1.0,
    bossSlowLeft: 0,
    bossStunLeft: 0,
    clutchDoubleLeft: 0,
    restBoostMult: 1.25,
    lunchBreakLeft: 0,
    lunchBreakTotal: 6.5,
    lunchMode: null,
    lunchEggTimer: 0,
    lunchAfternoonBonus: 0,
    lunchChoices: [
      { id: 'lunch_leg', ico: '🍗', title: '去食堂加鸡腿', desc: '恢复 1 颗心 + 班味清零 + 下午收益 +12%' },
      { id: 'lunch_tea', ico: '🧋', title: '约同事拼奶茶', desc: '触发午休聊天 + 默契+1 + 获得 1 次挡枪护盾' },
      { id: 'lunch_nap', ico: '😴', title: '撸猫午睡充大招', desc: '大招能量直满 100% + 午休补贴 +¥25' }
    ],
    overflowPointsEarned: 0,
    overflowTipShown: false,
    failedByStarGate: false,
    l1IntroOverlay: null,
    l1FirstWarnSlowMoLeft: 0,
    l1FirstWarnDone: false,
    l2RestTipShown: false,
    l3ReverseTipShown: false,
    highSuspTipShown: false,
    comboSaveUsed: false,
    pendingComboSave: null,
    preRunBuffReturnPhase: 'MENU',
    justActivatedTrialSkin: null,

    // 界面与弹窗锁
    gearTab: 'upgrades',
    popupLockTimer: 0,
    switchAnimTimer: 0,
    colleagueCoverAnim: 0,
    pantryRedPacket: null,
    pantryRedPacketTimer: 12.0,
    restCatTipTimer: 0,
    decoyShieldCharges: 0,
    americanoDoubleLeft: 0,
    fakeoutRadarActive: false,
    lastRunCoinsEarned: 0,

    // 第 3-6 关独有机制状态
    pptFlipTimer: 16,
    pptFlipWarnLeft: 0,
    pptFlipActiveSweep: false,
    goldRushTimer: 18,
    goldRushLeft: 0,
    bossDoubleFakeoutTriggered: false,
    bossDoubleFakeoutActive: false,
    blackoutTimer: 17,
    blackoutLeft: 0,
    badgeActive: false,
    badgeX: 0.15,
    badgeDir: 1,
    badgeCaught: false,

    // V2 主动整活大招槽
    ultEnergy: 0,
    ultActiveId: null,
    ultActiveLeft: 0,
    ultUsedCount: 0,
    ultReadyNotified: false,

    // V2 场景专属机关 + 无尽狂飙模式
    endlessMode: false,
    endlessWave: 1,
    endlessWaveTimer: 25,
    endlessMult: 1.5,
    endlessBgKey: 'bg_print_room',
    endlessMechanic: 'print_jam',
    endlessSceneName: '神秘复印室',
    endlessBossKey: 'laowu',
    sceneEggs: [],
    legalCoverLeft: 0,
    fullBellyLeft: 0,
    elevatorFloor: 1,
    elevatorLastCheckFloor: 0,
    clapActive: false,
    clapCount: 0,
    clapLeft: 0,
    tunnelTimer: 15,
    tunnelDarkLeft: 0,
    danmuTimer: 5,
    eggSpawnTimer: 8,
    archiveSlackAcc: 0,
    galaTimer: 14,
    galaStageLeft: 0,

    // 老板 4 状态 AI：BACK / WARN / FAKEOUT / STARE
    bossState: 'BACK',
    bossZone: 0,
    bossNextZone: 0,
    bossX: 0,
    bossTimer: 3.2,
    bossWalkNormX: 0.5,
    bossWalkTargetX: 0.78,
    bossWalkNormY: 0.5,
    bossFacing: 1,
    bossTurnAnim: 0,
    vignetteAlpha: 0,
    bossSpeech: null,
    playerSpeech: null,
    npcSpeech: null,
    playerSpeechTimer: 4.5,
    bossSpeechTimer: 3.8,
    npcChatCooldown: 0,
    activeNpcChat: null,
    warnExtendLeft: 0,
    predictCharges: 0,
    restBoost25xLeft: 0,
    offworkAnim: null,
    bossLearned: false,
    bossFavZone: 0,
    bossStareHandled: false,
    bossDodgedThisStare: false,
    bossWarnDuration: 1.3,
    bossWarnProgress: 0,
    bossShadowProximity: 0,
    bossWarnCue: '',
    snitchTimer: 20,
    snitchAlertLeft: 0,
    footstepTimer: 0,
    coinSfxTimer: 0,
    muted: audio ? audio.isMuted() : false,

    // V1 随机事件与操作反转 1 秒缓冲
    eventTimer: 12,
    eventsTriggeredCount: 0,
    activeEvent: null,
    reverseBufferLeft: 0,
    reverseLeft: 0,
    reverseGraceLeft: 0,
    eventSalaryMult: 1.0,
    cloneLeft: 0,
    cloneZone: 2,
    rewindFlash: 0,
    hajimiArmy: [],
    danmaku: [],
    floatTips: [],
    bannerText: '',
    bannerColor: '#7c3aed',
    bannerLeft: 0,
    bannerElapsed: 0,
    modalGuardRemain: 0,

    // 第 1 关新手引导
    tutorialActive: false,
    tutorialRemain: 0,
    tutorialPrompt: '',
    tutorialAction: '',
    tutorialScaresUsed: 0,
    tutorialFreeCatches: 0,
    tutorialBannerDismissed: false,
    tutorialCyclesDone: 0,
    tutorialHeldFlag: false,
    canSkipTutorial: false,
    centerCue: null,

    // 60~75 秒高频节点事件 & 极限装忙 & 贪心倍率
    milestonesDone: { m1030: false, m1200: false, m1500: false, m1730: false },
    afternoonTeaLeft: 0,
    finalSprintActive: false,
    clutchBonusMult: 0,
    clutchCount: 0,
    clutchFlash: 0,
    bossClutchTriggeredThisWarn: false,
    bossChainedLast: false,
    npcChatTimer: 0,
    npcChatMaxTimer: CONFIG.npcChatTimeoutSec || 5.0,
    lastBankedPocketOnFinish: 0,
    rogueTitle: '',
    nameDraft: '',
    nameModalReturnPhase: 'MENU',
    nameErrorTip: '',

    // 被抓 0.6s 定格特写 & 复活 / 双倍广告
    catchFreeze: null,
    funnyMoment: null,
    reviveUsed: false,
    reviveIsEmergency: false,
    emergencyReviveOffered: false,
    targetMet: false,
    clutchStreak: 0,
    emperorShowtimeLeft: 0,
    keyMashCount: 0,
    keyMashAwarded: false,
    bossMood: 'normal',
    bossMoodTimer: 15.0,
    bossNextMood: 'normal',
    namePresets: [],
    doubleSalaryUsed: false,
    baseSalaryBeforeDouble: 0,
    mockAd: null,

    // 开局自愿增益与皮肤
    pendingOpeningBuff: null,
    activeOpeningBuff: null,
    openingShieldCharges: 0,
    activeSkinId: 'default',

    // 输入与反馈
    rawPressing: false,
    isSlacking: false,
    fishTimer: 0,
    quoteTimer: 0,
    shakeTime: 0,
    cryingLeft: 0,
    badgeRunProgress: 0,

    // 结算、称号与调试入口
    won: false,
    stars: 0,
    pointsEarned: 0,
    titleInfo: null,
    newlyUnlockedTitles: [],
    playerName: storage.get().lastName || '吗喽本喽',
    scoreSaved: false,
    quickNameIdx: 0,
    versionTapCount: 0,
    lastVersionTapAt: 0
  };

  function syncSkinFromStorage() {
    if (typeof storage.getSkinsState === 'function') {
      const list = storage.getSkinsState();
      const eq = list.find(function (s) { return s.equipped; });
      state.activeSkinId = eq ? eq.id : 'default';
    } else {
      const save = storage.get();
      state.activeSkinId = (save.skins && save.skins.equipped) || 'default';
    }
    return state.activeSkinId;
  }
  syncSkinFromStorage();

  function hasRogue(id) { return state.rogueIds.indexOf(id) !== -1; }
  function hasLightRogue(id) { return state.lightRogueIds.indexOf(id) !== -1; }
  function hasGossip(id) { return state.gossipIds.indexOf(id) !== -1; }
  function upLv(id) { return (storage.get().upgrades && storage.get().upgrades[id]) || 0; }
  function gearLv(id) { return (storage.get().gearUpgrades && storage.get().gearUpgrades[id]) || 0; }

  function getBgKeyForZone(lv, z) {
    if (z === 0 && state.endlessMode) return state.endlessBgKey || 'bg_print_room';
    return z === 0 ? (lv.mainBg || 'bg_desk') : (ZONE_BG_KEYS[z] || 'bg_desk');
  }

  function getCurrentBgKey() {
    if (state.zone === 0 && state.endlessMode) return state.endlessBgKey || 'bg_print_room';
    const lv = LEVELS[state.levelIdx];
    return state.zone === 0 ? (lv.mainBg || 'bg_desk') : (ZONE_BG_KEYS[state.zone] || 'bg_desk');
  }

  function getActiveMechanic() {
    if (state.endlessMode) return state.endlessMechanic || 'print_jam';
    const lv = LEVELS[state.levelIdx];
    return lv.mechanic || 'tutorial';
  }

  function spawnSceneEgg(kind, ico, label, color, life, bad) {
    state.sceneEggs = state.sceneEggs || [];
    if (state.sceneEggs.length >= 3) state.sceneEggs.shift();
    let y = randRange(0.35, 0.56);
    for (let tries = 0; tries < 8; tries++) {
      const ok = state.sceneEggs.every(function (e) { return Math.abs(e.y - y) >= 0.10; });
      if (ok) break;
      y = randRange(0.35, 0.56);
    }
    state.sceneEggs.push({
      id: kind + '_' + Math.floor(Math.random() * 100000),
      kind: kind,
      x: randRange(0.18, 0.80),
      y: y,
      vx: kind === 'danmu_good' || kind === 'danmu_bad' ? -0.14 : (Math.random() < 0.5 ? 0.05 : -0.05),
      ico: ico,
      label: label,
      color: color,
      remain: life || 5.5,
      total: life || 5.5,
      bad: !!bad
    });
  }

  function tapSceneEgg(eggId) {
    if (state.phase !== 'PLAYING' || !state.sceneEggs) return false;
    const idx = state.sceneEggs.findIndex(function (e) { return e.id === eggId; });
    if (idx === -1) return false;
    const egg = state.sceneEggs.splice(idx, 1)[0];
    if (egg.bad) {
      state.bossZone = state.zone;
      state.bossState = 'WARN';
      state.bossTimer = 0.7;
      showBanner('💀 误点黑粉弹幕！引来老板紧盯！', '#dc2626', 2.8);
      if (audio) audio.play('warn', { volume: 0.85 });
      vibrate('heavy');
      return true;
    }
    state.eggClaimCount = (state.eggClaimCount || 0) + 1;
    if (egg.kind === 'print_jam') {
      state.legalCoverLeft = 4.0;
      addRunSalary(16);
      addUltEnergy(15);
      addTip('🖨️ 假装修复印机 +¥16 (4s免检)', '#4dff9e', 0.34, { lane: 'left' });
    } else if (egg.kind === 'canteen_leg') {
      state.banwei = 0;
      state.fullBellyLeft = 6.0;
      addUltEnergy(15);
      addTip('🍗 抢到大鸡腿！班味清零 ×1.8', '#fbbf24', 0.34, { lane: 'left' });
    } else if (egg.kind === 'danmu_good') {
      addRunSalary(16);
      addUltEnergy(15);
      addTip('✨ 神评打赏 +¥16！', '#e879f9', 0.34, { lane: 'right' });
    } else if (egg.kind === 'gym_ball') {
      state.legalCoverLeft = 3.0;
      addRunSalary(14);
      addUltEnergy(15);
      addTip('🏓 接住金乒乓！3秒免检 +¥14', '#38bdf8', 0.34, { lane: 'left' });
    } else if (egg.kind === 'dept_redpacket') {
      addRunSalary(16);
      addUltEnergy(12);
      addTip('🧧 部门福利 +¥16！', '#fde047', 0.34, { lane: 'left' });
    } else if (egg.kind === 'iced_milktea') {
      state.banwei = 0;
      addRunSalary(12);
      addUltEnergy(12);
      addTip('🧋 突袭冰奶茶！班味清零 +¥12', '#38bdf8', 0.34, { lane: 'right' });
    } else if (egg.kind === 'koi_fish') {
      addUltEnergy(30);
      addRunSalary(12);
      addTip('🐟 咸鱼锦鲤！大招 +30% +¥12', '#fbbf24', 0.34, { lane: 'left' });
    } else if (egg.kind === 'mystery_box') {
      const r = Math.random();
      if (r < 0.4) {
        addRunSalary(16);
        addTip('📦 快递盲盒：部门报销 +¥16！', '#fde047', 0.34, { lane: 'left' });
      } else if (r < 0.75) {
        state.suspicion = Math.max(0, state.suspicion - 30);
        addUltEnergy(20);
        addTip('📦 快递盲盒：摸鱼秘籍 怀疑-30%！', '#4dff9e', 0.34, { lane: 'right' });
      } else {
        state.openingShieldCharges += 1;
        addTip('📦 快递盲盒：获 1 次临时挡枪盾！', '#38bdf8', 0.34, { lane: 'left' });
      }
    } else if (egg.kind === 'colleague_coffee') {
      addRunSalary(14);
      state.banwei = Math.max(0, state.banwei - 20);
      addUltEnergy(15);
      addTip('☕ 同事冰美式 +¥14 班味-20%', '#f472b6', 0.34, { lane: 'right' });
    } else if (egg.kind === 'gossip_packet') {
      addRunSalary(14);
      state.predictCharges = Math.max(state.predictCharges, 1);
      addUltEnergy(15);
      addTip('🧧 茶水间福利 +¥14 看穿老板 1 次', '#fbbf24', 0.34, { lane: 'right' });
    } else if (egg.kind === 'cat_paw') {
      state.pocketCash += 16;
      state.banwei = Math.max(0, state.banwei - 25);
      addUltEnergy(15);
      addTip('🐾 橘猫幸运爪！暂存袋 +¥16', '#38bdf8', 0.34, { lane: 'right' });
    } else if (egg.kind === 'lunch_leg') {
      addRunSalary(14);
      state.banwei = Math.max(0, state.banwei - 25);
      addTip('🍗 午休加鸡腿 +¥14 班味-25%', '#fbbf24', 0.34, { lane: 'left' });
    } else if (egg.kind === 'lunch_tea') {
      addRunSalary(12);
      addUltEnergy(15);
      addTip('🧋 免费冰奶茶 +¥12 大招+15%', '#f472b6', 0.34, { lane: 'right' });
    } else if (egg.kind === 'lunch_packet') {
      addRunSalary(16);
      state.banwei = Math.max(0, state.banwei - 10);
      addUltEnergy(10);
      addTip('🧧 午休饭补 +¥16 大招+10%', '#fde047', 0.34, { lane: 'left' });
    } else if (egg.kind === 'l1_welcome_tea') {
      addRunSalary(16);
      state.banwei = Math.max(0, state.banwei - 20);
      addUltEnergy(15);
      addTip('🧋 入职冰奶茶 +¥16 班味-20%', '#ec4899', 0.34, { lane: 'center' });
    }
    if (audio) audio.play('coin', { playbackRate: 1.3, volume: 0.85 });
    vibrate('light');
    return true;
  }

  function tapClap() {
    if (state.phase !== 'PLAYING' || !state.clapActive) return false;
    state.clapCount = (state.clapCount || 0) + 1;
    if (audio) audio.play('work', { playbackRate: 1.25, volume: 0.7 });
    if (state.clapCount >= 3) {
      state.clapActive = false;
      state.clapCount = 0;
      state.clapLeft = 0;
      state.salary += 25;
      state.bossState = 'BACK';
      state.bossTimer = 3.0;
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      addUltEnergy(18);
      showBanner('👏 鼓掌太热烈！老板满意发福利 +¥25！', '#10b981', 3.0);
      setBossSpeech('很有精神！继续团建吧~', 2.0);
    }
    return true;
  }

  const voiceLastAt = { boss: -99, player: -99, npc: -99 };

  function addRunSalary(delta) {
    const d = Math.max(0, Number(delta) || 0);
    if (d <= 0) return 0;
    if (state.endlessMode) {
      state.salary += d;
      return d;
    }
    const lv = LEVELS[state.levelIdx];
    const cap = Math.floor(lv.target * (CONFIG.maxRunCashMult || 1.8));
    if (state.salary >= cap) {
      state.overflowPointsEarned = (state.overflowPointsEarned || 0) + d;
      return 0;
    }
    const room = cap - state.salary;
    if (d <= room) {
      state.salary += d;
      return d;
    }
    state.salary = cap;
    state.overflowPointsEarned = (state.overflowPointsEarned || 0) + (d - room);
    if (!state.overflowTipShown) {
      state.overflowTipShown = true;
      addTip('✨ 现金达 1.8× 上限，溢出 1:1 转积分！', '#38bdf8', 0.28, { lane: 'right' });
    }
    return room;
  }

  function playRoleVoice(voiceName, bucket, minGapSec, extraOpts) {
    if (!audio || typeof audio.playVoice !== 'function' || !voiceName) return false;
    const key = bucket || 'npc';
    const gap = typeof minGapSec === 'number' ? minGapSec : 5.0;
    const force = !!(extraOpts && extraOpts.force);
    if (!force && (state.totalTime - (voiceLastAt[key] || -99)) < gap) return false;
    if (audio.playVoice(voiceName, extraOpts)) {
      voiceLastAt[key] = state.totalTime;
      return true;
    }
    return false;
  }

  function getNpcVoiceName(npcId) {
    if (NPC_PROFILES[npcId] && NPC_PROFILES[npcId].voiceKey) return NPC_PROFILES[npcId].voiceKey;
    if (npcId === 'npc_colleague') return 'voice_npc_colleague';
    if (npcId === 'npc_pantry_gossip') return 'voice_npc_gossip';
    if (npcId === 'npc_intern') return 'voice_npc_intern';
    if (npcId === 'npc_hr_sister') return 'voice_npc_hr_sister';
    if (npcId === 'npc_rest_cat') return 'voice_npc_cat';
    if (npcId === 'npc_train_steward') return 'voice_npc_train';
    if (npcId === 'npc_canteen_auntie') return 'voice_npc_canteen';
    if (npcId === 'npc_delivery_bro') return 'voice_npc_delivery';
    if (npcId === 'npc_camp_coach') return 'voice_npc_camp';
    if (npcId === 'npc_live_host') return 'voice_npc_live';
    if (npcId === 'npc_print_tech') return 'voice_npc_print';
    if (npcId === 'npc_wfh_dog') return 'voice_npc_dog';
    if (npcId === 'npc_gala_mc') return 'voice_npc_gala';
    return 'voice_npc_colleague';
  }

  function getBossWarnVoice(bossKey) {
    if (bossKey === 'lin') return 'voice_boss_lin_warn';
    if (bossKey === 'hr') return 'voice_boss_hr_warn';
    if (bossKey === 'laozhou') return 'voice_boss_laozhou_warn';
    if (bossKey === 'chairman') return 'voice_boss_chairman_warn';
    if (bossKey === 'director') return 'voice_boss_director_warn';
    return 'voice_boss_laowu_warn';
  }

  function getBossCaughtVoice(bossKey) {
    if (bossKey === 'lin') return 'voice_boss_lin_caught';
    if (bossKey === 'hr') return 'voice_boss_hr_caught';
    if (bossKey === 'laozhou') return 'voice_boss_laozhou_caught';
    if (bossKey === 'chairman') return 'voice_boss_chairman_caught';
    if (bossKey === 'director') return 'voice_boss_director_caught';
    return 'voice_boss_laowu_caught';
  }

  function addUltEnergy(delta) {
    if (state.ultActiveLeft > 0) return;
    const prev = state.ultEnergy || 0;
    state.ultEnergy = clamp(prev + delta, 0, 100);
    if (prev < 100 && state.ultEnergy >= 100 && !state.ultReadyNotified) {
      state.ultReadyNotified = true;
      addTip('⚡ 整活大招已满！点击右下角释放绝技！', '#facc15', 0.35, { lane: 'right' });
      vibrate('light');
    }
  }

  function openUltModal() {
    if (state.phase !== 'PLAYING' || state.ultEnergy < 100 || state.ultActiveLeft > 0) return false;
    state.rawPressing = false;
    syncSlacking();
    state.popupLockTimer = 0.25;
    state.phase = 'ULT_MODAL';
    return true;
  }

  function castUlt(skillId) {
    if (state.phase !== 'ULT_MODAL') return false;
    const sk = ULT_SKILLS.find(function (x) { return x.id === skillId; }) || ULT_SKILLS[0];
    state.ultEnergy = 0;
    state.ultReadyNotified = false;
    state.ultUsedCount += 1;
    state.ultActiveId = sk.id;
    state.ultActiveLeft = sk.duration || 5.0;
    state.phase = 'PLAYING';
    if (sk.id === 'blue_screen') {
      state.bossState = 'BACK';
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.bossWarnCue = '';
      showBanner('💻 一键假装蓝屏！老板愣住 5 秒，无伤 ×2 狂摸！', '#2563eb', 4.0);
      setBossSpeech('系统蓝屏了？那你先修着…', 2.4);
      tryUnlockCodex('blue_screen_king');
    } else {
      state.suspicion = 0;
      state.bossState = 'BACK';
      state.bossZone = -1;
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.bossWarnCue = '';
      showBanner('🛵 外卖敲门引走老板！怀疑清零，老板离场 6 秒！', '#d97706', 4.0);
      setBossSpeech('谁点的外卖放前台了？我去看看…', 2.2);
      tryUnlockCodex('delivery_hero');
    }
    if (audio) audio.play('ult', { volume: 0.85 });
    vibrate('medium');
    return true;
  }

  function castL1TrialUlt() {
    if (state.phase !== 'PLAYING' || !state.l1TrialUltAvailable || state.l1TrialUltUsed) return false;
    state.l1TrialUltUsed = true;
    state.l1TrialUltAvailable = false;
    state.ultUsedCount += 1;
    state.ultActiveId = 'blue_screen';
    state.ultActiveLeft = 3.5;
    state.bossState = 'BACK';
    state.bossWarnProgress = 0;
    state.bossShadowProximity = 0;
    state.bossWarnCue = '';
    showBanner('💻 免费试用「假装蓝屏」！老板愣住 3.5 秒，无伤 ×2 狂摸！', '#2563eb', 3.6);
    setBossSpeech('❓ 系统蓝屏了？那你先修着…', 2.4);
    tryUnlockCodex('blue_screen_king');
    if (audio) audio.play('ult', { volume: 0.88 });
    vibrate('medium');
    return true;
  }

  function closeUltModal() {
    if (state.phase === 'ULT_MODAL') state.phase = 'PLAYING';
  }

  function pickFrom(arr) {
    if (!arr || arr.length === 0) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function setBossSpeech(text, sec) {
    if (!text) return;
    state.bossSpeech = { text: text, remainSec: sec || 2.0 };
  }

  function setPlayerSpeech(text, sec) {
    if (!text) return;
    state.playerSpeech = { text: text, remainSec: sec || 2.0 };
  }

  function setNpcSpeech(text, sec) {
    if (!text) return;
    state.npcSpeech = { text: text, remainSec: sec || 2.2 };
  }

  function tryUnlockCodex(codexId) {
    if (!storage || typeof storage.unlockSlackCodex !== 'function') return null;
    const entry = storage.unlockSlackCodex(codexId);
    if (!entry) return null;
    const codexState = typeof storage.getSlackCodexState === 'function'
      ? storage.getSlackCodexState()
      : { bonusPct: 0, count: 1, total: 18 };
    state.codexToast = {
      entry: entry,
      bonusPct: codexState.bonusPct || 0,
      count: codexState.count || 1,
      total: codexState.total || 18,
      elapsed: 0,
      dur: 2.8
    };
    if (audio) audio.play('codexUnlock', { volume: 0.88 });
    vibrate('light');
    return entry;
  }

  function triggerRewardBurst() {
    const colors = ['#facc15', '#4dff9e', '#38bdf8', '#fb7185', '#fb923c'];
    const particles = [];
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.25;
      const spd = 0.22 + Math.random() * 0.34;
      particles.push({
        x: 0.5,
        y: 0.42,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.14,
        size: 4 + Math.random() * 4,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2
      });
    }
    state.rewardBurst = { elapsed: 0, dur: 1.2, particles: particles };
  }

  function vibrate(type) {
    try {
      if (wxApi && typeof wxApi.vibrateShort === 'function') {
        wxApi.vibrateShort({ type: type || 'light' });
      }
    } catch (e) {}
  }

  function addTip(text, color, yOverride, opts) {
    const o = opts || {};
    const kind = o.kind || 'normal';
    if (kind === 'zone') {
      state.floatTips = state.floatTips.filter(function (t) { return t.kind !== 'zone'; });
    }
    // 同类 +¥ 飘字自动合并累加
    const cashMatch = String(text || '').match(/\+\s*¥\s*(\d+)/);
    if (cashMatch) {
      const addAmt = parseInt(cashMatch[1], 10) || 0;
      const cashKey = String(text).replace(/\+\s*¥\s*\d+/g, '+¥#').trim();
      for (let i = state.floatTips.length - 1; i >= 0; i--) {
        const prev = state.floatTips[i];
        if (prev.cashKey === cashKey && prev.life > 0.35) {
          prev.cashAmount = (prev.cashAmount || 0) + addAmt;
          prev.text = cashKey.replace('+¥#', '+¥' + prev.cashAmount);
          prev.life = prev.maxLife;
          return;
        }
      }
    }

    while (state.floatTips.length >= 3) {
      state.floatTips.shift();
    }

    let y = clamp(typeof yOverride === 'number' ? yOverride : 0.34, 0.22, 0.54);
    for (let stepIdx = 0; stepIdx < 6; stepIdx++) {
      const collides = state.floatTips.some(function (t) { return Math.abs(t.y - y) < 0.036; });
      if (!collides) break;
      y = y + 0.038;
      if (y > 0.56) y = Math.max(0.22, y - 0.076);
    }

    state.floatTips.push({
      text: text,
      color: color || '#ffd166',
      x: 0.50,
      y: y,
      lane: o.lane || 'center',
      kind: kind,
      cashKey: cashMatch ? String(text).replace(/\+\s*¥\s*\d+/g, '+¥#').trim() : '',
      cashAmount: cashMatch ? (parseInt(cashMatch[1], 10) || 0) : 0,
      life: 1.35,
      maxLife: 1.35
    });
  }

  function showBanner(text, color, sec) {
    state.bannerText = text;
    state.bannerColor = color || '#7c3aed';
    state.bannerLeft = Math.max(3.2, sec || 3.2);
    state.bannerElapsed = 0;
  }

  function spawnDanmaku(count, customText) {
    if (!ENABLE_V4_LEGACY) return;
    const colors = ['#ffffff', '#4dff9e', '#ffd166', '#fb7185', '#7dd3fc', '#fde047'];
    for (let i = 0; i < count; i++) {
      state.danmaku.push({
        text: customText || DANMAKU_POOL[Math.floor(Math.random() * DANMAKU_POOL.length)],
        x: 1.05 + i * 0.28,
        y: 0.16 + Math.random() * 0.34,
        speed: 0.24 + Math.random() * 0.14,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    if (state.danmaku.length > 22) state.danmaku = state.danmaku.slice(-22);
  }

  function syncSlacking() {
    const prev = state.isSlacking;
    state.isSlacking = state.walkMove ? false : (state.reverseLeft > 0 ? !state.rawPressing : state.rawPressing);
    if (prev !== state.isSlacking) {
      state.switchAnimTimer = 0.12;
      // 状态切换瞬间清空旧气泡，杜绝言行不一串台
      state.playerSpeech = null;

      if (state.phase === 'PLAYING') {
        if (prev && !state.isSlacking) {
          // 检测「极限装忙」：老板回头预警最后 0.35 秒内松手
          const bossHere = state.bossZone === state.zone;
          if (
            bossHere
            && state.bossState === 'WARN'
            && state.bossTimer > 0
            && state.bossTimer <= (CONFIG.clutchWindowSec || 0.35)
            && !state.bossClutchTriggeredThisWarn
          ) {
            state.bossClutchTriggeredThisWarn = true;
            const bonus = Math.round(((CONFIG.clutchBonusCash || 35) * 0.65) * (state.clutchDoubleLeft > 0 ? 2 : 1));
            addRunSalary(bonus);
            state.clutchBonusMult = Math.min(
              CONFIG.clutchMultMax || 2.5,
              (state.clutchBonusMult || 0) + (CONFIG.clutchMultStep || 0.5)
            );
            state.clutchCount += 1;
            state.clutchFlash = 0.45;
            addUltEnergy(22);
            if (audio) audio.play('coin', { playbackRate: 1.45, volume: 0.95 });
            playRoleVoice('voice_player_clutch', 'player', 4.0);
            vibrate('medium');
            addTip('🔥 极限装忙！+¥' + bonus + ' 倍率+0.5', '#fde047', 0.35, { lane: 'left' });
            state.centerCue = { text: '🔥 极限装忙！+¥' + bonus, color: '#fde047', remain: 0.9, total: 0.9 };
            state.clutchStreak = (state.clutchStreak || 0) + 1;
            const emperorNeed = (state.dailyChallengeActive && state.dailyChallengeActive.emperorStreakOverride) || (CONFIG.emperorStreakCount || 3);
            if (state.clutchStreak >= emperorNeed) {
              state.clutchStreak = 0;
              state.emperorShowtimeLeft = CONFIG.emperorShowtimeSec || 5.0;
              if (audio) audio.play('clutchShowtime', { volume: 0.9 });
              showBanner('👑 影帝时刻！3连极限装忙 · 工资 ×1.5 (' + Math.ceil(state.emperorShowtimeLeft) + 's)', '#d97706', 4.5);
              addTip('👑 影帝时刻 ×1.5！', '#fde047', 0.25, { lane: 'center' });
              tryUnlockCodex('triple_emperor');
            }
          } else if (state.lunchBreakLeft > 0) {
            if (Math.random() < 0.65 && PLAYER_SPEECH.lunchRelax) {
              setPlayerSpeech(pickFrom(PLAYER_SPEECH.lunchRelax), 2.1);
            }
          } else {
            if (audio) audio.play('work', { volume: 0.72 });
            // 第 1 关完成按住/松手循环计数（满 1 次+5s 可跳过教学；满 2 次收起教学横幅）
            if (LEVELS[state.levelIdx].isTutorial && state.tutorialHeldFlag) {
              state.tutorialHeldFlag = false;
              state.tutorialCyclesDone += 1;
              if (state.tutorialCyclesDone >= (CONFIG.tutorialCyclesToHideBanner || 2)) {
                state.tutorialBannerDismissed = true;
              }
            }
            if (Math.random() < 0.72) setPlayerSpeech(pickFrom(PLAYER_SPEECH.work), 1.8);
          }
        } else if (!prev && state.isSlacking) {
          if (state.lunchBreakLeft > 0 && PLAYER_SPEECH.lunchRelax) {
            if (Math.random() < 0.65) setPlayerSpeech(pickFrom(PLAYER_SPEECH.lunchRelax), 2.1);
          } else {
            if (LEVELS[state.levelIdx].isTutorial) {
              state.tutorialHeldFlag = true;
            }
            const pool = state.reverseLeft > 0 ? PLAYER_SPEECH.reverseSlack : PLAYER_SPEECH.slack;
            if (Math.random() < 0.6) setPlayerSpeech(pickFrom(pool), 1.9);
          }
        }
      }
    }
  }

  function setPressing(down) {
    state.rawPressing = !!down;
    syncSlacking();
  }

  function syncTasksFromStorage() {
    if (!storage || typeof storage.getDailyTasks !== 'function') return;
    const daily = storage.getDailyTasks();
    state.tasks = (daily.tasks || []).map(function (t) {
      return {
        id: t.id,
        label: t.label,
        target: t.target,
        cur: t.cur,
        done: t.done,
        reward: 0
      };
    });
  }

  function updateTasks() {
    if (!ENABLE_V4_LEGACY) {
      syncTasksFromStorage();
      return;
    }
    let visitedCount = 0;
    for (let i = 0; i < 4; i++) if (state.visitedZones[i]) visitedCount++;
    state.tasks.forEach(function (t) {
      if (t.done) return;
      let val = t.cur;
      if (t.id === 'visit4') val = visitedCount;
      else if (t.id === 'fav50') val = state.colleagueFavor;
      else if (t.id === 'extract180') val = state.extractedTotal;
      else if (t.id === 'gossip2') val = state.gossipIds.length;
      else if (t.id === 'evo1') val = state.fishEvoLv - 1;
      else if (t.id === 'dodge3') val = state.dodgedStares;
      t.cur = Math.min(t.target, val);
      if (val >= t.target) {
        t.done = true;
        state.salary += t.reward;
        addTip('任务完成「' + t.label + '」+¥' + t.reward, '#4dff9e');
        vibrate('medium');
      }
    });
  }

  function bankPocketCash(reason) {
    if (state.pocketCash < 1) return;
    const amt = Math.floor(state.pocketCash);
    const added = addRunSalary(amt);
    state.extractedTotal += amt;
    state.pocketCash = 0;
    addTip((reason || '安全存回工位') + ' +¥' + Math.floor(added || amt), '#4dff9e');
    vibrate('light');
    if (typeof storage.updateDailyProgress === 'function') {
      storage.updateDailyProgress({ coverOrExtract: 1 });
    }
    updateTasks();
  }

  function bustRestPocket(reason) {
    const lost = Math.floor(state.pocketCash);
    state.pocketCash = 0;
    state.restAlert = 0;
    state.shakeTime = 0.25;
    showBanner((reason || '休息区被抓！') + (lost > 0 ? ' 暂存袋 ¥' + lost + ' 清零！' : ''), '#dc2626', 3.6);
    addTip(lost > 0 ? '暂存袋 ¥' + lost + ' 清零啦！' : '休息区暴露！', '#ff4757');
    vibrate('heavy');
  }

  // 第 1 关锁死工位；第 2 关起 3 段式「模拟真人走过去」切区演出（支持中途掉头改目标）
  function switchZone(targetZone) {
    if (state.phase !== 'PLAYING') return false;
    const lv = LEVELS[state.levelIdx];
    if (!state.zonesUnlocked) {
      addTip('第 1 关专注练手速，第 2 关解锁四区域！', '#60a5fa', 0.36, { lane: 'left', kind: 'zone' });
      return false;
    }
    if (targetZone < 0 || targetZone > 3) return false;

    state.rawPressing = false;
    syncSlacking();

    const excusePool = (PLAYER_SPEECH.walkExcuses && PLAYER_SPEECH.walkExcuses[targetZone]) || ['借过借过~'];
    const excuseText = pickFrom(excusePool);

    if (state.walkMove) {
      const wm = state.walkMove;
      if (targetZone === wm.toZone) return false;
      if (wm.stage === 'exit') {
        if (targetZone === wm.fromZone) {
          wm.stage = 'enter';
          wm.toZone = wm.fromZone;
          wm.toBgKey = wm.fromBgKey;
          wm.toZoneName = getZoneName(lv, wm.fromZone);
          wm.dir = -wm.dir;
          wm.elapsed = 0;
          wm.excuseText = '算了还是回原位吧~';
          wm.carryingMoney = wm.fromZone === 0 && state.pocketCash >= 1;
          if (audio) audio.play('sneakSteps', { volume: 0.72 });
          return true;
        }
        wm.toZone = targetZone;
        wm.toBgKey = getBgKeyForZone(lv, targetZone);
        wm.toZoneName = getZoneName(lv, targetZone);
        wm.dir = targetZone > wm.fromZone ? 1 : -1;
        wm.elapsed = Math.min(wm.elapsed, 0.06);
        wm.excuseText = excuseText;
        wm.carryingMoney = targetZone === 0 && state.pocketCash >= 1;
        if (audio) audio.play('sneakSteps', { volume: 0.72 });
        return true;
      }
      if (wm.stage === 'door') {
        state.zone = wm.toZone;
        state.visitedZones[wm.toZone] = true;
      }
    }

    if (targetZone === state.zone) return false;

    const fromZone = state.zone;
    const fromBgKey = getBgKeyForZone(lv, fromZone);
    const toBgKey = getBgKeyForZone(lv, targetZone);
    const dir = targetZone > fromZone ? 1 : -1;

    state.npcSpeech = null;
    state.bossSpeech = null;
    state.playerSpeech = null;
    state.zoneTransition = null;
    state.walkMove = {
      stage: 'exit',
      fromZone: fromZone,
      toZone: targetZone,
      fromBgKey: fromBgKey,
      toBgKey: toBgKey,
      toZoneName: getZoneName(lv, targetZone),
      dir: dir,
      elapsed: 0,
      exitDur: CONFIG.walkExitSec || 0.24,
      doorDur: CONFIG.walkDoorSec || 0.18,
      enterDur: CONFIG.walkEnterSec || 0.24,
      excuseText: excuseText,
      carryingMoney: targetZone === 0 && state.pocketCash >= 1,
      bossBumpTriggered: false
    };
    if (audio) audio.play('sneakSteps', { volume: 0.78 });
    vibrate('light');
    saveCheckpointNow(false);
    return true;
  }

  function feedFishEvolution() {
    if (state.phase !== 'PLAYING' || state.fishEvoLv >= 4) return false;
    const next = FISH_EVOS[state.fishEvoLv];
    if (state.fishStock < next.cost) {
      addTip('鱼干不足，还差 ' + (next.cost - state.fishStock) + ' 条', '#fbbf24');
      return false;
    }
    state.fishStock -= next.cost;
    state.fishEvoLv += 1;
    state.evoFlash = 1.5;
    state.shakeTime = 0.18;
    addTip('进化成功！Lv.' + state.fishEvoLv + ' ' + next.name, '#ffd166');
    vibrate('medium');
    updateTasks();
    return true;
  }

  function openLightRogueModal(customTitle) {
    state.phase = 'ROGUE';
    state.rogueRound = 0;
    state.rogueTitle = customTitle || '⚡ 本局摸鱼加点（三选一）';
    state.popupLockTimer = CONFIG.popupLockSec || 0.7;
    state.modalGuardRemain = state.popupLockTimer;
    state.rawPressing = false;
    syncSlacking();
    const pool = LIGHT_ROGUE_CARDS.filter(function (c) {
      return state.lightRogueIds.indexOf(c.id) === -1;
    });
    const picks = [];
    while (picks.length < 3 && pool.length > 0) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    state.rogueChoices = picks;
  }

  function openRogueModal(roundIdx) {
    state.phase = 'ROGUE';
    state.rogueRound = roundIdx;
    state.popupLockTimer = CONFIG.popupLockSec || 0.7;
    state.modalGuardRemain = state.popupLockTimer;
    state.rawPressing = false;
    syncSlacking();
    const avail = ROGUE_CARDS.filter(function (c) { return state.rogueIds.indexOf(c.id) === -1; });
    const picks = [];
    while (picks.length < 3 && avail.length > 0) {
      picks.push(avail.splice(Math.floor(Math.random() * avail.length), 1)[0]);
    }
    state.rogueChoices = picks;
  }

  function chooseRogueCard(choiceIdx) {
    if (state.phase !== 'ROGUE' || state.popupLockTimer > 0 || state.modalGuardRemain > 0) return false;
    const card = state.rogueChoices[choiceIdx];
    if (!card) return false;
    if (ENABLE_V4_LEGACY) {
      state.rogueIds.push(card.id);
      if (card.id === 'extraCough' && state.colleagueFavor >= 30) {
        state.coughCharges += 1;
      }
    } else {
      state.lightRogueIds.push(card.id);
      state.rogueIds.push(card.id);
      if (card.id === 'fastStreak') {
        state.streakDoubleThreshold = 5.0;
      } else if (card.id === 'fastCover') {
        state.colleagueCoverMaxCooldown = state.colleagueCoverMaxCooldown * 0.5;
        state.colleagueCoverCooldown = Math.min(state.colleagueCoverCooldown, state.colleagueCoverMaxCooldown);
      }
    }
    state.phase = 'PLAYING';
    addTip('构筑强化：' + card.ico + card.name, '#e9d5ff', 0.25);
    vibrate('light');
    return true;
  }

  function chooseDialogue() {
    if (state.phase === 'DIALOGUE') state.phase = 'PLAYING';
  }

  function dismissFakeEnding() {
    if (state.phase === 'FAKE_END') state.phase = 'PLAYING';
  }

  function triggerV1Event() {
    const lv = LEVELS[state.levelIdx];
    let pool = RANDOM_EVENTS;
    if (lv.isTutorial) {
      pool = RANDOM_EVENTS.filter(function (e) {
        return e.id !== 'reverse' && e.id !== 'costCut' && e.id !== 'salaryHalf' && !(typeof e.salaryMult === 'number' && e.salaryMult < 1);
      });
      if (pool.length === 0) pool = [RANDOM_EVENTS[0]];
    } else {
      if (state.bossZone === state.zone && (state.bossState === 'WARN' || state.bossState === 'STARE')) {
        pool = RANDOM_EVENTS.filter(function (e) { return e.id !== 'reverse'; });
      }
      if (lv.sceneTag === 'milktea' && Math.random() < 0.55) {
        pool = [RANDOM_EVENTS[0]];
      }
    }
    const ev = pool[Math.floor(Math.random() * pool.length)];
    state.eventsTriggeredCount += 1;
    state.shakeTime = 0.16;

    if (ev.id === 'reverse') {
      state.reverseBufferLeft = ev.bufferSec || CONFIG.reverseBufferSec;
      state.reverseLeft = 0;
      state.eventSalaryMult = 1.0;
      state.activeEvent = {
        id: ev.id,
        title: ev.title,
        banner: ev.banner,
        color: ev.color,
        totalSec: ev.duration,
        remainSec: ev.duration,
        elapsedSec: 0,
        salaryMult: 1.0,
        inBuffer: true,
        bufferRemain: state.reverseBufferLeft
      };
      syncSlacking();
      showBanner('⚠️ 1秒后：' + ev.banner, ev.color, ev.duration + state.reverseBufferLeft);
    } else {
      state.eventSalaryMult = ev.salaryMult || 1.0;
      state.activeEvent = {
        id: ev.id,
        title: ev.title,
        banner: ev.banner,
        color: ev.color,
        totalSec: ev.duration,
        remainSec: ev.duration,
        elapsedSec: 0,
        salaryMult: state.eventSalaryMult,
        inBuffer: false,
        bufferRemain: 0
      };
      showBanner(ev.banner, ev.color, ev.duration);
    }
    vibrate('light');
  }

  function pickNextBossZone(exclude) {
    const lv = LEVELS[state.levelIdx];
    if (!state.zonesUnlocked) return 0;
    const others = [0, 1, 2, 3].filter(function (z) { return z !== exclude; });
    if (state.suspicion >= (CONFIG.highSuspicionThreshold || 70) && state.zone !== exclude && Math.random() < 0.75) {
      return state.zone;
    }
    if (state.bossAwayRounds >= 1 && state.zone !== exclude && Math.random() < 0.80) {
      return state.zone;
    }
    if (lv.bossMemoryEnabled && state.bossLearned) {
      let best = 0;
      for (let i = 1; i < 4; i++) if (state.zoneTimes[i] > state.zoneTimes[best]) best = i;
      state.bossFavZone = best;
      if (best !== exclude && Math.random() < 0.72) return best;
    } else if (state.zone !== exclude && Math.random() < 0.44) {
      return state.zone;
    }
    return others[Math.floor(Math.random() * others.length)];
  }

  function advanceBossToZone(highSusp) {
    if (state.zonesUnlocked && state.bossZone !== state.zone) {
      state.bossAwayRounds = (state.bossAwayRounds || 0) + 1;
    }
    let target = state.bossNextZone;
    if (highSusp && Math.random() < 0.75) {
      target = state.zone;
    } else if (state.zonesUnlocked && state.bossAwayRounds >= 1 && state.bossZone !== state.zone && Math.random() < 0.80) {
      target = state.zone;
    }
    const prevZone = state.bossZone;
    state.bossZone = clamp(target, 0, state.zonesUnlocked ? 3 : 0);
    if (state.bossZone === state.zone) {
      state.bossAwayRounds = 0;
      if (prevZone !== state.zone) {
        addTip('🚪 老板推门进来了！', '#fb7185', 0.28, { lane: 'left' });
        if (!state.activeEvent && !(state.bannerLeft > 0)) {
          showBanner('🚪 老板推门进来了！小心装忙！', '#be123c', 2.4);
        }
      }
    }
    state.bossNextZone = pickNextBossZone(state.bossZone);
  }

  function registerCatch(lv, reason) {
    if (state.catchCooldown > 0 || state.phase !== 'PLAYING') return;
    if (state.walkMove || state.reverseGraceLeft > 0) return;
    if (state.lunchBreakLeft > 0) return;
    if (state.ultActiveLeft > 0 && state.ultActiveId === 'blue_screen') return;
    if (state.legalCoverLeft > 0 || state.tunnelDarkLeft > 0 || state.galaStageLeft > 0) return;

    // 1. 开局自愿广告增益「同事掩护盾」免抓 1 次
    if (state.openingShieldCharges > 0) {
      state.openingShieldCharges -= 1;
      state.catchCooldown = CONFIG.catchCooldown;
      state.suspicion = Math.max(0, state.suspicion - 20);
      showBanner('🛡️ 同事掩护盾生效！成功挡住 1 次抓包！', '#0284c7', 3.4);
      addTip('掩护盾抵消抓包！', '#38bdf8', 0.24);
      vibrate('medium');
      return;
    }

    // 1.5 单局道具「替身草人」抵挡 1 次抓包
    if (state.decoyShieldCharges > 0) {
      state.decoyShieldCharges -= 1;
      state.catchCooldown = CONFIG.catchCooldown;
      state.suspicion = Math.max(0, state.suspicion - 22);
      showBanner('🪆 替身草人替你挨了老板一顿训！（免抓 1 次）', '#0284c7', 3.4);
      addTip('替身草人挡包成功！', '#38bdf8', 0.24);
      vibrate('medium');
      return;
    }

    // 2. 同事区（Zone 1）掩护冷却护盾
    if (state.zone === 1 && state.colleagueCoverReady) {
      state.colleagueCoverReady = false;
      const bondHalf = (state.npcBond && state.npcBond.npc_colleague >= 3) ? 0.5 : 1.0;
      state.colleagueCoverCooldown = state.colleagueCoverMaxCooldown * bondHalf;
      state.colleagueCoverSaves += 1;
      state.colleagueCoverAnim = 1.6;
      state.catchCooldown = CONFIG.catchCooldown;
      state.suspicion = Math.max(0, state.suspicion - 18);
      if (typeof storage.updateDailyProgress === 'function') {
        storage.updateDailyProgress({ coverOrExtract: 1 });
      }
      if (typeof storage.unlockTitle === 'function') {
        storage.unlockTitle('colleague_buddy');
      }
      tryUnlockCodex('colleague_cover');
      showBanner('🤝 同事挡枪：“老板我这有个表要请教！”（免抓 1 次）', '#db2777', 3.5);
      addTip('同事挡枪成功！', '#f472b6', 0.24);
      playRoleVoice('voice_npc_colleague_cover', 'npc', 2.0);
      vibrate('medium');
      return;
    }

    // 3. 第 1 关新手保护：前 2 次被发现只口头吓唬 + 弹出搞笑特写，不扣被抓次数
    const bossProf = BOSS_PROFILES[lv.bossKey] || { name: lv.bossName, angryKey: 'boss_angry', catchFine: 0 };
    if (lv.isTutorial && state.tutorialScaresUsed < (lv.tutorialFreeCatches || 0)) {
      state.tutorialScaresUsed += 1;
      state.catchCooldown = CONFIG.catchCooldown;
      state.suspicion = Math.min(55, state.suspicion * 0.5);
      state.rawPressing = false;
      syncSlacking();
      const scareQuote = '“新来的，手速快一点！这次先口头警告（' + state.tutorialScaresUsed + '/' + lv.tutorialFreeCatches + '）”';
      if (audio) audio.play('caught', { volume: 0.85 });
      state.catchFreeze = {
        remainSec: CONFIG.catchFreezeSec,
        totalSec: CONFIG.catchFreezeSec,
        lockSec: CONFIG.catchFreezeLockSec || 0.6,
        elapsedSec: 0,
        bossKey: lv.bossKey,
        bossAngryKey: bossProf.angryKey || 'boss_angry',
        bossName: bossProf.name || lv.bossName,
        quote: scareQuote,
        zone: state.zone,
        caughtCount: state.caughtCount,
        fineAmount: 0,
        isTutorialScare: true,
        willTriggerRevive: false,
        willFinishLoss: false
      };
      state.funnyMoment = {
        bossKey: lv.bossKey,
        bossAngryKey: bossProf.angryKey || 'boss_angry',
        bossName: bossProf.name || lv.bossName,
        quote: scareQuote,
        zone: state.zone,
        clockStr: formatClock(state.elapsed, lv.duration),
        salaryAtCatch: Math.floor(state.salary),
        caughtCount: state.caughtCount,
        isTutorialScare: true
      };
      state.phase = 'CATCH_FREEZE';
      state.shakeTime = 0.25;
      vibrate('medium');
      return;
    }

    // 3.5 连击保护（非第 1 关、进入贪心 ×2/×3 且已玩满 3 局，弹自愿保倍率小窗）
    const totalRuns = (storage.get().analytics && storage.get().analytics.runEndCount) || 0;
    if (
      !lv.isTutorial
      && !state.comboSaveUsed
      && state.comboTier >= 2
      && totalRuns >= 3
      && ad
      && typeof ad.canShowInRunAd === 'function'
      && ad.canShowInRunAd('REWARD_COMBO')
      && (typeof ad.shouldOfferSlot !== 'function' || ad.shouldOfferSlot('REWARD_COMBO'))
    ) {
      state.comboSaveUsed = true;
      state.pendingComboSave = {
        tier: state.comboTier,
        streak: state.slackStreak,
        clutchMult: state.clutchBonusMult,
        reason: reason
      };
      state.rawPressing = false;
      syncSlacking();
      state.popupLockTimer = CONFIG.popupLockSec || 0.7;
      state.modalGuardRemain = state.popupLockTimer;
      state.phase = 'COMBO_SAVE_PROMPT';
      if (audio) audio.play('comboBreakAlert', { volume: 0.88 });
      vibrate('medium');
      return;
    }

    finalizeCatchPenalty(lv, reason);
  }

  function finalizeCatchPenalty(lv, reason) {
    const bossProf = BOSS_PROFILES[lv.bossKey] || { name: lv.bossName, angryKey: 'boss_angry', catchFine: 0 };
    // 4. 正式扣减次数并触发 1.6s 定格特写
    state.caughtCount += 1;
    state.catchCooldown = CONFIG.catchCooldown;
    state.cryingLeft = 1.8;
    state.shakeTime = 0.30;
    state.slackStreak = 0;
    state.clutchStreak = 0;
    state.comboTier = 1;
    state.clutchBonusMult = 0;
    let fineAmount = 0;
    if ((bossProf.catchFine || 0) > 0) {
      fineAmount = Math.min(Math.floor(state.salary), bossProf.catchFine);
      state.salary = Math.max(0, state.salary - fineAmount);
      addTip('💸 考勤扣款 -¥' + fineAmount, '#ff4757', 0.30, { lane: 'left' });
    }
    state.streakDoubleActive = false;
    state.streakProgress = 0;
    state.rawPressing = false;
    syncSlacking();
    vibrate('heavy');

    if (state.zone === 3) {
      bustRestPocket('休息区被当场抓包！');
    } else {
      showBanner('🚨 ' + (reason || '被老板抓包！') + '（' + state.caughtCount + '/' + CONFIG.maxCaughtStrikes + '）', '#dc2626', 3.0);
    }

    const sceneQuotes = CATCH_QUOTES_BY_SCENE[getCurrentBgKey()] || CATCH_QUOTES;
    const quote = pickFrom(sceneQuotes);
    const runsDone = (storage.get().analytics && storage.get().analytics.runEndCount) || 0;
    const isCrisis = state.caughtCount === (CONFIG.maxCaughtStrikes - 1) || (state.finalSprintActive && state.caughtCount < CONFIG.maxCaughtStrikes);
    const allowOfferRevive = !ad || typeof ad.shouldOfferSlot !== 'function' || ad.shouldOfferSlot('REWARD_REVIVE');
    const canRevive = !state.reviveUsed
      && runsDone >= 3
      && allowOfferRevive
      && (!ad || ad.canShowInRunAd('REWARD_REVIVE'))
      && (state.caughtCount >= CONFIG.maxCaughtStrikes || (isCrisis && !state.emergencyReviveOffered));
    const isEmergencyRevive = canRevive && state.caughtCount < CONFIG.maxCaughtStrikes;
    if (isEmergencyRevive) state.emergencyReviveOffered = true;
    const willFinishLoss = state.caughtCount >= CONFIG.maxCaughtStrikes && !canRevive;

    state.catchFreeze = {
      remainSec: CONFIG.catchFreezeSec,
      totalSec: CONFIG.catchFreezeSec,
      lockSec: CONFIG.catchFreezeLockSec || 0.6,
      elapsedSec: 0,
      bossKey: lv.bossKey,
      bossAngryKey: bossProf.angryKey || 'boss_angry',
      bossName: bossProf.name || lv.bossName,
      quote: quote,
      zone: state.zone,
      caughtCount: state.caughtCount,
      fineAmount: fineAmount,
      isTutorialScare: false,
      willTriggerRevive: canRevive,
      isEmergencyRevive: isEmergencyRevive,
      willFinishLoss: willFinishLoss
    };
    if (audio) audio.play('caught', { volume: 0.9 });
    playRoleVoice(getBossCaughtVoice(lv.bossKey), 'boss', 1.0);
    state.funnyMoment = {
      bossKey: lv.bossKey,
      bossAngryKey: bossProf.angryKey || 'boss_angry',
      bossName: bossProf.name || lv.bossName,
      quote: quote,
      zone: state.zone,
      clockStr: formatClock(state.elapsed, lv.duration),
      salaryAtCatch: Math.floor(state.salary),
      caughtCount: state.caughtCount,
      fineAmount: fineAmount,
      isTutorialScare: false
    };
    state.phase = 'CATCH_FREEZE';
  }

  function saveCheckpointNow(showToast) {
    if (typeof storage.saveRunCheckpoint !== 'function') return false;
    if (state.endlessMode || state.dailyChallengeActive) return false;
    const validPhase = state.phase === 'PLAYING' || state.phase === 'PAUSED' || state.phase === 'LUNCH_CHOICE' || state.phase === 'NPC_CHAT';
    if (!validPhase || state.elapsed <= 0.5) return false;
    const ok = storage.saveRunCheckpoint({
      levelIdx: state.levelIdx,
      elapsed: state.elapsed,
      salary: state.salary,
      pocketCash: state.pocketCash,
      catches: state.caughtCount,
      zone: state.zone,
      banwei: state.banwei,
      suspicion: state.suspicion,
      ultEnergy: state.ultEnergy,
      lunchDone: !!(state.milestonesDone && state.milestonesDone.m1200),
      lunchMode: state.lunchMode || null,
      clockText: state.clockText || '09:00',
      activeSkinId: state.activeSkinId || 'default'
    });
    if (ok && showToast) {
      state.saveToastTimer = 1.8;
      state.saveToastText = '进度已自动存档';
      playRoleVoice('voice_save_ok', 'player', 1.2, { force: true });
    }
    return ok;
  }

  function resumeFromCheckpoint() {
    const cp = typeof storage.getRunCheckpoint === 'function' ? storage.getRunCheckpoint() : null;
    if (!cp) {
      startLevel(state.levelIdx);
      return false;
    }
    startLevel(cp.levelIdx, { preserveCheckpoint: true });
    const lv = LEVELS[state.levelIdx];
    state.elapsed = clamp(Number(cp.elapsed) || 0, 0, Math.max(1, lv.duration - 1));
    state.salary = Math.max(0, Number(cp.salary) || 0);
    state.pocketCash = Math.max(0, Number(cp.pocketCash) || 0);
    state.caughtCount = clamp(Math.floor(Number(cp.catches) || 0), 0, 2);
    state.zone = lv.zonesUnlocked ? clamp(Math.floor(Number(cp.zone) || 0), 0, 3) : 0;
    state.zoneVisualX = state.zone;
    state.banwei = clamp(Number(cp.banwei) || 0, 0, 100);
    state.suspicion = clamp(Number(cp.suspicion) || 0, 0, 100);
    state.ultEnergy = clamp(Number(cp.ultEnergy) || 0, 0, 100);
    if (cp.lunchDone && state.milestonesDone) state.milestonesDone.m1200 = true;
    state.lunchMode = cp.lunchMode || null;
    state.clockText = cp.clockText || computeClockText(state.elapsed, lv.duration, lv, 0, state.lunchBreakTotal, state.phase, !!(state.milestonesDone && state.milestonesDone.m1200));
    if (cp.activeSkinId) state.activeSkinId = cp.activeSkinId;
    showBanner('💾 已接续第' + lv.id + '关进度（' + state.clockText + ' · ¥' + Math.floor(state.salary) + '）', '#10b981', 3.0);
    return true;
  }

  function pauseGame(showToast) {
    if (state.phase === 'PLAYING') {
      state.phase = 'PAUSED';
    }
    state.rawPressing = false;
    syncSlacking();
    saveCheckpointNow(showToast !== false);
    if (typeof storage.flush === 'function') storage.flush();
    return true;
  }

  function playWelcomeBackVoiceOnce() {
    if (state.welcomeVoicePlayed) return false;
    const hasCp = typeof storage.getRunCheckpoint === 'function' && !!storage.getRunCheckpoint();
    const isReturn = (typeof storage.isCrossDayReturn === 'function' && storage.isCrossDayReturn())
      || (storage.get().unlockedLevel || 1) > 1
      || hasCp;
    if (!isReturn) return false;
    state.welcomeVoicePlayed = true;
    playRoleVoice('voice_welcome_back', 'player', 0.5, { force: true });
    return true;
  }

  function startLevel(idx, startOpts) {
    const opts = startOpts || {};
    state.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    const lv = LEVELS[state.levelIdx];
    state.checkpointAutoSaveAcc = 0;
    if (typeof storage.setLastLevelIdx === 'function') {
      storage.setLastLevelIdx(state.levelIdx);
    }
    if (!opts.preserveCheckpoint && typeof storage.clearRunCheckpoint === 'function') {
      storage.clearRunCheckpoint();
    }

    if (ad) {
      if (typeof ad.resetRunQuota === 'function') ad.resetRunQuota();
      if (typeof ad.hideBanner === 'function') ad.hideBanner();
    }

    state.phase = 'PLAYING';
    state.elapsed = 0;
    state.zone = 0;
    state.zoneVisualX = 0;
    state.zoneTimes = [0, 0, 0, 0];
    state.visitedZones = [true, false, false, false];
    state.hopAnim = 0;
    state.zonesUnlocked = !!lv.zonesUnlocked;

    state.suspicion = 0;
    state.banwei = 0;
    state.maxBanwei = 0;
    state.workProgress = 0;
    state.salary = 0;
    state.pocketCash = 0;
    state.extractedTotal = 0;
    state.caughtCount = 0;
    state.catchCooldown = 0;
    state.wantedStars = 0;

    state.fishCount = 0;
    state.fishStock = 0;
    state.fishEvoLv = 1;
    state.evoFlash = 0;

    state.colleagueFavor = upLv('espresso') * 6;
    state.colleagueBuffMult = 1.0;
    state.coughCharges = 0;
    state.coughUnlocked = false;
    state.dialogueDone = { 30: false, 65: false };
    state.colleagueCoverCooldown = 0;
    state.colleagueCoverMaxCooldown = CONFIG.colleagueCoverCooldown * Math.max(0.4, 1 - gearLv('milkTeaFund') * 0.12);
    state.colleagueCoverReady = true;
    state.colleagueCoverSaves = 0;
    state.colleagueCoverAnim = 0;
    state.pantryRedPacket = null;
    state.pantryRedPacketTimer = CONFIG.pantryRedPacketInterval || 12.0;
    state.restCatTipTimer = 0;

    state.pptFlipTimer = lv.pptFlipInterval || 16;
    state.pptFlipWarnLeft = 0;
    state.pptFlipActiveSweep = false;
    state.goldRushTimer = lv.goldRushInterval || 18;
    state.goldRushLeft = 0;
    state.bossDoubleFakeoutTriggered = false;
    state.bossDoubleFakeoutActive = false;
    state.blackoutTimer = lv.blackoutInterval || 17;
    state.blackoutLeft = 0;
    state.badgeActive = false;
    state.badgeX = 0.15;
    state.badgeDir = 1;
    state.badgeCaught = false;
    state.ultEnergy = 0;
    state.ultActiveId = null;
    state.ultActiveLeft = 0;
    state.ultUsedCount = 0;
    state.ultReadyNotified = false;
    state.endlessMode = false;
    state.endlessWave = 1;
    state.endlessWaveTimer = 25;
    state.endlessMult = 1.5;
    state.sceneEggs = [];
    state.legalCoverLeft = 0;
    state.fullBellyLeft = 0;
    state.elevatorFloor = 1;
    state.elevatorLastCheckFloor = 0;
    state.clapActive = false;
    state.clapCount = 0;
    state.clapLeft = 0;
    state.tunnelTimer = 15;
    state.tunnelDarkLeft = 0;
    state.danmuTimer = 5;
    state.eggSpawnTimer = 8;
    state.archiveSlackAcc = 0;
    state.galaTimer = 14;
    state.galaStageLeft = 0;
    state.popupLockTimer = 0;
    state.switchAnimTimer = 0;
    state.zoneTransition = null;
    state.walkMove = null;
    state.npcChatCount = 0;
    state.eggClaimCount = 0;
    state.walkSwitchCount = 0;
    state.l1WelcomeTeaDropped = false;
    state.l1CameoTriggered = false;
    state.l1Cameo = null;
    state.l1SprintBannerShown = false;
    state.l1TrialUltAvailable = false;
    state.l1TrialUltUsed = false;
    state.l1FirstClearGiftJustGranted = false;
    state.dailyChallengeActive = null;
    state.challengeRewardJustGranted = 0;
    state.resultAnimElapsed = 0;
    state.universalEggTimer = randRange(5.5, 7.5);
    state.clockText = '09:00';
    state.bossAwayRounds = 0;
    const savedBonds = typeof storage.getNpcBonds === 'function' ? storage.getNpcBonds() : {};
    state.npcBond = Object.assign({ npc_colleague: 0, npc_intern: 0, npc_pantry_gossip: 0, npc_hr_sister: 0, npc_rest_cat: 0, npc_train_steward: 0, npc_print_tech: 0, npc_canteen_auntie: 0, npc_delivery_bro: 0, npc_camp_coach: 0, npc_live_host: 0, npc_wfh_dog: 0, npc_gala_mc: 0 }, savedBonds);
    state.npcChatUsed = {};
    state.chatSpeedBoostLeft = 0;
    state.chatSpeedBoostMult = 1.0;
    state.bossSlowLeft = 0;
    state.bossStunLeft = 0;
    state.clutchDoubleLeft = 0;
    state.restBoostMult = 1.25;
    state.lunchBreakLeft = 0;
    state.lunchBreakTotal = CONFIG.lunchBreakSec || 6.5;
    state.lunchMode = null;
    state.lunchEggTimer = 0;
    state.lunchAfternoonBonus = 0;
    state.lastRunCoinsEarned = 0;

    const armed = typeof storage.consumeArmedConsumables === 'function'
      ? storage.consumeArmedConsumables()
      : { decoyDoll: false, icedAmericano: false, fakeoutRadar: false };
    state.decoyShieldCharges = armed.decoyDoll ? 1 : 0;
    state.americanoDoubleLeft = armed.icedAmericano ? 15.0 : 0;
    state.fakeoutRadarActive = !!armed.fakeoutRadar;

    state.gossipGauge = 0;
    state.gossipIds = [];
    state.intelLeft = 0;
    state.pantrySlackTime = 0;
    state.pantryIntelLeft = 0;
    state.bossPlannedFakeout = false;
    state.bossPredictionText = '';
    state.restAlert = 0;

    state.rogueIds = [];
    state.rogueMilestones = [false, false];
    state.rogueChoices = [];
    state.lightRogueDone = false;
    state.lightRogueIds = [];

    state.dailyRule = DAILY_RULES[Math.floor(Math.random() * DAILY_RULES.length)];
    syncTasksFromStorage();
    state.dodgedStares = 0;

    state.feverGauge = 0;
    state.feverLeft = 0;
    state.comboTier = 1;
    state.slackStreak = 0;
    state.streakDoubleThreshold = CONFIG.streakDoubleSec;
    state.streakDoubleActive = false;
    state.streakProgress = 0;

    // 老板初始位置：开局必在玩家当前主区巡逻，第 2 关起绝不隐身
    state.bossState = 'BACK';
    state.bossZone = 0;
    state.bossNextZone = state.zonesUnlocked ? 1 : 0;
    state.bossX = 0;
    state.bossAwayRounds = 0;
    state.bossTimer = lv.isTutorial ? (CONFIG.tutorialSafeWindowSec || 6.5) : 3.2;
    state.bossMood = 'normal';
    state.bossMoodTimer = 14.0;
    state.bossNextMood = 'normal';
    state.keyMashCount = 0;
    state.keyMashAwarded = false;
    state.clutchStreak = 0;
    state.emperorShowtimeLeft = 0;
    state.reviveIsEmergency = false;
    state.emergencyReviveOffered = false;
    state.targetMet = false;
    state.bossWalkNormX = 0.5;
    state.bossWalkTargetX = 0.78;
    state.bossWalkNormY = 0.45;
    state.bossFacing = 1;
    state.bossTurnAnim = 0;
    state.vignetteAlpha = 0;
    state.bossSpeech = null;
    state.npcSpeech = null;
    state.playerSpeechTimer = 4.5;
    state.bossSpeechTimer = 3.5;
    state.npcChatCooldown = 0;
    state.activeNpcChat = null;
    state.warnExtendLeft = 0;
    state.predictCharges = 0;
    state.restBoost25xLeft = 0;
    state.offworkAnim = null;
    state.bossLearned = false;
    state.bossFavZone = 0;
    state.bossStareHandled = false;
    state.bossDodgedThisStare = false;
    state.bossWarnDuration = lv.warnTime;
    state.bossWarnProgress = 0;
    state.bossShadowProximity = 0;
    state.bossWarnCue = '';
    state.snitchTimer = randRange(16, 22);
    state.snitchAlertLeft = 0;

    // 随机事件与缓冲
    state.eventTimer = randRange(lv.eventInterval[0] * 0.8, lv.eventInterval[0]) / (lv.eventRateMult || 1);
    state.eventsTriggeredCount = 0;
    state.activeEvent = null;
    state.reverseBufferLeft = 0;
    state.reverseLeft = 0;
    state.reverseGraceLeft = 0;
    state.eventSalaryMult = 1.0;
    state.cloneLeft = 0;
    state.rewindFlash = 0;
    state.hajimiArmy = [];
    state.danmaku = [];
    state.floatTips = [];

    // 第 1 关新手引导
    state.tutorialActive = !!lv.isTutorial;
    state.tutorialRemain = lv.isTutorial ? (lv.tutorialDuration || CONFIG.tutorialDurationSec) : 0;
    state.tutorialPrompt = lv.isTutorial ? '按住屏幕摸鱼赚钱！' : '';
    state.tutorialAction = lv.isTutorial ? 'HOLD' : '';
    state.tutorialScaresUsed = 0;
    state.tutorialFreeCatches = lv.tutorialFreeCatches || 0;
    state.tutorialBannerDismissed = false;
    state.tutorialCyclesDone = 0;
    state.tutorialHeldFlag = false;
    state.canSkipTutorial = false;
    state.centerCue = null;

    state.milestonesDone = { m1030: false, m1200: false, m1500: false, m1730: false };
    state.afternoonTeaLeft = 0;
    state.finalSprintActive = false;
    state.clutchBonusMult = 0;
    state.clutchCount = 0;
    state.clutchFlash = 0;
    state.bossClutchTriggeredThisWarn = false;
    state.bossChainedLast = false;
    state.lastBankedPocketOnFinish = 0;
    state.rogueTitle = '';

    // 被抓特写 / 复活 / 双倍
    state.catchFreeze = null;
    state.funnyMoment = null;
    state.reviveUsed = false;
    state.doubleSalaryUsed = false;
    state.baseSalaryBeforeDouble = 0;
    state.newlyUnlockedTitles = [];

    // 应用开局自愿增益
    state.activeOpeningBuff = state.pendingOpeningBuff;
    state.pendingOpeningBuff = null;
    state.openingShieldCharges = state.activeOpeningBuff === 'cover_shield' ? 1 : 0;

    state.overflowPointsEarned = 0;
    state.overflowTipShown = false;
    state.failedByStarGate = false;
    state.comboSaveUsed = false;
    state.pendingComboSave = null;
    state.justActivatedTrialSkin = null;
    state.l1FirstWarnSlowMoLeft = 0;
    state.l1FirstWarnDone = false;
    state.l2RestTipShown = false;
    state.l3ReverseTipShown = false;
    state.highSuspTipShown = false;
    state.l1IntroOverlay = (!state.endlessMode && !state.dailyChallengeActive && lv.id === 1)
      ? { remain: 2.8, total: 2.8, text: '按住屏幕 = 摸鱼赚钱，老板回头前松手 = 装忙' }
      : null;

    // 同步当前皮肤（含单局试用）
    const save = storage.get();
    syncSkinFromStorage();

    state.rawPressing = false;
    state.isSlacking = false;
    state.fishTimer = 0;
    state.quoteTimer = 0;
    state.shakeTime = 0;
    state.cryingLeft = 0;
    state.badgeRunProgress = 0;
    state.scoreSaved = false;
    state.playerName = save.lastName || '吗喽本喽';

    if (typeof storage.trackEvent === 'function') {
      storage.trackEvent('run_start', { levelId: lv.id, buff: state.activeOpeningBuff || '' });
    }

    showBanner('第' + lv.id + '关：' + lv.name + (state.activeOpeningBuff ? '（已启用开局增益）' : ''), lv.theme.accent, 3.2);
    setPlayerSpeech(PLAYER_SPEECH.sceneEnter[lv.mainBg] || '开工大吉，找机会摸鱼！', 2.2);

    if (state.activeOpeningBuff === 'trial_bluescreen') {
      state.ultEnergy = 100;
      state.ultReadyNotified = true;
    }

    if (lv.id === 1 && !state.endlessMode && !state.dailyChallengeActive) {
      playRoleVoice('voice_l1_tutorial_start', 'player', 0.5, { force: true });
    } else if (lv.id === 2 && !state.endlessMode && !state.dailyChallengeActive && typeof storage.isGuideSeen === 'function' && !storage.isGuideSeen('l2Zone')) {
      state.popupLockTimer = 0.35;
      state.modalGuardRemain = 0.35;
      state.phase = 'ZONE_TUTORIAL';
    }
  }

  function startEndless() {
    if ((storage.get().unlockedLevel || 1) < 4) {
      addTip('🔒 通关第 3 关即可解锁「无尽狂飙」模式！', '#fbbf24', 0.40, { lane: 'center' });
      return false;
    }
    startLevel(3);
    const pick = pickFrom(ENDLESS_SCENES);
    state.endlessMode = true;
    state.endlessWave = 1;
    state.endlessWaveTimer = 25;
    state.endlessMult = 1.5;
    state.endlessBgKey = pick.bgKey;
    state.endlessMechanic = pick.mechanic;
    state.endlessSceneName = pick.name;
    state.endlessBossKey = pick.bossKey;
    state.zonesUnlocked = true;
    showBanner('🔥 无尽摸鱼狂飙启动！第 1 波：' + pick.name + ' (×1.5)', '#f59e0b', 3.6);
    setPlayerSpeech(PLAYER_SPEECH.sceneEnter[pick.bgKey] || '无尽摸鱼狂飙，冲！', 2.2);
    return true;
  }

  function finishRun(won) {
    if (state.phase === 'RESULT') return;
    state.lastBankedPocketOnFinish = (won && state.pocketCash >= 1) ? Math.floor(state.pocketCash) : 0;
    if (won && state.pocketCash >= 1) bankPocketCash('18:00 压哨落袋');
    if (typeof storage.clearRunCheckpoint === 'function') {
      storage.clearRunCheckpoint();
    }

    const lv = LEVELS[state.levelIdx];
    if (won && lv.id === 10 && !state.endlessMode) {
      state.salary = Math.floor(state.salary * 1.5);
    }
    state.won = !!won;
    state.phase = 'RESULT';
    state.resultAnimElapsed = 0;
    state.rawPressing = false;
    state.walkMove = null;
    state.catchFreeze = null;
    state.activeEvent = null;
    state.reverseBufferLeft = 0;
    state.reverseLeft = 0;
    state.reverseGraceLeft = 0;
    state.lunchMode = null;
    state.eventSalaryMult = 1.0;
    state.centerCue = null;
    syncSlacking();

    const starTargets = lv.starTargets || [Math.round(lv.target * 0.7), lv.target, Math.round(lv.target * 1.3)];
    let finalWon = !!won;
    let stars = 0;
    state.failedByStarGate = false;
    if (finalWon) {
      if (state.endlessMode) {
        stars = state.salary >= starTargets[2] ? 3 : (state.salary >= starTargets[1] ? 2 : 1);
        state.targetMet = state.salary >= lv.target;
      } else if (state.salary < starTargets[0]) {
        finalWon = false;
        stars = 0;
        state.targetMet = false;
        state.failedByStarGate = true;
      } else {
        stars = 1;
        state.targetMet = state.salary >= starTargets[1];
        if (state.salary >= starTargets[1]) stars = 2;
        if (state.salary >= starTargets[2]) stars = 3;
      }
    } else {
      state.targetMet = false;
    }
    state.won = finalWon;
    state.stars = stars;
    state.baseSalaryBeforeDouble = Math.floor(state.salary);
    state.lastRunCoinsEarned = state.baseSalaryBeforeDouble;
    state.pointsEarned = Math.max(8, Math.floor(state.salary / 22) + (finalWon ? 25 : 6)) + Math.floor(state.overflowPointsEarned || 0);
    state.titleInfo = computeTitle(finalWon, state.zoneTimes, state.salary, lv.target);
    state.playerName = storage.get().lastName || '吗喽本喽';
    storage.saveScore(state.playerName, state.salary, state.titleInfo.title);
    state.scoreSaved = true;

    // 称号收集墙解锁判断
    const unlockedNow = [];
    function grantTitle(id) {
      if (typeof storage.unlockTitle === 'function' && storage.unlockTitle(id)) {
        unlockedNow.push(id);
      }
    }
    if (finalWon) {
      if (lv.id === 1) grantTitle('monday_zen');
      if (lv.id === 5) grantTitle('ppt_survivor');
      if (lv.id === 6) grantTitle('overtime_king');
      if (lv.id === 10 && !state.endlessMode) tryUnlockCodex('gala_champ');
      if (state.caughtCount === 0) grantTitle('office_ghost');
      if (state.caughtCount >= 2) grantTitle('crawl_out');
    } else {
      grantTitle('crawl_out');
    }
    if (finalWon && lv.id === 1 && !state.endlessMode && !state.dailyChallengeActive && typeof storage.claimL1FirstClearGift === 'function') {
      if (storage.claimL1FirstClearGift()) {
        state.l1FirstClearGiftJustGranted = true;
        if (audio) audio.play('checkinReward', { volume: 0.9 });
        playRoleVoice('voice_l1_first_clear', 'player', 0.5, { force: true });
        triggerRewardBurst();
      }
    }
    if (finalWon && state.dailyChallengeActive && typeof storage.recordChallengeClear === 'function') {
      const chRes = storage.recordChallengeClear();
      if (chRes && chRes.granted) {
        state.challengeRewardJustGranted = chRes.coins || 400;
        if (audio) audio.play('checkinReward', { volume: 0.9 });
        triggerRewardBurst();
      }
      tryUnlockCodex('daily_challenger');
    }
    if (state.salary >= lv.target * 1.3) grantTitle('salary_master');
    if (state.dodgedStares >= 3) grantTitle('paid_actor');
    if (state.extractedTotal >= 180) grantTitle('rest_smuggler');
    if (state.pantrySlackTime >= 4) grantTitle('pantry_spy');
    if (state.colleagueCoverSaves >= 1) grantTitle('colleague_buddy');
    state.newlyUnlockedTitles = unlockedNow;

    storage.addPoints(state.pointsEarned);
    if (state.endlessMode) {
      if (typeof storage.recordEndless === 'function') {
        storage.recordEndless(state.endlessWave, state.salary);
      }
    } else {
      storage.recordLevel(lv.id, stars, finalWon);
      if (typeof storage.recordSalary === 'function') {
        storage.recordSalary(state.salary, state.titleInfo.title);
      }
    }
    if (typeof storage.updateDailyProgress === 'function') {
      storage.updateDailyProgress({
        salaryDelta: state.salary,
        zeroCatchWin: finalWon && state.caughtCount === 0
      });
    }
    if (typeof storage.consumeSkinTrial === 'function') {
      storage.consumeSkinTrial();
    }
    if (typeof storage.trackEvent === 'function') {
      storage.trackEvent('run_end', {
        levelId: lv.id,
        durationSec: state.elapsed,
        caughtCount: state.caughtCount,
        won: !!finalWon,
        salary: Math.floor(state.salary)
      });
    }

    syncTasksFromStorage();
    if (finalWon && audio) audio.play('win', { volume: 0.85 });
    vibrate(finalWon ? 'medium' : 'heavy');

    // 首次通关结算弹出轻量自定义命名框（免微信授权，过审友好）
    if (finalWon && typeof storage.hasCustomizedName === 'function' && !storage.hasCustomizedName()) {
      state.nameDraft = pickFrom(QUICK_NAMES);
      refreshNamePresets();
      state.nameErrorTip = '';
      state.nameModalReturnPhase = 'RESULT';
      state.phase = 'NAME_MODAL';
    }
  }

  function acceptReviveAd() {
    if (state.phase !== 'REVIVE_PROMPT' || state.reviveUsed || state.popupLockTimer > 0 || state.modalGuardRemain > 0) return Promise.resolve({ ok: false });
    function applyRevive() {
      state.reviveUsed = true;
      state.reviveIsEmergency = false;
      state.caughtCount = 0;
      state.openingShieldCharges += 1;
      state.suspicion = 0;
      state.catchCooldown = 3.0;
      state.bossState = 'BACK';
      state.bossTimer = 3.0;
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.bossStareHandled = false;
      state.rawPressing = false;
      syncSlacking();
      state.phase = 'PLAYING';
      showBanner('🚑 职场急救成功！回满 3 颗心 + 赠送 1 层免抓护盾！', '#10b981', 3.4);
      addTip('回满 3 心 +1 护盾！', '#4dff9e', 0.24);
      vibrate('medium');
    }

    if (!ad || typeof ad.showReviveAd !== 'function') {
      applyRevive();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showReviveAd({
      title: '看视频急救：回满 3 颗心 + 护盾',
      onReward: applyRevive,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function declineRevive() {
    if (state.phase !== 'REVIVE_PROMPT' || state.popupLockTimer > 0 || state.modalGuardRemain > 0) return;
    if (ad && typeof ad.recordSlotRefusal === 'function') ad.recordSlotRefusal('REWARD_REVIVE');
    if (state.reviveIsEmergency && state.caughtCount < CONFIG.maxCaughtStrikes) {
      state.reviveIsEmergency = false;
      state.phase = 'PLAYING';
      state.bossState = 'BACK';
      state.bossTimer = 2.4;
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.bossStareHandled = false;
      state.suspicion = Math.min(40, state.suspicion * 0.4);
      addTip('🔥 头铁硬刚！继续 1 心挑战！', '#fbbf24', 0.28, { lane: 'center' });
      return;
    }
    finishRun(false);
  }

  function acceptComboSaveAd() {
    if (state.phase !== 'COMBO_SAVE_PROMPT' || !state.pendingComboSave || state.popupLockTimer > 0 || state.modalGuardRemain > 0) {
      return Promise.resolve({ ok: false });
    }
    const saved = state.pendingComboSave;
    function applyComboSave() {
      state.pendingComboSave = null;
      state.comboTier = saved.tier || 2;
      state.slackStreak = saved.streak || 4.5;
      state.clutchBonusMult = saved.clutchMult || 0;
      state.streakDoubleActive = state.comboTier >= 2;
      state.suspicion = 0;
      state.catchCooldown = 2.8;
      state.bossState = 'BACK';
      state.bossTimer = 2.8;
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.bossStareHandled = false;
      state.phase = 'PLAYING';
      if (audio) audio.play('adRewardFanfare', { volume: 0.9 });
      showBanner('🔥 连击保护生效！保住 ×' + state.comboTier + ' 贪心倍率 + 免扣薪！', '#d97706', 3.4);
      addTip('🔥 倍率已保住 ×' + state.comboTier, '#fde047', 0.28, { lane: 'left' });
      vibrate('medium');
    }
    if (!ad || typeof ad.showComboSaveAd !== 'function') {
      applyComboSave();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showComboSaveAd({
      title: '看视频保住 ×' + (saved.tier || 2) + ' 倍率 + 免扣薪',
      onReward: applyComboSave,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function declineComboSave() {
    if (state.phase !== 'COMBO_SAVE_PROMPT' || !state.pendingComboSave || state.popupLockTimer > 0 || state.modalGuardRemain > 0) return false;
    const saved = state.pendingComboSave;
    state.pendingComboSave = null;
    if (ad && typeof ad.recordSlotRefusal === 'function') ad.recordSlotRefusal('REWARD_COMBO');
    finalizeCatchPenalty(LEVELS[state.levelIdx], saved.reason);
    return true;
  }

  function dismissZoneTutorial() {
    if (state.phase !== 'ZONE_TUTORIAL' || state.popupLockTimer > 0) return false;
    if (typeof storage.markGuideSeen === 'function') storage.markGuideSeen('l2Zone');
    state.phase = 'PLAYING';
    return true;
  }

  function dismissL1Intro() {
    if (state.l1IntroOverlay) {
      state.l1IntroOverlay = null;
      return true;
    }
    return false;
  }

  function openPreRunBuffOrStart(levelIdx) {
    const idx = clamp(typeof levelIdx === 'number' ? levelIdx : state.levelIdx, 0, LEVELS.length - 1);
    const totalRuns = (storage.get().analytics && storage.get().analytics.runEndCount) || 0;
    const shouldOffer = (idx >= 1 || totalRuns >= 1)
      && !state.pendingOpeningBuff
      && (!ad || typeof ad.shouldOfferSlot !== 'function' || ad.shouldOfferSlot('REWARD_BUFF'));
    if (shouldOffer) {
      state.levelIdx = idx;
      state.preRunBuffReturnPhase = 'PLAYING';
      state.returnPhase = 'MENU';
      state.phase = 'PRE_RUN_BUFF';
      return true;
    }
    startLevel(idx);
    return true;
  }

  function claimPantryRedPacket() {
    if (state.phase !== 'PLAYING' || state.zone !== 2 || !state.pantryRedPacket || !state.pantryRedPacket.active) return false;
    state.pantryRedPacket = null;
    state.eggClaimCount = (state.eggClaimCount || 0) + 1;
    tryUnlockCodex('pantry_gossip');
    const bonus = CONFIG.pantryRedPacketBonus || 35;
    state.salary += bonus;
    if (audio) audio.play('coin', { playbackRate: 1.2, volume: 0.75 });
    addTip('🧧 茶水间吃瓜福利 +¥' + bonus, '#fde047', 0.26);
    vibrate('light');
    return true;
  }

  function catchRunningBadge() {
    if (state.phase !== 'PLAYING' || !state.badgeActive || state.badgeCaught) return false;
    state.badgeCaught = true;
    state.badgeActive = false;
    const bonus = CONFIG.badgeCatchBonus || 120;
    state.salary += bonus;
    if (audio) {
      audio.play('coin', { playbackRate: 1.35, volume: 0.85 });
      audio.play('win', { volume: 0.55 });
    }
    showBanner('🎉 抓住长腿工牌！提前打卡彩蛋 +¥' + bonus + '！', '#10b981', 3.6);
    addTip('工牌彩蛋 +¥' + bonus, '#4dff9e', 0.24);
    tryUnlockCodex('badge_catcher');
    vibrate('medium');
    return true;
  }

  function setGearTab(tab) {
    state.gearTab = tab === 'items' ? 'items' : 'upgrades';
  }

  function buyGearUpgrade(id) {
    if (typeof storage.buyGearUpgrade === 'function' && storage.buyGearUpgrade(id)) {
      if (audio) audio.play('coin', { volume: 0.65 });
      if (typeof storage.getGearState === 'function') {
        const gs = storage.getGearState();
        if (gs.some(function (g) { return g.id === id && g.lv >= g.maxLv; })) {
          tryUnlockCodex('gear_tycoon');
        }
      }
      return true;
    }
    return false;
  }

  function buyConsumable(id) {
    if (typeof storage.buyConsumable === 'function' && storage.buyConsumable(id)) {
      if (audio) audio.play('coin', { volume: 0.65 });
      return true;
    }
    return false;
  }

  function toggleArmConsumable(id) {
    if (typeof storage.toggleArmConsumable === 'function') {
      return storage.toggleArmConsumable(id);
    }
    return false;
  }

  function addNpcBond(npcId, delta) {
    if (!npcId) return 0;
    state.npcBond = state.npcBond || {};
    const prev = state.npcBond[npcId] || 0;
    const next = Math.min(3, prev + (delta || 1));
    state.npcBond[npcId] = next;
    if (typeof storage.setNpcBond === 'function') {
      storage.setNpcBond(npcId, next);
    }
    if (prev < 3 && next >= 3) {
      const npc = NPC_PROFILES[npcId];
      if (npc) {
        showBanner('💗 与' + npc.name + '默契满级！' + (npc.bondPassive || ''), '#db2777', 3.4);
      }
      if (npcId === 'npc_colleague') {
        state.colleagueCoverCooldown = Math.min(state.colleagueCoverCooldown, state.colleagueCoverMaxCooldown * 0.5);
      }
    }
    return next;
  }

  function openNpcChat(forceFree, overrideNpcId) {
    if (state.phase !== 'PLAYING') return false;
    const lv = LEVELS[state.levelIdx];
    if (!overrideNpcId && state.zone < 1) return false;
    if (!forceFree && state.npcChatCooldown > 0 && !(state.lunchBreakLeft > 0)) {
      addTip('同事正在忙，请等 ' + Math.ceil(state.npcChatCooldown) + ' 秒后再聊', '#94a3b8', 0.25);
      return false;
    }
    const npcId = overrideNpcId || (lv.zoneNpcs && lv.zoneNpcs[state.zone]) || 'npc_colleague';
    const npc = NPC_PROFILES[npcId] || NPC_PROFILES.npc_colleague;
    const pool = NPC_CHAT_POOL_BY_ID[npcId] || NPC_CHAT_POOL[npc.chatGroup] || NPC_CHAT_POOL.buddy;

    state.npcChatUsed = state.npcChatUsed || {};
    let used = state.npcChatUsed[npcId] || [];
    if (used.length >= pool.length) used = [];
    const avail = [];
    for (let i = 0; i < pool.length; i++) {
      if (used.indexOf(i) === -1) avail.push(i);
    }
    const pickIdx = avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)] : 0;
    used.push(pickIdx);
    state.npcChatUsed[npcId] = used;
    const dialogue = pool[pickIdx];

    state.activeNpcChat = {
      npcId: npcId,
      npc: npc,
      dialogue: dialogue,
      bondLv: (state.npcBond && state.npcBond[npcId]) || 0
    };
    state.popupLockTimer = CONFIG.npcChatLockSec || 0.6;
    state.modalGuardRemain = state.popupLockTimer;
    state.playerSpeech = null;
    state.npcSpeech = null;
    state.rawPressing = false;
    syncSlacking();
    if (audio) audio.play('bubble', { volume: 0.55 });
    playRoleVoice(getNpcVoiceName(npcId), 'npc', 4.0);
    state.phase = 'NPC_CHAT';
    return true;
  }

  function skipTutorialToLevel2() {
    if (state.phase !== 'PLAYING' || !state.canSkipTutorial) return false;
    if (typeof storage.addWalletCoins === 'function') {
      storage.addWalletCoins(200);
    }
    storage.recordLevel(1, 1, true);
    if (audio) audio.play('win', { volume: 0.8 });
    startLevel(1);
    showBanner('🎉 已掌握核心操作，直接进入第2关四区大乱斗！(+¥200)', '#10b981', 3.8);
    return true;
  }

  function chooseNpcChatOption(idx) {
    if (state.phase !== 'NPC_CHAT' || state.popupLockTimer > 0 || !state.activeNpcChat) return false;
    const opt = state.activeNpcChat.dialogue && state.activeNpcChat.dialogue.options[idx];
    if (!opt) return false;

    if (opt.cost > 0 && state.salary < opt.cost) {
      addTip('当前摸鱼工资不足 ¥' + opt.cost + '，换个免费选项吧！', '#fbbf24', 0.25, { lane: 'right' });
      return false;
    }
    if (opt.cost > 0 && state.salary >= opt.cost) {
      state.salary -= opt.cost;
    }

    const fx = opt.fx || {};
    const cashGain = (fx.salary || 0) + (fx.cash || 0);
    if (cashGain) addRunSalary(cashGain);
    if (fx.pocket) state.pocketCash += fx.pocket;
    if (fx.banwei) state.banwei = clamp(state.banwei + fx.banwei, 0, 100);
    if (fx.suspicion) state.suspicion = clamp(state.suspicion + fx.suspicion, 0, 100);
    if (fx.ult) addUltEnergy(fx.ult);
    if (fx.shield) state.openingShieldCharges += fx.shield;
    if (fx.resetCover) {
      state.colleagueCoverReady = true;
      state.colleagueCoverCooldown = 0;
    }
    if (fx.warnExtendSec) state.warnExtendLeft = Math.max(state.warnExtendLeft, fx.warnExtendSec);
    if (fx.predict) {
      state.predictCharges = Math.max(state.predictCharges, fx.predict);
      state.pantryIntelLeft = Math.max(state.pantryIntelLeft, 14.0);
    }
    if (fx.speedBoostSec) {
      state.chatSpeedBoostLeft = Math.max(state.chatSpeedBoostLeft, fx.speedBoostSec);
      state.chatSpeedBoostMult = fx.speedBoostMult || 1.15;
    }
    if (fx.bossSlowSec) state.bossSlowLeft = Math.max(state.bossSlowLeft, fx.bossSlowSec);
    if (fx.clutchDoubleSec) state.clutchDoubleLeft = Math.max(state.clutchDoubleLeft, fx.clutchDoubleSec);
    if (fx.legalCoverSec) state.legalCoverLeft = Math.max(state.legalCoverLeft, fx.legalCoverSec);
    if (fx.delayBossSec && state.bossState === 'BACK') state.bossTimer += fx.delayBossSec;
    if (fx.stunBossSec) state.bossStunLeft = Math.max(state.bossStunLeft, fx.stunBossSec);
    if (fx.healHeart || fx.heal) {
      if (state.caughtCount > 0) {
        state.caughtCount -= 1;
        addTip('❤️ 恢复 1 颗心！', '#4dff9e', 0.30, { lane: 'left' });
      } else if (fx.fullHeartCash) {
        addRunSalary(fx.fullHeartCash);
        addTip('💰 满心折现 +¥' + fx.fullHeartCash, '#fde047', 0.30, { lane: 'left' });
      }
    }
    if (fx.restBoostSec) {
      state.restBoost25xLeft = Math.max(state.restBoost25xLeft, fx.restBoostSec);
      state.restBoostMult = fx.restBoostMult || 1.4;
    }
    if (fx.bankHalfPocket && state.pocketCash >= 2) {
      const half = Math.floor(state.pocketCash * 0.5);
      state.pocketCash -= half;
      addRunSalary(half);
      addTip('💼 暂存袋安全落袋 +¥' + half, '#4dff9e', 0.30, { lane: 'right' });
    }
    if (cashGain || fx.pocket || fx.fullHeartCash) {
      if (audio) audio.play('coin', { volume: 0.7 });
    }

    const npcId = state.activeNpcChat.npcId || (state.activeNpcChat.npc && state.activeNpcChat.npc.id);
    state.npcChatCount = (state.npcChatCount || 0) + 1;
    if (typeof storage.incrementTotalNpcChats === 'function') {
      const totChats = storage.incrementTotalNpcChats();
      if (totChats >= 10) tryUnlockCodex('social_star');
    }
    addNpcBond(npcId, 1);
    setNpcSpeech(opt.npcReply, 2.4);
    let pReply = opt.playerReply;
    if (npcId === 'npc_colleague' && Math.random() < 0.35) pReply = PLAYER_SPEECH.afterColleagueChat;
    else if (npcId === 'npc_rest_cat' && Math.random() < 0.35) pReply = PLAYER_SPEECH.afterCatChat;
    setPlayerSpeech(pReply, 2.2);

    state.npcChatCooldown = state.lunchBreakLeft > 0 ? 0 : (CONFIG.npcChatCooldown || 5.5);
    state.activeNpcChat = null;
    state.phase = 'PLAYING';
    vibrate('light');
    return true;
  }

  function chooseLunchChoice(idx) {
    if (state.phase !== 'LUNCH_CHOICE' || state.popupLockTimer > 0) return false;
    const lv = LEVELS[state.levelIdx];
    state.lunchBreakTotal = CONFIG.lunchBreakSec || 6.5;
    state.lunchBreakLeft = state.lunchBreakTotal;
    state.lunchMode = idx === 0 ? 'eat' : (idx === 1 ? 'tea' : 'nap');
    state.lunchEggTimer = 0.6;
    state.bossZone = -1;
    state.bossState = 'BACK';
    state.bossWarnProgress = 0;
    state.bossShadowProximity = 0;
    state.vignetteAlpha = 0;
    state.npcChatCooldown = 0;
    state.activeEvent = null;
    state.reverseBufferLeft = 0;
    state.reverseLeft = 0;
    state.reverseGraceLeft = 0;
    state.eventSalaryMult = 1.0;
    syncSlacking();
    state.phase = 'PLAYING';
    if (audio) audio.play('lunchBell', { volume: 0.85 });
    playRoleVoice('voice_player_lunch', 'player', 1.0);

    if (idx === 0) {
      state.banwei = 0;
      if (state.caughtCount > 0) {
        state.caughtCount -= 1;
        addTip('🍗 鸡腿回血！恢复 1 颗心 + 班味清零', '#4dff9e', 0.34, { lane: 'left' });
      } else {
        addRunSalary(20);
        addTip('🍗 满心加餐补贴 +¥20 + 班味清零', '#fde047', 0.34, { lane: 'left' });
      }
      state.lunchAfternoonBonus = CONFIG.lunchAfternoonBonus || 0.12;
      tryUnlockCodex('lunch_leg');
      showBanner('🍱 午休干饭模式开启！零抓包自由活动（下午收益+12%）！', '#d97706', 3.4);
      setPlayerSpeech(PLAYER_SPEECH.lunchStart, 2.4);
    } else if (idx === 1) {
      const partnerId = (lv.zoneNpcs && lv.zoneNpcs[1]) || 'npc_colleague';
      addNpcBond(partnerId, 1);
      state.openingShieldCharges += 1;
      state.npcChatCooldown = 0;
      if (state.zonesUnlocked && state.zone !== 1) {
        state.zone = 1;
        state.visitedZones[1] = true;
      }
      showBanner('🧋 约同事拼奶茶！默契+1 & 获挡枪盾！', '#db2777', 3.2);
      openNpcChat(true, partnerId);
    } else {
      state.ultEnergy = 100;
      state.ultReadyNotified = true;
      addRunSalary(25);
      showBanner('😴 撸猫午睡充能！大招 100% + 午休补贴 +¥25！', '#0284c7', 3.4);
      setPlayerSpeech(PLAYER_SPEECH.lunchStart, 2.4);
    }
    if (audio) audio.play('coin', { playbackRate: 1.2, volume: 0.75 });
    vibrate('medium');
    saveCheckpointNow(false);
    return true;
  }

  function chooseLunchAllInAd() {
    if (state.phase !== 'LUNCH_CHOICE' || state.popupLockTimer > 0) return Promise.resolve({ ok: false });
    function applyLunchAll() {
      const lv = LEVELS[state.levelIdx];
      state.lunchBreakTotal = CONFIG.lunchBreakSec || 6.5;
      state.lunchBreakLeft = state.lunchBreakTotal;
      state.lunchMode = 'eat';
      state.lunchEggTimer = 0.6;
      state.bossZone = -1;
      state.bossState = 'BACK';
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      state.vignetteAlpha = 0;
      state.npcChatCooldown = 0;
      state.activeEvent = null;
      state.reverseBufferLeft = 0;
      state.reverseLeft = 0;
      state.reverseGraceLeft = 0;
      state.eventSalaryMult = 1.0;
      syncSlacking();
      state.phase = 'PLAYING';

      state.banwei = 0;
      if (state.caughtCount > 0) state.caughtCount -= 1;
      else addRunSalary(20);
      saveCheckpointNow(false);
      state.lunchAfternoonBonus = CONFIG.lunchAfternoonBonus || 0.12;
      const partnerId = (lv.zoneNpcs && lv.zoneNpcs[1]) || 'npc_colleague';
      addNpcBond(partnerId, 1);
      state.openingShieldCharges += 1;
      state.ultEnergy = 100;
      state.ultReadyNotified = true;
      addRunSalary(25);
      tryUnlockCodex('lunch_leg');
      if (audio) {
        audio.play('adRewardFanfare', { volume: 0.9 });
        audio.play('lunchBell', { volume: 0.85 });
      }
      playRoleVoice('voice_lunch_all_in', 'player', 0.5, { force: true });
      triggerRewardBurst();
      showBanner('👑 午休我全都要！回心+挡枪盾+满大招+¥25！', '#d97706', 3.8);
      setPlayerSpeech(PLAYER_SPEECH.lunchStart, 2.4);
      vibrate('medium');
    }
    if (!ad || typeof ad.showLunchAllAd !== 'function') {
      applyLunchAll();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showLunchAllAd({
      title: '三样午休我全都要（回心+盾+满大招+¥25）',
      onReward: applyLunchAll,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function startOffworkAnim() {
    if (state.phase === 'OFFWORK_ANIM' || state.phase === 'RESULT') return;
    const lv = LEVELS[state.levelIdx];
    const bossProf = BOSS_PROFILES[lv.bossKey] || { name: lv.bossName, offworkQuote: '等下！周报还没对齐呢！' };
    state.rawPressing = false;
    // 清空所有局内残留飘字、横幅与气泡，保证下班演出干净利落
    state.walkMove = null;
    state.floatTips = [];
    state.bannerText = '';
    state.bannerLeft = 0;
    state.bossSpeech = null;
    state.playerSpeech = null;
    state.npcSpeech = null;
    state.centerCue = null;
    state.activeEvent = null;
    state.vignetteAlpha = 0;
    syncSlacking();
    state.phase = 'OFFWORK_ANIM';
    if (audio) audio.play('win', { volume: 0.9 });
    playRoleVoice('voice_player_offwork', 'player', 1.0);

    const colors = ['#facc15', '#4dff9e', '#38bdf8', '#fb7185', '#c084fc', '#fb923c'];
    const confetti = [];
    for (let i = 0; i < 32; i++) {
      confetti.push({
        x: Math.random(),
        y: -0.05 - Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 0.22,
        vy: 0.35 + Math.random() * 0.35,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2
      });
    }
    state.offworkAnim = {
      elapsed: 0,
      total: CONFIG.offworkAnimSec || 2.6,
      skipLock: CONFIG.offworkSkipLockSec || 0.8,
      bossName: bossProf.name,
      bossQuote: bossProf.offworkQuote,
      confetti: confetti
    };
  }

  function skipOffworkAnim() {
    if (state.phase !== 'OFFWORK_ANIM' || !state.offworkAnim) return false;
    if (state.offworkAnim.elapsed < (state.offworkAnim.skipLock || 0.8)) return false;
    state.offworkAnim = null;
    finishRun(true);
    return true;
  }

  function dismissCatchFreeze() {
    if (state.phase !== 'CATCH_FREEZE' || !state.catchFreeze) return false;
    if (state.catchFreeze.elapsedSec < (state.catchFreeze.lockSec || 0.6)) return false;
    state.catchFreeze.remainSec = 0;
    return true;
  }

  function toggleMute() {
    if (!audio) return false;
    state.muted = audio.toggleMute();
    return state.muted;
  }

  function watchDoubleSalaryAd() {
    if (state.phase !== 'RESULT' || state.doubleSalaryUsed) return Promise.resolve({ ok: false });
    function applyDouble() {
      state.doubleSalaryUsed = true;
      const lv = LEVELS[state.levelIdx];
      const starTargets = lv.starTargets || [Math.round(lv.target * 0.7), lv.target, Math.round(lv.target * 1.3)];
      const curSal = Math.floor(state.salary);
      const isCloseFail = !state.won && state.failedByStarGate && (starTargets[0] - curSal <= Math.ceil(starTargets[0] * 0.15));
      const isCaughtFail = !state.won && !state.failedByStarGate;
      const canUpgradePass = state.won || isCloseFail;

      let nextSal = curSal * 2;
      if (isCloseFail) {
        nextSal = Math.max(starTargets[0], curSal * 2);
      }
      const bonus = Math.max(0, nextSal - curSal);
      state.salary = nextSal;
      state.lastRunCoinsEarned = Math.floor(state.salary);

      if (canUpgradePass) {
        let newStars = 0;
        if (state.salary >= starTargets[2]) newStars = 3;
        else if (state.salary >= starTargets[1]) newStars = 2;
        else if (state.salary >= starTargets[0]) newStars = 1;
        if (newStars >= 1) {
          state.won = true;
          state.failedByStarGate = false;
          state.targetMet = state.salary >= starTargets[1];
        }
        state.stars = Math.max(state.stars || 0, newStars);
        if (state.won && !state.endlessMode) {
          storage.recordLevel(lv.id, state.stars, true);
        }
      }

      if (typeof storage.recordSalary === 'function') {
        storage.recordSalary(bonus, state.titleInfo ? state.titleInfo.title : '带薪摸鱼王');
      }
      if (typeof storage.updateDailyProgress === 'function') {
        storage.updateDailyProgress({ salaryDelta: bonus });
      }
      storage.saveScore(state.playerName, state.salary, state.titleInfo ? state.titleInfo.title : '摸鱼达人');
      state.scoreSaved = true;
      syncTasksFromStorage();
      if (audio) audio.play('adRewardFanfare', { volume: 0.9 });
      playRoleVoice('voice_ad_double_cheer', 'player', 0.5, { force: true });
      triggerRewardBurst();
      addTip(
        isCaughtFail
          ? ('💰 已保住并双倍入账 ¥' + Math.floor(state.salary) + ' 金币（未过关不升星）')
          : (isCloseFail ? ('🎉 补齐过关成功！¥' + Math.floor(state.salary)) : ('💰 工资翻倍成功！¥' + Math.floor(state.salary))),
        '#ffd166',
        0.30,
        { lane: 'center' }
      );
      vibrate('medium');
    }

    if (!ad || typeof ad.showDoubleSalaryAd !== 'function') {
      applyDouble();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showDoubleSalaryAd({
      title: '看激励视频本局工资翻倍 / 补齐过关',
      onReward: applyDouble,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function requestOpeningBuffAd(buffId) {
    const valid = OPENING_BUFFS.some(function (b) { return b.id === buffId; });
    if (!valid) return Promise.resolve({ ok: false });
    function applyBuff() {
      state.pendingOpeningBuff = buffId;
      const b = OPENING_BUFFS.find(function (x) { return x.id === buffId; });
      if (audio) audio.play('adRewardFanfare', { volume: 0.85 });
      addTip('已装配开局增益：' + (b ? b.name : buffId), '#4dff9e');
      if (state.phase === 'PRE_RUN_BUFF') {
        startLevel(state.levelIdx);
      }
    }
    if (!ad || typeof ad.showOpeningBuffAd !== 'function') {
      applyBuff();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showOpeningBuffAd(buffId, {
      title: '看激励视频领开局增益',
      onReward: applyBuff,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function clearOpeningBuff() {
    state.pendingOpeningBuff = null;
  }

  function toggleWardrobePose() {
    state.wardrobePreviewPose = state.wardrobePreviewPose === 'work' ? 'slack' : 'work';
    if (audio) audio.play('bubble', { volume: 0.7 });
    return true;
  }

  function requestSkinTrialAd(skinId) {
    const skin = SKINS.find(function (s) { return s.id === skinId && !s.isDefault; });
    if (!skin) return Promise.resolve({ ok: false });
    function applyTrial() {
      if (typeof storage.grantSkinTrial === 'function') {
        storage.grantSkinTrial(skinId);
      }
      state.activeSkinId = skinId;
      state.justActivatedTrialSkin = skin;
      if (audio) audio.play('skinEquip', { volume: 0.9 });
      if (skin.voiceKey) playRoleVoice(skin.voiceKey, 'player', 0.5, { force: true });
      triggerRewardBurst();
      addTip('✅ ' + skin.ico + skin.name + '试用已激活（已穿戴生效）', '#4dff9e', 0.30, { lane: 'center' });
    }
    if (!ad || typeof ad.showSkinTrialAd !== 'function') {
      applyTrial();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showSkinTrialAd(skinId, {
      title: '看激励视频试用限定皮肤 1 局',
      onReward: applyTrial,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function equipSkin(skinId) {
    if (typeof storage.equipSkin === 'function' && storage.equipSkin(skinId)) {
      state.activeSkinId = skinId;
      const skin = SKINS.find(function (s) { return s.id === skinId; });
      if (audio) audio.play('skinEquip', { volume: 0.9 });
      if (skin && skin.voiceKey) playRoleVoice(skin.voiceKey, 'player', 0.5, { force: true });
      triggerRewardBurst();
      if (skin) addTip('✨ 已换装：' + skin.ico + ' ' + skin.name, '#fde047', 0.30, { lane: 'center' });
      return true;
    }
    return false;
  }

  function selectTitle(titleId) {
    if (typeof storage.setSelectedTitle === 'function') {
      return storage.setSelectedTitle(titleId);
    }
    return false;
  }

  function tapVersionForDebug() {
    const now = Date.now();
    if (now - state.lastVersionTapAt > 2500) {
      state.versionTapCount = 0;
    }
    state.lastVersionTapAt = now;
    state.versionTapCount += 1;
    if (state.versionTapCount >= (FEATURE_FLAGS.DEBUG_VERSION_TAPS || 5)) {
      state.versionTapCount = 0;
      state.returnPhase = state.phase;
      state.phase = 'DEBUG_STATS';
      return true;
    }
    return false;
  }

  function saveResultToLeaderboard(customName) {
    const finalName = storage.saveScore(
      customName || state.playerName,
      state.salary,
      state.titleInfo ? state.titleInfo.title : '摸鱼达人'
    );
    state.playerName = finalName;
    state.scoreSaved = true;
    addTip('🏆 ' + finalName + ' 已保存上榜！', '#ffd166');
    return finalName;
  }

  function cycleQuickName() {
    state.quickNameIdx = (state.quickNameIdx + 1) % QUICK_NAMES.length;
    state.playerName = QUICK_NAMES[state.quickNameIdx];
    storage.setName(state.playerName);
    return state.playerName;
  }

  function selectLevelDelta(delta) {
    const unlockedMax = clamp((storage.get().unlockedLevel || 1) - 1, 0, LEVELS.length - 1);
    if (unlockedMax === 0) {
      addTip('通关第 1 关即可解锁更多关卡！', '#60a5fa', 0.42, { lane: 'center' });
      return false;
    }
    let next = state.levelIdx + delta;
    if (next > unlockedMax) next = 0;
    if (next < 0) next = unlockedMax;
    state.levelIdx = next;
    if (typeof storage.setLastLevelIdx === 'function') {
      storage.setLastLevelIdx(next);
    }
    return true;
  }

  function refreshNamePresets() {
    const pool = QUICK_NAMES.slice();
    const out = [];
    while (out.length < 3 && pool.length > 0) {
      out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    state.namePresets = out;
    return out;
  }

  function pickPresetName(name) {
    if (!name) return false;
    state.nameDraft = String(name).slice(0, 6);
    state.nameErrorTip = '';
    return true;
  }

  function tapKeyMash() {
    if (state.phase !== 'PLAYING' || state.bossZone !== state.zone || state.bossState !== 'STARE' || state.isSlacking) {
      return false;
    }
    state.keyMashCount = (state.keyMashCount || 0) + 1;
    state.suspicion = Math.max(0, state.suspicion - (CONFIG.keyMashSuspDrop || 6));
    state.switchAnimTimer = 0.08;
    if (audio) audio.play('keyMash', { volume: 0.85 });
    vibrate('light');
    if (state.keyMashCount >= (CONFIG.keyMashTarget || 8) && !state.keyMashAwarded) {
      state.keyMashAwarded = true;
      const bonus = CONFIG.keyMashRewardCash || 30;
      const bwDrop = CONFIG.keyMashBanweiDrop || 15;
      state.salary += bonus;
      state.banwei = Math.max(0, state.banwei - bwDrop);
      addUltEnergy(15);
      if (audio) audio.play('coin', { playbackRate: 1.25, volume: 0.8 });
      addTip('⌨️ 劳模表彰！+¥' + bonus + ' & 班味 -' + bwDrop + '%', '#4dff9e', 0.34, { lane: 'left' });
      tryUnlockCodex('key_mash_king');
    }
    return true;
  }

  function setDailyTab(tab) {
    state.dailyTab = tab || 'tasks';
    return true;
  }

  function setWardrobeTab(tab) {
    state.wardrobeTab = tab || 'skins';
    return true;
  }

  function claimDailyCheckin() {
    if (typeof storage.claimCheckin !== 'function') return { ok: false };
    const res = storage.claimCheckin();
    if (res && res.ok) {
      if (audio) audio.play('checkinReward', { volume: 0.9 });
      triggerRewardBurst();
      vibrate('medium');
      addTip('🎁 签到成功：' + res.reward.label, '#fde047', 0.28);
    }
    return res;
  }

  function claimDailyCheckinDoubleAd() {
    if (typeof storage.canUseDailyAd === 'function' && !storage.canUseDailyAd('checkinDouble')) {
      addTip('今日签到双倍已使用过啦', '#94a3b8', 0.30);
      return Promise.resolve({ ok: false });
    }
    const cs = typeof storage.getCheckinState === 'function' ? storage.getCheckinState() : null;
    if (!cs || !cs.canClaim) return Promise.resolve({ ok: false });
    function applyDoubleCheckin() {
      const res = storage.claimCheckin();
      if (res && res.ok) {
        if (typeof storage.markDailyAdUsed === 'function') storage.markDailyAdUsed('checkinDouble');
        if (res.reward && res.reward.type === 'coins' && typeof storage.addWalletCoins === 'function') {
          storage.addWalletCoins(res.reward.amount || 0);
        } else if (typeof storage.addWalletCoins === 'function') {
          storage.addWalletCoins(200);
        }
        if (audio) audio.play('adRewardFanfare', { volume: 0.9 });
        triggerRewardBurst();
        addTip('🎁 双倍签到福利已入账！', '#fde047', 0.28);
      }
    }
    if (!ad || typeof ad.showCheckinDoubleAd !== 'function') {
      applyDoubleCheckin();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showCheckinDoubleAd({
      title: '看视频双倍领取今日签到福利',
      onReward: applyDoubleCheckin,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function retryChallengeAd() {
    if (typeof storage.canUseDailyAd === 'function' && !storage.canUseDailyAd('challengeAd')) {
      addTip('今日挑战激励次数已用完', '#94a3b8', 0.30);
      return Promise.resolve({ ok: false });
    }
    function applyRetry() {
      if (typeof storage.markDailyAdUsed === 'function') storage.markDailyAdUsed('challengeAd');
      startDailyChallenge();
      if (audio) audio.play('adRewardFanfare', { volume: 0.85 });
    }
    if (!ad || typeof ad.showChallengeAd !== 'function') {
      applyRetry();
      return Promise.resolve({ ok: true, rewarded: true });
    }
    return ad.showChallengeAd({
      title: '看视频再战今日摸鱼挑战',
      onReward: applyRetry,
      onFail: function (res) {
        addTip((res && res.friendlyMsg) || '老板把网线拔了，稍后再试', '#fca5a5', 0.34, { lane: 'center' });
      }
    });
  }

  function startDailyChallenge() {
    if (typeof storage.getTodayChallenge !== 'function') return false;
    const info = storage.getTodayChallenge();
    const ch = info && info.challenge;
    if (!ch) return false;
    startLevel(ch.levelIdx || 1);
    state.dailyChallengeActive = ch;
    if (ch.oneHeartOnly) {
      state.caughtCount = Math.max(0, (CONFIG.maxCaughtStrikes || 3) - 1);
    }
    if (ch.lunchSecOverride) {
      state.lunchBreakTotal = ch.lunchSecOverride;
    }
    if (ch.goldRushInterval) {
      state.goldRushTimer = ch.goldRushInterval;
    }
    showBanner('🔥 今日挑战「' + ch.title + '」：' + ch.desc, '#d97706', 4.2);
    return true;
  }

  function openNameModal(returnPhase) {
    state.nameDraft = state.playerName || pickFrom(QUICK_NAMES);
    refreshNamePresets();
    state.nameErrorTip = '';
    state.nameModalReturnPhase = returnPhase || state.phase;
    state.phase = 'NAME_MODAL';
  }

  function rollRandomName() {
    const pool = QUICK_NAMES.filter(function (n) { return n !== state.nameDraft; });
    state.nameDraft = pickFrom(pool.length > 0 ? pool : QUICK_NAMES);
    refreshNamePresets();
    state.nameErrorTip = '';
    return state.nameDraft;
  }

  function setNameDraft(raw) {
    if (typeof storage.sanitizeNickname === 'function') {
      const res = storage.sanitizeNickname(raw, state.nameDraft || '工位战神');
      state.nameDraft = res.name;
      state.nameErrorTip = res.ok ? '' : (res.reason === 'sensitive' ? '包含敏感词，已自动过滤' : '请输入1~6字花名');
    } else {
      state.nameDraft = String(raw || '').trim().slice(0, 6) || '工位战神';
      state.nameErrorTip = '';
    }
    return state.nameDraft;
  }

  function confirmNameModal() {
    const finalName = storage.setName(state.nameDraft, true);
    state.playerName = finalName;
    if (state.nameModalReturnPhase === 'RESULT' && state.titleInfo) {
      storage.saveScore(finalName, state.salary, state.titleInfo.title);
      state.scoreSaved = true;
    }
    state.phase = state.nameModalReturnPhase || 'MENU';
    addTip('🏷️ 已改名为：' + finalName, '#4dff9e', 0.40, { lane: 'center' });
    return finalName;
  }

  function closeNameModal() {
    state.phase = state.nameModalReturnPhase || 'MENU';
  }

  function shareCurrentRun(imageUrl) {
    const who = state.playerName || '打工人';
    const title = state.titleInfo
      ? who + ' 在《' + GAME_META.title + '》斩获 ¥' + Math.floor(state.salary) + '【' + state.titleInfo.title + '】，不服来战！'
      : who + ' 邀请你挑战《' + GAME_META.title + '》，按住摸鱼、松手装忙，不服来战！';
    if (typeof storage.trackEvent === 'function') {
      storage.trackEvent('share_click', { hasPoster: !!imageUrl, salary: Math.floor(state.salary) });
    }
    try {
      if (wxApi && typeof wxApi.shareAppMessage === 'function') {
        const shareObj = { title: title };
        if (imageUrl) shareObj.imageUrl = imageUrl;
        wxApi.shareAppMessage(shareObj);
      }
    } catch (e) {}
    return title;
  }

  function updateTutorial(dt, bossHere) {
    if (!state.tutorialActive) return;
    state.tutorialRemain = Math.max(0, state.tutorialRemain - dt);
    if (state.tutorialRemain <= 0) {
      state.tutorialActive = false;
      state.tutorialPrompt = '';
      state.tutorialAction = '';
      return;
    }
    if (bossHere && (state.bossState === 'WARN' || state.bossState === 'STARE')) {
      state.tutorialAction = 'RELEASE';
      state.tutorialPrompt = '老板来了！立刻【松手】切 Excel 装忙！';
    } else if (!state.isSlacking) {
      state.tutorialAction = 'HOLD';
      state.tutorialPrompt = '老板背对着呢！快【按住屏幕】摸鱼赚钱！';
    } else {
      state.tutorialAction = 'HOLDING';
      state.tutorialPrompt = '继续按住！连摸满 8 秒收益翻倍！';
    }
  }

  function updatePlaying(dt) {
    const lv = LEVELS[state.levelIdx];
    const mech = getActiveMechanic();

    if (state.reverseGraceLeft > 0) {
      state.reverseGraceLeft = Math.max(0, state.reverseGraceLeft - dt);
    }

    // 12:00-14:00 午休干饭自由期：主时钟暂停推进，老板离场，高频掉彩蛋（同屏 <= 2 且去重）
    if (state.lunchBreakLeft > 0) {
      state.lunchBreakLeft = Math.max(0, state.lunchBreakLeft - dt);
      state.bossZone = -1;
      state.npcChatCooldown = 0;
      state.bossPredictionText = '';
      state.clockText = computeClockText(state.elapsed, lv.duration, lv, state.lunchBreakLeft, state.lunchBreakTotal, state.phase, state.milestonesDone && state.milestonesDone.m1200);
      state.lunchEggTimer -= dt;
      if (state.lunchEggTimer <= 0) {
        state.lunchEggTimer = randRange(1.4, 2.0);
        state.sceneEggs = state.sceneEggs || [];
        if (state.sceneEggs.length < 2) {
          const existingKinds = {};
          state.sceneEggs.forEach(function (e) { existingKinds[e.kind] = true; });
          const lunchCandidates = [
            { kind: 'lunch_leg', ico: '🍗', label: '午休加鸡腿 +¥25', color: '#f59e0b' },
            { kind: 'lunch_tea', ico: '🧋', label: '免费冰奶茶 +¥20', color: '#ec4899' },
            { kind: 'lunch_packet', ico: '🧧', label: '午休饭补 +¥30', color: '#dc2626' }
          ].filter(function (c) { return !existingKinds[c.kind]; });
          if (lunchCandidates.length > 0) {
            const pick = lunchCandidates[Math.floor(Math.random() * lunchCandidates.length)];
            spawnSceneEgg(pick.kind, pick.ico, pick.label, pick.color, 4.5, false);
          }
        }
      }
      if (state.lunchBreakLeft <= 0) {
        state.lunchMode = null;
        const curBossKey = state.endlessMode ? (state.endlessBossKey || lv.bossKey) : lv.bossKey;
        const bossProf = BOSS_PROFILES[curBossKey] || BOSS_PROFILES.laowu;
        state.bossZone = state.zone;
        state.bossState = 'BACK';
        state.bossTimer = 2.6;
        state.bossAwayRounds = 0;
        state.bossNextZone = pickNextBossZone(state.bossZone);
        showBanner('⏰ 14:00 午休结束！' + bossProf.name + '喝完咖啡杀回来了！', '#dc2626', 3.4);
        setBossSpeech(bossProf.lunchReturnQuote || '两点了！回来查进度了！', 2.4);
        setPlayerSpeech(PLAYER_SPEECH.lunchEnd, 2.2);
      }
    } else {
      state.elapsed += dt;
    }

    const progress = state.endlessMode
      ? ((state.elapsed % 45) / 45)
      : clamp(state.elapsed / lv.duration, 0, 1);
    state.clockText = computeClockText(state.elapsed, lv.duration, lv, state.lunchBreakLeft, state.lunchBreakTotal, state.phase, state.milestonesDone && state.milestonesDone.m1200);

    if (state.endlessMode) {
      state.workProgress = clamp((1 - state.endlessWaveTimer / 25) * 100, 0, 100);
      state.endlessWaveTimer -= dt;
      if (state.endlessWaveTimer <= 0) {
        state.endlessWave += 1;
        state.endlessWaveTimer = 25;
        state.endlessMult = Math.min(3.0, 1.5 + (state.endlessWave - 1) * 0.5);
        const pool = ENDLESS_SCENES.filter(function (x) { return x.bgKey !== state.endlessBgKey; });
        const nextScene = pickFrom(pool.length > 0 ? pool : ENDLESS_SCENES);
        state.endlessBgKey = nextScene.bgKey;
        state.endlessMechanic = nextScene.mechanic;
        state.endlessSceneName = nextScene.name;
        state.endlessBossKey = nextScene.bossKey;
        state.salary += 80;
        showBanner('🔥 第 ' + state.endlessWave + ' 波「' + nextScene.name + '」×' + state.endlessMult.toFixed(1) + ' (+¥80)', '#f59e0b', 3.4);
        setPlayerSpeech(PLAYER_SPEECH.sceneEnter[nextScene.bgKey] || '换场景继续摸鱼！', 2.0);
      }
    } else {
      state.workProgress = clamp(progress * 100 + (state.isSlacking ? 0 : 1.2), 0, 100);
      if (state.elapsed >= lv.duration) {
        startOffworkAnim();
        return;
      }
    }

    if (lv.isTutorial && !state.endlessMode) {
      state.canSkipTutorial = state.elapsed >= 5.0 && state.tutorialCyclesDone >= 1;
    } else {
      state.canSkipTutorial = false;
    }

    // 最后 10 秒：长腿工牌冲刺（可点击抓住拿彩蛋奖金）
    const remainSec = lv.duration - state.elapsed;
    state.badgeRunProgress = remainSec <= 10 ? clamp((10 - remainSec) / 10, 0, 1) : 0;
    if (remainSec <= 10 && !state.badgeCaught) {
      state.badgeActive = true;
      const bSpeed = 0.55 * (lv.badgeSpeedMult || 1.0);
      state.badgeX += state.badgeDir * bSpeed * dt;
      if (state.badgeX >= 0.86) { state.badgeX = 0.86; state.badgeDir = -1; }
      else if (state.badgeX <= 0.14) { state.badgeX = 0.14; state.badgeDir = 1; }
    } else {
      state.badgeActive = false;
    }

    // 第 2~6 关高频时间节点事件：10:30 八卦 / 12:00 午休三选一 / 15:00 下午茶 / 17:30 下班冲刺
    if (lv.id >= 2) {
      if (progress >= 0.15 && !state.milestonesDone.m1030) {
        state.milestonesDone.m1030 = true;
        state.predictCharges = Math.max(state.predictCharges, 2);
        state.pantryIntelLeft = Math.max(state.pantryIntelLeft, 10);
        state.salary += 30;
        showBanner('☕ 10:30 茶水间大八卦！+¥30 且看穿老板 2 次动向！', '#d97706', 3.4);
        addTip('☕ 10:30 吃瓜情报 +¥30', '#fde047', 0.34, { lane: 'right' });
      } else if (progress >= (CONFIG.lunchProgress || 0.333) && !state.milestonesDone.m1200) {
        state.milestonesDone.m1200 = true;
        state.lightRogueDone = true;
        state.rawPressing = false;
        syncSlacking();
        state.popupLockTimer = CONFIG.popupLockSec || 0.7;
        state.modalGuardRemain = state.popupLockTimer;
        const curBossKey = state.endlessMode ? (state.endlessBossKey || lv.bossKey) : lv.bossKey;
        const bossProf = BOSS_PROFILES[curBossKey] || BOSS_PROFILES.laowu;
        setBossSpeech(bossProf.lunchLeaveQuote || '12点了，去吃午饭！', 2.4);
        state.clockText = '12:00';
        state.phase = 'LUNCH_CHOICE';
        return;
      } else if (progress >= 0.58 && !state.milestonesDone.m1500) {
        state.milestonesDone.m1500 = true;
        state.afternoonTeaLeft = 8.0;
        state.banwei = Math.max(0, state.banwei - 20);
        state.salary += 25;
        showBanner('🧋 15:00 下午茶福利！8 秒摸鱼 ×1.5 & 班味 -20%！', '#0284c7', 3.6);
        addTip('🧋 下午茶续命 +¥25', '#7dd3fc', 0.34, { lane: 'right' });
      } else if (progress >= (CONFIG.finalSprintProgress || 0.82) && !state.milestonesDone.m1730) {
        state.milestonesDone.m1730 = true;
        state.finalSprintActive = true;
        showBanner('🔥 17:30 下班冲刺！收益 ×2，老板高频回头！', '#dc2626', 4.0);
        addTip('🔥 17:30 冲刺收益 ×2！', '#fde047', 0.32, { lane: 'left' });
      }
    } else if (!ENABLE_V4_LEGACY) {
      // 第 1 关 45 秒极速教学关不打断玩家节奏
      state.lightRogueDone = true;
    }

    if (ENABLE_V4_LEGACY) {
      if (!state.rogueMilestones[0] && progress >= 0.30) {
        state.rogueMilestones[0] = true;
        openRogueModal(0);
        return;
      }
      if (!state.rogueMilestones[1] && progress >= 0.65) {
        state.rogueMilestones[1] = true;
        openRogueModal(1);
        return;
      }
    }

    // 过半局：老板记忆反制（第 3 关起）
    if (lv.bossMemoryEnabled && !state.bossLearned && progress >= CONFIG.bossMemoryProgress) {
      state.bossLearned = true;
      let fav = 0;
      for (let i = 1; i < 4; i++) if (state.zoneTimes[i] > state.zoneTimes[fav]) fav = i;
      state.bossFavZone = fav;
      showBanner('🧠 老板记住你最爱去【' + getZoneName(lv, fav) + '】了，巡逻加倍！', '#be123c', 4.2);
    }

    // 计时器衰减
    if (state.catchCooldown > 0) state.catchCooldown = Math.max(0, state.catchCooldown - dt);
    if (state.cryingLeft > 0) state.cryingLeft = Math.max(0, state.cryingLeft - dt);
    if (state.evoFlash > 0) state.evoFlash = Math.max(0, state.evoFlash - dt);
    if (state.snitchAlertLeft > 0) state.snitchAlertLeft = Math.max(0, state.snitchAlertLeft - dt);
    if (state.pantryIntelLeft > 0) state.pantryIntelLeft = Math.max(0, state.pantryIntelLeft - dt);
    if (state.intelLeft > 0) state.intelLeft = Math.max(0, state.intelLeft - dt);
    if (state.americanoDoubleLeft > 0) state.americanoDoubleLeft = Math.max(0, state.americanoDoubleLeft - dt);
    if (state.colleagueCoverAnim > 0) state.colleagueCoverAnim = Math.max(0, state.colleagueCoverAnim - dt);
    if (state.npcChatCooldown > 0) state.npcChatCooldown = Math.max(0, state.npcChatCooldown - dt);
    if (state.warnExtendLeft > 0) state.warnExtendLeft = Math.max(0, state.warnExtendLeft - dt);
    if (state.restBoost25xLeft > 0) {
      state.restBoost25xLeft = Math.max(0, state.restBoost25xLeft - dt);
      if (state.restBoost25xLeft <= 0) state.restBoostMult = 1.25;
    }
    if (state.chatSpeedBoostLeft > 0) {
      state.chatSpeedBoostLeft = Math.max(0, state.chatSpeedBoostLeft - dt);
      if (state.chatSpeedBoostLeft <= 0) state.chatSpeedBoostMult = 1.0;
    }
    if (state.bossSlowLeft > 0) state.bossSlowLeft = Math.max(0, state.bossSlowLeft - dt);
    if (state.bossStunLeft > 0) state.bossStunLeft = Math.max(0, state.bossStunLeft - dt);
    if (state.clutchDoubleLeft > 0) state.clutchDoubleLeft = Math.max(0, state.clutchDoubleLeft - dt);
    if (state.emperorShowtimeLeft > 0) state.emperorShowtimeLeft = Math.max(0, state.emperorShowtimeLeft - dt);

    // 老板心情动态变化（轻松 / 认真 / 暴躁）
    state.bossMoodTimer -= dt;
    if (state.bossMoodTimer <= 0) {
      state.bossMoodTimer = randRange(13, 17);
      state.bossMood = state.bossNextMood || 'normal';
      const rMood = Math.random();
      if (state.suspicion >= 65) {
        state.bossNextMood = rMood < 0.60 ? 'angry' : (rMood < 0.85 ? 'normal' : 'relaxed');
      } else {
        state.bossNextMood = rMood < 0.30 ? 'relaxed' : (rMood < 0.72 ? 'normal' : 'angry');
      }
    }
    if (state.zone === 2 && state.isSlacking && state.bossMood === 'angry') {
      state.bossMood = 'relaxed';
      addTip('☕ 茶水间吃瓜顺手安抚了老板心情！', '#4dff9e', 0.34, { lane: 'right' });
    }
    if (state.bossTurnAnim > 0) state.bossTurnAnim = Math.max(0, state.bossTurnAnim - dt);
    if (state.afternoonTeaLeft > 0) state.afternoonTeaLeft = Math.max(0, state.afternoonTeaLeft - dt);
    if (state.clutchFlash > 0) state.clutchFlash = Math.max(0, state.clutchFlash - dt);
    if (state.ultActiveLeft > 0) {
      state.ultActiveLeft = Math.max(0, state.ultActiveLeft - dt);
      if (state.ultActiveLeft <= 0) {
        const endedUlt = state.ultActiveId;
        state.ultActiveId = null;
        if (endedUlt === 'delivery_lure') {
          state.bossZone = state.zone;
          state.bossState = 'BACK';
          state.bossTimer = 2.6;
          showBanner('👀 老板取完外卖回来了，注意警戒！', '#475569', 2.4);
        }
      }
    }
    if (state.centerCue) {
      state.centerCue.remain -= dt;
      if (state.centerCue.remain <= 0) state.centerCue = null;
    }

    // 茶水间每 12 秒冒出茶水间福利
    if (state.zone === 2) {
      if (state.pantryRedPacket && state.pantryRedPacket.active) {
        state.pantryRedPacket.remainSec -= dt;
        if (state.pantryRedPacket.remainSec <= 0) state.pantryRedPacket = null;
      } else {
        state.pantryRedPacketTimer -= dt;
        if (state.pantryRedPacketTimer <= 0) {
          state.pantryRedPacketTimer = CONFIG.pantryRedPacketInterval || 12.0;
          state.pantryRedPacket = {
            active: true,
            remainSec: CONFIG.pantryRedPacketLife || 6.5,
            totalSec: CONFIG.pantryRedPacketLife || 6.5,
            x: 0.72,
            y: 0.50
          };
        }
      }
    }

    if (state.legalCoverLeft > 0) state.legalCoverLeft = Math.max(0, state.legalCoverLeft - dt);
    if (state.fullBellyLeft > 0) state.fullBellyLeft = Math.max(0, state.fullBellyLeft - dt);
    if (state.sceneEggs && state.sceneEggs.length > 0) {
      for (let ei = state.sceneEggs.length - 1; ei >= 0; ei--) {
        const eg = state.sceneEggs[ei];
        eg.remain -= dt;
        eg.x = clamp(eg.x + (eg.vx || 0) * dt, 0.14, 0.86);
        if (eg.x <= 0.15 || eg.x >= 0.85) eg.vx = -(eg.vx || 0);
        if (eg.remain <= 0) state.sceneEggs.splice(ei, 1);
      }
    }

    // 全 4 区高频互动彩蛋（每 5.5~7.5s 必刷 1 个可点击彩蛋）
    if (!state.tutorialActive && state.lunchBreakLeft <= 0) {
      state.universalEggTimer -= dt;
      if (state.universalEggTimer <= 0) {
        const range = CONFIG.universalEggInterval || [5.5, 7.5];
        state.universalEggTimer = randRange(range[0], range[1]);
        if (state.zone >= 1 && Math.random() < 0.45) {
          if (state.zone === 1) spawnSceneEgg('colleague_coffee', '☕', '同事冰美式 +¥14', '#db2777', 5.8, false);
          else if (state.zone === 2) spawnSceneEgg('gossip_packet', '🧧', '茶水间福利 +¥14', '#d97706', 5.8, false);
          else spawnSceneEgg('cat_paw', '🐾', '橘猫幸运爪 +¥16暂存', '#0284c7', 5.8, false);
        } else {
          const uPool = [
            { kind: 'dept_redpacket', ico: '🧧', label: '部门福利 +¥16', color: '#dc2626' },
            { kind: 'iced_milktea', ico: '🧋', label: '突袭冰奶茶 清班味', color: '#0284c7' },
            { kind: 'koi_fish', ico: '🐟', label: '咸鱼锦鲤 大招+30%', color: '#d97706' },
            { kind: 'mystery_box', ico: '📦', label: '神秘快递盲盒', color: '#7c3aed' }
          ];
          const picked = uPool[Math.floor(Math.random() * uPool.length)];
          spawnSceneEgg(picked.kind, picked.ico, picked.label, picked.color, 5.8, false);
        }
      }
    }

    // V2 10 大场景专属机关驱动
    if (state.zone === 0 || state.endlessMode) {
      if (mech === 'print_jam') {
        state.eggSpawnTimer -= dt;
        if (state.eggSpawnTimer <= 0) {
          state.eggSpawnTimer = 14;
          spawnSceneEgg('print_jam', '🖨️', '点我假装修复印机 +¥40', '#10b981', 6.0, false);
        }
      } else if (mech === 'canteen_leg') {
        state.eggSpawnTimer -= dt;
        if (state.eggSpawnTimer <= 0) {
          state.eggSpawnTimer = 11;
          spawnSceneEgg('canteen_leg', '🍗', '抢大鸡腿！清班味×2.5', '#f59e0b', 5.5, false);
        }
      } else if (mech === 'elevator') {
        state.elevatorFloor += dt * 0.45;
        if (state.elevatorFloor > 18.5) state.elevatorFloor = 1;
        const fl = Math.floor(state.elevatorFloor);
        if ((fl === 6 || fl === 12 || fl === 18) && state.elevatorLastCheckFloor !== fl) {
          state.elevatorLastCheckFloor = fl;
          state.bossZone = state.zone;
          state.bossState = 'WARN';
          state.bossTimer = Math.max(0.75, lv.warnTime);
          showBanner('🔔 叮！' + fl + 'F 开门查岗！快松手！', '#dc2626', 2.8);
          if (audio) audio.play('warn', { volume: 0.9 });
        }
      } else if (mech === 'teambuilding_clap') {
        if (state.bossZone === state.zone && state.bossState === 'STARE' && !state.clapActive) {
          state.clapActive = true;
          state.clapCount = 0;
          state.clapLeft = lv.stareTime;
        }
        if (state.clapActive) {
          state.clapLeft -= dt;
          if (state.clapLeft <= 0 || state.bossState !== 'STARE') state.clapActive = false;
        }
      } else if (mech === 'train_tunnel') {
        if (state.tunnelDarkLeft > 0) {
          state.tunnelDarkLeft = Math.max(0, state.tunnelDarkLeft - dt);
          state.bossState = 'BACK';
          if (state.tunnelDarkLeft <= 0) {
            state.bossZone = state.zone;
            state.bossState = 'WARN';
            state.bossTimer = 0.75;
            showBanner('☀️ 出隧道大亮！老板马上转头！', '#dc2626', 2.4);
            if (audio) audio.play('warn', { volume: 0.9 });
          }
        } else {
          state.tunnelTimer -= dt;
          if (state.tunnelTimer <= 0) {
            state.tunnelTimer = 15;
            state.tunnelDarkLeft = 5.0;
            showBanner('🚇 高铁进隧道！5 秒黑屏无伤 ×3 狂摸！', '#2563eb', 4.0);
          }
        }
      } else if (mech === 'live_danmu') {
        state.danmuTimer -= dt;
        if (state.danmuTimer <= 0) {
          state.danmuTimer = 6.0;
          if (Math.random() < 0.22) {
            spawnSceneEgg('danmu_bad', '💀', '黑粉节奏弹幕别点', '#ef4444', 5.0, true);
          } else {
            spawnSceneEgg('danmu_good', '✨', '金色神评弹幕 +¥50', '#c026d3', 5.5, false);
          }
        }
      } else if (mech === 'gym_ball') {
        state.eggSpawnTimer -= dt;
        if (state.eggSpawnTimer <= 0) {
          state.eggSpawnTimer = 11;
          spawnSceneEgg('gym_ball', '🏓', '金乒乓球！3s免检+¥35', '#0284c7', 5.0, false);
        }
      } else if (mech === 'archive_box') {
        if (state.isSlacking) {
          state.archiveSlackAcc += dt;
          if (state.archiveSlackAcc >= 5.0) {
            state.archiveSlackAcc = 0;
            const roll = Math.random();
            if (roll < 0.45) {
              state.salary += 50;
              state.fullBellyLeft = Math.max(state.fullBellyLeft, 6.0);
              addTip('📁 档案盲盒：+¥50 & 6s暴富！', '#fbbf24', 0.34, { lane: 'left' });
            } else if (roll < 0.8) {
              state.legalCoverLeft = Math.max(state.legalCoverLeft, 4.5);
              addTip('📁 档案盲盒：老板旧把柄(4.5s免检)', '#4dff9e', 0.34, { lane: 'left' });
            } else {
              state.bossZone = state.zone;
              state.bossState = 'WARN';
              state.bossTimer = 0.85;
              addTip('⚠️ 翻档案掉出文件！老板回头了！', '#ef4444', 0.34, { lane: 'left' });
            }
          }
        }
      } else if (mech === 'annual_party') {
        if (state.galaStageLeft > 0) {
          state.galaStageLeft = Math.max(0, state.galaStageLeft - dt);
          state.bossState = 'BACK';
        } else {
          state.galaTimer -= dt;
          if (state.galaTimer <= 0) {
            state.galaTimer = 16;
            state.galaStageLeft = 6.0;
            showBanner('🎁 老板上台抽奖 6 秒！无伤 ×2.5 狂摸！', '#d97706', 4.0);
          }
        }
      }
    }

    // 第 3 关（旧机制兼容）：PPT 翻页突击
    if (mech === 'ppt_flip') {
      if (state.pptFlipWarnLeft > 0) {
        state.pptFlipWarnLeft -= dt;
        if (state.pptFlipWarnLeft <= 0) {
          state.pptFlipWarnLeft = 0;
          state.bossZone = state.zone;
          state.bossState = 'STARE';
          state.bossTimer = lv.stareTime;
          state.bossStareHandled = false;
          state.bossDodgedThisStare = false;
          state.pptFlipActiveSweep = true;
          if (audio) audio.play('warn', { volume: 0.85 });
        }
      } else if (state.bossState === 'BACK') {
        state.pptFlipTimer -= dt;
        if (state.pptFlipTimer <= 0) {
          state.pptFlipTimer = lv.pptFlipInterval || 16;
          state.pptFlipWarnLeft = lv.pptFlipWarn || 3;
        }
      }
    }

    // 第 4 关：拼单黄金潮（每隔 18 秒触发 8 秒 ×3 收益 + 老板加速）
    if (lv.mechanic === 'gold_rush') {
      if (state.goldRushLeft > 0) {
        state.goldRushLeft = Math.max(0, state.goldRushLeft - dt);
      } else {
        state.goldRushTimer -= dt;
        if (state.goldRushTimer <= 0) {
          state.goldRushTimer = lv.goldRushInterval || 18;
          state.goldRushLeft = lv.goldRushDuration || 8;
          showBanner('🧋 拼单黄金潮！8 秒收益 ×3（老板巡逻加快）！', '#d97706', 4.0);
        }
      }
    }

    // 第 6 关：深夜跳闸护眼模式
    if (lv.mechanic === 'blackout') {
      if (state.blackoutLeft > 0) {
        state.blackoutLeft = Math.max(0, state.blackoutLeft - dt);
      } else {
        state.blackoutTimer -= dt;
        if (state.blackoutTimer <= 0) {
          state.blackoutTimer = lv.blackoutInterval || 17;
          state.blackoutLeft = lv.blackoutDuration || 6.5;
          showBanner('💡 深夜跳闸护眼模式！紧盯台灯光圈与老板红眼！', '#1d4ed8', 4.0);
        }
      }
    }

    if (!state.colleagueCoverReady) {
      state.colleagueCoverCooldown = Math.max(0, state.colleagueCoverCooldown - dt);
      if (state.colleagueCoverCooldown <= 0) {
        state.colleagueCoverReady = true;
        addTip('🤝 同事掩护已就绪！', '#f472b6');
      }
    }

    if (state.zone !== 3 && state.restAlert > 0) {
      state.restAlert = Math.max(0, state.restAlert - CONFIG.restAlertCool * dt);
    }

    // 随机事件 & 操作反转 1 秒缓冲倒计时（午休期间暂停新事件触发）
    if (state.reverseBufferLeft > 0) {
      state.reverseBufferLeft = Math.max(0, state.reverseBufferLeft - dt);
      if (state.activeEvent && state.activeEvent.inBuffer) {
        state.activeEvent.bufferRemain = state.reverseBufferLeft;
      }
      if (state.reverseBufferLeft <= 0) {
        state.reverseLeft = CONFIG.reverseDuration;
        state.reverseGraceLeft = lv.id >= 3 ? 1.0 : 0.8;
        if (lv.id >= 3 && typeof storage.isGuideSeen === 'function' && !storage.isGuideSeen('l3Reverse')) {
          storage.markGuideSeen('l3Reverse');
          state.l3ReverseTipShown = true;
          state.centerCue = { text: '松手赚钱 · 按住装忙！', color: '#c084fc', remain: 1.5, total: 1.5 };
        }
        if (state.activeEvent) {
          state.activeEvent.inBuffer = false;
          state.activeEvent.bufferRemain = 0;
        }
        syncSlacking();
        showBanner('🔀 反向摸鱼已生效！松手才赚钱，按住才是装忙！', '#dc2626', CONFIG.reverseDuration);
      }
    } else if (state.activeEvent) {
      state.activeEvent.elapsedSec = (state.activeEvent.elapsedSec || 0) + dt;
      state.activeEvent.remainSec = Math.max(0, state.activeEvent.remainSec - dt);
      if (state.reverseLeft > 0) {
        state.reverseLeft = Math.max(0, state.reverseLeft - dt);
        if (state.reverseLeft <= 0) {
          state.reverseGraceLeft = 0.8;
          syncSlacking();
        }
      }
      if (state.activeEvent.remainSec <= 0) {
        const wasRev = state.activeEvent.id === 'reverse';
        state.activeEvent = null;
        state.eventSalaryMult = 1.0;
        state.reverseLeft = 0;
        if (wasRev) state.reverseGraceLeft = 0.8;
        syncSlacking();
      }
    } else if (state.lunchBreakLeft <= 0) {
      state.eventTimer -= dt;
      if (state.eventTimer <= 0) {
        state.eventTimer = randRange(lv.eventInterval[0], lv.eventInterval[1]) / (lv.eventRateMult || 1);
        triggerV1Event();
      }
    }

    // V8 第 1 关黄金 30 秒剧本：Beat 1 (4s 欢迎冰奶茶) + Beat 3 (17:30 下班冲刺与免费试用假装蓝屏)
    if (lv.id === 1 && !state.endlessMode && !state.dailyChallengeActive) {
      if (!state.l1WelcomeTeaDropped && state.elapsed >= 4.0) {
        state.l1WelcomeTeaDropped = true;
        spawnSceneEgg('l1_welcome_tea', '🧋', '新人入职冰奶茶 +¥25', '#ec4899', 6.5, false);
      }
      if (!state.l1SprintBannerShown && progress >= 0.64) {
        state.l1SprintBannerShown = true;
        state.l1TrialUltAvailable = true;
        showBanner('🔥 17:30 新人下班冲刺 ×1.5！试试免费蓝屏大招！', '#d97706', 4.2);
      }
    }

    // 3 段式「模拟真人走过去」切区演出状态机
    if (state.walkMove) {
      const wm = state.walkMove;
      wm.elapsed += dt;
      if (wm.stage === 'exit' && wm.elapsed >= wm.exitDur) {
        wm.stage = 'door';
        wm.elapsed = 0;
        if (audio) audio.play('doorWhoosh', { volume: 0.8 });
      } else if (wm.stage === 'door' && wm.elapsed >= wm.doorDur) {
        wm.stage = 'enter';
        wm.elapsed = 0;
        state.zone = wm.toZone;
        state.visitedZones[wm.toZone] = true;
        state.walkSwitchCount = (state.walkSwitchCount || 0) + 1;
        if (state.walkSwitchCount >= 5) tryUnlockCodex('smooth_walker');
        state.floatTips = [];
        if (hasRogue('paidSprint')) state.suspicion = Math.max(0, state.suspicion - 6);
        if (wm.toZone === 0 && state.pocketCash >= 1) {
          bankPocketCash('携款回' + wm.toZoneName + '落袋');
        } else {
          addTip('抵达 ' + ZONES[wm.toZone].icon + wm.toZoneName, ZONES[wm.toZone].color, 0.34, { kind: 'zone' });
        }
        if (state.bossZone === wm.toZone && state.bossState === 'STARE') {
          wm.bossBumpTriggered = true;
          state.bossStareHandled = true;
          state.catchCooldown = Math.max(state.catchCooldown, 1.4);
          state.suspicion = clamp(state.suspicion + 12, 0, 95);
          state.shakeTime = 0.14;
          setPlayerSpeech(PLAYER_SPEECH.walkBossBump || '😱 老板好！我来送文件的！', 2.2);
          setBossSpeech('哦？放桌上吧…', 2.0);
          addTip('😅 推门撞脸急刹！免扣红心（怀疑+12%）', '#fde047', 0.30);
          vibrate('medium');
        } else {
          const enterLine = PLAYER_SPEECH.sceneEnter[getCurrentBgKey()];
          if (enterLine) setPlayerSpeech(enterLine, 2.2);
          if (wm.toZone >= 1) {
            const npcId = (lv.zoneNpcs && lv.zoneNpcs[wm.toZone]) || 'npc_colleague';
            playRoleVoice(getNpcVoiceName(npcId), 'npc', 5.0);
          }
        }
        if (state.zone === 3 && !state.l2RestTipShown) {
          state.l2RestTipShown = true;
          addTip('🛋️ 这里赚得快，但要回工位才落袋！', '#38bdf8', 0.30, { lane: 'right' });
        }
        updateTasks();
      } else if (wm.stage === 'enter' && wm.elapsed >= wm.enterDur) {
        state.walkMove = null;
      }
    }

    // 第 3/5/6 关：卷王告密额外触发预警
    if (lv.snitchEnabled && state.bossState === 'BACK') {
      state.snitchTimer -= dt;
      if (state.snitchTimer <= 0) {
        state.snitchTimer = randRange(18, 24);
        state.snitchAlertLeft = 2.6;
        state.bossZone = state.zone;
        state.bossTimer = Math.min(state.bossTimer, 0.65);
        showBanner('👀 隔壁卷王打小报告，老板马上过来了！', '#e11d48', 2.8);
      }
    }

    // ---------- 老板 4 状态 AI：BACK -> WARN -> FAKEOUT / STARE -> BACK ----------
    const highSusp = state.suspicion >= (CONFIG.highSuspicionThreshold || 70);
    if (highSusp && lv.id >= 3 && !state.highSuspTipShown && typeof storage.isGuideSeen === 'function' && !storage.isGuideSeen('highSusp')) {
      state.highSuspTipShown = true;
      storage.markGuideSeen('highSusp');
      addTip('⚠️ 怀疑太高会加速回头！松手装忙降怀疑', '#fca5a5', 0.26, { lane: 'left' });
    }
    const moodSpdMult = state.bossMood === 'relaxed' ? 0.85 : (state.bossMood === 'angry' ? 1.18 : 1.0);
    const moodWarnDelta = state.bossMood === 'relaxed' ? 0.15 : (state.bossMood === 'angry' ? -0.12 : 0);
    const bossSpd = lv.bossSpeed
      * (state.dailyRule.bossMult || 1)
      * ((state.dailyChallengeActive && state.dailyChallengeActive.bossSpdMult) || 1)
      * (state.endlessMode ? Math.min(1.65, 1 + (state.endlessWave - 1) * 0.06) : 1)
      * (mech === 'annual_party' && state.galaStageLeft <= 0 ? 1.25 : 1)
      * (state.goldRushLeft > 0 ? (lv.goldRushBossMult || 1.25) : 1)
      * (state.bossSlowLeft > 0 ? 0.65 : 1.0)
      * moodSpdMult
      * (highSusp ? 1.45 : 1.0)
      * (state.finalSprintActive ? 1.35 : 1.0);
    const warnDur = Math.max(
      CONFIG.minWarnTime,
      lv.warnTime
        + gearLv('rearMirror') * 0.08
        + (state.activeOpeningBuff === 'early_warn' ? 1.0 : 0)
        + (state.warnExtendLeft > 0 ? 0.6 : 0)
        + ((state.npcBond && state.npcBond.npc_intern >= 3) ? 0.35 : 0)
        + (hasLightRogue('earlyRadar') ? 0.25 : 0)
        + moodWarnDelta
    );
    state.bossWarnDuration = warnDur;

    state.bossX += (state.bossZone - state.bossX) * Math.min(1, dt * 4.2 * bossSpd);
    if (!(state.ultActiveLeft > 0) && !(state.bossStunLeft > 0) && !(state.lunchBreakLeft > 0)) {
      state.bossTimer -= dt * (state.bossState === 'BACK' && highSusp && state.bossTimer > 1.3 ? 1.4 : 1.0);
    }

    // 老板合法走廊自然巡逻移动
    if (state.bossState === 'BACK') {
      const dx = state.bossWalkTargetX - state.bossWalkNormX;
      if (Math.abs(dx) < 0.02) {
        state.bossWalkTargetX = randRange(0.12, 0.88);
        state.bossWalkNormY = randRange(0.15, 0.85);
      } else {
        const stepDir = dx > 0 ? 1 : -1;
        state.bossFacing = stepDir;
        state.bossWalkNormX = clamp(state.bossWalkNormX + stepDir * 0.22 * bossSpd * dt, 0.08, 0.92);
      }
      state.bossSpeechTimer -= dt;
      if (state.bossSpeechTimer <= 0) {
        state.bossSpeechTimer = randRange(4.2, 6.2);
        if (state.bossZone === state.zone) setBossSpeech(pickFrom(BOSS_SPEECH.patrol), 2.0);
      }
    }

    // 第 1 关前 6.5 秒安全窗：老板背对慢走绝不回头
    if (lv.isTutorial && state.elapsed < (CONFIG.tutorialSafeWindowSec || 6.5)) {
      state.bossState = 'BACK';
      state.bossTimer = Math.max(state.bossTimer, 0.45);
    }

    if (state.bossState === 'WARN') {
      const slowMoMult = (lv.id === 1 && state.l1FirstWarnSlowMoLeft > 0) ? 0.55 : 1.0;
      if (lv.id === 1 && state.l1FirstWarnSlowMoLeft > 0) {
        state.l1FirstWarnSlowMoLeft = Math.max(0, state.l1FirstWarnSlowMoLeft - dt);
      }
      if (slowMoMult < 1.0) {
        state.bossTimer += dt * (1 - slowMoMult);
      }
    }

    if (state.bossState === 'BACK') {
      state.bossWarnProgress = 0;
      state.bossWarnCue = '';
      if (state.bossZone === state.zone && state.bossTimer <= 2.4) {
        const appro = clamp((2.4 - state.bossTimer) / 2.4, 0, 1);
        state.bossShadowProximity = appro * 0.45;
      } else {
        state.bossShadowProximity = 0;
      }
      if (state.bossTimer <= 0) {
        state.bossState = 'WARN';
        state.bossTimer = warnDur;
        state.bossStareHandled = false;
        state.bossDodgedThisStare = false;
        state.bossClutchTriggeredThisWarn = false;
        state.bossSpeech = null;
        if (lv.id === 1 && !state.l1FirstWarnDone) {
          state.l1FirstWarnDone = true;
          state.l1FirstWarnSlowMoLeft = 0.45;
          state.centerCue = { text: '松手！', color: '#ef4444', remain: Math.max(0.85, warnDur), total: Math.max(0.85, warnDur) };
        }
        const fakeProb = (state.dailyChallengeActive && typeof state.dailyChallengeActive.fakeoutOverride === 'number')
          ? state.dailyChallengeActive.fakeoutOverride
          : (lv.isTutorial
            ? (progress < 0.5 ? lv.fakeoutChance : (lv.fakeoutLateChance || 0.1))
            : lv.fakeoutChance);
        state.bossPlannedFakeout = Math.random() < fakeProb;
        if (state.bossZone === state.zone) {
          state.bossWarnCue = '那个那个…老板来了！';
          addTip('那个那个…老板来了！', '#ff6b81', 0.24, { lane: 'left' });
          if (audio) audio.play('warn', { volume: 0.85 });
          const curBossKey = state.endlessMode ? (state.endlessBossKey || lv.bossKey) : lv.bossKey;
          playRoleVoice(getBossWarnVoice(curBossKey), 'boss', 5.5);
          vibrate('medium');
          if (lv.isTutorial && state.tutorialBannerDismissed) {
            state.centerCue = { text: '松手！', color: '#ef4444', remain: Math.max(0.7, warnDur), total: Math.max(0.7, warnDur) };
          }
        }
      }
    } else if (state.bossState === 'WARN') {
      state.bossWarnProgress = clamp(1 - state.bossTimer / Math.max(0.1, warnDur), 0, 1);
      state.bossShadowProximity = state.bossZone === state.zone ? (0.45 + state.bossWarnProgress * 0.55) : 0;
      if (state.bossTimer <= 0) {
        if (state.predictCharges > 0) state.predictCharges -= 1;
        if (state.bossPlannedFakeout) {
          state.bossState = 'FAKEOUT';
          state.bossTimer = 1.15;
          state.bossShadowProximity = 0;
          if (state.bossZone === state.zone) {
            setBossSpeech(pickFrom(BOSS_SPEECH.fakeout), 1.9);
            addTip('假动作！虚惊一场！', '#38bdf8', 0.24);
          }
        } else {
          state.bossState = 'STARE';
          state.bossTimer = lv.stareTime;
          state.bossTurnAnim = 0.18;
          state.keyMashCount = 0;
          state.keyMashAwarded = false;
          state.shakeTime = 0.16;
          state.bossShadowProximity = state.bossZone === state.zone ? 1 : 0;
          if (state.bossZone === state.zone) setBossSpeech(pickFrom(BOSS_SPEECH.stare), 1.9);
        }
      }
    } else if (state.bossState === 'FAKEOUT') {
      state.bossWarnProgress = 0;
      state.bossShadowProximity = 0;
      if ((lv.doubleFakeoutChance || 0) > 0 && !state.bossDoubleFakeoutTriggered && state.bossTimer <= 0.65) {
        state.bossDoubleFakeoutTriggered = true;
        if (Math.random() < (lv.doubleFakeoutChance || 0.48)) {
          state.bossState = 'STARE';
          state.bossTimer = lv.stareTime;
          state.bossTurnAnim = 0.18;
          state.bossDoubleFakeoutActive = true;
          state.bossStareHandled = false;
          state.bossDodgedThisStare = false;
          state.bossShadowProximity = state.bossZone === state.zone ? 1 : 0;
          if (state.bossZone === state.zone) {
            setBossSpeech(pickFrom(BOSS_SPEECH.stare), 1.9);
            addTip('⚡ 二段假动作回马枪！', '#ef4444', 0.24, { lane: 'left' });
            if (audio) audio.play('warn', { volume: 0.9 });
          }
          return;
        }
      }
      if (state.bossTimer <= 0) {
        state.bossDoubleFakeoutTriggered = false;
        state.bossState = 'BACK';
        state.bossSpeech = null;
        advanceBossToZone(highSusp);
        state.bossTimer = randRange(2.0, 3.3) / bossSpd;
      }
    } else if (state.bossState === 'STARE') {
      state.bossWarnProgress = 1;
      state.bossShadowProximity = state.bossZone === state.zone ? 1 : 0;
      if (state.bossTimer <= 0) {
        if (state.bossZone === state.zone && state.bossDodgedThisStare) {
          setBossSpeech(pickFrom(BOSS_SPEECH.dodgeRetreat), 2.0);
        }
        state.pptFlipActiveSweep = false;
        state.bossDoubleFakeoutActive = false;
        state.bossDoubleFakeoutTriggered = false;
        state.bossState = 'BACK';
        const doChainTurn = !state.bossChainedLast
          && ((lv.chainTurnChance > 0 && Math.random() < lv.chainTurnChance)
            || (highSusp && Math.random() < 0.38));
        if (doChainTurn) {
          state.bossChainedLast = true;
          state.bossZone = state.zone;
          state.bossTimer = randRange(1.0, 1.55);
          setBossSpeech('我杀个回马枪！', 1.6);
        } else {
          state.bossChainedLast = false;
          advanceBossToZone(highSusp);
          state.bossTimer = randRange(2.0, 3.4) / bossSpd;
        }
        if (lv.isTutorial && state.tutorialBannerDismissed && !state.isSlacking) {
          state.centerCue = { text: '按住！', color: '#4dff9e', remain: 0.85, total: 0.85 };
        }
      }
    }

    const bossHere = state.bossZone === state.zone;
    const targetVig = bossHere
      ? (state.bossState === 'STARE' ? 1.0 : (state.bossState === 'WARN' ? (0.35 + state.bossWarnProgress * 0.55) : 0))
      : 0;
    state.vignetteAlpha += (targetVig - state.vignetteAlpha) * Math.min(1, dt * 8.0);
    updateTutorial(dt, bossHere);

    // 茶水间听八卦 / 假动作雷达 / 同事剧透情报 / 八卦哥满级默契预判（午休老板离场时隐藏）
    const hasGossipMax = state.npcBond && state.npcBond.npc_pantry_gossip >= 3;
    if (state.lunchBreakLeft <= 0 && (hasGossipMax || state.fakeoutRadarActive || state.predictCharges > 0 || state.zone === 2 || state.pantryIntelLeft > 0)) {
      if (state.bossState === 'WARN' || state.bossState === 'BACK') {
        state.bossPredictionText = state.bossPlannedFakeout ? '☕ 八卦情报：下次是假动作' : '☕ 八卦情报：下次真回头！';
        if (state.zone === 2) tryUnlockCodex('pantry_gossip');
      } else {
        state.bossPredictionText = '';
      }
    } else {
      state.bossPredictionText = '';
    }

    // 收益倍率：永久升级 + 装备库 + 轻量三选一 + 道具 + 下午茶 + 下班冲刺 + 拼单黄金潮 + 随机事件
    const t2 = hasLightRogue('fastStreak') ? 3.0 : (CONFIG.greedTier2Sec || 4.5);
    const t3 = hasLightRogue('fastStreak') ? 6.5 : (CONFIG.greedTier3Sec || 9.0);
    state.streakDoubleThreshold = t2;

    const baseGlobalMult = (1 + upLv('fishBag') * 0.10 + gearLv('privacyFilm') * 0.12)
      * (lv.levelPayMult || 1.0)
      * (hasLightRogue('baseBoost') ? 1.25 : 1.0)
      * (state.activeOpeningBuff === 'golden_keyboard' ? 1.35 : 1.0)
      * (state.americanoDoubleLeft > 0 ? 2.0 : 1.0)
      * (state.afternoonTeaLeft > 0 ? (CONFIG.afternoonTeaMult || 1.25) : 1.0)
      * (state.finalSprintActive ? (CONFIG.finalSprintMult || 1.45) : 1.0)
      * (state.goldRushLeft > 0 ? (lv.goldRushMult || 3.0) : 1.0)
      * (state.ultActiveLeft > 0 && state.ultActiveId === 'blue_screen' ? 2.0 : 1.0)
      * (state.endlessMode ? (state.endlessMult || 1.5) : 1.0)
      * (state.fullBellyLeft > 0 ? 1.8 : 1.0)
      * (state.tunnelDarkLeft > 0 ? (2.0 * ((state.npcBond && state.npcBond.npc_train_steward >= 3) ? 1.2 : 1.0)) : 1.0)
      * (state.galaStageLeft > 0 ? 1.8 : 1.0)
      * (mech === 'elevator' && state.bossState === 'BACK' ? 1.6 : 1.0)
      * (state.chatSpeedBoostLeft > 0 ? (state.chatSpeedBoostMult || 1.15) : 1.0)
      * (state.emperorShowtimeLeft > 0 ? (CONFIG.emperorShowtimeMult || 1.5) : 1.0)
      * (1 + (state.lunchAfternoonBonus || 0))
      * ((state.npcBond && state.npcBond.npc_hr_sister >= 3) ? 1.20 : 1.0)
      * (state.l1SprintBannerShown && lv.id === 1 ? (CONFIG.l1SprintMult || 1.30) : 1.0)
      * ((state.dailyChallengeActive && state.dailyChallengeActive.salaryMult) || 1.0)
      * (typeof storage.getSlackCodexState === 'function' ? storage.getSlackCodexState().bonusMult : 1.0)
      * (state.eventSalaryMult || 1.0);
    const suspDef = (state.ultActiveLeft > 0) ? 0 : Math.max(0.5, 1 - upLv('thickSkin') * 0.08);
    const silentDropMult = 1 + gearLv('silentKey') * 0.15;
    const banweiRiseMult = Math.max(0.45, 1 - gearLv('silentKey') * 0.10);

    // ---------- 核心交互：午休真干饭/午睡模式 vs 按住摸鱼 / 松手装忙 ----------
    if (state.lunchBreakLeft > 0) {
      state.slackStreak = 0;
      state.streakProgress = 0;
      state.streakDoubleActive = false;
      state.comboTier = 1;
      state.suspicion = Math.max(0, state.suspicion - (state.isSlacking ? 12 : 22) * dt);
      state.banwei = Math.max(0, state.banwei - 10 * dt);
      if (state.isSlacking) {
        state.zoneTimes[state.zone] += dt;
        const lunchRate = state.zone === 1 ? CONFIG.colleagueRate : (state.zone === 2 ? CONFIG.pantryRate : (state.zone === 3 ? CONFIG.restRate : CONFIG.deskRate));
        addRunSalary(lunchRate * (lv.levelPayMult || 1.0) * 0.35 * dt);
        addUltEnergy(6 * dt);
      } else {
        addUltEnergy(4 * dt);
      }
      state.playerSpeechTimer -= dt;
      if (state.playerSpeechTimer <= 0 && PLAYER_SPEECH.lunchRelax) {
        state.playerSpeechTimer = randRange(3.2, 4.8);
        setPlayerSpeech(pickFrom(PLAYER_SPEECH.lunchRelax), 2.2);
      }
    } else if (state.isSlacking) {
      state.zoneTimes[state.zone] += dt;
      state.slackStreak += dt;
      state.streakProgress = clamp(state.slackStreak / t2, 0, 1);
      addUltEnergy((state.streakDoubleActive ? 9.5 : 6.5) * dt);

      const prevTier = state.comboTier || 1;
      state.comboTier = state.slackStreak >= t3 ? 3 : (state.slackStreak >= t2 ? 2 : 1);
      state.streakDoubleActive = state.comboTier >= 2;
      if (state.comboTier > prevTier) {
        addTip(
          state.comboTier === 3 ? '💎 贪心狂飙 ×3！小心怀疑值！' : '🔥 贪心区 ×2！收益翻倍！',
          '#ffd166', 0.32, { lane: 'left' }
        );
        if (state.comboTier === 2) playRoleVoice('voice_player_slack', 'player', 8.5);
        vibrate('light');
      }

      // 贪心倍率越高，怀疑值同步上涨越快，制造持续博弈压力
      const slackSuspRate = state.comboTier === 3
        ? (CONFIG.suspicionRiseSlackT3 || 18.5)
        : (state.comboTier === 2 ? (CONFIG.suspicionRiseSlackT2 || 11.0) : (CONFIG.suspicionRiseSlackT1 || 5.5));
      state.suspicion = clamp(state.suspicion + slackSuspRate * suspDef * dt, 0, 100);

      const greedMult = state.comboTier === 3 ? 2.2 : (state.comboTier === 2 ? 1.65 : 1.0);
      const mult = Math.min(CONFIG.maxSalaryMult || 2.0, baseGlobalMult * (greedMult + (state.clutchBonusMult || 0)));

      state.coinSfxTimer -= dt;
      if (state.coinSfxTimer <= 0) {
        state.coinSfxTimer = 1.4;
        if (audio) audio.play('coin', { playbackRate: state.streakDoubleActive ? 1.18 : 1.0, volume: 0.42 });
      }
      state.playerSpeechTimer -= dt;
      if (state.playerSpeechTimer <= 0) {
        state.playerSpeechTimer = randRange(4.8, 7.0);
        const pool = state.reverseLeft > 0 ? PLAYER_SPEECH.reverseSlack : PLAYER_SPEECH.slack;
        setPlayerSpeech(
          state.streakDoubleActive ? pickFrom(PLAYER_SPEECH.streak) : pickFrom(pool),
          2.0
        );
      }

      if (state.reverseLeft > 0) tryUnlockCodex('reverse_master');
      if (state.tunnelDarkLeft > 0) tryUnlockCodex('tunnel_slack');
      if (state.zone === 0) {
        addRunSalary(CONFIG.deskRate * mult * dt);
        const gymFactor = mech === 'gym_ball' ? 2.0 : 1.0;
        state.banwei = Math.max(0, state.banwei - CONFIG.banweiDropSlack * gymFactor * dt);
        state.fishTimer += dt;
        if (state.fishTimer >= CONFIG.fishInterval) {
          state.fishTimer -= CONFIG.fishInterval;
          state.fishCount += 1;
          state.fishStock += 1;
        }
      } else if (state.zone === 1) {
        const favRate = 10.0 * (1 + upLv('espresso') * 0.15);
        state.colleagueFavor = clamp(state.colleagueFavor + favRate * dt, 0, 100);
        addRunSalary(CONFIG.colleagueRate * mult * dt);
        state.banwei = Math.max(0, state.banwei - CONFIG.banweiDropColleague * dt);
      } else if (state.zone === 2) {
        addRunSalary(CONFIG.pantryRate * mult * dt);
        state.banwei = Math.max(0, state.banwei - CONFIG.banweiDropSlack * dt);
        state.pantrySlackTime += dt;
        state.pantryIntelLeft = 10.0;
        state.intelLeft = 10.0;
        state.gossipGauge = clamp(state.gossipGauge + 25 * dt, 0, 100);
        if (state.pantryRedPacket && state.pantryRedPacket.active) {
          claimPantryRedPacket();
        }
      } else if (state.zone === 3) {
        tryUnlockCodex('paid_cat');
        // 休息区：2 倍收益（受奶茶基金加成，小鱼干/橘总满级默契临时 2.5~2.8 倍）先进头顶暂存袋
        const catMaxMult = (state.npcBond && state.npcBond.npc_rest_cat >= 3) ? 1.25 : 1.0;
        const restBoost = state.restBoost25xLeft > 0 ? (state.restBoostMult || 1.25) : 1.0;
        const restGearMult = (1 + gearLv('milkTeaFund') * 0.15) * Math.max(catMaxMult, restBoost);
        state.pocketCash += CONFIG.restRate * mult * restGearMult * dt;
        state.banwei = Math.max(0, state.banwei - CONFIG.banweiDropSlack * 1.45 * dt);
        state.restCatTipTimer -= dt;
        if (state.restCatTipTimer <= 0) {
          state.restCatTipTimer = 1.6;
          addTip(Math.random() < 0.5 ? '❤️ 带薪撸猫 班味下降!' : '🐟 小鱼干投喂橘猫', '#f472b6', 0.36, { lane: 'right' });
        }
        const alertMult = (hasLightRogue('restCalm') ? 0.7 : 1.0)
          * Math.max(0.4, 1 - upLv('sofaPad') * 0.10);
        state.restAlert += CONFIG.restAlertRise * alertMult * dt;
        if (state.restAlert >= 100) {
          bustRestPocket('休息区摸太久引来老板巡查！');
          registerCatch(lv, '休息区暴露被抓！');
          if (state.phase !== 'PLAYING') return;
        }
      }

      if (bossHere && state.bossState === 'STARE') {
        state.suspicion = clamp(state.suspicion + CONFIG.suspicionRiseStare * suspDef * dt, 0, 100);
        if (!state.bossStareHandled) {
          state.bossStareHandled = true;
          registerCatch(lv, '在【' + getZoneName(lv, state.zone) + '】摸鱼被当场抓包！');
          if (state.phase !== 'PLAYING') return;
        }
      } else if (bossHere && state.bossState === 'WARN') {
        state.suspicion = clamp(state.suspicion + CONFIG.suspicionRiseNear * suspDef * dt, 0, 100);
      }
    } else {
      // 松手装忙：立刻清零连摸计时、降怀疑、升班味
      state.slackStreak = 0;
      state.streakProgress = 0;
      state.streakDoubleActive = false;
      state.comboTier = 1;
      state.banwei = clamp(state.banwei + CONFIG.banweiRiseBusy * banweiRiseMult * dt, 0, 100);
      state.maxBanwei = Math.max(state.maxBanwei, state.banwei);
      state.suspicion = Math.max(0, state.suspicion - CONFIG.suspicionDropBusy * silentDropMult * (bossHere ? 1.3 : 1) * dt);

      if (hasLightRogue('busyIncome')) {
        state.salary += CONFIG.deskRate * 0.20 * Math.min(CONFIG.maxSalaryMult || 3.5, baseGlobalMult) * dt;
      }
      if (bossHere && state.bossState === 'STARE' && !state.bossDodgedThisStare) {
        state.bossDodgedThisStare = true;
        state.dodgedStares += 1;
        addUltEnergy(18);
        if (lv.id === 1) {
          tryUnlockCodex('excel_zero');
          if (!state.l1CameoTriggered && !state.endlessMode && !state.dailyChallengeActive) {
            state.l1CameoTriggered = true;
            state.l1Cameo = {
              elapsed: 0,
              dur: 3.2,
              text: '新人手速稳啊！第2关来同事区，我帮你挡枪！'
            };
            playRoleVoice('voice_l1_colleague_tease', 'npc', 1.0);
          }
        }
        if (state.bossZone === state.zone && mech === 'wfh_cam') {
          state.salary += 55;
          addUltEnergy(20);
          addTip('🎬 视频装网卡成功 +¥55 影帝奖', '#38bdf8', 0.34, { lane: 'right' });
          tryUnlockCodex('wfh_actor');
        }
        if (state.pptFlipActiveSweep) {
          state.pptFlipActiveSweep = false;
          const b = lv.pptFlipBonus || 45;
          state.salary += b;
          addTip('📊 会议混水奖金 +¥' + b, '#4dff9e', 0.24);
        } else if (state.bossDoubleFakeoutActive) {
          state.bossDoubleFakeoutActive = false;
          const b2 = lv.counterBonus || 60;
          state.salary += b2;
          addTip('⚡ 反杀老板 +¥' + b2, '#fde047', 0.24);
        } else {
          addTip('✅ 老板盯人下完美装忙！', '#4dff9e', 0.24);
        }
      }
    }

    if (state.suspicion >= 100) {
      state.suspicion = 55;
      registerCatch(lv, '怀疑值爆表！');
      if (state.phase !== 'PLAYING') return;
    }

    state.wantedStars = ENABLE_V4_LEGACY
      ? (state.suspicion >= 90 ? 4 : Math.min(3, Math.floor(state.suspicion / 25)))
      : 0;
  }

  function step(dt) {
    const safeDt = clamp(dt, 0.001, 0.05);
    state.totalTime += safeDt;
    if (state.saveToastTimer > 0) {
      state.saveToastTimer = Math.max(0, state.saveToastTimer - safeDt);
    }
    if (ad && typeof ad.getAdDebugSummary === 'function') {
      state.adDebugSummary = ad.getAdDebugSummary();
    }

    state.zoneVisualX += (state.zone - state.zoneVisualX) * Math.min(1, safeDt * 7.5);
    if (state.hopAnim > 0) state.hopAnim = Math.max(0, state.hopAnim - safeDt * 3.8);
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - safeDt);
    if (state.bannerLeft > 0) {
      state.bannerLeft = Math.max(0, state.bannerLeft - safeDt);
      state.bannerElapsed += safeDt;
    }
    if (state.modalGuardRemain > 0) {
      state.modalGuardRemain = Math.max(0, state.modalGuardRemain - safeDt);
    }
    if (state.popupLockTimer > 0) {
      state.popupLockTimer = Math.max(0, state.popupLockTimer - safeDt);
    }
    if (state.switchAnimTimer > 0) {
      state.switchAnimTimer = Math.max(0, state.switchAnimTimer - safeDt);
    }
    if (state.zoneTransition && state.zoneTransition.remain > 0) {
      state.zoneTransition.remain = Math.max(0, state.zoneTransition.remain - safeDt);
      if (state.zoneTransition.remain <= 0) state.zoneTransition = null;
    }
    if (state.bossSpeech) {
      state.bossSpeech.remainSec -= safeDt;
      if (state.bossSpeech.remainSec <= 0) state.bossSpeech = null;
    }
    if (state.playerSpeech) {
      state.playerSpeech.remainSec -= safeDt;
      if (state.playerSpeech.remainSec <= 0) state.playerSpeech = null;
    }
    if (state.npcSpeech) {
      state.npcSpeech.remainSec -= safeDt;
      if (state.npcSpeech.remainSec <= 0) state.npcSpeech = null;
    }
    if (state.codexToast) {
      state.codexToast.elapsed += safeDt;
      if (state.codexToast.elapsed >= state.codexToast.dur) state.codexToast = null;
    }
    if (state.rewardBurst) {
      state.rewardBurst.elapsed += safeDt;
      state.rewardBurst.particles.forEach(function (p) {
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.vy += 0.55 * safeDt;
        p.rot += safeDt * 6;
      });
      if (state.rewardBurst.elapsed >= state.rewardBurst.dur) state.rewardBurst = null;
    }
    if (state.phase === 'RESULT') {
      state.resultAnimElapsed = (state.resultAnimElapsed || 0) + safeDt;
    }
    if (state.phase === 'PLAYING' && state.l1Cameo) {
      state.l1Cameo.elapsed += safeDt;
      if (state.l1Cameo.elapsed >= state.l1Cameo.dur) state.l1Cameo = null;
    }

    if (state.l1IntroOverlay) {
      state.l1IntroOverlay.remain = Math.max(0, state.l1IntroOverlay.remain - safeDt);
      if (state.l1IntroOverlay.remain <= 0) state.l1IntroOverlay = null;
    }

    if (state.phase === 'OFFWORK_ANIM' && state.offworkAnim) {
      state.offworkAnim.elapsed += safeDt;
      state.offworkAnim.confetti.forEach(function (c) {
        c.x += c.vx * safeDt;
        c.y += c.vy * safeDt;
        c.rot += safeDt * 5.0;
      });
      if (state.offworkAnim.elapsed >= state.offworkAnim.total) {
        state.offworkAnim = null;
        finishRun(true);
      }
      if (cb.onStep) cb.onStep(state);
      return;
    }

    for (let i = state.floatTips.length - 1; i >= 0; i--) {
      const tip = state.floatTips[i];
      tip.life -= safeDt;
      tip.y -= safeDt * 0.075;
      if (tip.life <= 0) state.floatTips.splice(i, 1);
    }

    if (state.phase === 'CATCH_FREEZE' && state.catchFreeze) {
      state.catchFreeze.elapsedSec = (state.catchFreeze.elapsedSec || 0) + safeDt;
      state.catchFreeze.remainSec = Math.max(0, state.catchFreeze.remainSec - safeDt);
      if (state.catchFreeze.remainSec <= 0) {
        const cf = state.catchFreeze;
        state.catchFreeze = null;
        if (cf.willTriggerRevive) {
          state.reviveIsEmergency = !!cf.isEmergencyRevive;
          state.popupLockTimer = CONFIG.popupLockSec || 0.7;
          state.modalGuardRemain = state.popupLockTimer;
          state.phase = 'REVIVE_PROMPT';
        } else if (cf.willFinishLoss) {
          finishRun(false);
        } else {
          state.phase = 'PLAYING';
          state.bossState = 'BACK';
          state.bossTimer = randRange(2.6, 3.8);
          state.bossWarnProgress = 0;
          state.bossShadowProximity = 0;
          state.bossWarnCue = '';
          state.bossStareHandled = false;
          state.suspicion = Math.min(40, state.suspicion * 0.4);
        }
      }
    } else if (state.phase === 'PLAYING') {
      updatePlaying(safeDt);
      state.checkpointAutoSaveAcc = (state.checkpointAutoSaveAcc || 0) + safeDt;
      if (state.checkpointAutoSaveAcc >= 5.0) {
        state.checkpointAutoSaveAcc = 0;
        saveCheckpointNow(false);
      }
    } else if (state.phase === 'MENU') {
      state.bossX = 1.5 + Math.sin(state.totalTime * 0.6) * 1.4;
    }

    if (cb.onStep) cb.onStep(state);
  }

  return {
    state: state,
    storage: storage,
    startLevel: startLevel,
    saveCheckpointNow: saveCheckpointNow,
    resumeFromCheckpoint: resumeFromCheckpoint,
    pauseGame: pauseGame,
    playWelcomeBackVoiceOnce: playWelcomeBackVoiceOnce,
    step: step,
    setPressing: setPressing,
    switchZone: switchZone,
    feedFishEvolution: feedFishEvolution,
    chooseRogueCard: chooseRogueCard,
    chooseDialogue: chooseDialogue,
    dismissFakeEnding: dismissFakeEnding,
    saveResultToLeaderboard: saveResultToLeaderboard,
    cycleQuickName: cycleQuickName,
    shareCurrentRun: shareCurrentRun,
    finishRun: finishRun,
    acceptReviveAd: acceptReviveAd,
    declineRevive: declineRevive,
    acceptComboSaveAd: acceptComboSaveAd,
    declineComboSave: declineComboSave,
    chooseLunchAllInAd: chooseLunchAllInAd,
    dismissZoneTutorial: dismissZoneTutorial,
    dismissL1Intro: dismissL1Intro,
    openPreRunBuffOrStart: openPreRunBuffOrStart,
    claimDailyCheckinDoubleAd: claimDailyCheckinDoubleAd,
    retryChallengeAd: retryChallengeAd,
    dismissCatchFreeze: dismissCatchFreeze,
    toggleMute: toggleMute,
    claimPantryRedPacket: claimPantryRedPacket,
    catchRunningBadge: catchRunningBadge,
    setGearTab: setGearTab,
    buyGearUpgrade: buyGearUpgrade,
    buyConsumable: buyConsumable,
    toggleArmConsumable: toggleArmConsumable,
    openNpcChat: openNpcChat,
    chooseNpcChatOption: chooseNpcChatOption,
    chooseLunchChoice: chooseLunchChoice,
    skipOffworkAnim: skipOffworkAnim,
    watchDoubleSalaryAd: watchDoubleSalaryAd,
    requestOpeningBuffAd: requestOpeningBuffAd,
    clearOpeningBuff: clearOpeningBuff,
    requestSkinTrialAd: requestSkinTrialAd,
    equipSkin: equipSkin,
    toggleWardrobePose: toggleWardrobePose,
    syncSkinFromStorage: syncSkinFromStorage,
    selectTitle: selectTitle,
    tapVersionForDebug: tapVersionForDebug,
    selectLevelDelta: selectLevelDelta,
    openNameModal: openNameModal,
    rollRandomName: rollRandomName,
    pickPresetName: pickPresetName,
    tapKeyMash: tapKeyMash,
    setNameDraft: setNameDraft,
    confirmNameModal: confirmNameModal,
    closeNameModal: closeNameModal,
    hasRogue: hasRogue,
    hasLightRogue: hasLightRogue,
    hasGossip: hasGossip,
    upLv: upLv,
    openUltModal: openUltModal,
    castUlt: castUlt,
    castL1TrialUlt: castL1TrialUlt,
    setDailyTab: setDailyTab,
    setWardrobeTab: setWardrobeTab,
    claimDailyCheckin: claimDailyCheckin,
    startDailyChallenge: startDailyChallenge,
    closeUltModal: closeUltModal,
    startEndless: startEndless,
    tapSceneEgg: tapSceneEgg,
    tapClap: tapClap,
    skipTutorialToLevel2: skipTutorialToLevel2
  };
}

module.exports = { createGameEngine, computeTitle };
