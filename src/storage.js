'use strict';

const {
  UPGRADES, GEAR_UPGRADES, CONSUMABLES, NPC_LEADERBOARD, LEVELS,
  IAP_CONFIG, SKINS, TITLES, DAILY_TASKS_CONFIG,
  CHECKIN_REWARDS, DAILY_CHALLENGES, SLACK_CODEX
} = require('./config');

const STORAGE_KEY = 'moyu_wx_save_v1';
const SCHEMA_VERSION = 3;
const CHECKPOINT_TTL_MS = 7 * 24 * 3600 * 1000;
const CLOUD_SYNC = false; // 预留微信云开发开关，个人主体本地存档默认 false

// 基础敏感词过滤列表（使用 Unicode 转义避免源码明文残留）
const BLOCKED_TERMS = [
  '\u5395\u6240', '\u62c9\u5c4e', '\u8e72\u5751', '\u8c08\u604b\u7231',
  '\u64a9\u59b9', '\u7ea6\u4f1a', '\u62bd\u70df', '\u5185\u8d2d',
  '\u810f\u8bdd', '\u6253\u4eba', '\u8d4c\u535a', '\u8272\u60c5',
  '\u50bb\u903c', '\u64cd\u4f60', '\u5988\u7684', '\u6eda\u86cb', 'fuck', 'shit'
];

function sanitizeNickname(raw, fallback) {
  const def = fallback || '\u5de5\u4f4d\u6218\u795e';
  const cleaned = String(raw || '').replace(/[\r\n\t\x00-\x1f]/g, '').trim().slice(0, 6);
  if (!cleaned) return { ok: false, reason: 'empty', name: def };
  const lower = cleaned.toLowerCase();
  for (let i = 0; i < BLOCKED_TERMS.length; i++) {
    if (lower.indexOf(BLOCKED_TERMS[i]) !== -1) {
      return { ok: false, reason: 'sensitive', name: def };
    }
  }
  return { ok: true, reason: '', name: cleaned };
}

function formatDateKey(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function createDefaultSave(todayStr) {
  const today = todayStr || formatDateKey();
  return {
    schemaVersion: SCHEMA_VERSION,
    unlockedLevel: 1,
    stars: {},
    slackingPoints: 0,
    upgrades: { fishBag: 0, thickSkin: 0, espresso: 0, sofaPad: 0 },
    gossipCodex: [],
    leaderboard: [],
    lastName: '吗喽本喽',
    hasCustomizedName: false,

    // V1 累计荣誉、可用金币与称号收集墙
    totalSalary: 0,
    walletCoins: 0,
    bestSalary: 0,
    highestTitle: '带薪萌新',
    unlockedTitles: [],
    selectedTitleId: null,

    // V1 摸鱼装备库（免费游戏币升级 + 单局消耗品）
    gearUpgrades: { privacyFilm: 0, rearMirror: 0, silentKey: 0, milkTeaFund: 0 },
    consumables: { decoyDoll: 0, icedAmericano: 0, fakeoutRadar: 0 },
    armedConsumables: { decoyDoll: false, icedAmericano: false, fakeoutRadar: false },

    // V1 每日任务（按本地 YYYY-MM-DD 自动刷新）
    daily: {
      date: today,
      salary: 0,
      zeroCatchWins: 0,
      coverOrExtractCount: 0,
      completedIds: [],
      badgeProgress: 0,
      rewardClaimed: false
    },

    // V1 皮肤柜与单局试用状态
    skins: {
      equipped: 'default',
      owned: ['default'],
      trialSkinId: null,
      trialRunsLeft: 0
    },

    // V8 高留存：首通礼包、7日签到、今日挑战、18种图鉴
    l1FirstClearGiftClaimed: false,
    checkinCount: 0,
    lastCheckinDate: '',
    lastChallengeClearDate: '',
    slackCodex: [],
    totalNpcChats: 0,

    // V9 广告降频、每日福利次数与分层引导记录
    adRefuseStreak: {},
    adDailyUsage: { date: today, checkinDouble: 0, challengeAd: 0 },
    guidesSeen: { l2Zone: false, l3Reverse: false, highSusp: false },

    // V12 跨天进度接续与局内断点存档
    lastLevelIdx: 0,
    lastPlayedDate: today,
    lastPlayedAt: 0,
    npcBonds: {},
    activeRunCheckpoint: null,

    // V2 无尽摸鱼狂飙战绩
    endlessBestWave: 0,
    endlessBestSalary: 0,

    // V1 预留支付状态（IAP_CONFIG.ENABLED = false 时不展示任何购买入口）
    iap: {
      removeAds: false,
      ownedProducts: [],
      monthlyPassExpireDate: null
    },

    // V1 本地核心指标埋点
    analytics: {
      firstVisitDate: today,
      activeDates: [today],
      runStartCount: 0,
      runEndCount: 0,
      runWinCount: 0,
      totalRunDurationSec: 0,
      adClicksBySlot: {},
      adCompletesBySlot: {},
      shareClickCount: 0,
      recentRuns: []
    }
  };
}

function createStorage(wxApi) {
  let data = createDefaultSave();

  function mergeSave(raw) {
    const def = createDefaultSave();
    const merged = Object.assign({}, def, raw || {});
    merged.stars = Object.assign({}, def.stars, (raw && raw.stars) || {});
    merged.upgrades = Object.assign({}, def.upgrades, (raw && raw.upgrades) || {});
    merged.gearUpgrades = Object.assign({}, def.gearUpgrades, (raw && raw.gearUpgrades) || {});
    merged.consumables = Object.assign({}, def.consumables, (raw && raw.consumables) || {});
    merged.armedConsumables = Object.assign({}, def.armedConsumables, (raw && raw.armedConsumables) || {});
    merged.daily = Object.assign({}, def.daily, (raw && raw.daily) || {});
    merged.skins = Object.assign({}, def.skins, (raw && raw.skins) || {});
    merged.iap = Object.assign({}, def.iap, (raw && raw.iap) || {});
    merged.analytics = Object.assign({}, def.analytics, (raw && raw.analytics) || {});
    merged.analytics.adClicksBySlot = Object.assign({}, (raw && raw.analytics && raw.analytics.adClicksBySlot) || {});
    merged.analytics.adCompletesBySlot = Object.assign({}, (raw && raw.analytics && raw.analytics.adCompletesBySlot) || {});
    if (!Array.isArray(merged.gossipCodex)) merged.gossipCodex = [];
    if (!Array.isArray(merged.leaderboard)) merged.leaderboard = [];
    if (!Array.isArray(merged.unlockedTitles)) merged.unlockedTitles = [];
    if (!Array.isArray(merged.daily.completedIds)) merged.daily.completedIds = [];
    if (!Array.isArray(merged.skins.owned) || merged.skins.owned.indexOf('default') === -1) {
      merged.skins.owned = ['default'].concat(Array.isArray(merged.skins.owned) ? merged.skins.owned : []);
    }
    if (!Array.isArray(merged.slackCodex)) merged.slackCodex = [];
    if (typeof merged.l1FirstClearGiftClaimed !== 'boolean') merged.l1FirstClearGiftClaimed = false;
    if (typeof merged.checkinCount !== 'number') merged.checkinCount = 0;
    if (typeof merged.lastCheckinDate !== 'string') merged.lastCheckinDate = '';
    if (typeof merged.lastChallengeClearDate !== 'string') merged.lastChallengeClearDate = '';
    if (typeof merged.totalNpcChats !== 'number') merged.totalNpcChats = 0;
    merged.adRefuseStreak = Object.assign({}, def.adRefuseStreak, (raw && raw.adRefuseStreak) || {});
    merged.adDailyUsage = Object.assign({}, def.adDailyUsage, (raw && raw.adDailyUsage) || {});
    merged.guidesSeen = Object.assign({}, def.guidesSeen, (raw && raw.guidesSeen) || {});
    const maxUnlockedIdx = Math.max(0, Math.min(LEVELS.length - 1, (merged.unlockedLevel || 1) - 1));
    if (typeof merged.lastLevelIdx !== 'number' || merged.lastLevelIdx < 0 || merged.lastLevelIdx > maxUnlockedIdx) {
      merged.lastLevelIdx = maxUnlockedIdx;
    }
    if (typeof merged.lastPlayedDate !== 'string' || !merged.lastPlayedDate) {
      merged.lastPlayedDate = def.lastPlayedDate;
    }
    if (typeof merged.lastPlayedAt !== 'number') merged.lastPlayedAt = 0;
    merged.npcBonds = Object.assign({}, (raw && raw.npcBonds) || {});
    if (!merged.activeRunCheckpoint || typeof merged.activeRunCheckpoint !== 'object') {
      merged.activeRunCheckpoint = null;
    }
    merged.schemaVersion = SCHEMA_VERSION;
    if (!Array.isArray(merged.iap.ownedProducts)) merged.iap.ownedProducts = [];
    if (!Array.isArray(merged.analytics.activeDates)) merged.analytics.activeDates = [def.analytics.firstVisitDate];
    if (!Array.isArray(merged.analytics.recentRuns)) merged.analytics.recentRuns = [];
    return merged;
  }

  function save() {
    try {
      if (wxApi && typeof wxApi.setStorageSync === 'function') {
        wxApi.setStorageSync(STORAGE_KEY, data);
      }
    } catch (e) {
      // 忽略极端存储满异常，保证不崩溃
    }
  }

  function ensureDailyReset(nowDate) {
    const today = formatDateKey(nowDate);
    let changed = false;
    if (data.analytics.activeDates.indexOf(today) === -1) {
      data.analytics.activeDates.push(today);
      changed = true;
    }
    if (data.daily.date !== today) {
      const prevBadge = data.daily.badgeProgress || 0;
      data.daily = {
        date: today,
        salary: 0,
        zeroCatchWins: 0,
        coverOrExtractCount: 0,
        completedIds: [],
        badgeProgress: prevBadge,
        rewardClaimed: false
      };
      changed = true;
    }
    if (!data.adDailyUsage || data.adDailyUsage.date !== today) {
      data.adDailyUsage = { date: today, checkinDouble: 0, challengeAd: 0 };
      changed = true;
    }
    if (changed) save();
    return data.daily;
  }

  let previousPlayedDate = '';

  function load() {
    let migrated = false;
    try {
      const raw = wxApi && typeof wxApi.getStorageSync === 'function' ? wxApi.getStorageSync(STORAGE_KEY) : null;
      if (raw && typeof raw === 'object') {
        previousPlayedDate = raw.lastPlayedDate || '';
        migrated = !raw.schemaVersion || raw.schemaVersion < SCHEMA_VERSION;
        data = mergeSave(raw);
      } else if (typeof raw === 'string' && raw.length > 0) {
        const parsed = JSON.parse(raw);
        previousPlayedDate = parsed.lastPlayedDate || '';
        migrated = !parsed.schemaVersion || parsed.schemaVersion < SCHEMA_VERSION;
        data = mergeSave(parsed);
      } else {
        previousPlayedDate = '';
        data = createDefaultSave();
      }
    } catch (e) {
      previousPlayedDate = '';
      data = createDefaultSave();
    }
    ensureDailyReset();
    if (migrated) save();
    return data;
  }

  function setLastLevelIdx(idx) {
    const maxUnlockedIdx = Math.max(0, Math.min(LEVELS.length - 1, (data.unlockedLevel || 1) - 1));
    const safeIdx = Math.max(0, Math.min(maxUnlockedIdx, Math.floor(Number(idx) || 0)));
    data.lastLevelIdx = safeIdx;
    data.lastPlayedDate = formatDateKey();
    data.lastPlayedAt = Date.now();
    save();
    return safeIdx;
  }

  function getResumeLevelIdx() {
    const maxUnlockedIdx = Math.max(0, Math.min(LEVELS.length - 1, (data.unlockedLevel || 1) - 1));
    const idx = typeof data.lastLevelIdx === 'number' ? data.lastLevelIdx : maxUnlockedIdx;
    return Math.max(0, Math.min(maxUnlockedIdx, Math.floor(idx)));
  }

  function saveRunCheckpoint(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return false;
    const lvIdx = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(Number(snapshot.levelIdx) || 0)));
    const now = Date.now();
    data.activeRunCheckpoint = Object.assign({}, snapshot, {
      levelIdx: lvIdx,
      savedAt: now
    });
    data.lastLevelIdx = Math.min(lvIdx, Math.max(0, (data.unlockedLevel || 1) - 1));
    data.lastPlayedDate = formatDateKey();
    data.lastPlayedAt = now;
    save();
    return true;
  }

  function getRunCheckpoint() {
    const cp = data.activeRunCheckpoint;
    if (!cp || typeof cp !== 'object') return null;
    const lvIdx = Math.floor(Number(cp.levelIdx));
    const lv = LEVELS[lvIdx];
    const now = Date.now();
    const expired = !cp.savedAt || (now - cp.savedAt > CHECKPOINT_TTL_MS);
    const invalidElapsed = typeof cp.elapsed !== 'number' || cp.elapsed <= 0 || !lv || cp.elapsed >= lv.duration;
    if (expired || invalidElapsed || lvIdx < 0 || lvIdx >= LEVELS.length) {
      data.activeRunCheckpoint = null;
      save();
      return null;
    }
    return Object.assign({}, cp);
  }

  function clearRunCheckpoint() {
    if (data.activeRunCheckpoint !== null) {
      data.activeRunCheckpoint = null;
      save();
    }
  }

  function setNpcBond(npcId, lv) {
    if (!npcId) return;
    data.npcBonds = data.npcBonds || {};
    data.npcBonds[npcId] = Math.max(0, Math.min(3, Math.floor(Number(lv) || 0)));
    save();
  }

  function getNpcBonds() {
    return Object.assign({}, data.npcBonds || {});
  }

  function isCrossDayReturn() {
    return Boolean(previousPlayedDate && previousPlayedDate !== formatDateKey());
  }

  function flush() {
    save();
    if (CLOUD_SYNC && wxApi && typeof wxApi.cloud === 'object') {
      // 预留微信云开发同步
    }
    return true;
  }

  load();

  function unlockTitle(titleId) {
    const exists = TITLES.some(function (t) { return t.id === titleId; });
    if (!exists) return false;
    if (data.unlockedTitles.indexOf(titleId) === -1) {
      data.unlockedTitles.push(titleId);
      const tObj = TITLES.find(function (t) { return t.id === titleId; });
      if (tObj) data.highestTitle = tObj.name;
      save();
      return true;
    }
    return false;
  }

  function getTitleWall() {
    return TITLES.map(function (t) {
      return {
        id: t.id,
        name: t.name,
        desc: t.desc,
        unlocked: data.unlockedTitles.indexOf(t.id) !== -1,
        selected: data.selectedTitleId === t.id
      };
    });
  }

  function setSelectedTitle(titleId) {
    if (data.unlockedTitles.indexOf(titleId) === -1) return false;
    data.selectedTitleId = titleId;
    save();
    return true;
  }

  function getDailyTasks(nowDate) {
    ensureDailyReset(nowDate);
    const d = data.daily;
    const rows = DAILY_TASKS_CONFIG.map(function (cfg) {
      let cur = 0;
      if (cfg.id === 'daily_salary_500') cur = Math.floor(d.salary || 0);
      else if (cfg.id === 'daily_zero_catch') cur = d.zeroCatchWins || 0;
      else if (cfg.id === 'daily_zone_skill') cur = d.coverOrExtractCount || 0;
      const done = d.completedIds.indexOf(cfg.id) !== -1 || cur >= cfg.target;
      return {
        id: cfg.id,
        label: cfg.label,
        target: cfg.target,
        cur: Math.min(cfg.target, cur),
        done: done
      };
    });
    return {
      date: d.date,
      tasks: rows,
      allDone: rows.every(function (r) { return r.done; }),
      badgeProgress: d.badgeProgress || 0,
      rewardClaimed: !!d.rewardClaimed
    };
  }

  function updateDailyProgress(delta, nowDate) {
    ensureDailyReset(nowDate);
    const d = data.daily;
    const info = delta || {};
    if (info.salaryDelta && info.salaryDelta > 0) {
      d.salary = (d.salary || 0) + Math.floor(info.salaryDelta);
    }
    if (info.zeroCatchWin) {
      d.zeroCatchWins = (d.zeroCatchWins || 0) + 1;
    }
    if (info.coverOrExtract) {
      d.coverOrExtractCount = (d.coverOrExtractCount || 0) + (typeof info.coverOrExtract === 'number' ? info.coverOrExtract : 1);
    }

    const newlyCompleted = [];
    DAILY_TASKS_CONFIG.forEach(function (cfg) {
      if (d.completedIds.indexOf(cfg.id) !== -1) return;
      let val = 0;
      if (cfg.id === 'daily_salary_500') val = d.salary;
      else if (cfg.id === 'daily_zero_catch') val = d.zeroCatchWins;
      else if (cfg.id === 'daily_zone_skill') val = d.coverOrExtractCount;
      if (val >= cfg.target) {
        d.completedIds.push(cfg.id);
        newlyCompleted.push(cfg.id);
      }
    });

    if (d.completedIds.length >= DAILY_TASKS_CONFIG.length && !d.rewardClaimed) {
      d.rewardClaimed = true;
      d.badgeProgress = (d.badgeProgress || 0) + 1;
      unlockTitle('daily_hero');
    }

    save();
    return {
      newlyCompleted: newlyCompleted,
      state: getDailyTasks(nowDate)
    };
  }

  function getSkinsState() {
    const iapEnabled = !!(IAP_CONFIG && IAP_CONFIG.ENABLED);
    const curEq = data.skins.equipped || 'default';
    const curEqValid = curEq === 'default'
      || data.skins.owned.indexOf(curEq) !== -1
      || (data.skins.trialSkinId === curEq && (data.skins.trialRunsLeft || 0) > 0);
    const activeId = curEqValid ? curEq : 'default';
    return SKINS.map(function (s) {
      const owned = s.isDefault || data.skins.owned.indexOf(s.id) !== -1;
      const onTrial = data.skins.trialSkinId === s.id && (data.skins.trialRunsLeft || 0) > 0;
      return {
        id: s.id,
        name: s.name,
        desc: s.desc,
        ico: s.ico,
        lobbyKey: s.lobbyKey,
        slackKey: s.slackKey,
        workKey: s.workKey,
        voiceKey: s.voiceKey,
        perkTag: s.perkTag,
        owned: owned,
        onTrial: onTrial,
        equipped: activeId === s.id,
        canTrialByAd: !owned && !onTrial,
        canBuy: iapEnabled && !owned
      };
    });
  }

  function grantSkinTrial(skinId) {
    const valid = SKINS.some(function (s) { return s.id === skinId && !s.isDefault; });
    if (!valid) return false;
    data.skins.trialSkinId = skinId;
    data.skins.trialRunsLeft = 1;
    data.skins.equipped = skinId;
    save();
    return true;
  }

  function consumeSkinTrial() {
    if (!data.skins.trialSkinId || (data.skins.trialRunsLeft || 0) <= 0) return null;
    const used = data.skins.trialSkinId;
    data.skins.trialRunsLeft = Math.max(0, (data.skins.trialRunsLeft || 0) - 1);
    if (data.skins.trialRunsLeft === 0) {
      data.skins.trialSkinId = null;
      const stillOwned = used === 'default' || data.skins.owned.indexOf(used) !== -1;
      if (data.skins.equipped === used && !stillOwned) {
        data.skins.equipped = 'default';
      }
    }
    save();
    return used;
  }

  function equipSkin(skinId) {
    const isOwned = skinId === 'default' || data.skins.owned.indexOf(skinId) !== -1;
    const isTrial = data.skins.trialSkinId === skinId && (data.skins.trialRunsLeft || 0) > 0;
    if (!isOwned && !isTrial) return false;
    data.skins.equipped = skinId;
    save();
    return true;
  }

  function hasRemovedAds() {
    return !!(IAP_CONFIG && IAP_CONFIG.ENABLED && data.iap && data.iap.removeAds);
  }

  function syncWeChatCloudScore(salary, title) {
    try {
      if (wxApi && typeof wxApi.setUserCloudStorage === 'function') {
        wxApi.setUserCloudStorage({
          KVDataList: [
            { key: 'moyu_best_salary', value: String(Math.floor(salary || 0)) },
            { key: 'moyu_best_title', value: String(title || data.highestTitle || '打工人') }
          ]
        });
        return true;
      }
    } catch (e) {}
    return false;
  }

  function recordSalary(salary, title) {
    const amt = Math.max(0, Math.floor(salary || 0));
    data.totalSalary = (data.totalSalary || 0) + amt;
    data.walletCoins = (data.walletCoins || 0) + amt;
    if (amt > (data.bestSalary || 0)) {
      data.bestSalary = amt;
      if (title) data.highestTitle = title;
      syncWeChatCloudScore(amt, data.highestTitle);
    }
    save();
  }

  function addWalletCoins(amt) {
    const add = Math.max(0, Math.floor(amt || 0));
    data.walletCoins = (data.walletCoins || 0) + add;
    if (typeof data.walletCoins === 'number') {
      // keep existing
    }
    save();
    return data.walletCoins;
  }

  function claimL1FirstClearGift() {
    if (data.l1FirstClearGiftClaimed) return false;
    data.l1FirstClearGiftClaimed = true;
    data.walletCoins = (data.walletCoins || 0) + 300;
    save();
    return true;
  }

  function hasUpgradableGear() {
    if ((data.walletCoins || 0) < 300) return false;
    return GEAR_UPGRADES.some(function (g) {
      const lv = (data.gearUpgrades && data.gearUpgrades[g.id]) || 0;
      return lv === 0 && (data.walletCoins || 0) >= g.costs[0];
    });
  }

  function getCheckinState(nowDate) {
    const today = formatDateKey(nowDate);
    const count = Math.max(0, Math.min(7, data.checkinCount || 0));
    const todayClaimed = data.lastCheckinDate === today;
    const canClaim = !todayClaimed && count < 7;
    const rewards = CHECKIN_REWARDS.map(function (r) {
      return {
        day: r.day,
        type: r.type,
        id: r.id || '',
        amount: r.amount || 0,
        count: r.count || 0,
        ico: r.ico,
        label: r.label,
        shortLabel: r.shortLabel,
        claimed: r.day <= count,
        isNext: canClaim && r.day === count + 1,
        locked: r.day > count + (canClaim ? 1 : 0)
      };
    });
    return { count: count, todayClaimed: todayClaimed, canClaim: canClaim, rewards: rewards };
  }

  function claimCheckin(nowDate) {
    const today = formatDateKey(nowDate);
    const count = Math.max(0, Math.min(7, data.checkinCount || 0));
    if (data.lastCheckinDate === today || count >= 7) {
      return { ok: false, reason: 'already_claimed' };
    }
    const reward = CHECKIN_REWARDS[count];
    if (!reward) return { ok: false };
    data.checkinCount = count + 1;
    data.lastCheckinDate = today;

    if (reward.type === 'coins') {
      data.walletCoins = (data.walletCoins || 0) + reward.amount;
    } else if (reward.type === 'consumable') {
      data.consumables[reward.id] = ((data.consumables && data.consumables[reward.id]) || 0) + (reward.count || 1);
      data.armedConsumables[reward.id] = true;
    } else if (reward.type === 'title') {
      unlockTitle(reward.id);
    } else if (reward.type === 'skin') {
      if (data.skins.owned.indexOf(reward.id) === -1) {
        data.skins.owned.push(reward.id);
      }
      data.skins.equipped = reward.id;
    }
    save();
    return { ok: true, reward: reward, count: data.checkinCount };
  }

  function getTodayChallenge(nowDate) {
    const d = nowDate instanceof Date ? nowDate : new Date();
    const today = formatDateKey(d);
    const dow = d.getDay();
    const ch = DAILY_CHALLENGES[dow] || DAILY_CHALLENGES[0];
    return {
      challenge: ch,
      date: today,
      clearedToday: data.lastChallengeClearDate === today
    };
  }

  function recordChallengeClear(nowDate) {
    const today = formatDateKey(nowDate);
    if (data.lastChallengeClearDate === today) {
      return { granted: false, coins: 0 };
    }
    const info = getTodayChallenge(nowDate);
    const rewardCoins = (info.challenge && info.challenge.rewardCoins) || 400;
    data.lastChallengeClearDate = today;
    data.walletCoins = (data.walletCoins || 0) + rewardCoins;
    save();
    return { granted: true, coins: rewardCoins };
  }

  function unlockSlackCodex(codexId) {
    const entry = SLACK_CODEX.find(function (c) { return c.id === codexId; });
    if (!entry) return null;
    if (data.slackCodex.indexOf(codexId) !== -1) return null;
    data.slackCodex.push(codexId);
    save();
    return entry;
  }

  function getSlackCodexState() {
    const unlockedIds = data.slackCodex || [];
    const count = unlockedIds.length;
    const bonusPct = count >= 18 ? 15 : (count >= 12 ? 10 : (count >= 6 ? 5 : 0));
    return {
      count: count,
      total: SLACK_CODEX.length,
      bonusPct: bonusPct,
      bonusMult: 1 + bonusPct / 100,
      items: SLACK_CODEX.map(function (c) {
        return {
          id: c.id,
          ico: c.ico,
          name: c.name,
          desc: c.desc,
          unlocked: unlockedIds.indexOf(c.id) !== -1
        };
      })
    };
  }

  function incrementTotalNpcChats() {
    data.totalNpcChats = (data.totalNpcChats || 0) + 1;
    save();
    return data.totalNpcChats;
  }

  function recordAdRefusal(slot) {
    if (!slot) return 0;
    data.adRefuseStreak = data.adRefuseStreak || {};
    data.adRefuseStreak[slot] = (data.adRefuseStreak[slot] || 0) + 1;
    save();
    return data.adRefuseStreak[slot];
  }

  function resetAdRefusal(slot) {
    if (!slot) return;
    data.adRefuseStreak = data.adRefuseStreak || {};
    if (data.adRefuseStreak[slot]) {
      data.adRefuseStreak[slot] = 0;
      save();
    }
  }

  function getAdRefusalStreak(slot) {
    return (data.adRefuseStreak && data.adRefuseStreak[slot]) || 0;
  }

  function canUseDailyAd(key) {
    ensureDailyReset();
    return !((data.adDailyUsage && data.adDailyUsage[key]) >= 1);
  }

  function markDailyAdUsed(key) {
    ensureDailyReset();
    data.adDailyUsage = data.adDailyUsage || { date: formatDateKey(), checkinDouble: 0, challengeAd: 0 };
    data.adDailyUsage[key] = (data.adDailyUsage[key] || 0) + 1;
    save();
    return data.adDailyUsage[key];
  }

  function isGuideSeen(key) {
    return !!(data.guidesSeen && data.guidesSeen[key]);
  }

  function markGuideSeen(key) {
    data.guidesSeen = data.guidesSeen || { l2Zone: false, l3Reverse: false, highSusp: false };
    data.guidesSeen[key] = true;
    save();
  }

  function getGearState() {
    return GEAR_UPGRADES.map(function (g) {
      const lv = (data.gearUpgrades && data.gearUpgrades[g.id]) || 0;
      const maxed = lv >= g.maxLv;
      const cost = maxed ? 0 : g.costs[lv];
      return {
        id: g.id,
        ico: g.ico,
        name: g.name,
        desc: g.desc,
        lv: lv,
        maxLv: g.maxLv,
        maxed: maxed,
        cost: cost,
        canBuy: !maxed && (data.walletCoins || 0) >= cost
      };
    });
  }

  function buyGearUpgrade(id) {
    const g = GEAR_UPGRADES.find(function (x) { return x.id === id; });
    if (!g) return false;
    const lv = (data.gearUpgrades && data.gearUpgrades[id]) || 0;
    if (lv >= g.maxLv) return false;
    const cost = g.costs[lv];
    if ((data.walletCoins || 0) < cost) return false;
    data.walletCoins -= cost;
    data.gearUpgrades[id] = lv + 1;
    save();
    return true;
  }

  function getConsumablesState() {
    return CONSUMABLES.map(function (c) {
      const count = (data.consumables && data.consumables[c.id]) || 0;
      const armed = !!(data.armedConsumables && data.armedConsumables[c.id] && count > 0);
      return {
        id: c.id,
        ico: c.ico,
        name: c.name,
        desc: c.desc,
        price: c.price,
        count: count,
        armed: armed,
        canBuy: (data.walletCoins || 0) >= c.price
      };
    });
  }

  function buyConsumable(id) {
    const c = CONSUMABLES.find(function (x) { return x.id === id; });
    if (!c) return false;
    if ((data.walletCoins || 0) < c.price) return false;
    data.walletCoins -= c.price;
    data.consumables[id] = ((data.consumables && data.consumables[id]) || 0) + 1;
    data.armedConsumables[id] = true;
    save();
    return true;
  }

  function toggleArmConsumable(id) {
    const count = (data.consumables && data.consumables[id]) || 0;
    if (count <= 0) {
      data.armedConsumables[id] = false;
      save();
      return false;
    }
    data.armedConsumables[id] = !data.armedConsumables[id];
    save();
    return data.armedConsumables[id];
  }

  function consumeArmedConsumables() {
    const used = { decoyDoll: false, icedAmericano: false, fakeoutRadar: false };
    Object.keys(used).forEach(function (id) {
      if (data.armedConsumables[id] && (data.consumables[id] || 0) > 0) {
        data.consumables[id] -= 1;
        used[id] = true;
        if (data.consumables[id] <= 0) data.armedConsumables[id] = false;
      }
    });
    save();
    return used;
  }

  function trackEvent(eventName, payload) {
    const p = payload || {};
    const a = data.analytics;
    ensureDailyReset();

    if (eventName === 'run_start') {
      a.runStartCount = (a.runStartCount || 0) + 1;
    } else if (eventName === 'run_end') {
      a.runEndCount = (a.runEndCount || 0) + 1;
      if (p.won) a.runWinCount = (a.runWinCount || 0) + 1;
      a.totalRunDurationSec = (a.totalRunDurationSec || 0) + Math.max(0, Number(p.durationSec) || 0);
      a.recentRuns.push({
        date: formatDateKey(),
        levelId: p.levelId || 1,
        durationSec: Math.round(Number(p.durationSec) || 0),
        caughtCount: p.caughtCount || 0,
        won: !!p.won,
        salary: Math.floor(p.salary || 0)
      });
      if (a.recentRuns.length > 20) a.recentRuns = a.recentRuns.slice(-20);
    } else if (eventName === 'ad_click') {
      const slot = p.slot || 'UNKNOWN';
      a.adClicksBySlot[slot] = (a.adClicksBySlot[slot] || 0) + 1;
    } else if (eventName === 'ad_complete') {
      const slot = p.slot || 'UNKNOWN';
      a.adCompletesBySlot[slot] = (a.adCompletesBySlot[slot] || 0) + 1;
    } else if (eventName === 'share_click') {
      a.shareClickCount = (a.shareClickCount || 0) + 1;
    }

    save();

    try {
      if (wxApi && typeof wxApi.reportEvent === 'function') {
        wxApi.reportEvent(eventName, p);
      }
    } catch (e) {}
  }

  function getAnalyticsSummary() {
    const a = data.analytics;
    const totalAdClicks = Object.keys(a.adClicksBySlot).reduce(function (acc, k) {
      return acc + (a.adClicksBySlot[k] || 0);
    }, 0);
    const totalAdCompletes = Object.keys(a.adCompletesBySlot).reduce(function (acc, k) {
      return acc + (a.adCompletesBySlot[k] || 0);
    }, 0);
    const runs = a.runEndCount || 0;
    const started = a.runStartCount || 0;

    return {
      firstVisitDate: a.firstVisitDate,
      activeDays: a.activeDates.length,
      retainedNextDay: a.activeDates.length > 1,
      runStartCount: started,
      runEndCount: runs,
      runWinCount: a.runWinCount || 0,
      completionRate: started > 0 ? Number((runs / started).toFixed(3)) : 0,
      winRate: runs > 0 ? Number(((a.runWinCount || 0) / runs).toFixed(3)) : 0,
      avgRunDurationSec: runs > 0 ? Math.round((a.totalRunDurationSec || 0) / runs) : 0,
      totalAdClicks: totalAdClicks,
      totalAdCompletes: totalAdCompletes,
      avgAdsPerRun: runs > 0 ? Number((totalAdCompletes / runs).toFixed(2)) : 0,
      adClicksBySlot: Object.assign({}, a.adClicksBySlot),
      adCompletesBySlot: Object.assign({}, a.adCompletesBySlot),
      shareClickCount: a.shareClickCount || 0,
      shareRate: runs > 0 ? Number(((a.shareClickCount || 0) / runs).toFixed(3)) : 0
    };
  }

  return {
    get: function () { return data; },
    reload: load,
    setName: function (name, markCustomized) {
      const oldName = data.lastName;
      const res = sanitizeNickname(name, oldName || '工位战神');
      const clean = res.name;
      data.lastName = clean;
      if (markCustomized) data.hasCustomizedName = true;
      if (oldName && oldName !== clean && Array.isArray(data.leaderboard)) {
        data.leaderboard.forEach(function (entry) {
          if (entry && entry.name === oldName) entry.name = clean;
        });
      }
      save();
      return clean;
    },
    hasCustomizedName: function () {
      return !!data.hasCustomizedName;
    },
    sanitizeNickname: sanitizeNickname,
    addPoints: function (pts) {
      data.slackingPoints += Math.max(0, Math.floor(pts));
      save();
    },
    unlockGossip: function (cardId) {
      if (data.gossipCodex.indexOf(cardId) === -1) {
        data.gossipCodex.push(cardId);
        save();
      }
    },
    recordLevel: function (levelId, stars, won) {
      if (won) {
        data.stars[levelId] = Math.max(data.stars[levelId] || 0, stars);
        if (levelId < LEVELS.length) {
          data.unlockedLevel = Math.max(data.unlockedLevel, levelId + 1);
          data.lastLevelIdx = Math.min(LEVELS.length - 1, levelId);
        } else {
          data.lastLevelIdx = LEVELS.length - 1;
        }
      }
      data.lastPlayedDate = formatDateKey();
      data.lastPlayedAt = Date.now();
      save();
    },
    buyUpgrade: function (id) {
      const u = UPGRADES.find(function (x) { return x.id === id; });
      if (!u) return false;
      const lv = data.upgrades[id] || 0;
      if (lv >= u.maxLv) return false;
      const cost = u.baseCost + lv * u.stepCost;
      if (data.slackingPoints < cost) return false;
      data.slackingPoints -= cost;
      data.upgrades[id] = lv + 1;
      save();
      return true;
    },
    saveScore: function (name, salary, title) {
      const res = sanitizeNickname(name || data.lastName || '吗喽本喽', data.lastName || '吗喽本喽');
      const clean = res.name;
      const sc = Math.floor(salary);
      data.lastName = clean;
      const existing = data.leaderboard.find(function (x) { return x.name === clean; });
      if (existing) {
        if (sc >= existing.score) {
          existing.score = sc;
          existing.tag = title;
        }
      } else {
        data.leaderboard.push({ name: clean, tag: title, score: sc });
      }
      data.leaderboard.sort(function (a, b) { return b.score - a.score; });
      data.leaderboard = data.leaderboard.slice(0, 8);
      if (sc > (data.bestSalary || 0)) {
        data.bestSalary = sc;
        if (title) data.highestTitle = title;
        syncWeChatCloudScore(sc, data.highestTitle);
      }
      save();
      return clean;
    },
    getLeaderboard: function () {
      const rows = NPC_LEADERBOARD.map(function (x) {
        return { name: x.name, tag: x.tag, score: x.score, isPlayer: false };
      });
      (data.leaderboard || []).forEach(function (p) {
        rows.push({ name: p.name, tag: p.tag || '摸鱼达人', score: p.score, isPlayer: true });
      });
      // 动态生成 2 名“只比你高一点”的追赶型 NPC 对手
      const anchor = Math.max(data.bestSalary || 0, 120);
      const dynamicRivals = [
        { name: '同事阿强', tag: '动态追赶对手', score: Math.floor(anchor + 45), isPlayer: false },
        { name: '卷王小李', tag: '动态追赶对手', score: Math.floor(anchor + 135), isPlayer: false }
      ];
      dynamicRivals.forEach(function (r) {
        if (!rows.some(function (x) { return x.name === r.name; })) {
          rows.push(r);
        }
      });
      rows.sort(function (a, b) { return b.score - a.score; });
      return rows;
    },
    getNextRival: function (currentSalary) {
      const cur = Math.floor(currentSalary || 0);
      const rows = this.getLeaderboard().filter(function (x) { return !x.isPlayer && x.score > cur; });
      if (rows.length === 0) return null;
      rows.sort(function (a, b) { return a.score - b.score; });
      const r = rows[0];
      return { name: r.name, score: r.score, gap: r.score - cur };
    },

    // V1 新增接口
    ensureDailyReset: ensureDailyReset,
    getDailyTasks: getDailyTasks,
    updateDailyProgress: updateDailyProgress,
    unlockTitle: unlockTitle,
    getTitleWall: getTitleWall,
    setSelectedTitle: setSelectedTitle,
    getSkinsState: getSkinsState,
    grantSkinTrial: grantSkinTrial,
    consumeSkinTrial: consumeSkinTrial,
    equipSkin: equipSkin,
    hasRemovedAds: hasRemovedAds,
    syncWeChatCloudScore: syncWeChatCloudScore,
    recordSalary: recordSalary,
    addWalletCoins: addWalletCoins,
    claimL1FirstClearGift: claimL1FirstClearGift,
    hasUpgradableGear: hasUpgradableGear,
    getCheckinState: getCheckinState,
    claimCheckin: claimCheckin,
    getTodayChallenge: getTodayChallenge,
    recordChallengeClear: recordChallengeClear,
    unlockSlackCodex: unlockSlackCodex,
    getSlackCodexState: getSlackCodexState,
    incrementTotalNpcChats: incrementTotalNpcChats,
    recordAdRefusal: recordAdRefusal,
    resetAdRefusal: resetAdRefusal,
    getAdRefusalStreak: getAdRefusalStreak,
    canUseDailyAd: canUseDailyAd,
    markDailyAdUsed: markDailyAdUsed,
    isGuideSeen: isGuideSeen,
    markGuideSeen: markGuideSeen,
    getGearState: getGearState,
    buyGearUpgrade: buyGearUpgrade,
    getConsumablesState: getConsumablesState,
    buyConsumable: buyConsumable,
    toggleArmConsumable: toggleArmConsumable,
    consumeArmedConsumables: consumeArmedConsumables,
    trackEvent: trackEvent,
    getAnalyticsSummary: getAnalyticsSummary,
    setLastLevelIdx: setLastLevelIdx,
    getResumeLevelIdx: getResumeLevelIdx,
    saveRunCheckpoint: saveRunCheckpoint,
    getRunCheckpoint: getRunCheckpoint,
    clearRunCheckpoint: clearRunCheckpoint,
    setNpcBond: setNpcBond,
    getNpcBonds: getNpcBonds,
    isCrossDayReturn: isCrossDayReturn,
    flush: flush,
    recordEndless: function (wave, salary) {
      const w = Math.max(1, Math.floor(wave || 1));
      const s = Math.max(0, Math.floor(salary || 0));
      if (w > (data.endlessBestWave || 0)) data.endlessBestWave = w;
      if (s > (data.endlessBestSalary || 0)) data.endlessBestSalary = s;
      data.totalSalary = (data.totalSalary || 0) + s;
      data.walletCoins = (data.walletCoins || 0) + s;
      const clean = data.lastName || '吗喽本喽';
      const tag = '无尽狂飙·第' + w + '波';
      const existing = data.leaderboard.find(function (x) { return x.name === clean; });
      if (existing) {
        if (s >= existing.score) {
          existing.score = s;
          existing.tag = tag;
        }
      } else {
        data.leaderboard.push({ name: clean, tag: tag, score: s });
      }
      data.leaderboard.sort(function (a, b) { return b.score - a.score; });
      data.leaderboard = data.leaderboard.slice(0, 8);
      save();
      return { bestWave: data.endlessBestWave, bestSalary: data.endlessBestSalary };
    }
  };
}

module.exports = { createStorage, STORAGE_KEY, SCHEMA_VERSION, formatDateKey };
