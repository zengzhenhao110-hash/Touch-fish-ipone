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
  const cfg = Object.assign({}, AD_CONFIG, opts.adConfig || {});
  const unitIds = Object.assign({}, AD_CONFIG.UNIT_IDS, (opts.adConfig && opts.adConfig.UNIT_IDS) || {});
  const mockDuration = typeof cfg.MOCK_DURATION_SEC === 'number' ? cfg.MOCK_DURATION_SEC : 3;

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
  let bannerInstance = null;
  let bannerVisible = false;
  const rewardedCache = {};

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
      track('ad_complete', { slot: pending.slot, mock: true, targetId: pending.targetId || '' });
      if (pending.onReward) pending.onReward({ slot: pending.slot, mock: true, targetId: pending.targetId });
      pending.resolve({ ok: true, rewarded: true, slot: pending.slot, mock: true });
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
    if (!canShowInRunAd(slot)) {
      const limitErr = { ok: false, rewarded: false, reason: 'quota_exceeded', slot: slot };
      if (cb.onFail) cb.onFail(limitErr);
      return Promise.resolve(limitErr);
    }

    track('ad_click', { slot: slot, mock: !!cfg.MOCK_MODE, targetId: cb.targetId || '' });

    if (cfg.MOCK_MODE) {
      if (activePending) {
        return Promise.resolve({ ok: false, rewarded: false, reason: 'ad_busy', slot: slot });
      }
      return new Promise(function (resolve) {
        mockOverlay = {
          active: true,
          slot: slot,
          title: cb.title || SLOT_TITLES[slot] || '模拟激励视频',
          hint: '精彩推荐播放中，即将发放奖励',
          totalSec: mockDuration,
          remainSec: mockDuration,
          completed: false
        };
        activePending = {
          slot: slot,
          targetId: cb.targetId || '',
          resolve: resolve,
          onReward: cb.onReward,
          onCancel: cb.onCancel
        };
      });
    }

    // 微信真实流量主激励视频
    if (!wxApi || typeof wxApi.createRewardedVideoAd !== 'function') {
      const noApi = { ok: false, rewarded: false, reason: 'api_unavailable', slot: slot };
      if (cb.onFail) cb.onFail(noApi);
      return Promise.resolve(noApi);
    }

    const adUnitId = unitIds[slot];
    if (!adUnitId) {
      const noUnit = { ok: false, rewarded: false, reason: 'missing_unit_id', slot: slot };
      if (cb.onFail) cb.onFail(noUnit);
      return Promise.resolve(noUnit);
    }

    return new Promise(function (resolve) {
      let settled = false;
      function done(result) {
        if (settled) return;
        settled = true;
        resolve(result);
      }

      let ad = rewardedCache[slot];
      if (!ad) {
        ad = wxApi.createRewardedVideoAd({ adUnitId: adUnitId });
        rewardedCache[slot] = ad;
      }

      function onClose(res) {
        if (typeof ad.offClose === 'function') ad.offClose(onClose);
        if (typeof ad.offError === 'function') ad.offError(onError);
        const ended = Boolean(res && res.isEnded);
        if (ended) {
          markInRunSlotUsed(slot);
          track('ad_complete', { slot: slot, mock: false, targetId: cb.targetId || '' });
          if (cb.onReward) cb.onReward({ slot: slot, mock: false, targetId: cb.targetId });
          done({ ok: true, rewarded: true, slot: slot, mock: false });
        } else {
          if (cb.onCancel) cb.onCancel({ slot: slot, cancelled: true, mock: false });
          done({ ok: false, rewarded: false, cancelled: true, slot: slot, mock: false });
        }
      }

      function onError(err) {
        if (typeof ad.offClose === 'function') ad.offClose(onClose);
        if (typeof ad.offError === 'function') ad.offError(onError);
        const failRes = {
          ok: false,
          rewarded: false,
          reason: 'ad_error',
          friendlyMsg: '老板把网线拔了，稍后再试',
          error: err,
          slot: slot
        };
        if (cb.onFail) cb.onFail(failRes);
        done(failRes);
      }

      if (typeof ad.onClose === 'function') ad.onClose(onClose);
      if (typeof ad.onError === 'function') ad.onError(onError);

      try {
        ad.show().catch(function () {
          ad.load()
            .then(function () { return ad.show(); })
            .catch(onError);
        });
      } catch (e) {
        onError(e);
      }
    });
  }

  function isInterstitialAllowedScene(scene) {
    return scene === 'result' || scene === 'level_transition';
  }

  function showInterstitial(scene) {
    if (!cfg.INTERSTITIAL_ENABLED) {
      return Promise.resolve({ ok: false, reason: 'disabled_by_config' });
    }
    if (!isInterstitialAllowedScene(scene)) {
      return Promise.resolve({ ok: false, reason: 'blocked_in_gameplay' });
    }
    if (storage && typeof storage.hasRemovedAds === 'function' && storage.hasRemovedAds()) {
      return Promise.resolve({ ok: false, reason: 'ads_removed' });
    }
    track('ad_click', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: !!cfg.MOCK_MODE });
    if (cfg.MOCK_MODE) {
      track('ad_complete', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: true });
      return Promise.resolve({ ok: true, mock: true, scene: scene });
    }
    if (!wxApi || typeof wxApi.createInterstitialAd !== 'function') {
      return Promise.resolve({ ok: false, reason: 'api_unavailable' });
    }
    try {
      const interstitial = wxApi.createInterstitialAd({ adUnitId: unitIds.INTERSTITIAL });
      return interstitial.show().then(function () {
        track('ad_complete', { slot: AD_SLOTS.INTERSTITIAL, scene: scene, mock: false });
        return { ok: true, mock: false, scene: scene };
      }).catch(function (err) {
        return { ok: false, reason: 'show_failed', error: err };
      });
    } catch (e) {
      return Promise.resolve({ ok: false, reason: 'exception', error: e });
    }
  }

  function showBanner(scene, layout) {
    if (!cfg.BANNER_ENABLED) {
      hideBanner();
      return { ok: false, reason: 'disabled_by_config' };
    }
    if (!isInterstitialAllowedScene(scene)) {
      hideBanner();
      return { ok: false, reason: 'blocked_in_gameplay' };
    }
    if (storage && typeof storage.hasRemovedAds === 'function' && storage.hasRemovedAds()) {
      return { ok: false, reason: 'ads_removed' };
    }
    if (cfg.MOCK_MODE) {
      bannerVisible = true;
      return { ok: true, mock: true, visible: true, scene: scene };
    }
    if (!wxApi || typeof wxApi.createBannerAd !== 'function') {
      return { ok: false, reason: 'api_unavailable' };
    }
    try {
      const w = (layout && layout.width) || 375;
      const h = (layout && layout.height) || 667;
      if (!bannerInstance) {
        bannerInstance = wxApi.createBannerAd({
          adUnitId: unitIds.BANNER,
          style: { left: 0, top: h - 90, width: Math.min(w, 320) }
        });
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
