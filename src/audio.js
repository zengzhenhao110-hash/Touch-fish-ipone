'use strict';

const SFX_PATHS = {
  bgm: 'assets/sfx/bgm_office_comedy.wav',
  warn: 'assets/sfx/sfx_warn_heartbeat.wav',
  caught: 'assets/sfx/caught.wav',
  coin: 'assets/sfx/sfx_coin_soft.wav',
  work: 'assets/sfx/sfx_work_soft.wav',
  win: 'assets/sfx/win.wav',
  bubble: 'assets/sfx/sfx_bubble_pop.wav',
  ult: 'assets/sfx/sfx_ult_bluescreen.wav',
  clutchShowtime: 'assets/sfx/sfx_clutch_showtime.wav',
  keyMash: 'assets/sfx/sfx_key_mash.wav',
  sneakSteps: 'assets/sfx/sfx_sneak_steps.wav',
  doorWhoosh: 'assets/sfx/sfx_door_whoosh.wav',
  lunchBell: 'assets/sfx/sfx_lunch_bell.wav',
  codexUnlock: 'assets/sfx/sfx_codex_unlock.wav',
  checkinReward: 'assets/sfx/sfx_checkin_reward.wav',
  adRewardFanfare: 'assets/sfx/sfx_ad_reward_fanfare.wav',
  comboBreakAlert: 'assets/sfx/sfx_combo_break_alert.wav',
  skinEquip: 'assets/sfx/sfx_skin_equip.wav',

  // 21 条多角色中文配音
  voice_boss_laowu_warn: 'assets/sfx/voice_boss_laowu_warn.mp3',
  voice_boss_laowu_caught: 'assets/sfx/voice_boss_laowu_caught.mp3',
  voice_boss_lin_warn: 'assets/sfx/voice_boss_lin_warn.mp3',
  voice_boss_lin_caught: 'assets/sfx/voice_boss_lin_caught.mp3',
  voice_boss_hr_warn: 'assets/sfx/voice_boss_hr_warn.mp3',
  voice_boss_hr_caught: 'assets/sfx/voice_boss_hr_caught.mp3',
  voice_boss_laozhou_warn: 'assets/sfx/voice_boss_laozhou_warn.mp3',
  voice_boss_laozhou_caught: 'assets/sfx/voice_boss_laozhou_caught.mp3',
  voice_boss_chairman_warn: 'assets/sfx/voice_boss_chairman_warn.mp3',
  voice_boss_chairman_caught: 'assets/sfx/voice_boss_chairman_caught.mp3',
  voice_boss_director_warn: 'assets/sfx/voice_boss_director_warn.mp3',
  voice_boss_director_caught: 'assets/sfx/voice_boss_director_caught.mp3',

  voice_player_slack: 'assets/sfx/voice_player_slack.mp3',
  voice_player_clutch: 'assets/sfx/voice_player_clutch.mp3',
  voice_player_caught: 'assets/sfx/voice_player_caught.mp3',
  voice_player_offwork: 'assets/sfx/voice_player_offwork.mp3',
  voice_player_lunch: 'assets/sfx/voice_player_lunch.mp3',
  voice_l1_colleague_tease: 'assets/sfx/voice_l1_colleague_tease.mp3',
  voice_l1_first_clear: 'assets/sfx/voice_l1_first_clear.mp3',
  voice_l1_tutorial_start: 'assets/sfx/voice_l1_tutorial_start.mp3',
  voice_ad_double_cheer: 'assets/sfx/voice_ad_double_cheer.mp3',
  voice_lunch_all_in: 'assets/sfx/voice_lunch_all_in.mp3',
  voice_skin_suit: 'assets/sfx/voice_skin_suit.mp3',
  voice_skin_coder: 'assets/sfx/voice_skin_coder.mp3',
  voice_skin_balcony: 'assets/sfx/voice_skin_balcony.mp3',

  voice_npc_colleague: 'assets/sfx/voice_npc_colleague.mp3',
  voice_npc_colleague_cover: 'assets/sfx/voice_npc_colleague_cover.mp3',
  voice_npc_gossip: 'assets/sfx/voice_npc_gossip.mp3',
  voice_npc_intern: 'assets/sfx/voice_npc_intern.mp3',
  voice_npc_hr_sister: 'assets/sfx/voice_npc_hr_sister.mp3',
  voice_npc_cat: 'assets/sfx/voice_npc_cat.wav',
  voice_npc_train: 'assets/sfx/voice_npc_train.mp3',
  voice_npc_canteen: 'assets/sfx/voice_npc_canteen.mp3',
  voice_npc_delivery: 'assets/sfx/voice_npc_delivery.mp3',
  voice_npc_camp: 'assets/sfx/voice_npc_camp.mp3',
  voice_npc_live: 'assets/sfx/voice_npc_live.mp3',
  voice_npc_print: 'assets/sfx/voice_npc_print.mp3',
  voice_npc_gala: 'assets/sfx/voice_npc_gala.mp3',
  voice_npc_dog: 'assets/sfx/voice_npc_dog.wav',
  voice_welcome_back: 'assets/sfx/voice_welcome_back.mp3',
  voice_save_ok: 'assets/sfx/voice_save_ok.mp3',
  voice_ad_welfare_ok: 'assets/sfx/voice_ad_welfare_ok.mp3'
};

const MUTE_KEY = 'moyu_wx_muted';

function createAudioManager(wxApi) {
  let muted = false;
  let unlocked = false;
  const pools = {};
  const cursors = {};
  let bgmTrack = null;
  let bgmPlaying = false;
  let bgmWantPlaying = false;
  let activeVoiceTrack = null;
  let activeVoicePriority = 0;
  let activeVoiceEndsAt = 0;
  const voiceLastPlayedByPrio = { 1: 0, 2: 0, 3: 0 };

  try {
    if (wxApi && typeof wxApi.getStorageSync === 'function') {
      const saved = wxApi.getStorageSync(MUTE_KEY);
      if (typeof saved === 'boolean') muted = saved;
    }
  } catch (e) {}

  function createTrack(src) {
    try {
      if (wxApi && typeof wxApi.createInnerAudioContext === 'function') {
        const ctx = wxApi.createInnerAudioContext();
        ctx.src = src;
        return { kind: 'wx', ctx: ctx };
      }
    } catch (e) {}

    try {
      if (typeof Audio === 'function') {
        const el = new Audio(src);
        el.preload = 'auto';
        return { kind: 'html', ctx: el };
      }
    } catch (e) {}

    return null;
  }

  function getPool(name) {
    if (pools[name]) return pools[name];
    const src = SFX_PATHS[name];
    if (!src) return [];
    const size = name === 'coin' ? 2 : 1;
    const list = [];
    for (let i = 0; i < size; i++) {
      const track = createTrack(src);
      if (track) list.push(track);
    }
    pools[name] = list;
    cursors[name] = 0;
    return list;
  }

  function ensureBgmTrack() {
    if (!bgmTrack && SFX_PATHS.bgm) {
      bgmTrack = createTrack(SFX_PATHS.bgm);
      if (bgmTrack) {
        try {
          bgmTrack.ctx.loop = true;
          bgmTrack.ctx.volume = 0.25;
        } catch (e) {}
      }
    }
    return bgmTrack;
  }

  function startBgm() {
    bgmWantPlaying = true;
    if (muted || !unlocked) return false;
    const track = ensureBgmTrack();
    if (!track || bgmPlaying) return false;
    try {
      const c = track.ctx;
      c.loop = true;
      c.volume = 0.25;
      const p = c.play();
      if (p && typeof p.catch === 'function') p.catch(function () { bgmPlaying = false; });
      bgmPlaying = true;
      return true;
    } catch (e) {
      bgmPlaying = false;
      return false;
    }
  }

  function stopBgm(clearWant) {
    if (clearWant !== false) bgmWantPlaying = false;
    bgmPlaying = false;
    if (!bgmTrack) return;
    try {
      if (typeof bgmTrack.ctx.pause === 'function') bgmTrack.ctx.pause();
    } catch (e) {}
  }

  function stopVoice() {
    if (!activeVoiceTrack) return;
    try {
      const c = activeVoiceTrack.ctx;
      if (typeof c.stop === 'function') c.stop();
      else if (typeof c.pause === 'function') {
        c.pause();
        c.currentTime = 0;
      }
    } catch (e) {}
    activeVoiceTrack = null;
    activeVoicePriority = 0;
    activeVoiceEndsAt = 0;
  }

  function getVoicePriority(name, opts) {
    if (opts && typeof opts.priority === 'number') return opts.priority;
    const s = String(name || '');
    if (s.indexOf('voice_boss_') === 0) return 3;
    if (s.indexOf('voice_player_') === 0 || s.indexOf('voice_l1_first_clear') === 0 || s.indexOf('voice_l1_tutorial') === 0 || s.indexOf('voice_ad_') === 0 || s.indexOf('voice_lunch_') === 0) return 2;
    return 1;
  }

  function unlock() {
    if (!unlocked) {
      unlocked = true;
      const bgm = ensureBgmTrack();
      const primeList = (bgm ? [bgm] : []).concat(
        getPool('coin'),
        getPool('work'),
        getPool('warn')
      );
      if (!muted) {
        primeList.forEach(function (tr) {
          if (!tr || !tr.ctx || tr.kind !== 'html') return;
          try {
            const c = tr.ctx;
            const prevVol = typeof c.volume === 'number' ? c.volume : 1;
            c.volume = 0;
            const p = c.play();
            const finishPrime = function () {
              try {
                if (tr === bgmTrack && bgmWantPlaying) {
                  c.volume = 0.25;
                  return;
                }
                c.pause();
                c.currentTime = 0;
                c.volume = prevVol;
              } catch (e) {}
            };
            if (p && typeof p.then === 'function') {
              p.then(finishPrime).catch(finishPrime);
            } else {
              finishPrime();
            }
          } catch (e) {}
        });
      }
    }
    if (bgmWantPlaying && !bgmPlaying && !muted) {
      startBgm();
    }
  }

  function play(name, opts) {
    if (muted) return false;
    const pool = getPool(name);
    if (!pool || pool.length === 0) return false;

    const idx = cursors[name] % pool.length;
    cursors[name] = idx + 1;
    const track = pool[idx];
    const o = opts || {};

    try {
      const c = track.ctx;
      if (typeof o.volume === 'number') c.volume = Math.max(0, Math.min(1, o.volume));
      if (typeof o.playbackRate === 'number' && 'playbackRate' in c) {
        c.playbackRate = o.playbackRate;
      }
      if (track.kind === 'wx') {
        if (typeof c.stop === 'function') {
          try { c.stop(); } catch (e) {}
        }
        if (typeof c.play === 'function') {
          const p = c.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } else {
        c.currentTime = 0;
        const p = c.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function playVoice(name, opts) {
    if (muted) return false;
    const pool = getPool(name);
    if (!pool || pool.length === 0) {
      const keyStr = String(name || '');
      if (keyStr.indexOf('_warn') !== -1) return play('warn', opts);
      if (keyStr.indexOf('_caught') !== -1) return play('caught', opts);
      return false;
    }
    const o = opts || {};
    const now = Date.now();
    const prio = getVoicePriority(name, o);
    if (activeVoiceTrack && now < activeVoiceEndsAt && prio < activeVoicePriority) {
      return false;
    }
    const cooldownMs = typeof o.cooldownMs === 'number' ? o.cooldownMs : 2500;
    if (!o.force && (now - (voiceLastPlayedByPrio[prio] || 0)) < cooldownMs) {
      return false;
    }

    stopVoice();
    const track = pool[0];
    try {
      const c = track.ctx;
      c.volume = typeof o.volume === 'number' ? Math.max(0, Math.min(1, o.volume)) : 0.92;
      const clearActive = function () {
        if (activeVoiceTrack === track) {
          activeVoiceTrack = null;
          activeVoicePriority = 0;
          activeVoiceEndsAt = 0;
        }
      };
      if (track.kind === 'wx') {
        if (typeof c.onEnded === 'function' && !track._endedBound) {
          track._endedBound = true;
          c.onEnded(clearActive);
        }
        if (typeof c.stop === 'function') {
          try { c.stop(); } catch (e) {}
        }
        if (typeof c.play === 'function') {
          const p = c.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } else {
        if (typeof c.addEventListener === 'function' && !track._endedBound) {
          track._endedBound = true;
          c.addEventListener('ended', clearActive);
        }
        c.currentTime = 0;
        const p = c.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      activeVoiceTrack = track;
      activeVoicePriority = prio;
      activeVoiceEndsAt = now + 4500;
      voiceLastPlayedByPrio[prio] = now;
      return true;
    } catch (e) {
      return false;
    }
  }

  function resumeFromInterruption() {
    if (muted) return false;
    if (bgmWantPlaying) {
      bgmPlaying = false;
      return startBgm();
    }
    return false;
  }

  function setMuted(val) {
    muted = !!val;
    if (muted) {
      stopBgm(false);
      stopVoice();
    } else if (bgmWantPlaying) {
      startBgm();
    }
    try {
      if (wxApi && typeof wxApi.setStorageSync === 'function') {
        wxApi.setStorageSync(MUTE_KEY, muted);
      }
    } catch (e) {}
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  return {
    SFX_PATHS: SFX_PATHS,
    unlock: unlock,
    play: play,
    playVoice: playVoice,
    stopVoice: stopVoice,
    startBgm: startBgm,
    stopBgm: stopBgm,
    resumeFromInterruption: resumeFromInterruption,
    isMuted: function () { return muted; },
    setMuted: setMuted,
    toggleMute: toggleMute
  };
}

module.exports = { createAudioManager, SFX_PATHS };
