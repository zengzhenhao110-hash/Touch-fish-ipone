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

  // 21 条多角色中文配音
  voice_boss_laowu_warn: 'assets/sfx/voice_boss_laowu_warn.mp3',
  voice_boss_laowu_caught: 'assets/sfx/voice_boss_laowu_caught.mp3',
  voice_boss_lin_warn: 'assets/sfx/voice_boss_lin_warn.mp3',
  voice_boss_lin_caught: 'assets/sfx/voice_boss_lin_caught.mp3',
  voice_boss_hr_warn: 'assets/sfx/voice_boss_hr_warn.mp3',
  voice_boss_hr_caught: 'assets/sfx/voice_boss_hr_caught.mp3',
  voice_boss_laozhou_warn: 'assets/sfx/voice_boss_laozhou_warn.mp3',
  voice_boss_laozhou_caught: 'assets/sfx/voice_boss_laozhou_caught.mp3',

  voice_player_slack: 'assets/sfx/voice_player_slack.mp3',
  voice_player_clutch: 'assets/sfx/voice_player_clutch.mp3',
  voice_player_caught: 'assets/sfx/voice_player_caught.mp3',
  voice_player_offwork: 'assets/sfx/voice_player_offwork.mp3',
  voice_player_lunch: 'assets/sfx/voice_player_lunch.mp3',
  voice_l1_colleague_tease: 'assets/sfx/voice_l1_colleague_tease.mp3',
  voice_l1_first_clear: 'assets/sfx/voice_l1_first_clear.mp3',

  voice_npc_colleague: 'assets/sfx/voice_npc_colleague.mp3',
  voice_npc_colleague_cover: 'assets/sfx/voice_npc_colleague_cover.mp3',
  voice_npc_gossip: 'assets/sfx/voice_npc_gossip.mp3',
  voice_npc_intern: 'assets/sfx/voice_npc_intern.mp3',
  voice_npc_hr_sister: 'assets/sfx/voice_npc_hr_sister.mp3',
  voice_npc_cat: 'assets/sfx/voice_npc_cat.wav'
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
    stopVoice();
    const track = pool[0];
    const o = opts || {};
    try {
      const c = track.ctx;
      c.volume = typeof o.volume === 'number' ? Math.max(0, Math.min(1, o.volume)) : 0.92;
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
      activeVoiceTrack = track;
      return true;
    } catch (e) {
      return false;
    }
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
    isMuted: function () { return muted; },
    setMuted: setMuted,
    toggleMute: toggleMute
  };
}

module.exports = { createAudioManager, SFX_PATHS };
