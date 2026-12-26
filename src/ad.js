'use strict';

const { AD_CONFIG } = require('./config');

const AD_SLOTS = {
  REWARD_REVIVE: 'REWARD_REVIVE',
  REWARD_DOUBLE: 'REWARD_DOUBLE',
  REWARD_SKIN: 'REWARD_SKIN',
  REWARD_BUFF: 'REWARD_BUFF',
  REWARD_COMBO: 'REWARD_COMBO',
  REWARD_LUNCH_ALL: 'REWARD_LUNCH_ALL',
  REWARD_CHALLENGE: 'REWARD_CHALLENGE',
  REWARD_CHECKIN: 'REWARD_CHECKIN',
  INTERSTITIAL: 'INTERSTITIAL',
  BANNER: 'BANNER'
};

const SLOT_TITLES = {
  REWARD_REVIVE: '急救回满 3 颗心 + 护盾',
  REWARD_DOUBLE: '本局工资补齐 / 翻倍冲星',
  REWARD_SKIN: '限定皮肤单局免费试穿',
  REWARD_BUFF: '开局免费增益三选一',
  REWARD_COMBO: '连击保护：保住贪心倍率',
  REWARD_LUNCH_ALL: '三样午休我全都要',
  REWARD_CHALLENGE: '今日挑战激励福利',
  REWARD_CHECKIN: '签到奖励双倍领取',
  INTERSTITIAL: '插屏广告',
  BANNER: '底部横幅'
};

function createAdManager(wxApi, storage, options) {
  const opts = options || {};
  const audio = opts.audio || null;
  const cfg = Object.assign({}, AD_CONFIG, opts.adConfig || {});
  const unitIds = Object.assign({}, AD_CONFIG.UNIT_IDS, (opts.adConfig && opts.adConfig.UNIT_IDS) || {});
  const mockDuration = typeof cfg.MOCK_DURATION_SEC === 'number' ? cfg.MOCK_DURATION_SEC : 2;

  const runQuota = {
    promptsShown: 0,
    reviveUsed: false,
    doubleUsed: false,
    comboUsed: false,
    lunchAllUsed: false,
    refusedThisRun: {}
  };

  let mockOverlay = null;
  let activePending = null;
  let realAdShowing = false;
  let bannerInstance = null;
  let bannerVisible = false;
  const rewardedCache = {};
  const bootAtMs = Date.now();
  let lastInterstitialAtMs = 0;

  function getMode() {
    if (cfg.MODE === 'REVIEW_FREE' || cfg.MODE === 'MOCK' || cfg.MODE === 'WECHAT_LIVE') {
      return cfg.MODE;
    }
    return cfg.MOCK_MODE ? 'MOCK' : 'WECHAT_LIVE';
  }

  function isBusy() {
    return Boolean((mockOverlay && mockOverlay.active) || realAdShowing);
  }

  function getCtaPrefix() {
    return getMode() === 'REVIEW_FREE' ? '🎁 免费领' : '🎬 看视频';
  }

  function isValidUnitId(id) {
    if (!id || typeof id !== 'string') return false;
    const s = id.trim();
    return s.length > 0 && s.indexOf('placeholder') === -1;
  }

  function resolveRewardUnitId(slot) {
    if (isValidUnitId(unitIds[slot])) return unitIds[slot].trim();
    if (isValidUnitId(cfg.DEFAULT_REWARD_UNIT_ID)) return cfg.DEFAULT_REWARD_UNIT_ID.trim();
    return '';
  }

  function preloadAds() {
    if (getMode() !== 'WECHAT_LIVE') return;
    if (!wxApi || typeof wxApi.createRewardedVideoAd !== 'function') return;
    const seen = {};
    Object.keys(AD_SLOTS).forEach(function (k) {
      if (k.indexOf('REWARD_') !== 0) return;
      const uid = resolveRewardUnitId(AD_SLOTS[k]);
      if (!uid || seen[uid]) return;
      seen[uid] = true;
      try {
        if (!rewardedCache[uid]) {
          rewardedCache[uid] = wxApi.createRewardedVideoAd({ adUnitId: uid });
        }
        if (rewardedCache[uid] && typeof rewardedCache[uid].load === 'function') {
          const p = rewardedCache[uid].load();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (e) {}
    });
  }

  function getAdDebugSummary() {
    const mode = getMode();
    const configuredSlots = [];
    Object.keys(AD_SLOTS).forEach(function (k) {
      if (k.indexOf('REWARD_') === 0 && isValidUnitId(unitIds[AD_SLOTS[k]])) {
        configuredSlots.push(AD_SLOTS[k]);
      }
    });
    const now = Date.now();
    const coolLeft = Math.max(
      0,
      Math.ceil(((cfg.INTERSTITIAL_COOLDOWN_SEC || 90) * 1000 - (now - lastInterstitialAtMs)) / 1000)
    );
    return {
      mode: mode,
      defaultRewardReady: isValidUnitId(cfg.DEFAULT_REWARD_UNIT_ID) || configuredSlots.length > 0,
      configuredSlots: configuredSlots,
      realAdShowing: realAdShowing,
      interstitialReadyInSec: lastInterstitialAtMs > 0 ? coolLeft : 0
    };
  }

  function track(eventName, payload) {
    if (storage && typeof storage.trackEvent === 'function') {
      storage.trackEvent(eventName, payload);
    }
  }

  function resetRunQuota() {
    runQuota.promptsShown = 0;
    runQuota.reviveUsed = false;
    runQuota.doubleUsed = false;
    runQuota.comboUsed = false;
    runQuota.lunchAllUsed = false;
    runQuota.refusedThisRun = {};
  }

  function getRunQuota() {
    return {
      promptsShown: runQuota.promptsShown,
      maxInRunPrompts: cfg.MAX_IN_RUN_PROMPTS,
      reviveUsed: runQuota.reviveUsed,
      doubleUsed: runQuota.doubleUsed,
      comboUsed: runQuota.comboUsed,
      lunchAllUsed: runQuota.lunchAllUsed
    };
  }

  function recordSlotRefusal(slot) {
    if (!slot) return;
    runQuota.refusedThisRun[slot] = true;
    if (storage && typeof storage.recordAdRefusal === 'function') {
      storage.recordAdRefusal(slot);
    }
  }

  function shouldOfferSlot(slot) {
    if (!slot) return true;
    if (runQuota.refusedThisRun && runQuota.refusedThisRun[slot]) return false;
    if (storage && typeof storage.getAdRefusalStreak === 'function') {
      const streak = storage.getAdRefusalStreak(slot);
      if (streak >= 3) {
        const runs = (storage.get().analytics && storage.get().analytics.runEndCount) || 0;
        if (runs % 2 !== 0) return false;
      }
    }
    return true;
  }

  function canShowInRunAd(slot) {
    if (slot === AD_SLOTS.REWARD_REVIVE) {
      if (runQuota.reviveUsed) return false;
      return runQuota.promptsShown < cfg.MAX_IN_RUN_PROMPTS;
    }
    if (slot === AD_SLOTS.REWARD_COMBO) {
      if (runQuota.comboUsed) return false;
      return runQuota.promptsShown < cfg.MAX_IN_RUN_PROMPTS;
    }
    if (slot === AD_SLOTS.REWARD_DOUBLE) {
      return !runQuota.doubleUsed;
    }
    if (slot === AD_SLOTS.REWARD_LUNCH_ALL) {
      return !runQuota.lunchAllUsed;
    }
    return true;
  }

  function markInRunSlotUsed(slot) {
    if (slot === AD_SLOTS.REWARD_REVIVE) {
      runQuota.reviveUsed = true;
      runQuota.promptsShown += 1;
    } else if (slot === AD_SLOTS.REWARD_COMBO) {
      runQuota.comboUsed = true;
      runQuota.promptsShown += 1;
    } else if (slot === AD_SLOTS.REWARD_DOUBLE) {
      runQuota.doubleUsed = true;
    } else if (slot === AD_SLOTS.REWARD_LUNCH_ALL) {
      runQuota.lunchAllUsed = true;
    }
    if (storage && typeof storage.resetAdRefusal === 'function') {
      storage.resetAdRefusal(slot);
    }
  }

  function resolveMock(rewarded, cancelled) {
    if (!activePending) return;
    const pending = activePending;
    activePending = null;
    mockOverlay = null;

    if (rewarded) {
      markInRunSlotUsed(pending.slot);
      track('ad_complete', { slot: pending.slot, mock: true, mode: pending.mode || getMode(), targetId: pending.targetId || '' });
      if (audio && typeof audio.playVoice === 'function') {
        audio.playVoice('voice_ad_welfare_ok', { priority: 1, volume: 0.72 });
      }
      if (pending.onReward) pending.onReward({ slot: pending.slot, mock: true, mode: pending.mode || getMode(), targetId: pending.targetId });
      pending.resolve({ ok: true, rewarded: true, slot: pending.slot, mock: true, mode: pending.mode || getMode() });
    } else {
      if (pending.onCancel) pending.onCancel({ slot: pending.slot, cancelled: !!cancelled, mock: true });
      pending.resolve({ ok: false, rewarded: false, cancelled: !!cancelled, slot: pending.slot, mock: true });
    }
  }

  function step(dt) {
    if (!mockOverlay || !mockOverlay.active) return;
    const safeDt = Math.min(0.05, Math.max(0, Number(dt) || 0));
    mockOverlay.remainSec = Math.max(0, mockOverlay.remainSec - safeDt);
    if (mockOverlay.remainSec <= 0) {
      mockOverlay.completed = true;
      resolveMock(true, false);
    }
  }

  function finishMockImmediately() {
    if (!mockOverlay || !mockOverlay.active) return false;
    mockOverlay.remainSec = 0;
    mockOverlay.completed = true;
    resolveMock(true, false);
    return true;
  }

  function cancelMock() {
    if (!mockOverlay || !mockOverlay.active) return false;
    resolveMock(false, true);
    return true;
  }

  function getMockState() {
    if (!mockOverlay) return null;
    return Object.assign({}, mockOverlay);
  }

  function showRewardedVideo(slot, callbacks) {
    const cb = callbacks || {};
    const mode = getMode();
    if (!canShowInRunAd(slot)) {
      const limitErr = { ok: false, rewarded: false, reason: 'quota_exceeded', slot: slot };
      if (cb.onFail) cb.onFail(limitErr);
      return Promise.resolve(limitErr);
    }

    if (isBusy()) {
      return Promise.resolve({ ok: false, rewarded: false, reason: 'ad_busy', slot: slot });
    }

    track('ad_click', { slot: slot, mock: mode !== 'WECHAT_LIVE', mode: mode, targetId: cb.targetId || '' });

    if (mode === 'REVIEW_FREE' || mode === 'MOCK') {
      const isReviewFree = mode === 'REVIEW_FREE';
      const rawTitle = cb.title || SLOT_TITLES[slot] || (isReviewFree ? '职场福利派发' : '激励视频奖励');
      const safeTitle = isReviewFree
        ? rawTitle.replace(/看?激励视频|模拟广告|测试点击率|看视频/g, '免费领取')
        : rawTitle;
      return new Promise(function (resolve) {
        mockOverlay = {
          active: true,
          isReviewFree: isReviewFree,
          mode: mode,
          slot: slot,
          title: safeTitle,
          hint: isReviewFree ? '🎁 职场福利派发中…' : '🎬 精彩推荐播放中…',
          subHint: isReviewFree ? '正在为您派发打工人专属福利，即将生效' : '精彩推荐播放中，即将发放奖励',
          totalSec: mockDuration,
          remainSec: mockDuration,
          completed: false
        };
        activePending = {
          slot: slot,
          mode: mode,
          targetId: cb.targetId || '',
          resolve: resolve,
          onReward: cb.onReward,
          onCancel: cb.onCancel
        };
      });
    }

    // 微信真实流量主激励视频
    if (!wxApi || typeof wxApi.createRewardedVideoAd !== 'function') {
      const noApi = {
        ok: false,
        rewarded: false,
        reason: 'api_unavailable',
        friendlyMsg: '老板把网线拔了，稍后再试',
        slot: slot
      };
      if (cb.onFail) cb.onFail(noApi);
      return Promise.resolve(noApi);
    }

    const adUnitId = resolveRewardUnitId(slot);
    if (!adUnitId) {
      const noUnit = {
        ok: false,
        rewarded: false,
        reason: 'missing_unit_id',
        friendlyMsg: '广告位配置中，请稍后再试',
        slot: slot
      };
      if (cb.onFail) cb.onFail(noUnit);
      return Promise.resolve(noUnit);
    }

    return new Promise(function (resolve) {
      let settled = false;
      realAdShowing = true;
      if (audio && typeof audio.stopBgm === 'function') {
        audio.stopBgm(false);
      }

      function cleanupAudioAndLock() {
        realAdShowing = false;
        if (audio && typeof audio.resumeFromInterruption === 'function') {
          audio.resumeFromInterruption();
        }
      }

      function done(result) {
        if (settled) return;
        settled = true;
        cleanupAudioAndLock();
        resolve(result);
      }

      let ad = rewardedCache[adUnitId];
      if (!ad) {
        ad = wxApi.createRewardedVideoAd({ adUnitId: adUnitId });
        rewardedCache[adUnitId] = ad;
      }

      function onClose(res) {
        if (typeof ad.offClose === 'function') ad.offClose(onClose);
        if (typeof ad.offError === 'function') ad.offError(onError);
        const ended = Boolean(res && res.isEnded);
        if (ended) {
          markInRunSlotUsed(slot);
          track('ad_complete', { slot: slot, mock: false, mode: 'WECHAT_LIVE', targetId: cb.targetId || '' });
          if (cb.onReward) cb.onReward({ slot: slot, mock: false, mode: 'WECHAT_LIVE', targetId: cb.targetId });
          done({ ok: true, rewarded: true, slot: slot, mock: false, mode: 'WECHAT_LIVE' });
        } else {
          if (cb.onCancel) cb.onCancel({ slot: slot, cancelled: true, mock: false });
          done({ ok: false, rewarded: false, cancelled: true, slot: slot, mock: false });
        }
      }

      function onError(err) {
        if (typeof ad.offClose === 'function') ad.offClose(onClose);
        if (typeof ad.offError === 'function') ad.offError(onError);
        const code = err && typeof err.errCode === 'number' ? err.errCode : 0;
        const msg = (code >= 1005 && code <= 1008)
          ? '广告组件准备中，请稍后再试'
          : '老板把网线拔了，稍后再试';
        const failRes = {
          ok: false,
          rewarded: false,
          reason: 'ad_error',
          errCode: code,
          friendlyMsg: msg,
          error: err,
          slot: slot
        };
        if (cb.onFail) cb.onFail(failRes);
        done(failRes);
      }

      if (typeof ad.onClose === 'function') ad.onClose(onClose);
      if (typeof ad.onError === 'function') ad.onError(onError);

      try {
        const showP = ad.show();
        if (showP && typeof showP.catch === 'function') {
          showP.catch(function () {
            if (typeof ad.load === 'function') {
              ad.load()
                .then(function () { return ad.show(); })
                .catch(onError);
            } else {
              onError({ errCode: 1004 });
            }
          });
        }
      } catch (e) {
        onError(e);
      }
    });
  }

  function isInterstitialAllowedScene(scene) {
    return scene === 'result' || scene === 'level_transition';
  }

  function showInterstitial(scene) {
    const mode = getMode();
    if (mode === 'REVIEW_FREE') {
      return Promise.resolve({ ok: false, reason: 'review_free_mode' });
    }
    if (!cfg.INTERSTITIAL_ENABLED) {
      return Promise.resolve({ ok: false, reason: 'disabled_by_config' });
    }
    if (!isInterstitialAllowedScene(scene)) {
      return Promise.resolve({ ok: false, reason: 'blocked_in_gameplay' });
    }
    if (storage && typeof storage.hasRemovedAds === 'function' && storage.hasRemovedAds()) {
      return Promise.resolve({ ok: false, reason: 'ads_removed' });
    }
    const now = Date.now();
    if (now - bootAtMs < (cfg.INTERSTITIAL_BOOT_GRACE_SEC || 60) * 1000) {
      return Promise.resolve({ ok: false, reason: 'boot_grace' });
    }
    if (lastInterstitialAtMs > 0 && now - lastInterstitialAtMs < (cfg.INTERSTITIAL_COOLDOWN_SEC || 90) * 1000) {
      return Promise.resolve({ ok: false, reason: 'cooldown' });
    }

    track('ad_click', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: mode === 'MOCK' });
    if (mode === 'MOCK') {
      lastInterstitialAtMs = now;
      track('ad_complete', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: true });
      return Promise.resolve({ ok: true, mock: true, scene: scene });
    }
    if (!wxApi || typeof wxApi.createInterstitialAd !== 'function' || !isValidUnitId(unitIds.INTERSTITIAL)) {
      return Promise.resolve({ ok: false, reason: 'api_or_unit_unavailable' });
    }
    try {
      const interstitial = wxApi.createInterstitialAd({ adUnitId: unitIds.INTERSTITIAL.trim() });
      if (audio && typeof audio.stopBgm === 'function') audio.stopBgm(false);
      return interstitial.show().then(function () {
        lastInterstitialAtMs = Date.now();
        if (audio && typeof audio.resumeFromInterruption === 'function') audio.resumeFromInterruption();
        track('ad_complete', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: false });
        return { ok: true, mock: false, scene: scene };
      }).catch(function (err) {
        if (audio && typeof audio.resumeFromInterruption === 'function') audio.resumeFromInterruption();
        return { ok: false, reason: 'show_failed', error: err };
      });
    } catch (e) {
      if (audio && typeof audio.resumeFromInterruption === 'function') audio.resumeFromInterruption();
      return Promise.resolve({ ok: false, reason: 'exception', error: e });
    }
  }

  function showBanner(scene, layout) {
    const mode = getMode();
    if (mode !== 'WECHAT_LIVE' || !cfg.BANNER_ENABLED || !isValidUnitId(unitIds.BANNER)) {
      hideBanner();
      return { ok: false, reason: 'disabled_or_not_live' };
    }
    if (!isInterstitialAllowedScene(scene)) {
      hideBanner();
      return { ok: false, reason: 'blocked_in_gameplay' };
    }
    if (storage && typeof storage.hasRemovedAds === 'function' && storage.hasRemovedAds()) {
      return { ok: false, reason: 'ads_removed' };
    }
    if (!wxApi || typeof wxApi.createBannerAd !== 'function') {
      return { ok: false, reason: 'api_unavailable' };
    }
    try {
      const w = (layout && layout.width) || 375;
      const h = (layout && layout.height) || 667;
      const safeBot = (layout && layout.safeBottom) || 12;
      const targetW = Math.min(w, 320);
      if (!bannerInstance) {
        bannerInstance = wxApi.createBannerAd({
          adUnitId: unitIds.BANNER.trim(),
          style: { left: Math.max(0, Math.floor((w - targetW) * 0.5)), top: h - safeBot - 90, width: targetW }
        });
        if (bannerInstance && typeof bannerInstance.onResize === 'function') {
          bannerInstance.onResize(function (res) {
            if (!bannerInstance || !bannerInstance.style) return;
            const bw = (res && res.width) || targetW;
            const bh = (res && res.height) || 90;
            bannerInstance.style.left = Math.max(0, Math.floor((w - bw) * 0.5));
            bannerInstance.style.top = Math.max(0, h - safeBot - bh);
          });
        }
      }
      if (bannerInstance && typeof bannerInstance.show === 'function') {
        bannerInstance.show();
      }
      bannerVisible = true;
      return { ok: true, mock: false, visible: true, scene: scene };
    } catch (e) {
      return { ok: false, reason: 'exception', error: e };
    }
  }

  function hideBanner() {
    bannerVisible = false;
    try {
      if (bannerInstance && typeof bannerInstance.hide === 'function') {
        bannerInstance.hide();
      }
    } catch (e) {}
  }

  return {
    AD_SLOTS: AD_SLOTS,
    getMode: getMode,
    isBusy: isBusy,
    getCtaPrefix: getCtaPrefix,
    preloadAds: preloadAds,
    getAdDebugSummary: getAdDebugSummary,
    resetRunQuota: resetRunQuota,
    getRunQuota: getRunQuota,
    canShowInRunAd: canShowInRunAd,
    recordSlotRefusal: recordSlotRefusal,
    shouldOfferSlot: shouldOfferSlot,
    showRewardedVideo: showRewardedVideo,
    showReviveAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_REVIVE, cb);
    },
    showDoubleSalaryAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_DOUBLE, cb);
    },
    showSkinTrialAd: function (skinId, cb) {
      const optsCb = Object.assign({}, cb || {}, { targetId: skinId });
      return showRewardedVideo(AD_SLOTS.REWARD_SKIN, optsCb);
    },
    showOpeningBuffAd: function (buffId, cb) {
      const optsCb = Object.assign({}, cb || {}, { targetId: buffId });
      return showRewardedVideo(AD_SLOTS.REWARD_BUFF, optsCb);
    },
    showComboSaveAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_COMBO, cb);
    },
    showLunchAllAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_LUNCH_ALL, cb);
    },
    showChallengeAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_CHALLENGE, cb);
    },
    showCheckinDoubleAd: function (cb) {
      return showRewardedVideo(AD_SLOTS.REWARD_CHECKIN, cb);
    },
    showInterstitial: showInterstitial,
    showBanner: showBanner,
    hideBanner: hideBanner,
    isBannerVisible: function () { return bannerVisible; },
    step: step,
    finishMockImmediately: finishMockImmediately,
    cancelMock: cancelMock,
    getMockState: getMockState
  };
}

module.exports = { createAdManager, AD_CONFIG, AD_SLOTS };
