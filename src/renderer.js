'use strict';

const {
  GAME_META, IAP_CONFIG, AD_CONFIG, ASSET_PATHS, CONFIG, ZONES, LEVELS,
  BOSS_PROFILES, NPC_PROFILES, SCENE_LAYOUT,
  OPENING_BUFFS, UPGRADES, ULT_SKILLS, SKINS
} = require('./config');

function getSkinMeta(skinId) {
  return SKINS.find(function (s) { return s.id === skinId; }) || SKINS[0];
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x;
}

function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1.5;
    ctx.stroke();
  }
}

function drawTextEllipsis(ctx, text, x, y, maxW) {
  let s = String(text || '');
  if (ctx.measureText(s).width <= maxW) {
    ctx.fillText(s, x, y);
    return;
  }
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) {
    s = s.slice(0, -1);
  }
  ctx.fillText(s + '…', x, y);
}

function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines) {
  const chars = String(text || '').split('');
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxW && line.length > 0) {
      lines.push(line);
      line = chars[i];
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const count = maxLines ? Math.min(lines.length, maxLines) : lines.length;
  const startY = y - ((count - 1) * lineH) * 0.5;
  for (let j = 0; j < count; j++) {
    ctx.fillText(lines[j], x, startY + j * lineH);
  }
}

function elasticScale(elapsed) {
  const t = Math.max(0, Math.min(1, (elapsed || 0) / 0.35));
  if (t >= 1) return 1;
  return 0.72 + 0.28 * Math.sin(t * Math.PI * 0.65) / Math.sin(Math.PI * 0.65);
}

function loadImageEntry(wxApi, src) {
  const entry = { img: null, loaded: false, failed: false };
  if (!src) return entry;
  try {
    let img = null;
    if (wxApi && typeof wxApi.createImage === 'function') {
      img = wxApi.createImage();
    } else if (typeof Image === 'function') {
      img = new Image();
    }
    if (!img) {
      entry.failed = true;
      return entry;
    }
    img.onload = function () { entry.loaded = true; };
    img.onerror = function () { entry.failed = true; };
    img.src = src;
    entry.img = img;
  } catch (e) {
    entry.failed = true;
  }
  return entry;
}

function drawCoverImage(ctx, entry, x, y, w, h) {
  if (!entry || !entry.loaded || entry.failed || !entry.img) return false;
  const img = entry.img;
  const iw = img.width || 1;
  const ih = img.height || 1;
  if (iw <= 0 || ih <= 0) return false;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) * 0.5;
  const dy = y + (h - dh) * 0.5;
  try {
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  } catch (e) {
    return false;
  }
}

function drawSpriteBottom(ctx, entry, cx, bottomY, size, bottomFade) {
  if (!entry || !entry.loaded || entry.failed || !entry.img) return false;
  try {
    const x = cx - size * 0.5;
    const y = bottomY - size;
    ctx.drawImage(entry.img, x, y, size, size);
    if (bottomFade) {
      const fadeH = Math.max(16, size * 0.24);
      const grad = ctx.createLinearGradient(0, bottomY - fadeH, 0, bottomY + 2);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, bottomY - fadeH, size, fadeH + 2);
    }
    return true;
  } catch (e) {
    return false;
  }
}

function drawContactShadow(ctx, cx, footY, rx, ry) {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.26)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpeechBubble(ctx, text, cx, topY, bg, border, textCol, maxW, screenW) {
  if (!text) return;
  ctx.save();
  ctx.font = 'bold 11px sans-serif';
  const limit = maxW || 168;
  const maxLineW = Math.max(40, limit - 16);
  const raw = String(text);
  const lines = [];
  if (ctx.measureText(raw).width <= maxLineW) {
    lines.push(raw);
  } else {
    let line1 = '';
    let idx = 0;
    while (idx < raw.length) {
      const ch = raw[idx];
      if (ctx.measureText(line1 + ch).width > maxLineW && line1.length > 0) break;
      line1 += ch;
      idx++;
    }
    let line2 = raw.slice(idx);
    if (line2 && ctx.measureText(line2).width > maxLineW) {
      while (line2.length > 1 && ctx.measureText(line2 + '…').width > maxLineW) {
        line2 = line2.slice(0, -1);
      }
      line2 += '…';
    }
    lines.push(line1);
    if (line2) lines.push(line2);
  }

  let widest = 0;
  lines.forEach(function (ln) {
    widest = Math.max(widest, ctx.measureText(ln).width);
  });
  const tw = Math.min(limit, Math.max(56, widest + 20));
  const sw = screenW || 390;
  const bx = Math.max(8, Math.min(sw - tw - 8, cx - tw * 0.5));
  const tailX = Math.max(bx + 12, Math.min(bx + tw - 12, cx));
  const bh = lines.length > 1 ? 40 : 25;
  const by = topY - bh;
  const fillCol = bg || '#FFFDF5';
  const strokeCol = border || '#2B1B12';
  fillRoundRect(ctx, bx, by, tw, bh, 12.5, fillCol, strokeCol, 1.6);
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tailX - 5, topY - 1);
  ctx.lineTo(tailX, topY + 7);
  ctx.lineTo(tailX + 5, topY - 1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tailX - 4.5, topY - 2);
  ctx.lineTo(tailX + 4.5, topY - 2);
  ctx.lineTo(tailX, topY + 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = textCol || '#1E293B';
  ctx.textAlign = 'center';
  if (lines.length === 1) {
    ctx.fillText(lines[0], bx + tw * 0.5, by + 16.5);
  } else {
    ctx.fillText(lines[0], bx + tw * 0.5, by + 15.5);
    ctx.fillText(lines[1], bx + tw * 0.5, by + 31.5);
  }
  ctx.restore();
}

function createRenderer(canvas, layout, wxApi) {
  const ctx = canvas.getContext('2d');
  let hitRects = [];

  const assets = {};
  const loadedAssets = {};
  const CORE_ASSET_KEYS = [
    'bg_desk', 'bg_colleague', 'bg_pantry', 'bg_rest',
    'char_malou_lobby', 'char_malou_slack', 'char_malou_work', 'char_malou_work_away', 'char_malou_offwork',
    'char_malou_suit_slack', 'char_malou_suit_work', 'char_malou_coder_slack', 'char_malou_coder_work', 'char_malou_balcony_slack', 'char_malou_balcony_work',
    'char_malou_suit_run', 'char_malou_coder_run', 'char_malou_balcony_run', 'char_malou_suit_panic', 'char_malou_coder_panic', 'char_malou_balcony_panic',
    'char_malou_canteen_eat', 'char_malou_wfh_pajama',
    'char_boss_back', 'char_boss_front', 'boss_angry', 'malou_slack', 'malou_panic',
    'npc_colleague', 'npc_pantry_gossip', 'npc_rest_cat', 'char_badge_run',
    'prop_codex_badge', 'prop_gift_box', 'prop_ad_video_badge', 'prop_rules_book',
    'prop_save_badge', 'prop_wechat_ad_ticket',
    'prop_lunch_bento', 'prop_nap_zzz', 'prop_emperor_crown', 'prop_mood_angry_cloud', 'prop_golden_keyboard'
  ];
  let preloadedLevelIdx = -1;

  function ensureAsset(key) {
    if (!key || !ASSET_PATHS[key]) return null;
    let entry = loadedAssets[key];
    if (!entry) {
      entry = loadImageEntry(wxApi, ASSET_PATHS[key]);
      loadedAssets[key] = entry;
    }
    return entry;
  }

  function preloadLevelAssets(levelIdx) {
    if (levelIdx === preloadedLevelIdx) return;
    preloadedLevelIdx = levelIdx;
    [levelIdx, levelIdx + 1].forEach(function (idx) {
      const lv = LEVELS[idx];
      if (!lv) return;
      ensureAsset(lv.mainBg);
      const bp = BOSS_PROFILES[lv.bossKey];
      if (bp) {
        ensureAsset(bp.backKey);
        ensureAsset(bp.frontKey);
        ensureAsset(bp.angryKey);
      }
      if (lv.zoneNpcs) {
        Object.keys(lv.zoneNpcs).forEach(function (zKey) {
          ensureAsset(lv.zoneNpcs[zKey]);
        });
      }
    });
  }

  Object.keys(ASSET_PATHS).forEach(function (k) {
    if (CORE_ASSET_KEYS.indexOf(k) !== -1) {
      loadedAssets[k] = loadImageEntry(wxApi, ASSET_PATHS[k]);
      assets[k] = loadedAssets[k];
    } else {
      Object.defineProperty(assets, k, {
        configurable: true,
        enumerable: true,
        get: function () { return ensureAsset(k); }
      });
    }
  });
  const ZONE_BG_KEYS = ['bg_desk', 'bg_colleague', 'bg_pantry', 'bg_rest'];

  function addHit(id, x, y, w, h, data) {
    hitRects.push({ id: id, x: x, y: y, w: w, h: h, data: data });
  }

  function hitTest(px, py) {
    for (let i = hitRects.length - 1; i >= 0; i--) {
      const r = hitRects[i];
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  function drawButton(id, x, y, w, h, text, bg, border, data, fontSize) {
    fillRoundRect(ctx, x, y, w, h, 14, bg || '#1e293b', border || 'rgba(255,255,255,0.22)', 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold ' + (fontSize || 15) + 'px sans-serif';
    ctx.textAlign = 'center';
    drawTextEllipsis(ctx, text, x + w * 0.5, y + h * 0.5 + (fontSize || 15) * 0.35, w - 14);
    if (id) addHit(id, x, y, w, h, data);
  }

  // ==================== 场景背景（9 套场景独立布局 + 氛围滤镜） ====================
  function drawSceneBackdrop(state, lv, W, H, stageTop, stageH, playH, isLobbyBg) {
    const th = lv.theme;
    const t = state.totalTime;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, th.bgTop);
    bgGrad.addColorStop(0.68, th.bgBot);
    bgGrad.addColorStop(1, '#0b1120');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const bgKey = (!isLobbyBg && state.walkMove)
      ? (state.walkMove.stage === 'exit' ? state.walkMove.fromBgKey : state.walkMove.toBgKey)
      : (state.zone === 0
        ? (state.endlessMode ? (state.endlessBgKey || 'bg_print_room') : (lv.mainBg || 'bg_desk'))
        : (ZONE_BG_KEYS[state.zone] || 'bg_desk'));
    const sceneCfg = SCENE_LAYOUT[bgKey] || SCENE_LAYOUT.bg_desk;

    const bgDrawn = (function () {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, playH);
      ctx.clip();
      let ok = false;
      if (!isLobbyBg && state.walkMove) {
        const wm = state.walkMove;
        if (wm.stage === 'exit') {
          const p = Math.min(1, wm.elapsed / Math.max(0.01, wm.exitDur));
          ok = drawCoverImage(ctx, assets[wm.fromBgKey], -wm.dir * 4 * p, 0, W, playH);
        } else if (wm.stage === 'door') {
          const p = Math.min(1, wm.elapsed / Math.max(0.01, wm.doorDur));
          const ease = 1 - Math.pow(1 - p, 3);
          const fromOk = drawCoverImage(ctx, assets[wm.fromBgKey], -wm.dir * W * ease, 0, W, playH);
          const toOk = drawCoverImage(ctx, assets[wm.toBgKey], wm.dir * W * (1 - ease), 0, W, playH);
          ok = fromOk || toOk;

          // 走廊过门发光门框线与中部过场提示
          const doorX = wm.dir > 0 ? W * (1 - ease) : W * ease;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
          ctx.fillRect(doorX - 3, 0, 6, playH);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.fillRect(0, 0, W, playH);
          fillRoundRect(ctx, W * 0.5 - 104, playH * 0.40, 208, 34, 17, 'rgba(15, 23, 42, 0.90)', '#fde047', 1.6);
          ctx.fillStyle = '#fef9c3';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          drawTextEllipsis(ctx, '🚪 推门前往' + wm.toZoneName + '…', W * 0.5, playH * 0.40 + 22, 188);
        } else {
          ok = drawCoverImage(ctx, assets[wm.toBgKey], 0, 0, W, playH);
        }
      } else if (!isLobbyBg && state.zoneTransition && state.zoneTransition.remain > 0) {
        const zt = state.zoneTransition;
        const p = Math.max(0, Math.min(1, zt.remain / Math.max(0.01, zt.total)));
        const ease = 1 - Math.pow(p, 3);
        const prevEntry = assets[zt.prevBgKey];
        const prevOk = prevEntry ? drawCoverImage(ctx, prevEntry, -zt.dir * W * ease, 0, W, playH) : false;
        const curOk = drawCoverImage(ctx, assets[bgKey], zt.dir * W * (1 - ease), 0, W, playH);
        ok = prevOk || curOk;
      } else {
        ok = drawCoverImage(ctx, assets[bgKey], 0, 0, W, playH);
      }
      ctx.restore();
      return ok;
    })();

    if (isLobbyBg) {
      ctx.fillStyle = bgDrawn ? 'rgba(15, 23, 42, 0.10)' : th.wall;
      ctx.fillRect(0, 0, W, H);

      const topFade = ctx.createLinearGradient(0, 0, 0, layout.safeTop + 56);
      topFade.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
      topFade.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, W, layout.safeTop + 56);

      const botFade = ctx.createLinearGradient(0, H * 0.46, 0, H);
      botFade.addColorStop(0, 'rgba(10, 20, 38, 0)');
      botFade.addColorStop(0.36, 'rgba(10, 20, 38, 0.44)');
      botFade.addColorStop(0.68, 'rgba(10, 20, 38, 0.86)');
      botFade.addColorStop(1, 'rgba(8, 16, 32, 0.97)');
      ctx.fillStyle = botFade;
      ctx.fillRect(0, H * 0.46, W, H * 0.54 + 2);
    } else {
      let tint = 'rgba(15, 23, 42, 0.22)';
      if (lv.sceneTag === 'monday_cloud') tint = 'rgba(30, 58, 138, 0.22)';
      else if (lv.sceneTag === 'kpi_posters') tint = 'rgba(120, 53, 15, 0.16)';
      else if (lv.sceneTag === 'meeting_room') tint = 'rgba(136, 19, 55, 0.18)';
      else if (lv.sceneTag === 'milktea') tint = 'rgba(217, 119, 6, 0.14)';
      else if (lv.sceneTag === 'sunset_orange') tint = 'rgba(194, 65, 12, 0.18)';
      else if (lv.sceneTag === 'midnight_overtime') tint = 'rgba(15, 23, 42, 0.34)';

      ctx.fillStyle = bgDrawn ? tint : th.wall;
      ctx.fillRect(0, 0, W, playH);
    }

    // 同场景时段氛围换皮（09:00 早晨微蓝 -> 12:00 午休明黄 -> 16:30 黄昏暖橙 / 加班夜冷蓝）
    const prog = lv.duration > 0 ? Math.max(0, Math.min(1, (state.elapsed || 0) / lv.duration)) : 0;
    if (state.phase !== 'MENU') {
      if (lv.sceneTag === 'midnight_overtime') {
        const nightA = (0.14 + prog * 0.18).toFixed(3);
        ctx.fillStyle = 'rgba(30, 58, 138, ' + nightA + ')';
        ctx.fillRect(0, 0, W, playH);
      } else if (prog < 0.35) {
        const mornA = (0.13 * (1 - prog / 0.35)).toFixed(3);
        ctx.fillStyle = 'rgba(56, 189, 248, ' + mornA + ')';
        ctx.fillRect(0, 0, W, playH);
      } else if (prog < 0.68) {
        const noonA = (0.10 * Math.sin(((prog - 0.35) / 0.33) * Math.PI)).toFixed(3);
        ctx.fillStyle = 'rgba(254, 240, 138, ' + noonA + ')';
        ctx.fillRect(0, 0, W, playH);
      } else {
        const duskA = (0.22 * ((prog - 0.68) / 0.32)).toFixed(3);
        ctx.fillStyle = 'rgba(249, 115, 22, ' + duskA + ')';
        ctx.fillRect(0, 0, W, playH);
      }
    }

    if (state.lunchBreakLeft > 0) {
      ctx.fillStyle = 'rgba(251, 191, 36, ' + (0.14 + Math.sin(t * 4) * 0.03).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, playH);
    }

    if (state.goldRushLeft > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, ' + (0.16 + Math.sin(t * 10) * 0.06).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, playH);
    }

    if (state.clutchFlash > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, ' + Math.min(0.42, state.clutchFlash * 0.65).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, playH);
    }

    // 第 5/6 关窗外夕阳霓虹光斑 / 深夜细雨微粒
    ctx.save();
    if (lv.id === 6) {
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.28)';
      ctx.lineWidth = 1.3;
      for (let r = 0; r < 18; r++) {
        const rx = ((r * 47 + t * 85) % (W + 20)) - 10;
        const ry = stageTop + ((r * 59 + t * 240) % Math.max(100, stageH * 0.65));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
        ctx.stroke();
      }
      for (let n = 0; n < 6; n++) {
        const nx = 30 + n * ((W - 60) / 5);
        const ny = stageTop + 26 + (n % 2) * 18;
        ctx.fillStyle = n % 2 === 0 ? '#38bdf8' : '#f472b6';
        ctx.globalAlpha = 0.22 + Math.sin(t * 4 + n) * 0.14;
        ctx.beginPath(); ctx.arc(nx, ny, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const px = ((i * 63 + t * 14) % (W - 20)) + 10;
        const py = stageTop + ((i * 41 + t * 18) % Math.max(80, stageH));
        ctx.fillStyle = lv.id === 5 ? (i % 2 === 0 ? '#fb923c' : '#fde047') : th.accent;
        ctx.globalAlpha = 0.22 + Math.sin(t * 2.4 + i) * 0.10;
        ctx.beginPath(); ctx.arc(px, py, lv.id === 5 ? (3.0 + (i % 2)) : (2.0 + (i % 2)), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    if (sceneCfg.bottomFade) {
      const edgeGrad = ctx.createLinearGradient(0, playH - 28, 0, playH);
      edgeGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      edgeGrad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(0, playH - 28, W, 28);
    }

    if (state.banwei > 30) {
      const alpha = ((state.banwei - 30) / 70) * 0.22;
      ctx.fillStyle = 'rgba(34, 197, 94, ' + alpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, playH);
    }

    return { bgKey: bgKey, sceneCfg: sceneCfg };
  }

  // ==================== 合法走廊巡逻老板 + 3 段紧迫转身演出 ====================
  function drawBoss(state, lv, W, playH, sceneCfg, stageTop) {
    if (state.walkMove && state.walkMove.stage === 'door') return;
    if (state.bossZone !== state.zone) return;
    const activeMech = state.endlessMode ? state.endlessMechanic : lv.mechanic;
    if (activeMech === 'wfh_cam' && state.zone === 0) return;
    const t = state.totalTime;
    const bounds = sceneCfg.bossWalkBounds || { minX: 0.22, maxX: 0.78, minY: 0.56, maxY: 0.65, baseScale: 1.0 };
    const bossKey = state.endlessMode ? (state.endlessBossKey || lv.bossKey) : lv.bossKey;
    const bossProf = BOSS_PROFILES[bossKey] || BOSS_PROFILES.laowu;

    const bx = (bounds.minX + (bounds.maxX - bounds.minX) * (state.bossWalkNormX || 0.5)) * W;
    const rawBy = (bounds.minY + (bounds.maxY - bounds.minY) * (state.bossWalkNormY || 0.5)) * playH;
    const minFootY = Math.min(playH * 0.68, (stageTop || 110) + 100);
    const by = Math.max(minFootY, rawBy);
    const perspScale = (bounds.baseScale || 1.0) * (0.86 + (state.bossWalkNormY || 0.5) * 0.22);

    const pCfg = sceneCfg.player || { x: 0.44, bottomY: 0.90 };
    const targetX = pCfg.x * W;
    const targetY = (pCfg.bottomY - 0.12) * playH;

    // 1) 警告期脚下红色扩散波纹
    if (state.bossState === 'WARN') {
      const ringR = 24 + ((t * 72) % 52);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(bx, by, ringR, ringR * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2) 盯人期：从老板视线射向玩家工位的半透明红色聚光灯扫描锥
    if (state.bossState === 'STARE') {
      const eyeY = by - 76 * perspScale;
      const dx = targetX - bx;
      const dy = targetY - eyeY;
      const ang = Math.atan2(dy, dx);
      const spread = 0.24;
      const dist = Math.hypot(dx, dy) + 55;
      const grad = ctx.createLinearGradient(bx, eyeY, targetX, targetY);
      grad.addColorStop(0, 'rgba(239, 35, 60, 0.62)');
      grad.addColorStop(1, 'rgba(239, 35, 60, 0.08)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, eyeY);
      ctx.lineTo(bx + Math.cos(ang - spread) * dist, eyeY + Math.sin(ang - spread) * dist);
      ctx.lineTo(bx + Math.cos(ang + spread) * dist, eyeY + Math.sin(ang + spread) * dist);
      ctx.closePath();
      ctx.fill();
    }

    // 3) 软渐变接地影（贴紧脚底、极淡）
    drawContactShadow(ctx, bx, by, 30 * perspScale, 9 * perspScale);

    const isFront = state.bossState === 'WARN' || state.bossState === 'STARE';
    const isWarn = state.bossState === 'WARN';
    const isStare = state.bossState === 'STARE';

    let drawX = bx;
    let drawY = by;
    let rot = 0;
    let scaleX = perspScale;
    let scaleY = perspScale;

    if (state.bossState === 'BACK') {
      // 自然迈步起伏 + 前倾摇摆 + 水平镜像转向
      drawY -= Math.abs(Math.sin(t * 7.2)) * 4.5;
      rot = Math.sin(t * 7.2) * 0.04;
      scaleX *= (state.bossFacing || 1);
    } else if (isWarn) {
      // 预警期：突然定住 + 高频微抖 + 头部微微侧偏
      drawX += Math.sin(t * 58) * 2.5;
      rot = 0.08 + Math.sin(t * 18) * 0.04;
    } else if (isStare) {
      // 猛然转身扑近放大 1.25x -> 1.15x
      const burst = state.bossTurnAnim > 0
        ? (1.25 - 0.10 * (1 - state.bossTurnAnim / 0.18))
        : 1.15;
      scaleX *= burst;
      scaleY *= burst;
    }

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    const spriteKey = isFront ? bossProf.frontKey : bossProf.backKey;
    drawSpriteBottom(ctx, assets[spriteKey], 0, 4, 114);

    // 正面盯人/预警：眼镜白闪高光 + 第 6 关跳闸红眼
    if (isFront) {
      const glint = Math.max(0, Math.sin(t * 16)) * 0.9;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + glint.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(-10, -78, 4.2, 0, Math.PI * 2);
      ctx.arc(10, -78, 4.2, 0, Math.PI * 2);
      ctx.fill();
      if (state.blackoutLeft > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-10, -78, 3.2, 0, Math.PI * 2);
        ctx.arc(10, -78, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 老板头顶气泡 / 警告徽章
    const headTopY = by - 112 * perspScale;
    if (isWarn) {
      const hasGossipMax = state.npcBond && state.npcBond.npc_pantry_gossip >= 3;
      const isKnownFake = (hasGossipMax || state.fakeoutRadarActive || state.predictCharges > 0 || state.zone === 2 || state.pantryIntelLeft > 0) && state.bossPlannedFakeout;
      const bounce = Math.sin(t * 24) * 4;
      fillRoundRect(ctx, bx - (isKnownFake ? 42 : 18), headTopY - 38 + bounce, isKnownFake ? 84 : 36, 34, 17, isKnownFake ? '#eab308' : '#dc2626', '#ffffff', 2);
      ctx.fillStyle = isKnownFake ? '#111827' : '#ffffff';
      ctx.font = isKnownFake ? 'bold 13px sans-serif' : 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isKnownFake ? '？假动作' : '！', bx, headTopY - 14 + bounce);
    } else if (state.bossSpeech && state.bossSpeech.text) {
      drawSpeechBubble(
        ctx,
        state.bossSpeech.text,
        bx,
        headTopY,
        isStare ? '#dc2626' : 'rgba(15,23,42,0.9)',
        isStare ? '#fef08a' : '#94a3b8',
        '#ffffff',
        180
      );
    }
  }

  // ==================== 区域专属 NPC + 「💬 聊两句」 + 局部电脑贴片 + 逃跑工牌 ====================
  function drawZoneProps(state, lv, W, playH, sceneCfg) {
    if (state.walkMove && state.walkMove.stage === 'door') return;
    const t = state.totalTime;

    // 仅在真正有电脑桌的场景绘制紧凑侧边屏幕贴片（会议室/露台/休息区等绝不绘制假电脑）
    if (sceneCfg.showDeskMonitor && sceneCfg.monitorPos) {
      const mx = sceneCfg.monitorPos.x * W;
      const my = sceneCfg.monitorPos.y * playH;
      fillRoundRect(ctx, mx - 42, my - 26, 84, 50, 8, '#0f172a', '#64748b', 1.6);
      fillRoundRect(ctx, mx - 37, my - 21, 74, 38, 5, state.isSlacking ? '#064e3b' : '#ffffff', '#334155', 1);
      ctx.textAlign = 'center';
      if (state.isSlacking) {
        ctx.fillStyle = '#4dff9e'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('🐟 摸鱼中', mx, my - 2);
        ctx.fillStyle = '#fde68a'; ctx.font = '9px sans-serif';
        ctx.fillText('+¥ 狂飙', mx, my + 11);
      } else {
        ctx.fillStyle = '#15803d'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('📊 Excel', mx, my + 2);
      }
    }

    // 第 2 关起 1~3 区放置专属可互动同事 NPC
    if (state.zone >= 1) {
      const npcId = (lv.zoneNpcs && lv.zoneNpcs[state.zone]) || 'npc_colleague';
      const npcProf = NPC_PROFILES[npcId] || NPC_PROFILES.npc_colleague;
      const nCfg = sceneCfg.npc || { x: 0.74, bottomY: 0.88, size: 98 };
      const nx = nCfg.x * W;
      const ny = nCfg.bottomY * playH + Math.sin(t * 3.6) * 2.5;
      const coverScale = state.colleagueCoverAnim > 0 ? 1.18 : 1.0;

      drawContactShadow(ctx, nx, nCfg.bottomY * playH, 28, 8);
      ctx.save();
      ctx.translate(nx, ny);
      ctx.scale(coverScale, coverScale);
      drawSpriteBottom(ctx, assets[npcProf.spriteKey], 0, 0, nCfg.size, !!sceneCfg.bottomFade);
      ctx.restore();

      // NPC 交互热区（点击立绘或角标均可打开「同事茶话会」）
      addHit('openNpcChat', nx - nCfg.size * 0.45, ny - nCfg.size, nCfg.size * 0.9, nCfg.size);

      // 默契度徽章（位于同事头顶正上方）
      const bondLv = (state.npcBond && state.npcBond[npcId]) || 0;
      const bondY = ny - nCfg.size - 18;
      fillRoundRect(
        ctx, nx - 40, bondY, 80, 16, 8,
        bondLv >= 3 ? '#BE185D' : 'rgba(157, 23, 77, 0.90)',
        bondLv >= 3 ? '#FDE047' : '#FBCFE8',
        1.2
      );
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('💗 默契 Lv.' + bondLv + (bondLv >= 3 ? ' MAX' : ''), nx, bondY + 11.5);

      // 实时气泡（奶白漫画风 + 错开高度，偏右高位避免与默契徽章/主角气泡撞车）
      const bubbleText = (state.npcSpeech && state.npcSpeech.text)
        ? state.npcSpeech.text
        : npcProf.idleLines[Math.floor(t / 4.5) % npcProf.idleLines.length];
      drawSpeechBubble(
        ctx,
        bubbleText,
        Math.min(W - 84, nx + 6),
        ny - nCfg.size - (state.zone === 2 ? 26 : 46),
        state.colleagueCoverAnim > 0 ? '#FCE7F3' : '#FFFDF5',
        state.colleagueCoverAnim > 0 ? '#DB2777' : '#2B1B12',
        '#1E293B',
        162,
        W
      );

      // 「💬 聊两句」移到同事脚边正前方（绝不挡脸/挡肩）
      const cd = Math.ceil(state.npcChatCooldown || 0);
      const chatLabel = cd > 0 ? ('⏳ ' + cd + 's') : '💬 聊两句';
      const cx = nx;
      const cy = Math.min(playH - 18, ny + 12);
      fillRoundRect(
        ctx, cx - 40, cy - 12, 80, 24, 12,
        cd > 0 ? 'rgba(30,41,59,0.88)' : '#0284c7',
        cd > 0 ? '#64748b' : '#fef08a',
        1.4
      );
      ctx.fillStyle = cd > 0 ? '#94a3b8' : '#ffffff';
      ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(chatLabel, cx, cy + 4);
      addHit('openNpcChat', cx - 42, cy - 14, 84, 28);

      // 区域专属辅助条（放在默契徽章上方，互不遮挡）
      if (state.zone === 1) {
        const ratio = state.colleagueCoverReady
          ? 1
          : Math.max(0, 1 - state.colleagueCoverCooldown / Math.max(1, state.colleagueCoverMaxCooldown));
        const barTop = ny - nCfg.size - 38;
        fillRoundRect(ctx, nx - 44, barTop, 88, 16, 8, 'rgba(15,23,42,0.88)', '#f472b6', 1.1);
        fillRoundRect(ctx, nx - 41, barTop + 3, Math.max(6, 82 * ratio), 10, 5, state.colleagueCoverReady ? '#10b981' : '#ec4899');
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(state.colleagueCoverReady ? '🛡️ 掩护就绪' : ('⏳ ' + Math.ceil(state.colleagueCoverCooldown) + 's'), nx, barTop + 11);
      } else if (state.zone === 2 && state.pantryRedPacket && state.pantryRedPacket.active) {
        const rx = nx - 54;
        const ry = ny - 32 + Math.sin(t * 10) * 4;
        const blink = Math.floor(t * 8) % 2 === 0;
        fillRoundRect(ctx, rx - 38, ry - 16, 76, 32, 12, blink ? '#dc2626' : '#ea580c', '#fde047', 1.8);
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🧧 八卦+¥35', rx, ry + 4);
        addHit('claimRedPacket', rx - 38, ry - 16, 76, 32);
      } else if (state.zone === 3) {
        const barTop = ny - nCfg.size - 38;
        fillRoundRect(ctx, nx - 48, barTop, 96, 14, 7, 'rgba(15,23,42,0.86)', '#38bdf8', 1.1);
        fillRoundRect(ctx, nx - 45, barTop + 3, Math.max(5, 90 * Math.min(1, state.restAlert / 100)), 8, 4, state.restAlert > 70 ? '#ef4444' : '#fbbf24');
      }
    }

    // 18:00 前 10 秒：长腿工牌冲刺（可点击抓住拿彩蛋）
    if (state.badgeActive && !state.badgeCaught) {
      const bx = state.badgeX * W;
      const by = playH * 0.80 - Math.abs(Math.sin(t * 22)) * 10;
      drawContactShadow(ctx, bx, playH * 0.80 + 4, 22, 6);
      drawSpriteBottom(ctx, assets.char_badge_run, bx, by, 68);
      fillRoundRect(ctx, bx - 46, by - 88, 92, 20, 10, '#10b981', '#fef08a', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('👆抓工牌 +¥120', bx, by - 74);
      addHit('catchBadge', bx - 42, by - 74, 84, 78);
    }

    // 全 4 区高频互动彩蛋（高亮实色药丸按钮，入场带 easeOutBack 弹性缩放）
    if (state.sceneEggs && state.sceneEggs.length > 0) {
      state.sceneEggs.forEach(function (eg) {
        const ex = eg.x * W;
        const ey = eg.y * playH + Math.sin(t * 6) * 4;
        const ew = 160;
        const eh = 36;
        const bx = Math.max(12, Math.min(W - ew - 12, ex - ew * 0.5));
        const by = Math.max(176, Math.min(playH - 96, ey - eh * 0.5));
        const age = Math.max(0, (eg.total || 5.5) - (eg.remain || 0));
        const popSc = age < 0.35 ? easeOutBack(age / 0.35) : 1.0;

        ctx.save();
        ctx.translate(bx + ew * 0.5, by + eh * 0.5);
        ctx.scale(popSc, popSc);
        ctx.translate(-(bx + ew * 0.5), -(by + eh * 0.5));
        fillRoundRect(ctx, bx, by, ew, eh, 18, eg.bad ? '#b91c1c' : (eg.color || '#d97706'), '#ffffff', 2.0);
        if (eg.kind === 'mystery_box' && assets.prop_express_parcel && assets.prop_express_parcel.loaded) {
          ctx.drawImage(assets.prop_express_parcel.img, bx + 10, by + 6, 24, 24);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11.5px sans-serif';
          drawTextEllipsis(ctx, eg.label, bx + ew * 0.5 + 10, by + 22, ew - 40);
        } else {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11.5px sans-serif';
          drawTextEllipsis(ctx, eg.ico + ' ' + eg.label, bx + ew * 0.5, by + 22, ew - 14);
        }
        ctx.restore();
        addHit('tapSceneEgg', bx, by, ew, eh, eg.id);
      });
    }

    // V8 第 1 关 Beat 2：同事右侧弹性探头剧透（不暂停、不挡主角）
    if (state.l1Cameo && assets.npc_colleague && assets.npc_colleague.loaded) {
      const cm = state.l1Cameo;
      const el = cm.elapsed || 0;
      const dur = cm.dur || 3.2;
      let cx = W - 54;
      if (el < 0.45) {
        const p = easeOutBack(el / 0.45);
        cx = (W + 64) + ((W - 54) - (W + 64)) * p;
      } else if (el > dur - 0.45) {
        const p = easeInCubic((el - (dur - 0.45)) / 0.45);
        cx = (W - 54) + ((W + 64) - (W - 54)) * p;
      }
      const cy = playH * 0.84;
      const waveRot = (el >= 0.45 && el <= dur - 0.45) ? Math.sin(t * 8) * 0.07 : 0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(waveRot);
      drawSpriteBottom(ctx, assets.npc_colleague, 0, 0, 96, !!sceneCfg.bottomFade);
      ctx.restore();
      drawSpeechBubble(ctx, cm.text, Math.min(W - 88, cx - 18), cy - 98, '#FCE7F3', '#DB2777', '#831843', 168, W);
    }

    // 老板盯人期「连点狂敲装忙」微玩法（上移至 playH * 0.54 空白安全区，不挡主角与聊两句）
    if (state.bossZone === state.zone && state.bossState === 'STARE' && !state.isSlacking && !state.clapActive && (!state.walkMove || state.walkMove.stage === 'enter')) {
      const mw = 236;
      const mh = 50;
      const mx = (W - mw) * 0.5;
      const my = Math.round(playH * 0.54);
      fillRoundRect(ctx, mx, my, mw, mh, 25, '#0284c7', '#fef08a', 2.2);
      if (assets.prop_golden_keyboard && assets.prop_golden_keyboard.loaded) {
        ctx.drawImage(assets.prop_golden_keyboard.img, mx + 12, my + 9, 32, 32);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px sans-serif';
      ctx.fillText('⌨️ 连点狂敲装忙！', mx + mw * 0.5 + 10, my + 22);
      ctx.fillStyle = '#fef9c3'; ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText('降怀疑 -6% · 满 8 下 +¥30 (' + (state.keyMashCount || 0) + '/8)', mx + mw * 0.5 + 10, my + 40);
      addHit('tapKeyMash', mx, my, mw, mh);
    }

    // 户外团建猛点鼓掌互动条
    if (state.clapActive) {
      const cw = 186;
      const cx = (W - cw) * 0.5;
      const cy = playH * 0.34;
      drawButton('tapClap', cx, cy, cw, 46, '👏 快鼓掌！(' + (state.clapCount || 0) + '/3)', '#d97706', '#fef08a', null, 15);
    }
  }

  // ==================== 主角立绘（bottom-center 贴合桌面 + 3 段式真人走动演出） ====================
  function drawSkinOverlay(skinId, cx, footY, size, t) {
    if (!skinId || skinId === 'default') return;
    ctx.save();
    if (skinId === 'skin_suit') {
      const aura = 0.24 + Math.sin(t * 5) * 0.08;
      ctx.strokeStyle = 'rgba(250, 204, 21, ' + aura.toFixed(2) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, footY - size * 0.48, size * 0.43, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('👔', cx + size * 0.34, footY - size * 0.80);
    } else if (skinId === 'skin_coder') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.50)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(cx, footY - size * 0.48, size * 0.43, 0, Math.PI * 2); ctx.stroke();
      fillRoundRect(ctx, cx + size * 0.16, footY - size * 0.90, 32, 16, 8, '#0f172a', '#38bdf8', 1.2);
      ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText('</>', cx + size * 0.16 + 16, footY - size * 0.90 + 11.5);
    } else if (skinId === 'skin_balcony') {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.50)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(cx, footY - size * 0.48, size * 0.43, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🪴', cx - size * 0.34, footY - size * 0.78 + Math.sin(t * 4) * 2.5);
    }
    ctx.restore();
  }

  function drawPlayer(state, W, playH, sceneCfg) {
    const t = state.totalTime;
    const pCfg = sceneCfg.player || { x: 0.44, bottomY: 0.90, size: 120 };

    if (state.walkMove) {
      const wm = state.walkMove;
      const baseFootY = pCfg.bottomY * playH;
      const walkSkinMeta = getSkinMeta(state.activeSkinId);
      const runSprite = assets[walkSkinMeta.runKey] || assets.char_malou_offwork || assets.char_malou_work_away || assets.char_malou_work;
      let px = pCfg.x * W;
      let py = baseFootY;
      let lean = wm.dir * 0.14;
      let flipX = wm.dir < 0 ? -1 : 1;
      let showDust = true;
      let showSpeedLines = true;
      let bubbleTxt = '';
      let bubbleBg = '#FFFDF5';
      let bubbleBorder = '#1E293B';
      let bubbleTextCol = '#2B1B12';

      if (wm.stage === 'exit') {
        const p = Math.min(1, wm.elapsed / Math.max(0.01, wm.exitDur));
        const easeIn = p * p;
        const startX = pCfg.x * W;
        const endX = wm.dir > 0 ? (W + 26) : -26;
        px = startX + (endX - startX) * easeIn;
        py = baseFootY - Math.abs(Math.sin(p * Math.PI * 3)) * 12;
        bubbleTxt = wm.excuseText || '借过借过~';
      } else if (wm.stage === 'door') {
        const p = Math.min(1, wm.elapsed / Math.max(0.01, wm.doorDur));
        px = W * (wm.dir > 0 ? (0.36 + p * 0.28) : (0.64 - p * 0.28));
        py = baseFootY - Math.abs(Math.sin(p * Math.PI * 2.5)) * 14;
      } else {
        const p = Math.min(1, wm.elapsed / Math.max(0.01, wm.enterDur));
        const easeOut = 1 - Math.pow(1 - p, 2);
        const startX = wm.dir > 0 ? -24 : (W + 24);
        const endX = pCfg.x * W;
        px = startX + (endX - startX) * easeOut;
        py = baseFootY - (1 - easeOut) * Math.abs(Math.sin(p * Math.PI * 2.5)) * 10;
        if (wm.bossBumpTriggered) {
          lean = -wm.dir * 0.14 * (1 - p);
          showSpeedLines = false;
          bubbleTxt = '😱 老板好！我来送文件的！';
          bubbleBg = '#FEF2F2';
          bubbleBorder = '#DC2626';
          bubbleTextCol = '#991B1B';
        }
      }

      drawContactShadow(ctx, px, baseFootY, 32, 8);

      // 脚底 3 团白色半透明奔跑烟尘粒子（随移动膨胀淡出）
      if (showDust) {
        ctx.save();
        for (let d = 0; d < 3; d++) {
          const puffPhase = (wm.elapsed * 4.5 + d * 0.33) % 1;
          const dx = px - wm.dir * (22 + d * 15 + puffPhase * 12);
          const dy = baseFootY - 6 - d * 2 - puffPhase * 6;
          const radius = 6 + d * 1.4 + puffPhase * 5;
          const alpha = Math.max(0.08, (1 - puffPhase) * (0.72 - d * 0.12));
          ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(dx, dy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 白色速度线
      if (showSpeedLines) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.2;
        for (let s = 0; s < 3; s++) {
          const lx = px - wm.dir * (28 + s * 6);
          const ly = py - pCfg.size * (0.28 + s * 0.22);
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx - wm.dir * (24 + s * 8), ly);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(lean);
      ctx.scale(flipX, 1);
      drawSpriteBottom(ctx, runSprite, 0, 0, pCfg.size, !!sceneCfg.bottomFade);
      ctx.restore();

      if (wm.carryingMoney) {
        const bagX = px - wm.dir * 26;
        const bagY = py - pCfg.size * 0.42 + Math.sin(t * 18) * 3;
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💰', bagX, bagY);
      }

      if (wm.bossBumpTriggered) {
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💦', px + wm.dir * 28, py - pCfg.size * 0.85);
      }

      if (bubbleTxt) {
        drawSpeechBubble(ctx, bubbleTxt, Math.max(88, Math.min(W - 88, px)), py - pCfg.size - 4, bubbleBg, bubbleBorder, bubbleTextCol, 178, W);
      }
      return;
    }

    const hopY = Math.sin((state.hopAnim || 0) * Math.PI) * 28;
    const px = pCfg.x * W;
    const py = pCfg.bottomY * playH - hopY;

    let qScaleX = 1.0;
    let qScaleY = 1.0;
    if (state.switchAnimTimer > 0) {
      const p = state.switchAnimTimer / 0.12;
      qScaleX = 1 + Math.sin(p * Math.PI) * 0.14;
      qScaleY = 1 - Math.sin(p * Math.PI) * 0.12;
    }
    const inLunch = state.lunchBreakLeft > 0;
    const offsetX = (inLunch || state.isSlacking) ? 0 : Math.sin(t * 42) * 1.8;
    const offsetY = inLunch
      ? Math.sin(t * 5.2) * 3.5
      : (state.isSlacking ? Math.sin(t * 6.5) * 4.0 : Math.abs(Math.sin(t * 42)) * 1.2);

    drawContactShadow(ctx, px, pCfg.bottomY * playH, 34, 9);

    ctx.save();
    ctx.translate(px + offsetX, py + offsetY);
    ctx.scale(qScaleX, qScaleY);

    if (state.streakDoubleActive || state.americanoDoubleLeft > 0 || (state.clutchBonusMult || 0) > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.beginPath(); ctx.arc(0, -pCfg.size * 0.48, pCfg.size * 0.48, 0, Math.PI * 2); ctx.fill();
    }

    const lv = LEVELS[state.levelIdx] || LEVELS[0];
    const curMainBg = state.endlessMode ? (state.endlessBgKey || 'bg_print_room') : lv.mainBg;
    const skinMeta = getSkinMeta(state.activeSkinId);
    let slackSprite = assets[skinMeta.slackKey] || assets.char_malou_slack;
    if (skinMeta.id === 'default') {
      if ((inLunch && state.lunchMode !== 'nap') || curMainBg === 'bg_canteen') {
        slackSprite = (assets.char_malou_canteen_eat && assets.char_malou_canteen_eat.loaded)
          ? assets.char_malou_canteen_eat
          : slackSprite;
      } else if (curMainBg === 'bg_wfh_bedroom') {
        slackSprite = (assets.char_malou_wfh_pajama && assets.char_malou_wfh_pajama.loaded)
          ? assets.char_malou_wfh_pajama
          : slackSprite;
      }
    }
    const defaultWorkSprite = sceneCfg.hasDesk ? assets.char_malou_work : (assets.char_malou_work_away || assets.char_malou_work);
    const workSprite = skinMeta.id === 'default' ? defaultWorkSprite : (assets[skinMeta.workKey] || defaultWorkSprite);
    const sprite = (inLunch || state.isSlacking) ? slackSprite : workSprite;
    drawSpriteBottom(ctx, sprite, 0, 0, pCfg.size, !!sceneCfg.bottomFade);
    ctx.restore();

    drawSkinOverlay(state.activeSkinId, px + offsetX, py + offsetY, pCfg.size, t);

    if (inLunch) {
      if (state.lunchMode === 'nap' && assets.prop_nap_zzz && assets.prop_nap_zzz.loaded) {
        ctx.drawImage(assets.prop_nap_zzz.img, px + 30, py - pCfg.size * 0.92 + Math.sin(t * 4) * 4, 34, 34);
      } else if (assets.prop_lunch_bento && assets.prop_lunch_bento.loaded) {
        ctx.drawImage(assets.prop_lunch_bento.img, px + 34, py - pCfg.size * 0.34 + Math.sin(t * 4.5) * 3, 34, 34);
      }
    }

    const headTopY = py - pCfg.size - 2;
    const totalMult = (state.comboTier === 3 ? 3.0 : (state.comboTier === 2 ? 2.0 : 1.0)) + (state.clutchBonusMult || 0);
    if (state.pocketCash >= 1) {
      fillRoundRect(ctx, px - 54, headTopY - 24, 108, 22, 11, '#0284c7', '#fde68a', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('💼暂存 ¥' + Math.floor(state.pocketCash), px, headTopY - 9);
    } else if (state.playerSpeech && state.playerSpeech.text) {
      drawSpeechBubble(
        ctx,
        state.playerSpeech.text,
        Math.max(84, px - 10),
        headTopY,
        (inLunch || state.isSlacking) ? '#ECFDF5' : '#FFFDF5',
        (inLunch || state.isSlacking) ? '#059669' : '#2B1B12',
        '#1E293B',
        166,
        W
      );
    } else if (totalMult > 1.05 && state.isSlacking) {
      fillRoundRect(ctx, px - 54, headTopY - 22, 108, 20, 10, state.comboTier >= 3 ? '#be123c' : '#d97706', '#fef08a', 1.2);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🔥 贪心 ×' + totalMult.toFixed(1), px, headTopY - 8);
    }
  }

  let _curAdMode = (AD_CONFIG && AD_CONFIG.MODE) || 'REVIEW_FREE';
  function isReviewFreeMode(state) {
    const m = (state && state.adMode) || _curAdMode;
    return m === 'REVIEW_FREE';
  }
  function getAdWord(state) {
    return isReviewFreeMode(state) ? '免费领' : '看视频';
  }

  function drawAdPillButton(id, x, y, w, h, text, bg, border, data, fontSize) {
    fillRoundRect(ctx, x, y, w, h, Math.min(24, h * 0.5), bg || '#d97706', border || '#fef08a', 1.8);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold ' + (fontSize || 14) + 'px sans-serif';
    const badgeKey = _curAdMode === 'REVIEW_FREE' ? 'prop_wechat_ad_ticket' : 'prop_ad_video_badge';
    const badgeEntry = (assets[badgeKey] && assets[badgeKey].loaded) ? assets[badgeKey] : assets.prop_ad_video_badge;
    const hasBadge = badgeEntry && badgeEntry.loaded;
    if (hasBadge) {
      const iconSz = Math.min(24, h - 14);
      ctx.drawImage(badgeEntry.img, x + 12, y + (h - iconSz) * 0.5, iconSz, iconSz);
      drawTextEllipsis(ctx, text, x + 12 + iconSz + (w - 24 - iconSz) * 0.5, y + h * 0.5 + (fontSize || 14) * 0.35, w - 32 - iconSz);
    } else {
      drawTextEllipsis(ctx, (_curAdMode === 'REVIEW_FREE' ? '🎁 ' : '🎬 ') + text, x + w * 0.5, y + h * 0.5 + (fontSize || 14) * 0.35, w - 16);
    }
    if (id) addHit(id, x, y, w, h, data);
  }

  function drawFloatTips(state, W, H) {
    if (!state.floatTips || state.floatTips.length === 0) return;
    const minY = (layout.safeTop || 20) + 146;
    const laneLastY = { left: minY - 28, right: minY - 28 };
    let altToggle = 0;
    const sorted = state.floatTips.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (tip) {
      let lane = tip.lane === 'left' || tip.lane === 'right' ? tip.lane : ((altToggle++ % 2 === 0) ? 'left' : 'right');
      let yPx = Math.max(minY, tip.y * H);
      if (yPx < laneLastY[lane] + 28) {
        const other = lane === 'left' ? 'right' : 'left';
        if (yPx >= laneLastY[other] + 28) {
          lane = other;
        } else {
          yPx = laneLastY[lane] + 28;
        }
      }
      laneLastY[lane] = yPx;

      const laneCx = lane === 'left' ? (W * 0.265) : (W * 0.735);
      const maxPillW = W * 0.45;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, tip.life / tip.maxLife));
      ctx.font = 'bold 11.5px sans-serif';
      const tw = Math.min(maxPillW, Math.max(104, ctx.measureText(tip.text).width + 20));
      const tx = Math.max(8, Math.min(W - tw - 8, laneCx - tw * 0.5));
      const ty = yPx - 12;
      fillRoundRect(ctx, tx, ty, tw, 23, 11.5, 'rgba(15, 23, 42, 0.90)', tip.color || '#ffd166', 1.3);
      ctx.textAlign = 'center';
      ctx.fillStyle = tip.color || '#ffd166';
      drawTextEllipsis(ctx, tip.text, tx + tw * 0.5, ty + 15.5, tw - 14);
      ctx.restore();
    });
  }

  // ==================== 局内 HUD（严格垂直分层 + 老板雷达条 + 下 25% 丝滑切区） ====================
  function drawInGameHUD(state, storage, lv, W, H, playH, stageTop) {
    const topY = layout.safeTop;
    const rightLimit = layout.capsuleLeft - 8;
    const bossHere = state.bossZone === state.zone;

    // 反向规则全屏淡紫氛围滤镜（第 3 关及后续直观提示）
    if (state.reverseLeft > 0) {
      ctx.fillStyle = 'rgba(124, 58, 237, 0.22)';
      ctx.fillRect(0, 0, W, playH);
    }

    // 紧迫暗红暗角（Vignette）随老板预警/盯人向中心收紧
    if (state.vignetteAlpha > 0.03) {
      const a = Math.min(0.72, state.vignetteAlpha * 0.65);
      const pulse = state.bossState === 'WARN' ? (0.85 + Math.sin(state.totalTime * 18) * 0.15) : 1.0;
      const vGrad = ctx.createRadialGradient(W * 0.5, playH * 0.55, W * 0.25, W * 0.5, playH * 0.55, W * 0.85);
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(1, 'rgba(185, 28, 28, ' + (a * pulse).toFixed(3) + ')');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, W, playH);
    }

    // 第 6 关深夜跳闸护眼模式 / 高铁过隧道暗幕
    if (state.blackoutLeft > 0 || state.tunnelDarkLeft > 0) {
      ctx.save();
      const grad = ctx.createRadialGradient(W * 0.5, playH * 0.62, 54, W * 0.5, playH * 0.62, W * 0.72);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.12)');
      grad.addColorStop(0.65, 'rgba(2, 6, 23, 0.72)');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, playH);
      ctx.restore();
    }

    const activeMechHud = state.endlessMode ? state.endlessMechanic : lv.mechanic;
    if (activeMechHud === 'elevator') {
      fillRoundRect(ctx, 12, topY + 38, 44, 24, 8, 'rgba(15,23,42,0.88)', '#38bdf8', 1.2);
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(Math.floor(state.elevatorFloor || 1) + 'F', 34, topY + 54);
    }

    fillRoundRect(ctx, 12, topY, 32, 32, 10, 'rgba(15,23,42,0.82)', 'rgba(255,255,255,0.18)', 1);
    ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(state.muted ? '🔇' : '🔊', 28, topY + 22);
    addHit('toggleMute', 12, topY, 32, 32);

    const cardX = 50;
    const cardW = Math.max(146, rightLimit - cardX);
    const highSusp = state.suspicion >= (CONFIG.highSuspicionThreshold || 70);
    fillRoundRect(ctx, cardX, topY, cardW, 56, 14, 'rgba(15,23,42,0.88)', highSusp ? '#ef4444' : 'rgba(255,255,255,0.18)', highSusp ? 1.5 : 1);

    // 顶栏第 1 行：大字工资 + 大字时钟
    ctx.textAlign = 'left';
    ctx.fillStyle = state.endlessMode ? '#fbbf24' : '#4dff9e'; ctx.font = 'bold 14px sans-serif';
    const moneyBig = state.endlessMode
      ? ('🔥第' + state.endlessWave + '波 ¥' + Math.floor(state.salary))
      : ('¥' + Math.floor(state.salary) + ' / ¥' + lv.target);
    drawTextEllipsis(ctx, moneyBig, cardX + 10, topY + 21, cardW * 0.56);

    const clockStr = state.endlessMode
      ? ('下波' + Math.ceil(state.endlessWaveTimer || 0) + 's')
      : (state.clockText || '09:00');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('🕒 ' + clockStr, cardX + cardW - 10, topY + 21);

    // 顶栏第 2 行：红心 + 绿→黄→红怀疑色条 + 老板心情标签
    const hearts = '❤️'.repeat(Math.max(0, CONFIG.maxCaughtStrikes - state.caughtCount)) + '🖤'.repeat(state.caughtCount);
    const carried = [];
    if (state.decoyShieldCharges > 0) carried.push('🪆替身');
    if (state.openingShieldCharges > 0) carried.push('🛡️掩护盾');
    if (state.americanoDoubleLeft > 0) carried.push('🧊双倍' + Math.ceil(state.americanoDoubleLeft) + 's');
    if (state.fakeoutRadarActive) carried.push('📡雷达');
    if (state.activeOpeningBuff === 'early_warn') carried.push('⏰预警+1s');
    if (state.lunchBreakLeft > 0) carried.push(state.lunchMode === 'nap' ? '😴午睡中' : '🍱干饭中');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(hearts + ' 怀疑:', cardX + 10, topY + 42);

    const barX = cardX + 82;
    const barW = Math.max(40, cardW - 148);
    const barY2 = topY + 33;
    fillRoundRect(ctx, barX, barY2, barW, 10, 5, 'rgba(255,255,255,0.14)');
    const suspGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    suspGrad.addColorStop(0, '#22c55e');
    suspGrad.addColorStop(0.55, '#facc15');
    suspGrad.addColorStop(1, '#ef4444');
    fillRoundRect(ctx, barX, barY2, Math.max(4, barW * Math.min(1, state.suspicion / 100)), 10, 5, suspGrad);

    const mood = state.bossMood || 'normal';
    const moodText = mood === 'relaxed' ? '😌轻松' : (mood === 'angry' ? '😤暴躁' : '🧐认真');
    const moodCol = mood === 'relaxed' ? '#4ade80' : (mood === 'angry' ? '#fca5a5' : '#93c5fd');
    if (mood === 'angry' && assets.prop_mood_angry_cloud && assets.prop_mood_angry_cloud.loaded) {
      ctx.drawImage(assets.prop_mood_angry_cloud.img, cardX + cardW - 58, topY + 30, 14, 14);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = moodCol; ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(moodText, cardX + cardW - 10, topY + 42);

    // 独立 ⏸ 暂停按钮（严格右对齐，绝不与雷达条/横幅重叠）
    const pauseY = Math.max(topY + 38, layout.capsuleBottom + 4);
    fillRoundRect(ctx, W - 44, pauseY, 32, 28, 9, 'rgba(15,23,42,0.88)', 'rgba(255,255,255,0.22)', 1);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⏸', W - 28, pauseY + 19);
    addHit('pause', W - 44, pauseY, 32, 28);

    // 老板位置雷达条（y = topY + 60，给右侧 ⏸ 留出通道）
    const radarY = topY + 60;
    const radarW = W - 62;
    function getZoneShortName(z) {
      if (z === 0) return lv.zone0Name || '工位';
      return (ZONES[z] && ZONES[z].name) || '工位';
    }
    if (state.lunchBreakLeft > 0) {
      fillRoundRect(ctx, 12, radarY, radarW, 22, 11, 'rgba(15,23,42,0.86)', 'rgba(253,224,71,0.45)', 1.1);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      drawTextEllipsis(ctx, '👀 老板在：食堂干饭（午休零抓包 ' + Math.ceil(state.lunchBreakLeft) + 's）', 12 + radarW * 0.5, radarY + 15, radarW - 14);
    } else {
      const curBossZ = state.bossZone >= 0 ? getZoneShortName(state.bossZone) : '走廊';
      const nextBossZ = getZoneShortName(state.bossNextZone || 0);
      const bossStatusText = state.bossState === 'STARE' ? '盯人中!' : (state.bossState === 'WARN' ? '要回头!' : '巡逻中');
      const radarBg = (bossHere && (state.bossState === 'STARE' || state.bossState === 'WARN'))
        ? 'rgba(127,29,29,0.94)'
        : (bossHere ? 'rgba(120,53,15,0.92)' : 'rgba(15,23,42,0.86)');
      const radarBorder = (bossHere && (state.bossState === 'STARE' || state.bossState === 'WARN')) ? '#fca5a5' : (bossHere ? '#fbbf24' : 'rgba(255,255,255,0.16)');
      fillRoundRect(ctx, 12, radarY, radarW, 22, 11, radarBg, radarBorder, 1.1);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      const radarTxt = '👀 老板在：' + curBossZ + '（' + bossStatusText + '）' + (state.zonesUnlocked ? (' · 下站：' + nextBossZ) : '');
      drawTextEllipsis(ctx, radarTxt, 12 + radarW * 0.5, radarY + 15, radarW - 14);
    }

    // ==================== 顶部唯一主横幅槽位（y = radarY + 28，绝不叠罗汉） ====================
    let infoY = radarY + 28;

    if (activeMechHud === 'wfh_cam' && bossHere && (state.bossState === 'WARN' || state.bossState === 'STARE')) {
      fillRoundRect(ctx, 14, infoY, W - 28, 30, 15, '#dc2626', '#fef08a', 1.8);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🔴 视频连线查岗中！松手装网卡！', W * 0.5, infoY + 20);
      infoY += 36;
    } else if (bossHere && state.bossState === 'WARN') {
      const hasGossipMax = state.npcBond && state.npcBond.npc_pantry_gossip >= 3;
      const isKnownFake = (hasGossipMax || state.fakeoutRadarActive || state.predictCharges > 0 || state.zone === 2 || state.pantryIntelLeft > 0) && state.bossPlannedFakeout;
      const bw = W - 24;
      const remainRatio = Math.max(0, 1 - (state.bossWarnProgress || 0));
      fillRoundRect(ctx, 12, infoY, bw, 44, 14, isKnownFake ? '#b45309' : '#dc2626', '#fef08a', 2.2);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(isKnownFake ? '☕ 情报：这次是假动作！' : '⚠️ 老板要回头了！快松手！', W * 0.5, infoY + 21);
      fillRoundRect(ctx, 26, infoY + 29, bw - 28, 8, 4, 'rgba(0,0,0,0.42)');
      fillRoundRect(ctx, 26, infoY + 29, Math.max(6, (bw - 28) * remainRatio), 8, 4, isKnownFake ? '#fde047' : '#ffedd5');
      infoY += 50;

      ctx.strokeStyle = Math.floor(state.totalTime * 16) % 2 === 0 ? '#ef4444' : '#facc15';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, playH - 8);
    } else if (state.activeEvent) {
      const ev = state.activeEvent;
      const bw = W - 28;
      const sc = elasticScale(ev.elapsedSec || 0);
      ctx.save();
      ctx.translate(W * 0.5, infoY + 14);
      ctx.scale(sc, sc);
      ctx.translate(-W * 0.5, -(infoY + 14));
      fillRoundRect(ctx, 14, infoY, bw, 28, 14, ev.color || '#dc2626', '#fef08a', 1.6);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      const headText = ev.inBuffer
        ? ('⚠️ ' + Math.ceil(ev.bufferRemain) + 's后：' + ev.banner)
        : (ev.banner + ' (' + Math.ceil(ev.remainSec) + 's)');
      drawTextEllipsis(ctx, headText, W * 0.5, infoY + 18, bw - 20);
      ctx.restore();
      infoY += 34;
      if (ev.id === 'reverse') {
        ctx.strokeStyle = Math.floor(state.totalTime * 10) % 2 === 0 ? '#ef4444' : '#facc15';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, W - 6, playH - 6);
      }
    } else if (state.emperorShowtimeLeft > 0) {
      fillRoundRect(ctx, 14, infoY, W - 28, 30, 15, '#d97706', '#fef08a', 2.0);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('👑 影帝时刻！3连极限装忙 · 工资 ×2 (' + Math.ceil(state.emperorShowtimeLeft) + 's)', W * 0.5, infoY + 20);
      if (assets.prop_emperor_crown && assets.prop_emperor_crown.loaded) {
        ctx.drawImage(assets.prop_emperor_crown.img, W * 0.5 - 24, infoY + 36 + Math.sin(state.totalTime * 8) * 3, 48, 48);
      }
      infoY += 36;
    } else if (state.pptFlipWarnLeft > 0) {
      fillRoundRect(ctx, 14, infoY, W - 28, 28, 14, '#be123c', '#fde047', 1.6);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('📊 PPT 翻页突击倒计时 ' + Math.ceil(state.pptFlipWarnLeft) + 's！准备装忙！', W * 0.5, infoY + 18);
      infoY += 34;
    } else if (state.goldRushLeft > 0) {
      fillRoundRect(ctx, 16, infoY, W - 32, 28, 14, '#d97706', '#fef08a', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🧋 拼单黄金潮 ×3（剩余 ' + Math.ceil(state.goldRushLeft) + 's）', W * 0.5, infoY + 18);
      infoY += 34;
    } else if (state.lunchBreakLeft > 0) {
      fillRoundRect(ctx, 16, infoY, W - 32, 28, 14, '#b45309', '#fde047', 1.4);
      ctx.fillStyle = '#fef9c3'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🍱 12:00 午休自由活动！零抓包狂摸 (' + Math.ceil(state.lunchBreakLeft) + 's)', W * 0.5, infoY + 18);
      infoY += 34;
    } else if (state.bannerLeft > 0 && state.bannerText) {
      const sc = elasticScale(state.bannerElapsed || 0);
      ctx.save();
      ctx.translate(W * 0.5, infoY + 14);
      ctx.scale(sc, sc);
      ctx.translate(-W * 0.5, -(infoY + 14));
      fillRoundRect(ctx, 16, infoY, W - 32, 28, 14, state.bannerColor, '#fff', 1.2);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      drawTextEllipsis(ctx, state.bannerText, W * 0.5, infoY + 18, W - 48);
      ctx.restore();
      infoY += 34;
    } else if (state.finalSprintActive) {
      fillRoundRect(ctx, 16, infoY, W - 32, 28, 14, '#b91c1c', '#fef08a', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🔥 17:30 下班冲刺！收益 ×2 · 老板高频回头', W * 0.5, infoY + 18);
      infoY += 34;
    } else if (state.afternoonTeaLeft > 0) {
      fillRoundRect(ctx, 16, infoY, W - 32, 28, 14, '#0284c7', '#bae6fd', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🧋 下午茶时间！收益 ×1.5（剩余 ' + Math.ceil(state.afternoonTeaLeft) + 's）', W * 0.5, infoY + 18);
      infoY += 34;
    }

    if (state.canSkipTutorial) {
      drawButton('skipTutorial', W - 150, infoY + 4, 138, 26, '⏭️ 跳过教学进第2关', '#059669', '#86efac', null, 10);
    }

    if (bossHere && state.bossState === 'STARE') {
      ctx.strokeStyle = 'rgba(239, 35, 60, 0.92)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, playH - 10);
    }

    // 至多 1 条极细次级情报条（反向规则优先提示，其次茶水间八卦情报；午休期间隐藏）
    if (state.reverseLeft > 0 && bossHere && state.bossState === 'WARN') {
      fillRoundRect(ctx, 26, infoY, W - 52, 22, 11, 'rgba(109,40,217,0.92)', '#ddd6fe', 1.1);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      drawTextEllipsis(ctx, '🔀 反向规则生效中：松手赚钱 · 按住装忙 (' + Math.ceil(state.reverseLeft) + 's)', W * 0.5, infoY + 15, W - 64);
      infoY += 26;
    } else if (state.lunchBreakLeft <= 0 && state.bossPredictionText && state.bossState !== 'WARN') {
      const isFake = state.bossPredictionText.indexOf('假动作') !== -1;
      fillRoundRect(ctx, 34, infoY, W - 68, 22, 11, isFake ? 'rgba(2,132,199,0.9)' : 'rgba(220,38,38,0.9)', '#fff', 1);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      drawTextEllipsis(ctx, state.bossPredictionText, W * 0.5, infoY + 15, W - 82);
      infoY += 26;
    } else if (state.l3ReverseTipShown && state.reverseLeft > 0) {
      fillRoundRect(ctx, 14, infoY, 174, 22, 11, 'rgba(109,40,217,0.90)', '#ddd6fe', 1);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🔀 松手=赚 / 按住=忙', 101, infoY + 14.5);
      infoY += 26;
    }

    // 第 1 关开局简洁一句话引导遮罩（不遮挡顶栏，首次触摸或 2.8s 收起）
    if (state.l1IntroOverlay && state.l1IntroOverlay.remain > 0) {
      const iy = playH * 0.36;
      fillRoundRect(ctx, 20, iy, W - 40, 82, 18, 'rgba(15, 23, 42, 0.90)', '#fde047', 2.0);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 15px sans-serif';
      drawTextEllipsis(ctx, '👆 ' + state.l1IntroOverlay.text, W * 0.5, iy + 36, W - 60);
      ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText('现在【按住屏幕】立即开始赚工资！', W * 0.5, iy + 62);
    }

    // 中央大字闪现提示（按住！/ 松手！/ 极限装忙！）
    if (state.centerCue && state.centerCue.remain > 0) {
      const cc = state.centerCue;
      const sc = elasticScale((cc.total || 0.9) - cc.remain);
      ctx.save();
      ctx.translate(W * 0.5, playH * 0.44);
      ctx.scale(sc, sc);
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(cc.text, 0, 0);
      ctx.fillStyle = cc.color || '#fde047';
      ctx.fillText(cc.text, 0, 0);
      ctx.restore();
    }

    if (state.tutorialActive && !state.tutorialBannerDismissed && state.tutorialPrompt) {
      const ty = playH - 84;
      const bg = state.tutorialAction === 'RELEASE' ? '#dc2626' : (state.tutorialAction === 'HOLD' ? '#059669' : '#d97706');
      fillRoundRect(ctx, 18, ty, W - 36, 52, 16, bg, '#fff', 2.2);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
      drawTextEllipsis(ctx, state.tutorialPrompt, W * 0.5, ty + 25, W - 52);
      ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#fef9c3';
      ctx.fillText('新手保护：前 2 次被抓仅口头吓唬不扣命（已触发 ' + state.tutorialScaresUsed + '/' + state.tutorialFreeCatches + '）', W * 0.5, ty + 43);
    }

    // V2 主动整活大招槽（安全避让主横幅与八卦情报条）
    const uy = Math.max(infoY + 6, topY + 128);
    let carriedRight = 12;
    if (carried.length > 0) {
      const cw = Math.min(182, W - 102);
      fillRoundRect(ctx, 12, uy, cw, 22, 11, 'rgba(15,23,42,0.84)', '#fbbf24', 1.1);
      ctx.textAlign = 'left'; ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px sans-serif';
      drawTextEllipsis(ctx, '🎒 ' + carried.join(' · '), 20, uy + 14.5, cw - 16);
      carriedRight = 12 + cw + 6;
    }
    if (state.reverseGraceLeft > 0) {
      const maxGw = (W - 84) - carriedRight;
      if (maxGw >= 78) {
        const gw = Math.min(116, maxGw);
        fillRoundRect(ctx, carriedRight, uy, gw, 22, 11, 'rgba(5,150,105,0.92)', '#86efac', 1.2);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif';
        drawTextEllipsis(ctx, '🛡️ 切态保护 ' + state.reverseGraceLeft.toFixed(1) + 's', carriedRight + gw * 0.5, uy + 14.5, gw - 10);
      }
    }

    if (state.l1TrialUltAvailable && !state.l1TrialUltUsed) {
      const ux = W - 88;
      const uw = 76;
      const uh = 54;
      const pulseSc = 1 + Math.sin(state.totalTime * 8) * 0.06;
      ctx.save();
      ctx.translate(ux + uw * 0.5, uy + uh * 0.5);
      ctx.scale(pulseSc, pulseSc);
      ctx.translate(-(ux + uw * 0.5), -(uy + uh * 0.5));
      fillRoundRect(ctx, ux, uy, uw, uh, 14, '#2563eb', '#fde047', 2.4);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText('⚡ 免费试用', ux + uw * 0.5, uy + 22);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText('假装蓝屏!', ux + uw * 0.5, uy + 40);
      ctx.restore();
      addHit('castL1TrialUlt', ux - 4, uy - 4, uw + 8, uh + 8);
    } else if (!state.tutorialActive || (state.ultActiveLeft > 0)) {
      const ux = W - 78;
      const uw = 66;
      const uh = 50;
      const ultPct = Math.max(0, Math.min(1, (state.ultEnergy || 0) / 100));
      const isUltReady = ultPct >= 1 && !(state.ultActiveLeft > 0);
      const isUltRunning = state.ultActiveLeft > 0;
      const pulseCol = (isUltReady && Math.floor(state.totalTime * 6) % 2 === 0) ? '#FEF08A' : '#F59E0B';
      fillRoundRect(
        ctx, ux, uy, uw, uh, 14,
        isUltRunning ? 'rgba(37, 99, 235, 0.90)' : (isUltReady ? 'rgba(217, 119, 6, 0.94)' : 'rgba(217, 119, 6, 0.82)'),
        isUltReady ? pulseCol : (isUltRunning ? '#7dd3fc' : '#FEF08A'),
        isUltReady ? 2.2 : 1.3
      );
      ctx.textAlign = 'center';
      if (isUltRunning) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText(state.ultActiveId === 'blue_screen' ? '💻蓝屏' : '🛵外卖', ux + uw * 0.5, uy + 21);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText(Math.ceil(state.ultActiveLeft) + 's', ux + uw * 0.5, uy + 39);
      } else if (isUltReady) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText('⚡ 整活!', ux + uw * 0.5, uy + 22);
        ctx.fillStyle = '#fef9c3'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('点击放招', ux + uw * 0.5, uy + 39);
        addHit('openUltModal', ux, uy, uw, uh);
      } else {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText('⚡ 大招', ux + uw * 0.5, uy + 20);
        ctx.fillStyle = '#FEF3C7'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText(Math.floor(ultPct * 100) + '%', ux + uw * 0.5, uy + 38);
      }
    }

    // 假装蓝屏大招视觉贴纸（轻遮罩不挡按钮）
    if (state.ultActiveLeft > 0 && state.ultActiveId === 'blue_screen') {
      fillRoundRect(ctx, 14, playH - 96, 174, 46, 12, 'rgba(29, 78, 216, 0.90)', '#93c5fd', 1.6);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText(':( 假装电脑蓝屏中…', 24, playH - 76);
      ctx.fillStyle = '#bfdbfe'; ctx.font = '10px sans-serif';
      ctx.fillText('老板呆住 · 无伤双倍 (' + Math.ceil(state.ultActiveLeft) + 's)', 24, playH - 59);
    }

    const z0Name = lv.zone0Name || '工位';
    if (state.zone === 3 && state.pocketCash >= 10 && !state.rawPressing) {
      fillRoundRect(ctx, W * 0.5 - 108, playH - 36, 216, 28, 14, '#059669', '#a7f3d0', 1.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🏃 携 ¥' + Math.floor(state.pocketCash) + ' 回' + z0Name + '落袋', W * 0.5, playH - 18);
      addHit('extract', W * 0.5 - 108, playH - 36, 216, 28);
    }

    // ==================== 下方固定四区域按钮栏（动态拉伸铺满安全区，消除纯黑空白） ====================
    const dockH = H - playH;
    fillRoundRect(ctx, 0, playH, W, dockH, 0, '#0f172a', 'rgba(255,255,255,0.16)', 1.5);

    const statusH = 24;
    const statusY = H - layout.safeBottom - statusH - 4;
    ctx.fillStyle = state.rawPressing ? '#fbbf24' : '#94a3b8';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    const dockHint = !state.zonesUnlocked
      ? '🔒 第 1 关工位特训 · 通关解锁 3 大新摸鱼区'
      : (state.lunchBreakLeft > 0
        ? '🍱 午休干饭中：绝不装忙不扣血 · 自由串门聊八卦'
        : '👇 直接点击切换区域（3段真人走位·丝滑过门）');
    ctx.fillText(dockHint, W * 0.5, playH + 17);

    const btnY = playH + 24;
    const btnH = Math.max(60, statusY - btnY - 6);

    if (!state.zonesUnlocked) {
      const previewCards = [
        { zone: 1, bgKey: 'bg_colleague', title: '🤝 同事区挡枪', sub: '第2关解锁' },
        { zone: 2, bgKey: 'bg_pantry', title: '☕ 茶水间听瓜', sub: '第2关解锁' },
        { zone: 3, bgKey: 'bg_rest', title: '🛋️ 休息区撸猫', sub: '第2关解锁' }
      ];
      const gap = 8;
      const cw = (W - 24 - gap * 2) / 3;
      previewCards.forEach(function (card, idx) {
        const cx = 12 + idx * (cw + gap);
        fillRoundRect(ctx, cx, btnY, cw, btnH, 14, '#0f172a', 'rgba(148,163,184,0.45)', 1.2);
        ctx.save();
        roundRectPath(ctx, cx + 1, btnY + 1, cw - 2, btnH - 2, 13);
        ctx.clip();
        ctx.globalAlpha = 0.36;
        drawCoverImage(ctx, assets[card.bgKey], cx, btnY, cw, btnH);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.fillRect(cx, btnY, cw, btnH);
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.font = '15px sans-serif';
        ctx.fillText('🔒', cx + cw * 0.5, btnY + btnH * 0.34);
        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText(card.sub, cx + cw * 0.5, btnY + btnH * 0.58);
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px sans-serif';
        drawTextEllipsis(ctx, card.title, cx + cw * 0.5, btnY + btnH * 0.82, cw - 8);
        addHit('zone', cx, btnY, cw, btnH, card.zone);
      });
    } else {
      const gap = 8;
      const zw = (W - 24 - gap * 3) / 4;
      ZONES.forEach(function (z, i) {
        const zx = 12 + i * (zw + gap);
        const isWalkingTo = state.walkMove && state.walkMove.toZone === i;
        const isActive = isWalkingTo || (!state.walkMove && state.zone === i);
        const bossAt = state.bossZone === i;
        const intelTarget = (state.fakeoutRadarActive || state.predictCharges > 0 || state.intelLeft > 0) && state.bossNextZone === i;
        const lockedPress = state.rawPressing;
        const zLabel = i === 0 ? (lv.zone0Name || z.name) : z.name;
        const needBankBlink = i === 0 && state.zone === 3 && (state.pocketCash || 0) >= 100;
        const blinkOn = needBankBlink && Math.floor(state.totalTime * 6) % 2 === 0;
        ctx.save();
        if (lockedPress && !isActive) ctx.globalAlpha = 0.55;
        fillRoundRect(
          ctx, zx, btnY, zw, btnH, 16,
          isWalkingTo ? '#0284c7' : (isActive ? '#10B981' : (blinkOn ? '#b45309' : 'rgba(30,41,59,0.92)')),
          isWalkingTo ? '#fde047' : (needBankBlink ? '#fde047' : (isActive ? '#A7F3D0' : (intelTarget ? '#38bdf8' : 'rgba(255,255,255,0.18)'))),
          (isActive || needBankBlink) ? 2.2 : 1.2
        );
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '20px sans-serif';
        ctx.fillText(z.icon, zx + zw * 0.5, btnY + btnH * 0.34);
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 13px sans-serif';
        drawTextEllipsis(ctx, zLabel, zx + zw * 0.5, btnY + btnH * 0.62, zw - 6);
        ctx.fillStyle = isWalkingTo ? '#fef08a' : (needBankBlink ? '#fde047' : (isActive ? '#ECFDF5' : '#94a3b8')); ctx.font = '10px sans-serif';
        drawTextEllipsis(ctx, isWalkingTo ? '🚶前往中' : (needBankBlink ? '回巢存钱!' : z.shortTag), zx + zw * 0.5, btnY + btnH * 0.84, zw - 8);
        if (bossAt) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(zx + zw - 10, btnY + 10, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        addHit('zone', zx, btnY, zw, btnH, i);
      });
    }

    // 底部紧贴安全区：当前生效 Buff / 装备状态条
    const save = storage ? storage.get() : {};
    const gear = save.gearUpgrades || {};
    const statusParts = [];
    const totalShields = (state.openingShieldCharges || 0) + (state.decoyShieldCharges || 0);
    if (totalShields > 0) statusParts.push('🛡️掩护盾×' + totalShields);
    if ((gear.rearMirror || 0) > 0) statusParts.push('🔍后视镜Lv.' + gear.rearMirror);
    else if ((gear.privacyFilm || 0) > 0) statusParts.push('📱防窥膜Lv.' + gear.privacyFilm);
    if ((gear.silentKey || 0) > 0) statusParts.push('⌨️静音键盘Lv.' + gear.silentKey);
    if (state.emperorShowtimeLeft > 0) statusParts.push('👑影帝×1.5(' + Math.ceil(state.emperorShowtimeLeft) + 's)');
    else if (state.americanoDoubleLeft > 0) statusParts.push('🧊美式×2(' + Math.ceil(state.americanoDoubleLeft) + 's)');
    statusParts.push('倍率上限 ' + (CONFIG.maxSalaryMult || 2.4).toFixed(1) + 'x');
    fillRoundRect(ctx, 12, statusY, W - 24, statusH, 12, 'rgba(30, 41, 59, 0.88)', 'rgba(148, 163, 184, 0.35)', 1);
    ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    drawTextEllipsis(ctx, statusParts.join(' · '), W * 0.5, statusY + 16, W - 40);
  }

  // ==================== 18:00「光速打卡下班」高光演出动画 ====================
  function drawOffworkAnimOverlay(state, lv, W, H, playH) {
    const oa = state.offworkAnim;
    if (!oa) return;
    const t = oa.elapsed;
    const bossProf = BOSS_PROFILES[lv.bossKey] || BOSS_PROFILES.laowu;

    // 漫天礼花纸屑
    ctx.save();
    oa.confetti.forEach(function (c) {
      ctx.save();
      ctx.translate(c.x * W, c.y * H);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
      ctx.restore();
    });
    ctx.restore();

    // 0.0s - 0.9s：金色弹性横幅
    if (t < 1.2) {
      const sc = elasticScale(t);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.20);
      ctx.scale(sc, sc);
      ctx.translate(-W * 0.5, -H * 0.20);
      fillRoundRect(ctx, 22, H * 0.20 - 28, W - 44, 56, 20, '#d97706', '#fef08a', 2.5);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🎉 18:00 到点！光速撤退！', W * 0.5, H * 0.20 + 7);
      ctx.restore();
    }

    // 老板气急败坏留在左侧原地
    const bossX = W * 0.20;
    const bossY = playH * 0.80;
    drawContactShadow(ctx, bossX, bossY, 32, 9);
    drawSpriteBottom(ctx, assets[bossProf.frontKey], bossX, bossY, 114);
    drawSpeechBubble(ctx, oa.bossQuote, bossX + 18, bossY - 116, '#dc2626', '#fef08a', '#fff', 190);

    // 右侧卡通打卡机（prop_punch_clock.png，带绿色打卡光晕兜底）
    const clockX = W - 46;
    const clockY = playH * 0.80;
    const clockGlow = ctx.createRadialGradient(clockX, clockY - 38, 6, clockX, clockY - 38, 48);
    clockGlow.addColorStop(0, 'rgba(77, 255, 158, 0.48)');
    clockGlow.addColorStop(1, 'rgba(77, 255, 158, 0)');
    ctx.fillStyle = clockGlow;
    ctx.beginPath(); ctx.arc(clockX, clockY - 38, 48, 0, Math.PI * 2); ctx.fill();
    if (!drawSpriteBottom(ctx, assets.prop_punch_clock, clockX, clockY, 84)) {
      fillRoundRect(ctx, clockX - 24, clockY - 76, 48, 76, 10, '#1e293b', '#4dff9e', 2);
      ctx.fillStyle = '#4dff9e'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('18:00', clockX, clockY - 46);
      ctx.fillText('打卡机', clockX, clockY - 22);
    }

    // 0.9s - 2.2s：主角换上 char_malou_offwork.png 带白色速度线从左跳冲到右
    if (t >= 0.7) {
      const p = Math.min(1, (t - 0.7) / 1.3);
      const mx = 40 + p * (W - 76);
      const my = playH * 0.84 - Math.abs(Math.sin(p * Math.PI * 3)) * 28;

      // 白色漫画速度线
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const ly = my - 88 + i * 22;
        ctx.beginPath();
        ctx.moveTo(mx - 42 - i * 12, ly);
        ctx.lineTo(mx - 95 - i * 16, ly);
        ctx.stroke();
      }
      ctx.restore();

      // 脚后 3 团白色奔跑烟尘粒子
      ctx.save();
      for (let d = 0; d < 3; d++) {
        const puffPhase = (t * 4.2 + d * 0.33) % 1;
        const dx = mx - 36 - d * 18 - puffPhase * 14;
        const dy = playH * 0.84 - 10 - puffPhase * 6;
        const r = 7 + d * 1.5 + puffPhase * 6;
        const alpha = Math.max(0.10, (1 - puffPhase) * (0.75 - d * 0.12));
        ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      drawContactShadow(ctx, mx, playH * 0.84, 34, 9);
      const offworkSkinMeta = getSkinMeta(state.activeSkinId);
      const offworkSprite = assets[offworkSkinMeta.runKey] || assets.char_malou_offwork;
      drawSpriteBottom(ctx, offworkSprite, mx, my, 128);
      drawSpeechBubble(ctx, '拜拜了您嘞！明天再摸！', Math.min(mx, W - 96), my - 130, '#059669', '#fef08a', '#fff', 170, W);

      if (lv.id === 6) {
        drawSpriteBottom(ctx, assets.char_badge_run, Math.min(W - 30, mx + 52), my + 6, 62);
      }
    }

    // 1.7s 后盖出绿色大印章「✅ 18:00 打卡下班！」
    if (t >= 1.7) {
      const sc2 = elasticScale(t - 1.7);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.36);
      ctx.scale(sc2, sc2);
      ctx.rotate(-0.08);
      fillRoundRect(ctx, -134, -30, 268, 60, 14, 'rgba(6, 78, 59, 0.94)', '#4dff9e', 3.5);
      ctx.fillStyle = '#4dff9e'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✅ 18:00 打卡下班！', 0, 9);
      ctx.restore();
    }

    // 2.2s - 2.6s 平滑淡入结算过渡
    if (t >= 2.2) {
      const fade = Math.min(1, (t - 2.2) / 0.4);
      ctx.fillStyle = 'rgba(7, 10, 18, ' + (fade * 0.72).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    if (t >= (oa.skipLock || 0.8)) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('👆 点击屏幕直接查看工资条', W * 0.5, H - layout.safeBottom - 20);
    }
  }

  // ==================== 「同事茶话会」二选一互动弹窗 ====================
  function drawNpcChatModal(state, W, H) {
    const chat = state.activeNpcChat;
    if (!chat) return;
    const locked = state.popupLockTimer > 0;
    const m = drawModalFrame(
      W, H,
      '💬 同事茶话会 · ' + chat.npc.name,
      locked ? '⏳ 防误触保护中，请先看清对话再选择…' : '✅ 游戏时钟已暂停，选一个回应！'
    );

    const pSize = 92;
    const px = m.mx + 18;
    const py = m.my + 74;
    fillRoundRect(ctx, px, py, pSize, pSize, 16, 'rgba(30,41,59,0.9)', '#38bdf8', 1.5);
    drawSpriteBottom(ctx, assets[chat.npc.spriteKey], px + pSize * 0.5, py + pSize - 4, pSize - 8);

    fillRoundRect(ctx, px + pSize + 10, py, m.mw - pSize - 46, pSize, 14, 'rgba(15,23,42,0.85)', '#64748b', 1.2);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    drawWrappedText(ctx, chat.dialogue.prompt, px + pSize + 10 + (m.mw - pSize - 46) * 0.5, py + pSize * 0.5, m.mw - pSize - 66, 20, 4);

    // 默契度条（Lv.0 -> Lv.3，绝不自动超时关闭）
    const bLv = chat.bondLv || 0;
    const cdY = m.my + 174;
    fillRoundRect(ctx, m.mx + 18, cdY, m.mw - 36, 22, 11, 'rgba(15,23,42,0.88)', bLv >= 3 ? '#fde047' : '#f472b6', 1.2);
    ctx.fillStyle = '#fbcfe8'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    const passiveDesc = chat.npc.bondPassive || '聊天提升默契度';
    drawTextEllipsis(ctx, '💗 当前默契 Lv.' + bLv + '/3 · ' + passiveDesc, W * 0.5, cdY + 15, m.mw - 52);

    chat.dialogue.options.forEach(function (opt, i) {
      const y = m.my + 206 + i * 106;
      ctx.save();
      if (locked) ctx.globalAlpha = 0.68;
      fillRoundRect(ctx, m.mx + 18, y, m.mw - 36, 92, 16, 'rgba(30,41,59,0.95)', locked ? '#64748b' : '#4dff9e', 1.8);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif';
      drawTextEllipsis(ctx, (i === 0 ? '🅰️ ' : '🅱️ ') + opt.label, m.mx + 32, y + 36, m.mw - 64);
      ctx.fillStyle = opt.cost > 0 ? '#fde68a' : '#a7f3d0';
      ctx.font = 'bold 12px sans-serif';
      drawTextEllipsis(ctx, opt.desc, m.mx + 32, y + 66, m.mw - 64);
      ctx.restore();
      addHit('pickNpcChat', m.mx + 18, y, m.mw - 36, 92, i);
    });
  }

  function drawLunchChoiceModal(state, W, H) {
    const locked = state.popupLockTimer > 0;
    const mw = W - 28;
    const mh = 472;
    const mx = 14;
    const my = layout.safeTop + (H - layout.safeTop - layout.safeBottom - mh) * 0.5;
    ctx.fillStyle = 'rgba(7, 10, 18, 0.78)';
    ctx.fillRect(0, 0, W, H);
    fillRoundRect(ctx, mx, my, mw, mh, 22, '#1E293B', '#FACC15', 2.6);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('🍱 12:00 午休干饭时间到！', W * 0.5, my + 38);
    ctx.fillStyle = locked ? '#fbbf24' : '#e2e8f0'; ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText(locked ? '⏳ 零抓包自由期 · 防误触锁 0.7s…' : '零抓包自由期 · 先看清选项再决定', W * 0.5, my + 62);

    const cardThemes = [
      { bg: '#B45309', border: '#FDE047' },
      { bg: '#BE185D', border: '#F9A8D4' },
      { bg: '#0369A1', border: '#7DD3FC' }
    ];
    const choices = state.lunchChoices || [];
    choices.forEach(function (c, i) {
      const y = my + 80 + i * 96;
      const th = cardThemes[i % cardThemes.length];
      ctx.save();
      if (locked) ctx.globalAlpha = 0.72;
      fillRoundRect(ctx, mx + 16, y, mw - 32, 84, 15, th.bg, locked ? '#94a3b8' : th.border, 2.0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 16px sans-serif';
      drawTextEllipsis(ctx, c.ico + ' ' + c.title, mx + 32, y + 34, mw - 64);
      ctx.fillStyle = '#FEF9C3'; ctx.font = 'bold 12px sans-serif';
      drawTextEllipsis(ctx, c.desc, mx + 32, y + 62, mw - 64);
      ctx.restore();
      addHit('pickLunchChoice', mx + 16, y, mw - 32, 84, i);
    });

    const allY = my + 372;
    ctx.save();
    if (locked) ctx.globalAlpha = 0.72;
    drawAdPillButton(
      locked ? null : 'lunchAllInAd',
      mx + 16, allY, mw - 32, 76,
      getAdWord(state) + '：三样午休我全都要！\n回1心+挡枪盾+满大招+¥25',
      '#d97706', '#fef08a', null, 15
    );
    ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('回1心 + 挡枪盾 + 满大招 + ¥25（每局限1次）', W * 0.5 + 10, allY + 58);
    ctx.restore();
  }

  // ==================== 极简大气大厅 ====================
  function drawMenuOverlay(state, storage, W, H) {
    const save = storage.get();
    const lv = LEVELS[state.levelIdx];
    const compact = H < 740;
    const topY = layout.safeTop + 8;

    // 1. 顶部极简状态栏（静音 + 合并资产花名胶囊 + 角落微标版本号）
    fillRoundRect(ctx, 14, topY, 30, 30, 15, 'rgba(15, 23, 42, 0.78)', 'rgba(255, 255, 255, 0.18)', 1.2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.muted ? '🔇' : '🔊', 29, topY + 20);
    addHit('toggleMute', 14, topY, 30, 30);

    const nickMaxW = Math.max(120, Math.min(226, layout.capsuleLeft - 60));
    fillRoundRect(ctx, 52, topY, nickMaxW, 38, 19, 'rgba(15, 23, 42, 0.82)', 'rgba(77, 255, 158, 0.45)', 1.3);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'center';
    const walletStr = '¥' + Math.floor(save.walletCoins || 0);
    const titleStr = save.highestTitle || '带薪萌新';
    drawTextEllipsis(
      ctx,
      '🐒 ' + walletStr + ' · ' + titleStr + ' · ' + state.playerName + ' ✏️',
      52 + nickMaxW * 0.5,
      topY + 23,
      nickMaxW - 14
    );
    addHit('openNameModal', 46, topY - 8, nickMaxW + 14, 38 + 16);

    // 轻量化版本号小标（保留 5 连点调试面板）+ 右下角「怎么玩」规则书按钮
    fillRoundRect(ctx, 14, topY + 42, 48, 18, 9, 'rgba(15, 23, 42, 0.42)', 'rgba(255, 255, 255, 0.10)', 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('v' + GAME_META.version, 38, topY + 54.5);
    addHit('tapVersion', 14, topY + 42, 48, 18);

    const rulesX = W - 64;
    const rulesY = topY + 42;
    fillRoundRect(ctx, rulesX, rulesY, 52, 26, 13, 'rgba(15, 23, 42, 0.80)', 'rgba(253, 224, 71, 0.55)', 1.2);
    if (assets.prop_rules_book && assets.prop_rules_book.loaded) {
      ctx.drawImage(assets.prop_rules_book.img, rulesX + 5, rulesY + 4, 18, 18);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('规则', rulesX + 25, rulesY + 16.5);
    } else {
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('❓规则', rulesX + 26, rulesY + 16.5);
    }
    addHit('openRulesModal', rulesX - 4, rulesY - 4, 60, 34);

    // 2. 双行 3D 卡通立体主标题
    function draw3DTitleLine(text, cx, cy, fontSize) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.font = '900 ' + fontSize + 'px "PingFang SC", "Microsoft YaHei", sans-serif';

      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 11;
      ctx.strokeText(text, cx, cy + 5);
      ctx.fillStyle = '#451A03';
      ctx.fillText(text, cx, cy + 5);

      ctx.strokeStyle = '#5C2408';
      ctx.lineWidth = 9;
      ctx.strokeText(text, cx, cy);

      const tGrad = ctx.createLinearGradient(0, cy - fontSize * 0.85, 0, cy + 4);
      tGrad.addColorStop(0, '#FFFBEB');
      tGrad.addColorStop(0.5, '#FDE047');
      tGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = tGrad;
      ctx.fillText(text, cx, cy);
      ctx.restore();
    }

    const titleFont = compact ? 38 : 44;
    const lineGap = compact ? 40 : 45;
    const titleY1 = topY + (compact ? 72 : 86);
    const titleY2 = titleY1 + lineGap;
    draw3DTitleLine('打工人', W * 0.5, titleY1, titleFont);
    draw3DTitleLine('摸鱼大作战', W * 0.5, titleY2, compact ? 31 : 36);

    // 标题两侧呼吸闪耀暖金星芒
    const titleSparkles = [
      { x: W * 0.14, y: titleY1 + 14, s: 14, p: 0.0 },
      { x: W * 0.86, y: titleY1 - 10, s: 16, p: 1.7 },
      { x: W * 0.84, y: titleY2 + 6, s: 11, p: 3.1 }
    ];
    titleSparkles.forEach(function (sp) {
      const a = 0.55 + 0.45 * Math.sin(state.totalTime * 3.2 + sp.p);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y - sp.s);
      ctx.quadraticCurveTo(sp.x, sp.y, sp.x + sp.s, sp.y);
      ctx.quadraticCurveTo(sp.x, sp.y, sp.x, sp.y + sp.s);
      ctx.quadraticCurveTo(sp.x, sp.y, sp.x - sp.s, sp.y);
      ctx.quadraticCurveTo(sp.x, sp.y, sp.x, sp.y - sp.s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // 3. 预先计算底部悬浮交互区坐标，保证主角下摆自然贴合在选关胶囊后方
    const cp = typeof storage.getRunCheckpoint === 'function' ? storage.getRunCheckpoint() : null;
    const bottomPad = Math.max(16, layout.safeBottom + 6);
    const navH = compact ? 58 : 66;
    const navY = H - bottomPad - navH;
    const buffH = 28;
    const buffY = navY - buffH - (compact ? 8 : 10);
    const startH = compact ? 56 : 62;
    const startY = buffY - startH - (compact ? 8 : 10);
    const selH = 34;
    const selY = startY - selH - (compact ? 8 : 10);
    const resumeBarH = cp ? 30 : 0;
    const resumeBarY = selY - (cp ? (resumeBarH + 8) : 0);

    const titleBottom = titleY2 + 16;
    const availH = Math.max(104, (cp ? resumeBarY : selY) - titleBottom);
    const heroSize = Math.max(138, Math.min(232, availH * 1.12));
    const floatY = Math.sin(state.totalTime * 2.2) * 4;
    const heroBottomY = (cp ? resumeBarY : selY) + 12 + floatY;

    const skinMeta = getSkinMeta(state.activeSkinId);
    const lobbySprite = assets[skinMeta.lobbyKey] || assets.char_malou_lobby || assets.char_malou_slack;
    drawSpriteBottom(ctx, lobbySprite, W * 0.5, heroBottomY, heroSize, false);
    drawSpeechBubble(
      ctx,
      '按住摸鱼 · 松手装忙',
      Math.min(W - 84, W * 0.5 + heroSize * 0.34),
      heroBottomY - heroSize * 0.78,
      '#FFFBEB',
      '#5C2408',
      '#451A03',
      152,
      W
    );
    // 主角右侧换装试穿快捷角标（纯广告免费试用，零价格）
    const skinPillW = 84;
    const skinPillX = Math.min(W - skinPillW - 14, W * 0.5 + heroSize * 0.24);
    const skinPillY = heroBottomY - 48;
    fillRoundRect(ctx, skinPillX, skinPillY, skinPillW, 26, 13, 'rgba(217, 119, 6, 0.94)', '#fde047', 1.3);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fef9c3'; ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText('👔 换装试穿', skinPillX + skinPillW * 0.5, skinPillY + 17);
    addHit('openWardrobe', skinPillX - 4, skinPillY - 4, skinPillW + 8, 34);

    // 3.8 欢迎回来断点提示横幅（有局内断点时展示）
    if (cp) {
      const rx = 24;
      const rw = W - 48;
      fillRoundRect(ctx, rx, resumeBarY, rw, resumeBarH, 15, 'rgba(15, 23, 42, 0.90)', '#facc15', 1.4);
      if (assets.prop_save_badge && assets.prop_save_badge.loaded) {
        ctx.drawImage(assets.prop_save_badge.img, rx + 10, resumeBarY + 5, 20, 20);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 11.5px sans-serif';
      drawTextEllipsis(
        ctx,
        '欢迎回来 · 上次停在第' + (cp.levelIdx + 1) + '关 ' + (cp.clockText || '12:00') + ' · ¥' + Math.floor(cp.salary || 0),
        W * 0.5 + 8, resumeBarY + 19, rw - 44
      );
    }

    // 4. 选关胶囊（◀ 第X关 ▶，点击中间打开选关弹窗）
    const selX = 30;
    const selW = W - 60;
    const st = save.stars[lv.id] || 0;
    const starStr = '★'.repeat(st) + '☆'.repeat(3 - st);
    fillRoundRect(ctx, selX, selY, selW, selH, 17, 'rgba(15, 23, 42, 0.82)', 'rgba(253, 224, 71, 0.45)', 1.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('◀', selX + 20, selY + 21.5);
    ctx.fillText('▶', selX + selW - 20, selY + 21.5);
    addHit('prevLevel', selX, selY, 40, selH);
    addHit('nextLevelSelect', selX + selW - 40, selY, 40, selH);

    const midText = '第' + lv.id + '关 · ' + lv.name + '  ';
    ctx.font = 'bold 12px sans-serif';
    const midW = ctx.measureText(midText).width;
    const starW = ctx.measureText(starStr).width;
    const maxMidW = selW - 92;
    if (midW + starW <= maxMidW) {
      const startTextX = W * 0.5 - (midW + starW) * 0.5;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(midText, startTextX, selY + 21.5);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(starStr, startTextX + midW, selY + 21.5);
    } else {
      ctx.fillStyle = '#F8FAFC';
      drawTextEllipsis(ctx, midText + starStr, W * 0.5, selY + 21.5, maxMidW);
    }
    addHit('openLevels', selX + 40, selY, selW - 80, selH);

    // 5. 立体翡翠绿主按钮（有断点时拆为【继续上次进度】+【重开】双按钮）
    const startX = cp ? 22 : 40;
    const restartW = cp ? 66 : 0;
    const startW = cp ? (W - 44 - restartW - 8) : (W - 80);
    fillRoundRect(ctx, startX, startY + 5, startW, startH, 18, 'rgba(0, 0, 0, 0.38)');
    fillRoundRect(ctx, startX, startY + 4, startW, startH, 18, '#047857');
    const btnGrad = ctx.createLinearGradient(0, startY, 0, startY + startH);
    btnGrad.addColorStop(0, '#34D399');
    btnGrad.addColorStop(0.55, '#10B981');
    btnGrad.addColorStop(1, '#059669');
    fillRoundRect(ctx, startX, startY, startW, startH, 18, btnGrad, 'rgba(167, 243, 208, 0.78)', 1.4);

    ctx.save();
    roundRectPath(ctx, startX + 3, startY + 2, startW - 6, startH * 0.42, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    ctx.restore();

    const mainBtnCx = startX + startW * 0.5;
    ctx.textAlign = 'center';
    ctx.font = '900 ' + (cp ? 20 : 23) + 'px sans-serif';
    const mainLabel = cp
      ? '继续上次进度'
      : ((save.unlockedLevel >= 2 || state.levelIdx > 0) ? ('继续上班 · 第' + lv.id + '关') : '开始上班');
    const subLabel = cp
      ? ('接着第' + (cp.levelIdx + 1) + '关 ' + (cp.clockText || '12:00') + ' · ¥' + Math.floor(cp.salary || 0) + ' 开摸')
      : ('目标 ¥' + lv.target + ' · 约' + lv.duration + '秒');
    ctx.fillStyle = 'rgba(6, 78, 59, 0.55)';
    ctx.fillText(mainLabel, mainBtnCx, startY + (compact ? 29 : 31) + 1.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(mainLabel, mainBtnCx, startY + (compact ? 29 : 31));
    ctx.fillStyle = '#D1FAE5';
    ctx.font = 'bold 11.5px sans-serif';
    drawTextEllipsis(ctx, subLabel, mainBtnCx, startY + (compact ? 48 : 51), startW - 18);
    addHit(cp ? 'resumeCheckpoint' : 'startGame', startX, startY, startW, startH);

    if (cp) {
      const rx = startX + startW + 8;
      fillRoundRect(ctx, rx, startY + 4, restartW, startH, 16, '#0f172a');
      fillRoundRect(ctx, rx, startY, restartW, startH, 16, '#1e293b', 'rgba(148, 163, 184, 0.45)', 1.3);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 16px sans-serif';
      ctx.fillText('🔄', rx + restartW * 0.5, startY + 26);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText('重开', rx + restartW * 0.5, startY + 46);
      addHit('startGame', rx, startY, restartW, startH);
    }

    // 6. 折叠式开局免费增益 + 无尽狂飙双轻胶囊
    const selectedBuff = state.pendingOpeningBuff
      ? OPENING_BUFFS.find(function (b) { return b.id === state.pendingOpeningBuff; })
      : null;
    const endlessUnlocked = (save.unlockedLevel || 1) >= 4;
    const pillGap = 10;
    const pillTotalW = W - 44;
    const leftW = Math.floor((pillTotalW - pillGap) * 0.52);
    const rightW = pillTotalW - pillGap - leftW;
    const leftX = 22;
    const rightX = leftX + leftW + pillGap;

    fillRoundRect(
      ctx, leftX, buffY, leftW, buffH, 14,
      selectedBuff ? 'rgba(14, 116, 144, 0.85)' : 'rgba(15, 23, 42, 0.76)',
      selectedBuff ? 'rgba(125, 211, 252, 0.65)' : 'rgba(255, 255, 255, 0.18)', 1.2
    );
    ctx.textAlign = 'center';
    ctx.fillStyle = selectedBuff ? '#E0F2FE' : '#E2E8F0';
    ctx.font = 'bold 11px sans-serif';
    drawTextEllipsis(
      ctx,
      selectedBuff ? ('✅ ' + selectedBuff.name) : (isReviewFreeMode(state) ? '🎁 开局免费增益' : '🎬 开局免费增益'),
      leftX + leftW * 0.5, buffY + 18, leftW - 12
    );
    addHit('openBuffModal', leftX, buffY, leftW, buffH);

    fillRoundRect(
      ctx, rightX, buffY, rightW, buffH, 14,
      endlessUnlocked ? 'rgba(180, 83, 9, 0.86)' : 'rgba(15, 23, 42, 0.72)',
      endlessUnlocked ? 'rgba(251, 191, 36, 0.72)' : 'rgba(255, 255, 255, 0.14)', 1.2
    );
    ctx.fillStyle = endlessUnlocked ? '#FEF3C7' : '#94A3B8';
    ctx.font = 'bold 11px sans-serif';
    drawTextEllipsis(
      ctx,
      endlessUnlocked ? '🔥 无尽狂飙' : '🔒 无尽(3关开)',
      rightX + rightW * 0.5, buffY + 18, rightW - 12
    );
    addHit('startEndless', rightX, buffY, rightW, buffH);

    // 7. 4 格通透玻璃底部导航栏（去重：去掉重复选关卡格）
    const dailyState = storage.getDailyTasks();
    const checkinState = typeof storage.getCheckinState === 'function' ? storage.getCheckinState() : { canClaim: false };
    const gearUpgradable = typeof storage.hasUpgradableGear === 'function' && storage.hasUpgradableGear();
    const navGap = 10;
    const navMargin = 18;
    const navW = (W - navMargin * 2 - navGap * 3) / 4;
    const navItems = [
      { id: 'openGear', ico: '🎒', label: '装备库', dot: false, badge: gearUpgradable ? '可升级!' : '' },
      { id: 'openDaily', ico: '📋', label: '每日任务', dot: !dailyState.allDone || !!checkinState.canClaim, badge: '' },
      { id: 'openWardrobe', ico: '👑', label: '称号皮肤', dot: false, badge: '' },
      { id: 'openRank', ico: '🏆', label: '排行榜', dot: false, badge: '' }
    ];
    navItems.forEach(function (item, i) {
      const nx = navMargin + i * (navW + navGap);
      const navGrad = ctx.createLinearGradient(0, navY, 0, navY + navH);
      navGrad.addColorStop(0, 'rgba(30, 46, 74, 0.78)');
      navGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
      fillRoundRect(ctx, nx, navY, navW, navH, 16, navGrad, 'rgba(255, 255, 255, 0.22)', 1.3);

      ctx.save();
      roundRectPath(ctx, nx + 2, navY + 2, navW - 4, navH * 0.34, 14);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.font = '22px sans-serif';
      ctx.fillText(item.ico, nx + navW * 0.5, navY + (compact ? 29 : 33));
      ctx.fillStyle = '#F1F5F9';
      ctx.font = 'bold 11px sans-serif';
      drawTextEllipsis(ctx, item.label, nx + navW * 0.5, navY + (compact ? 49 : 54), navW - 8);
      if (item.badge) {
        const bBob = Math.sin(state.totalTime * 6) * 2.5;
        fillRoundRect(ctx, nx + navW - 46, navY - 8 + bBob, 48, 17, 8.5, '#dc2626', '#fde047', 1.2);
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 9.5px sans-serif';
        ctx.fillText(item.badge, nx + navW - 22, navY + 3.5 + bBob);
      } else if (item.dot) {
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(nx + navW - 10, navY + 11, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      addHit(item.id, nx, navY, navW, navH);
    });

    // 底部合规定位与健康游戏忠告小字
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '9.5px sans-serif';
    ctx.fillText('《' + GAME_META.title + '》v' + GAME_META.version + ' · 进度自动本地存档', W * 0.5, H - 3);
  }

  // ==================== 开局免费增益三选一弹窗（支持大厅设置 & 开局前移拦截） ====================
  function drawOpeningBuffModal(state, W, H) {
    ctx.fillStyle = 'rgba(8, 13, 26, 0.80)';
    ctx.fillRect(0, 0, W, H);

    const isPreRun = state.phase === 'PRE_RUN_BUFF';
    const mw = Math.min(346, W - 28);
    const mh = 376;
    const mx = (W - mw) * 0.5;
    const my = (H - mh) * 0.5;
    fillRoundRect(ctx, mx, my, mw, mh, 22, 'rgba(15, 23, 42, 0.96)', '#38bdf8', 1.8);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('🎁 开局免费增益', W * 0.5, my + 32);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    const adWord = getAdWord(state);
    ctx.fillText(isPreRun ? ('自愿' + adWord + '带 1 项强力装备进场（或直接开玩）') : (adWord + '三选一，下局免费生效'), W * 0.5, my + 53);

    OPENING_BUFFS.forEach(function (b, i) {
      const cy = my + 68 + i * 76;
      const selected = state.pendingOpeningBuff === b.id;
      fillRoundRect(
        ctx,
        mx + 16,
        cy,
        mw - 32,
        66,
        14,
        selected ? 'rgba(14, 116, 144, 0.36)' : 'rgba(30, 41, 59, 0.92)',
        selected ? '#38bdf8' : 'rgba(253, 224, 71, 0.45)',
        1.4
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      drawTextEllipsis(ctx, b.ico + ' ' + b.name, mx + 28, cy + 26, mw - 156);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '11px sans-serif';
      drawTextEllipsis(ctx, b.desc, mx + 28, cy + 48, mw - 156);

      drawButton(
        selected ? 'clearOpeningBuff' : 'pickOpeningBuff',
        mx + mw - 118,
        cy + 16,
        90,
        34,
        selected ? '✅ 取消' : '🎬 免费领',
        selected ? '#0284c7' : '#d97706',
        selected ? '#7dd3fc' : '#fef08a',
        b.id,
        11.5
      );
    });

    if (isPreRun) {
      drawButton('startGameDirect', mx + 24, my + mh - 58, mw - 48, 44, '直接上班（不看）', '#10b981', '#86efac', null, 15);
    } else {
      drawButton('closeModal', mx + 24, my + mh - 58, mw - 48, 44, '返回首页', '#334155', 'rgba(255,255,255,0.22)', null, 14);
    }
  }

  function drawComboSaveModal(state, W, H) {
    ctx.fillStyle = 'rgba(7, 10, 18, 0.84)';
    ctx.fillRect(0, 0, W, H);
    const mw = W - 40;
    const mx = 20;
    const my = H * 0.24;
    fillRoundRect(ctx, mx, my, mw, 316, 22, '#0f172a', '#f97316', 2.4);

    const tier = (state.pendingComboSave && state.pendingComboSave.tier) || 2;
    const locked = state.popupLockTimer > 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fb923c'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('🔥 连击保护', W * 0.5, my + 44);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText('贪心 ×' + tier + ' 连击断了！', W * 0.5, my + 80);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '12.5px sans-serif';
    ctx.fillText('抓包瞬间可保住倍率并免扣薪（每局限 1 次）', W * 0.5, my + 108);

    drawAdPillButton(
      locked ? null : 'acceptComboSaveAd',
      mx + 22, my + 132, mw - 44, 58,
      locked ? '⏳ 防误触锁定 0.7s…' : (getAdWord(state) + '保住 ×' + tier + ' 倍率续冲'),
      locked ? '#334155' : '#d97706',
      locked ? '#64748b' : '#fef08a',
      null, 15
    );
    drawButton(
      locked ? null : 'declineComboSave',
      mx + 22, my + 206, mw - 44, 46,
      '算了，重新攒',
      '#334155', '#64748b', null, 14
    );
    ctx.fillStyle = '#94a3b8'; ctx.font = '10.5px sans-serif';
    ctx.fillText('· 仅贪心连击 ≥4.5s 触发 · 0.7s 防误触锁定', W * 0.5, my + 284);
  }

  function drawZoneTutorialModal(state, W, H) {
    ctx.fillStyle = 'rgba(7, 10, 18, 0.82)';
    ctx.fillRect(0, 0, W, H);
    const mw = W - 32;
    const mx = 16;
    const mh = 396;
    const my = (H - mh) * 0.5;
    fillRoundRect(ctx, mx, my, mw, mh, 22, '#0f172a', '#38bdf8', 2.2);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 19px sans-serif';
    ctx.fillText('🗺️ 第 2 关解锁：四大摸鱼区域！', W * 0.5, my + 38);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '11.5px sans-serif';
    ctx.fillText('松手状态下点击底部按钮切换区域（带真人走位动画）', W * 0.5, my + 62);

    const cards = [
      { ico: '🐟', title: '老板室 / 工位（安全存钱点）', desc: '稳健收益 · 休息区暂存款回这里才能落袋！', col: '#10b981' },
      { ico: '🤝', title: '同事区（挡枪护盾）', desc: '被抓时热心同事主动挡枪，免费免疫 1 次扣心', col: '#ec4899' },
      { ico: '☕', title: '茶水间（听瓜看穿真假）', desc: '提前标出老板下次是「真回头」还是「假动作」', col: '#f59e0b' },
      { ico: '🛋️', title: '休息区（高收益暂存袋）', desc: '高倍率收益进暂存袋，抓包清零，需回工位落袋', col: '#38bdf8' }
    ];
    cards.forEach(function (c, i) {
      const y = my + 78 + i * 62;
      fillRoundRect(ctx, mx + 14, y, mw - 28, 54, 12, 'rgba(30,41,59,0.92)', c.col, 1.3);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      drawTextEllipsis(ctx, c.ico + ' ' + c.title, mx + 26, y + 22, mw - 52);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '10.5px sans-serif';
      drawTextEllipsis(ctx, c.desc, mx + 26, y + 42, mw - 52);
    });
    const locked = state.popupLockTimer > 0;
    drawButton(locked ? null : 'dismissZoneTutorial', mx + 22, my + mh - 58, mw - 44, 44, locked ? '请稍候…' : '✅ 我懂了，开始第 2 关！', '#10b981', '#86efac', null, 15);
  }

  function drawRulesModal(W, H) {
    const m = drawModalFrame(W, H, '📖 怎么玩 · 职场摸鱼规则书', '按住赚钱 · 松手装忙 · 达标 70% 过关', { fullHeight: true });
    const blocks = [
      { title: '1. 核心手势', desc: '按住上方 75% 屏幕 = 摸鱼赚工资；老板红框预警时立刻松手 = 切 Excel 装忙！', col: '#4dff9e' },
      { title: '2. 四大区域', desc: '工位存钱 / 同事区挡枪 / 茶水间看穿假动作 / 休息区高倍率进暂存袋（回工位落袋）。', col: '#38bdf8' },
      { title: '3. 星级与反制', desc: '70% 过关(1★) · 100% 达标(2★) · 130% 满星(3★)；连摸 4.5s 触发贪心倍率，预警最后 0.35s 松手触发极限装忙！', col: '#fbbf24' },
      { title: '4. 午休与大招', desc: '12:00–14:00 零抓包午休降班味；大招攒满可释放【假装蓝屏】或【外卖引走】。', col: '#f472b6' },
      { title: '5. 合规与健康忠告', desc: '本游戏所有工资、金币与福利均为虚拟积分，不可提现。抵制不良游戏，拒绝盗版游戏，适度游戏益脑。', col: '#94a3b8' }
    ];
    blocks.forEach(function (b, i) {
      const y = m.my + 70 + i * 82;
      fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 72, 12, 'rgba(30,41,59,0.92)', b.col, 1.2);
      ctx.textAlign = 'left';
      ctx.fillStyle = b.col; ctx.font = 'bold 13px sans-serif';
      drawTextEllipsis(ctx, b.title, m.mx + 24, y + 22, m.mw - 48);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      drawWrappedText(ctx, b.desc, W * 0.5, y + 42, m.mw - 48, 16, 2);
    });
    drawButton('closeModal', m.mx + 16, m.my + m.mh - 54, m.mw - 32, 42, '返回大厅', '#10b981', '#86efac', null, 15);
  }

  // ==================== 被抓漫画分镜定格特写（多行自动换行） ====================
  function drawCatchFreezeModal(state, W, H) {
    const cf = state.catchFreeze;
    if (!cf) return;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.80)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + Math.cos(ang) * 70, H * 0.44 + Math.sin(ang) * 70);
      ctx.lineTo(W * 0.5 + Math.cos(ang) * W, H * 0.44 + Math.sin(ang) * W);
      ctx.stroke();
    }
    ctx.restore();

    const sc = elasticScale(cf.elapsedSec || 0);
    const mw = W - 30;
    const mx = 15;
    const my = H * 0.21;
    ctx.save();
    ctx.translate(W * 0.5, my + 170);
    ctx.scale(sc, sc);
    ctx.translate(-W * 0.5, -(my + 170));

    fillRoundRect(ctx, mx, my, mw, 342, 22, '#1e293b', '#ef4444', 3);

    ctx.textAlign = 'center';
    fillRoundRect(ctx, W * 0.5 - 98, my - 16, 196, 32, 16, cf.isTutorialScare ? '#f59e0b' : '#dc2626', '#fff', 2);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(cf.isTutorialScare ? '😱 老板口头吓唬！' : ('🚨 社死抓包特写 (' + cf.caughtCount + '/3)'), W * 0.5, my + 5);

    const paneW = (mw - 48) * 0.5;
    const paneH = 144;
    const leftX = mx + 18;
    const rightX = mx + mw - 18 - paneW;
    const paneY = my + 30;

    fillRoundRect(ctx, leftX, paneY, paneW, paneH, 14, '#7f1d1d', '#fca5a5', 2);
    ctx.save();
    roundRectPath(ctx, leftX + 2, paneY + 2, paneW - 4, paneH - 4, 12); ctx.clip();
    drawCoverImage(ctx, assets[cf.bossAngryKey || 'boss_angry'] || assets.boss_angry, leftX, paneY, paneW, paneH);
    ctx.restore();
    fillRoundRect(ctx, leftX + 8, paneY + paneH - 24, paneW - 16, 20, 10, 'rgba(127,29,29,0.88)');
    ctx.fillStyle = '#fecaca'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    drawTextEllipsis(ctx, cf.bossName, leftX + paneW * 0.5, paneY + paneH - 10, paneW - 22);

    const freezeSkinMeta = getSkinMeta(state.activeSkinId);
    const panicEntry = assets[freezeSkinMeta.panicKey];
    fillRoundRect(ctx, rightX, paneY, paneW, paneH, 14, '#0c4a6e', '#7dd3fc', 2);
    ctx.save();
    roundRectPath(ctx, rightX + 2, paneY + 2, paneW - 4, paneH - 4, 12); ctx.clip();
    if (freezeSkinMeta.id !== 'default' && panicEntry && panicEntry.loaded) {
      const pGrad = ctx.createLinearGradient(rightX, paneY, rightX, paneY + paneH);
      pGrad.addColorStop(0, '#0e7490');
      pGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = pGrad;
      ctx.fillRect(rightX, paneY, paneW, paneH);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 2;
      for (let li = 0; li < 6; li++) {
        const ang = (Math.PI * 2 * li) / 6;
        ctx.beginPath();
        ctx.moveTo(rightX + paneW * 0.5, paneY + paneH * 0.45);
        ctx.lineTo(rightX + paneW * 0.5 + Math.cos(ang) * paneW, paneY + paneH * 0.45 + Math.sin(ang) * paneH);
        ctx.stroke();
      }
      drawSpriteBottom(ctx, panicEntry, rightX + paneW * 0.5, paneY + paneH - 14, Math.min(paneW - 4, paneH - 12), false);
    } else {
      drawCoverImage(ctx, assets.malou_panic, rightX, paneY, paneW, paneH);
    }
    ctx.restore();
    fillRoundRect(ctx, rightX + 8, paneY + paneH - 24, paneW - 16, 20, 10, 'rgba(15,23,42,0.88)');
    ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('💦 吗喽社死', rightX + paneW * 0.5, paneY + paneH - 10);

    fillRoundRect(ctx, W * 0.5 - 20, paneY + paneH * 0.5 - 18, 40, 36, 18, '#facc15', '#111827', 2);
    ctx.fillStyle = '#111827'; ctx.font = 'bold 16px sans-serif';
    ctx.fillText('VS', W * 0.5, paneY + paneH * 0.5 + 6);

    fillRoundRect(ctx, mx + 18, my + 186, mw - 36, 102, 14, '#fef3c7', '#f59e0b', 1.8);
    ctx.fillStyle = '#78350f'; ctx.font = 'bold 15px sans-serif';
    drawWrappedText(ctx, cf.quote, W * 0.5, cf.fineAmount > 0 ? (my + 225) : (my + 237), mw - 60, 21, 3);
    if (cf.fineAmount > 0) {
      fillRoundRect(ctx, W * 0.5 - 106, my + 260, 212, 22, 11, '#dc2626', '#fef08a', 1.2);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText('💸 考勤罚款额外扣薪 -¥' + cf.fineAmount, W * 0.5, my + 275);
    }

    const canTap = (cf.elapsedSec || 0) >= (cf.lockSec || 0.6);
    ctx.fillStyle = canTap ? '#4dff9e' : '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(canTap ? ('👆 点击屏幕继续（' + cf.remainSec.toFixed(1) + 's）') : '定格特写中…', W * 0.5, my + 318);

    ctx.restore();
  }

  function drawReviveModal(state, W, H) {
    ctx.fillStyle = 'rgba(7,10,18,0.84)';
    ctx.fillRect(0, 0, W, H);
    const mw = W - 36;
    const mx = 18;
    const my = H * 0.24;
    fillRoundRect(ctx, mx, my, mw, 310, 22, '#0f172a', '#ef4444', 2.5);

    const isEmg = !!state.reviveIsEmergency;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText(isEmg ? '🚑 仅剩 1 颗心！职场急救触发' : '⚠️ HR / 老板约谈警告', W * 0.5, my + 44);
    ctx.fillStyle = '#e2e8f0'; ctx.font = '14px sans-serif';
    ctx.fillText(isEmg ? ('再被抓 1 次就要扣光工资啦！(当前 ¥' + Math.floor(state.salary) + ')') : ('已经被抓满 3 次！当前工资 ¥' + Math.floor(state.salary)), W * 0.5, my + 82);
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12.5px sans-serif';
    ctx.fillText('额外赠送 1 层免抓护盾（每局限 1 次）', W * 0.5, my + 112);

    const locked = state.popupLockTimer > 0;
    if (locked) {
      ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('⏳ 防误触保护中，请看清选项…', W * 0.5, my + 136);
    }

    drawButton(
      'reviveAd', mx + 22, my + 152, mw - 44, 54,
      locked ? '⏳ 按钮就绪中…' : ((isReviewFreeMode(state) ? '🎁 免费领急救：' : '🎬 看视频急救：') + '回满 3 颗心'),
      locked ? '#334155' : '#10b981', locked ? '#64748b' : '#86efac', null, 15
    );
    drawButton(
      'declineRevive', mx + 22, my + 222, mw - 44, 44,
      isEmg ? '头铁硬刚（继续 1 心挑战）' : '认栽结算',
      '#334155', '#64748b', null, 14
    );
  }

  function drawResultModal(state, storage, W, H) {
    const save = storage.get();
    const lv = LEVELS[state.levelIdx];
    const starTargets = lv.starTargets || [Math.round(lv.target * 0.7), lv.target, Math.round(lv.target * 1.3)];
    const curSal = Math.floor(state.salary);
    const modalTitle = state.endlessMode
      ? ('🔥 无尽狂飙 · 第' + state.endlessWave + '波')
      : (!state.won
        ? (state.failedByStarGate
          ? ('💼 未达 1★ 线（差 ¥' + Math.max(1, starTargets[0] - curSal) + ' 过关）')
          : '📋 约谈结束·未通关')
        : (state.targetMet ? '🎉 达标转正！18:00 下班！' : ('✅ 1★ 过关！（未达 2★ 线 ¥' + starTargets[1] + '）')));

    const m = drawModalFrame(
      W, H,
      modalTitle,
      state.titleInfo ? state.titleInfo.quote : '',
      { fullHeight: true }
    );

    ctx.textAlign = 'center';
    const starText = state.won ? ('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars)) : '☆☆☆ 未过关';
    ctx.fillStyle = '#facc15'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(starText + (state.doubleSalaryUsed ? ' · 🔥已翻倍×2' : ''), W * 0.5, m.my + 70);

    ctx.fillStyle = state.won ? '#4dff9e' : '#fca5a5'; ctx.font = 'bold 29px sans-serif';
    ctx.fillText('¥' + curSal + (state.endlessMode ? '' : (' / ¥' + lv.target)), W * 0.5, m.my + 100);

    // 70% / 100% / 130% 动态星级进度条
    let boxY = m.my + 108;
    if (!state.endlessMode) {
      const animP = easeOutCubic(Math.min(1, (state.resultAnimElapsed || 0.6) / 0.6));
      const maxS = Math.max(starTargets[2], 1);
      const fillRatio = Math.min(1, (curSal * animP) / maxS);
      const barW = m.mw - 36;
      const barX = m.mx + 18;
      fillRoundRect(ctx, barX, boxY, barW, 10, 5, 'rgba(255,255,255,0.12)');
      const sGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      sGrad.addColorStop(0, '#38bdf8');
      sGrad.addColorStop(0.65, '#4dff9e');
      sGrad.addColorStop(1, '#facc15');
      fillRoundRect(ctx, barX, boxY, Math.max(6, barW * fillRatio), 10, 5, sGrad);
      const tickLabels = ['1★过关', '2★达标', '3★'];
      starTargets.forEach(function (stVal, idx) {
        const mxPos = barX + Math.min(1, stVal / maxS) * barW;
        ctx.fillStyle = curSal >= stVal ? '#fde047' : '#64748b';
        ctx.fillRect(mxPos - 1, boxY - 2, 2, 14);
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(tickLabels[idx], Math.min(barX + barW - 14, Math.max(barX + 16, mxPos)), boxY + 21);
      });
      boxY += 25;
    }

    // 差值升星/过关钩子条（被抓满3次失败不显示直升，改为保底双倍金币文案）
    const dblSal = curSal * 2;
    const dblStars = dblSal >= starTargets[2] ? 3 : (dblSal >= starTargets[1] ? 2 : (dblSal >= starTargets[0] ? 1 : 0));
    const closeFailGap = Math.max(0, starTargets[0] - curSal);
    const isCloseFail = !state.won && state.failedByStarGate && closeFailGap > 0 && closeFailGap <= Math.ceil(starTargets[0] * 0.15);
    const isCaughtFail = !state.won && !state.failedByStarGate;
    if (!state.endlessMode && !state.doubleSalaryUsed && (state.stars < 3 || isCloseFail || isCaughtFail)) {
      let hookText = '';
      const adWord = getAdWord(state);
      if (isCaughtFail) {
        hookText = '🔥 被抓 3 次未过关！' + adWord + '保住并双倍入账 ¥' + dblSal + ' 金币（不改判过关）';
      } else if (isCloseFail) {
        hookText = '🔥 仅差 ¥' + closeFailGap + ' 过关！' + adWord + '补齐直接解锁下一关！';
      } else if (curSal < starTargets[1]) {
        const gap2 = starTargets[1] - curSal;
        hookText = '🔥 差 ¥' + gap2 + ' 达 2★！' + adWord + '翻倍至 ¥' + dblSal + ' 直升 ' + Math.max(2, dblStars) + '★！';
      } else {
        const gap3 = Math.max(1, starTargets[2] - curSal);
        hookText = '🔥 仅差 ¥' + gap3 + ' 满星！' + adWord + '翻倍至 ¥' + dblSal + ' 直升 3★！';
      }
      fillRoundRect(ctx, m.mx + 14, boxY, m.mw - 28, 22, 11, 'rgba(153,27,27,0.88)', '#fca5a5', 1.1);
      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 10px sans-serif';
      drawTextEllipsis(ctx, hookText, W * 0.5, boxY + 15, m.mw - 38);
      boxY += 26;
    }

    // 中部卡 1：摸鱼工资条预览（分享图）+ 下局预告 + 限定皮肤免费试穿快捷栏
    const skins = typeof storage.getSkinsState === 'function' ? storage.getSkinsState() : [];
    const activeTrialSkin = state.justActivatedTrialSkin || skins.find(function (s) { return s.onTrial; });
    const trialCandidate = activeTrialSkin ? null : skins.find(function (s) { return !s.owned && !s.onTrial; });
    const hasSkinBar = !!(activeTrialSkin || trialCandidate);
    const card1H = hasSkinBar ? 132 : 88;
    fillRoundRect(ctx, m.mx + 14, boxY, m.mw - 28, card1H, 14, 'rgba(30,41,59,0.90)', '#fbbf24', 1.3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText('📋 摸鱼工资条预览（分享图）', m.mx + 24, boxY + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4dff9e'; ctx.font = 'bold 10.5px sans-serif';
    drawTextEllipsis(ctx, (state.titleInfo ? state.titleInfo.title : '带薪摸鱼王') + ' · ' + state.playerName, m.mx + m.mw - 24, boxY + 18, m.mw * 0.48);

    const thumbSize = 46;
    const tx = m.mx + 24;
    const ty = boxY + 26;
    const skinMeta = getSkinMeta(state.activeSkinId);
    if (state.funnyMoment) {
      ctx.save();
      roundRectPath(ctx, tx, ty, thumbSize, thumbSize, 8); ctx.clip();
      drawCoverImage(ctx, assets[state.funnyMoment.bossAngryKey || 'boss_angry'] || assets.boss_angry, tx, ty, thumbSize, thumbSize);
      ctx.restore();
      ctx.save();
      roundRectPath(ctx, tx + thumbSize + 4, ty, thumbSize, thumbSize, 8); ctx.clip();
      if (skinMeta.id !== 'default') {
        const bgPanic = ctx.createLinearGradient(0, ty, 0, ty + thumbSize);
        bgPanic.addColorStop(0, '#0e7490');
        bgPanic.addColorStop(1, '#0f172a');
        ctx.fillStyle = bgPanic;
        ctx.fillRect(tx + thumbSize + 4, ty, thumbSize, thumbSize);
        drawSpriteBottom(ctx, assets[skinMeta.panicKey] || assets[skinMeta.slackKey] || assets.malou_panic, tx + thumbSize * 1.5 + 4, ty + thumbSize, thumbSize, false);
      } else {
        drawCoverImage(ctx, assets.malou_panic, tx + thumbSize + 4, ty, thumbSize, thumbSize);
      }
      ctx.restore();
    } else {
      ctx.save();
      roundRectPath(ctx, tx, ty, thumbSize, thumbSize, 8); ctx.clip();
      if (skinMeta.id !== 'default') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(tx, ty, thumbSize, thumbSize);
        drawSpriteBottom(ctx, assets[skinMeta.lobbyKey || skinMeta.slackKey] || assets.char_malou_slack, tx + thumbSize * 0.5, ty + thumbSize, thumbSize, false);
      } else {
        drawCoverImage(ctx, assets.malou_slack, tx, ty, thumbSize, thumbSize);
      }
      ctx.restore();
      ctx.save();
      roundRectPath(ctx, tx + thumbSize + 4, ty, thumbSize, thumbSize, 8); ctx.clip();
      if (skinMeta.id !== 'default') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tx + thumbSize + 4, ty, thumbSize, thumbSize);
        drawSpriteBottom(ctx, assets[skinMeta.runKey] || assets[skinMeta.workKey] || assets.char_malou_slack, tx + thumbSize * 1.5 + 4, ty + thumbSize, thumbSize, false);
      } else {
        drawSpriteBottom(ctx, assets.char_malou_offwork || assets.char_malou_slack, tx + thumbSize * 1.5 + 4, ty + thumbSize, thumbSize, false);
      }
      ctx.restore();
    }
    if ((state.activeSkinId && state.activeSkinId !== 'default') || activeTrialSkin) {
      const wmText = activeTrialSkin
        ? '✨限定试用'
        : (skinMeta.id === 'skin_suit' ? '✨西装限定' : (skinMeta.id === 'skin_coder' ? '✨极客限定' : '✨联动限定'));
      fillRoundRect(ctx, tx + thumbSize * 2 - 46, ty - 2, 56, 15, 7.5, '#d97706', '#fef08a', 1);
      ctx.fillStyle = '#fef9c3'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(wmText, tx + thumbSize * 2 - 18, ty + 8.5);
    }

    const textX = tx + thumbSize * 2 + 12;
    const textMaxW = m.mw - (textX - m.mx) - 22;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif';
    drawTextEllipsis(
      ctx,
      state.funnyMoment
        ? (state.funnyMoment.clockStr + ' · 被' + state.funnyMoment.bossName + '盯上')
        : ('✨ 零被抓 · 极限装忙 ' + (state.clutchCount || 0) + '次 · 聊天 ' + (state.npcChatCount || 0) + '次'),
      textX, boxY + 40, textMaxW
    );
    ctx.fillStyle = '#cbd5e1'; ctx.font = '10.5px sans-serif';
    drawTextEllipsis(
      ctx,
      state.funnyMoment ? state.funnyMoment.quote : ('🪙 钱包 ¥' + Math.floor(save.walletCoins || 0) + ' · 积分 +' + (state.pointsEarned || 0)),
      textX, boxY + 56, textMaxW
    );
    const nextLv = LEVELS[Math.min(LEVELS.length - 1, state.levelIdx + 1)];
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 10px sans-serif';
    drawTextEllipsis(
      ctx,
      state.levelIdx < LEVELS.length - 1 ? ('▸ 下局预告：第' + nextLv.id + '关 ' + nextLv.name + '（' + nextLv.bossName + '）') : '▸ 已通关全部 10 关！可挑战无尽狂飙',
      textX, boxY + 72, textMaxW
    );

    if (activeTrialSkin) {
      const skinBarY = boxY + 82;
      fillRoundRect(ctx, m.mx + 22, skinBarY, m.mw - 44, 42, 12, 'rgba(6,78,59,0.90)', '#4dff9e', 1.4);
      ctx.textAlign = 'center'; ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 11.5px sans-serif';
      drawTextEllipsis(ctx, '✅ ' + activeTrialSkin.ico + activeTrialSkin.name + ' 试用已激活（下局生效）', W * 0.5, skinBarY + 25, m.mw - 60);
    } else if (trialCandidate) {
      const skinBarY = boxY + 82;
      fillRoundRect(ctx, m.mx + 22, skinBarY, m.mw - 44, 42, 12, 'rgba(15,23,42,0.90)', 'rgba(253,224,71,0.55)', 1.2);
      ctx.textAlign = 'left'; ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 11px sans-serif';
      drawTextEllipsis(ctx, trialCandidate.ico + ' ' + trialCandidate.name + '（试穿局带限定水印）', m.mx + 32, skinBarY + 25, m.mw - 158);
      fillRoundRect(ctx, m.mx + m.mw - 116, skinBarY + 7, 86, 28, 14, '#d97706', '#fef08a', 1.2);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(isReviewFreeMode(state) ? '🎁 免费试穿' : '🎬 免费试穿', m.mx + m.mw - 73, skinBarY + 25);
      addHit('trySkinFromResult', m.mx + 22, skinBarY, m.mw - 44, 42, trialCandidate.id);
    }
    boxY += card1H + 6;

    // 底部按钮与合规双行小字布局计算（底部 4 图标按钮上移 10px 留出呼吸间距）
    const botPad = m.my + m.mh - 14;
    const footerNoticeY = botPad - 12;
    const fy = footerNoticeY - 66;
    const by = fy - 102;
    const card2H = by - boxY - 8;
    if (card2H >= 64) {
      const codexState = typeof storage.getSlackCodexState === 'function' ? storage.getSlackCodexState() : { count: 0, total: 18, bonusPct: 0 };
      const dailyState = storage.getDailyTasks();
      const doneCnt = (dailyState.tasks || []).filter(function (t) { return t.done; }).length;
      fillRoundRect(ctx, m.mx + 14, boxY, m.mw - 28, card2H, 14, 'rgba(15,23,42,0.82)', 'rgba(56,189,248,0.40)', 1.2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 11px sans-serif';
      drawTextEllipsis(
        ctx,
        '📖 图鉴 ' + codexState.count + '/' + codexState.total + ' (+' + codexState.bonusPct + '%工资) · 📋 今日任务 ' + doneCnt + '/3',
        W * 0.5, boxY + 18, m.mw - 42
      );
      if (card2H >= 90) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8'; ctx.font = '10px sans-serif';
        ctx.fillText('🏆 本地趣味榜前三（含 NPC 同事 · ' + GAME_META.bottomPenaltyCopy + '）', m.mx + 24, boxY + 34);
        const top3 = storage.getLeaderboard().slice(0, 3);
        top3.forEach(function (r, idx) {
          const ry = boxY + 50 + idx * 17;
          if (ry > boxY + card2H - 6) return;
          ctx.textAlign = 'left';
          ctx.fillStyle = r.isPlayer ? '#4dff9e' : '#e2e8f0';
          ctx.font = r.isPlayer ? 'bold 11px sans-serif' : '10.5px sans-serif';
          drawTextEllipsis(ctx, (idx + 1) + '. ' + r.name + (r.isPlayer ? ' (你)' : ' (NPC)'), m.mx + 24, ry, m.mw - 120);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif';
          ctx.fillText('¥' + r.score, m.mx + m.mw - 24, ry);
        });
        if (card2H >= 134) {
          const sepY = boxY + 94;
          ctx.strokeStyle = 'rgba(148,163,184,0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(m.mx + 24, sepY); ctx.lineTo(m.mx + m.mw - 24, sepY); ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 10.5px sans-serif';
          drawTextEllipsis(
            ctx,
            '📊 本局战绩：极限装忙 ' + (state.clutchCount || 0) + '次 · 聊天 ' + (state.npcChatCount || 0) + '次 · 彩蛋 ' + (state.eggClaimCount || 0) + '个',
            W * 0.5, sepY + 16, m.mw - 42
          );
          ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10.5px sans-serif';
          drawTextEllipsis(
            ctx,
            '🪙 入账 +¥' + Math.floor(state.lastRunCoinsEarned || state.salary) + '（钱包 ¥' + Math.floor(save.walletCoins || 0) + '）',
            W * 0.5, sepY + 32, m.mw - 42
          );
        }
      } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10.5px sans-serif';
        drawTextEllipsis(
          ctx,
          '🪙 入账 +¥' + Math.floor(state.lastRunCoinsEarned || state.salary) + ' · 钱包 ¥' + Math.floor(save.walletCoins || 0),
          W * 0.5, boxY + 42, m.mw - 40
        );
      }
    }

    // 三态智能金色广告主按钮（3★ 绝不出现「直升 3★」，被抓 3 次失败绝不改判过关）
    let adBtnText = '';
    const adBtnAct = getAdWord(state);
    if (state.doubleSalaryUsed) {
      adBtnText = '✅ 已领取翻倍奖励';
    } else if (isCaughtFail) {
      adBtnText = adBtnAct + '保住并双倍入账 ¥' + dblSal + ' 金币（不改判过关）';
    } else if (isCloseFail) {
      adBtnText = adBtnAct + '补齐 ¥' + closeFailGap + '，直接过关！';
    } else if (state.stars >= 3) {
      adBtnText = adBtnAct + '金币翻倍 +¥' + curSal + '（冲榜）';
    } else if (dblStars > state.stars) {
      adBtnText = adBtnAct + ' ¥' + curSal + '→¥' + dblSal + '，直升 ' + dblStars + '★！';
    } else {
      adBtnText = adBtnAct + ' ¥' + curSal + '→¥' + dblSal + '，冲刺高星！';
    }

    if (state.doubleSalaryUsed) {
      drawButton(null, m.mx + 14, by, m.mw - 28, 48, adBtnText, '#475569', '#94a3b8', null, 14);
    } else {
      drawAdPillButton('doubleSalaryAd', m.mx + 14, by, m.mw - 28, 48, adBtnText, '#d97706', '#fef08a', null, 13.5);
    }

    const hw = (m.mw - 36) * 0.5;
    if (state.endlessMode) {
      drawButton('startEndless', m.mx + 14, by + 54, hw, 40, '🔥 再冲无尽', '#10b981', '#86efac', null, 14);
    } else if (state.won && state.levelIdx < LEVELS.length - 1) {
      drawButton('nextLevel', m.mx + 14, by + 54, hw, 40, '🚀 下一关', '#10b981', '#86efac', null, 14);
    } else {
      drawButton('restart', m.mx + 14, by + 54, hw, 40, '🔄 重玩冲星', '#10b981', '#86efac', null, 14);
    }
    drawButton('sharePoster', m.mx + 22 + hw, by + 54, hw, 40, '📤 晒工资条', '#0284c7', '#7dd3fc', null, 14);

    // 底部一行 4 个小图标按钮：装备库 / 排行榜 / 改名 / 返回大厅
    const gearUpgradable = typeof storage.hasUpgradableGear === 'function' && storage.hasUpgradableGear();
    const iconGap = 8;
    const iw = (m.mw - 28 - iconGap * 3) / 4;
    const footIcons = [
      { id: 'openGear', ico: '🎒', label: '装备库', badge: gearUpgradable ? '可升级!' : '' },
      { id: 'openRank', ico: '🏆', label: '排行榜', badge: '' },
      { id: 'openNameModal', ico: '✏️', label: '改名', badge: '' },
      { id: 'toMenu', ico: '🏠', label: '大厅', badge: '' }
    ];
    footIcons.forEach(function (item, idx) {
      const ix = m.mx + 14 + idx * (iw + iconGap);
      fillRoundRect(ctx, ix, fy, iw, 46, 12, 'rgba(30,41,59,0.92)', 'rgba(255,255,255,0.16)', 1.2);
      ctx.textAlign = 'center';
      ctx.font = '15px sans-serif'; ctx.fillText(item.ico, ix + iw * 0.5, fy + 21);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 10px sans-serif';
      ctx.fillText(item.label, ix + iw * 0.5, fy + 38);
      if (item.badge) {
        const bBob = Math.sin(state.totalTime * 6) * 2;
        fillRoundRect(ctx, ix + iw - 42, fy - 7 + bBob, 44, 15, 7.5, '#dc2626', '#fde047', 1.1);
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 8.5px sans-serif';
        ctx.fillText(item.badge, ix + iw - 20, fy + 3.5 + bBob);
      }
      addHit(item.id, ix, fy, iw, 46);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148,163,184,0.82)'; ctx.font = '9px sans-serif';
    ctx.fillText('本游戏工资与福利均为虚拟积分，不可提现 · v' + GAME_META.version, W * 0.5, footerNoticeY - 4);
    ctx.fillStyle = 'rgba(148,163,184,0.68)'; ctx.font = '8.5px sans-serif';
    ctx.fillText('健康游戏忠告：抵制不良游戏，拒绝盗版游戏，适度游戏益脑', W * 0.5, footerNoticeY + 8);
  }

  function drawNameModal(state, W, H) {
    const m = drawModalFrame(W, H, '🏷️ 给你的吗喽起个名', '限 6 字以内 · 排行榜与工资条海报同步展示');
    const boxY = m.my + 96;
    const diceW = 88;
    const inputW = m.mw - 38 - diceW;

    fillRoundRect(ctx, m.mx + 14, boxY, inputW, 50, 14, 'rgba(30,41,59,0.95)', '#4dff9e', 1.8);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif';
    drawTextEllipsis(ctx, state.nameDraft || '工位战神', m.mx + 28, boxY + 32, inputW - 44);
    ctx.textAlign = 'right'; ctx.fillStyle = '#94a3b8'; ctx.font = '12px sans-serif';
    ctx.fillText('✏️输入', m.mx + 14 + inputW - 10, boxY + 30);
    addHit('editName', m.mx + 14, boxY, inputW, 50);

    drawButton('rollRandomName', m.mx + 24 + inputW, boxY, diceW, 50, '🎲 换一批', '#d97706', '#fde68a', null, 13);

    // 3 个爆笑随机花名一键点选
    const presets = state.namePresets || [];
    if (presets.length > 0) {
      const pw = (m.mw - 44) / 3;
      presets.forEach(function (pname, idx) {
        const px = m.mx + 14 + idx * (pw + 8);
        drawButton('pickPresetName', px, boxY + 60, pw, 30, pname, '#1e293b', '#38bdf8', pname, 11.5);
      });
    }

    if (state.nameErrorTip) {
      ctx.textAlign = 'center'; ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('⚠️ ' + state.nameErrorTip, W * 0.5, boxY + 108);
    } else {
      ctx.textAlign = 'center'; ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      ctx.fillText('点击上方推荐花名一键选用，或点击输入框自定义', W * 0.5, boxY + 108);
    }

    drawButton('confirmNameModal', m.mx + 24, boxY + 124, m.mw - 48, 50, '✅ 确定起名并继续', '#10b981', '#86efac', null, 16);
    if (state.nameModalReturnPhase !== 'RESULT') {
      drawButton('closeNameModal', m.mx + 24, boxY + 184, m.mw - 48, 40, '取消', '#334155', '#64748b', null, 14);
    }
  }

  function drawModalFrame(W, H, title, sub, opts) {
    ctx.fillStyle = 'rgba(7,10,18,0.74)';
    ctx.fillRect(0, 0, W, H);
    const maxH = H - layout.safeTop - layout.safeBottom - (opts && opts.fullHeight ? 28 : 36);
    const mw = W - 26;
    const mh = (opts && opts.fullHeight) ? maxH : Math.min(maxH, 540);
    const mx = 13;
    const my = layout.safeTop + (H - layout.safeTop - layout.safeBottom - mh) * 0.5;
    fillRoundRect(ctx, mx, my, mw, mh, 22, 'rgba(15,23,42,0.96)', 'rgba(255,255,255,0.2)', 1.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px sans-serif';
    drawTextEllipsis(ctx, title, W * 0.5, my + 32, mw - 24);
    if (sub) {
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      drawTextEllipsis(ctx, sub, W * 0.5, my + 52, mw - 28);
    }
    return { mx: mx, my: my, mw: mw, mh: mh };
  }

  function drawGearModal(state, storage, W, H) {
    const save = storage.get();
    const m = drawModalFrame(W, H, '🎒 摸鱼装备库（纯免费金币）', '当前可用摸鱼金币：🪙 ¥' + Math.floor(save.walletCoins || 0) + '（消费不影响历史总榜）');

    const tabW = (m.mw - 38) * 0.5;
    const isUp = state.gearTab !== 'items';
    drawButton('gearTab', m.mx + 14, m.my + 66, tabW, 34, '🔧 永久升级 (4)', isUp ? '#10b981' : '#1e293b', isUp ? '#86efac' : '#475569', 'upgrades', 13);
    drawButton('gearTab', m.mx + 24 + tabW, m.my + 66, tabW, 34, '🎁 单局道具 (3)', !isUp ? '#d97706' : '#1e293b', !isUp ? '#fde68a' : '#475569', 'items', 13);

    if (isUp) {
      const list = storage.getGearState();
      list.forEach(function (g, i) {
        const y = m.my + 112 + i * 86;
        fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 76, 13, 'rgba(30,41,59,0.92)', 'rgba(255,255,255,0.14)', 1.2);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif';
        ctx.fillText(g.ico + ' ' + g.name + '  Lv.' + g.lv + '/' + g.maxLv, m.mx + 24, y + 28);
        ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
        drawTextEllipsis(ctx, g.desc, m.mx + 24, y + 54, m.mw - 134);
        drawButton(
          'buyGear', m.mx + m.mw - 98, y + 18, 74, 40,
          g.maxed ? '已满级' : ('🪙' + g.cost),
          g.maxed ? '#475569' : (g.canBuy ? '#d97706' : '#334155'),
          g.canBuy ? '#fde68a' : '#64748b', g.id, 12
        );
      });
    } else {
      const items = storage.getConsumablesState();
      items.forEach(function (c, i) {
        const y = m.my + 112 + i * 108;
        fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 96, 14, 'rgba(30,41,59,0.92)', c.armed ? '#4dff9e' : 'rgba(255,255,255,0.14)', c.armed ? 1.8 : 1.2);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif';
        ctx.fillText(c.ico + ' ' + c.name + '  (库存 ' + c.count + ')', m.mx + 24, y + 30);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '11px sans-serif';
        drawTextEllipsis(ctx, c.desc, m.mx + 24, y + 56, m.mw - 48);

        const bw = (m.mw - 56) * 0.5;
        drawButton(
          'buyConsumable', m.mx + 22, y + 64, bw, 26,
          '🪙 ¥' + c.price + ' 兑换1个',
          c.canBuy ? '#d97706' : '#334155', c.canBuy ? '#fde68a' : '#64748b', c.id, 11
        );
        drawButton(
          'toggleConsumable', m.mx + 34 + bw, y + 64, bw, 26,
          c.count <= 0 ? '暂无库存' : (c.armed ? '✅ 本局已勾选带入' : '点击勾选本局带入'),
          c.armed ? '#059669' : '#1e293b', c.armed ? '#86efac' : '#64748b', c.id, 11
        );
      });
    }

    drawButton('closeModal', m.mx + 16, m.my + m.mh - 52, m.mw - 32, 40, '返回', '#334155');
  }

  function drawDailyModal(state, storage, W, H) {
    const tab = state.dailyTab || 'tasks';
    const daily = storage.getDailyTasks();
    const checkin = typeof storage.getCheckinState === 'function' ? storage.getCheckinState() : { count: 0, canClaim: false, rewards: [] };
    const chInfo = typeof storage.getTodayChallenge === 'function' ? storage.getTodayChallenge() : { challenge: null, clearedToday: false };
    const m = drawModalFrame(W, H, '📅 每日上班福利 & 挑战', '任务 · 7日签到（第7天送西装吗喽）· 今日挑战', { fullHeight: true });

    // 顶部 3 页签
    const tabGap = 6;
    const tabW = (m.mw - 28 - tabGap * 2) / 3;
    const tabY = m.my + 66;
    const tabs = [
      { id: 'tasks', label: '📋 每日任务', dot: !daily.allDone },
      { id: 'checkin', label: '📅 7日签到', dot: !!checkin.canClaim },
      { id: 'challenge', label: '🔥 今日挑战', dot: !chInfo.clearedToday }
    ];
    tabs.forEach(function (tb, idx) {
      const tx = m.mx + 14 + idx * (tabW + tabGap);
      const act = tab === tb.id;
      drawButton('setDailyTab', tx, tabY, tabW, 34, tb.label, act ? '#059669' : '#1e293b', act ? '#86efac' : '#475569', tb.id, 11.5);
      if (tb.dot) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(tx + tabW - 7, tabY + 7, 4, 0, Math.PI * 2); ctx.fill();
      }
    });

    const bodyY = tabY + 44;
    if (tab === 'tasks') {
      daily.tasks.forEach(function (t, i) {
        const y = bodyY + i * 96;
        fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 84, 14, t.done ? 'rgba(16,185,129,0.18)' : 'rgba(30,41,59,0.9)', t.done ? '#4dff9e' : 'rgba(255,255,255,0.14)', 1.4);
        ctx.textAlign = 'left';
        ctx.fillStyle = t.done ? '#4dff9e' : '#fff'; ctx.font = 'bold 13.5px sans-serif';
        drawTextEllipsis(ctx, (t.done ? '✅ ' : '🎯 ') + t.label, m.mx + 26, y + 28, m.mw - 52);
        const pct = Math.min(1, t.cur / Math.max(1, t.target));
        fillRoundRect(ctx, m.mx + 26, y + 46, m.mw - 120, 10, 5, 'rgba(255,255,255,0.12)');
        fillRoundRect(ctx, m.mx + 26, y + 46, Math.max(6, (m.mw - 120) * pct), 10, 5, t.done ? '#4dff9e' : '#38bdf8');
        ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(t.cur + '/' + t.target, m.mx + m.mw - 26, y + 55);
      });
    } else if (tab === 'checkin') {
      const gap = 8;
      const cw4 = (m.mw - 28 - gap * 3) / 4;
      const row1 = checkin.rewards.slice(0, 4);
      row1.forEach(function (r, idx) {
        const rx = m.mx + 14 + idx * (cw4 + gap);
        const bg = r.claimed ? 'rgba(16,185,129,0.22)' : (r.isNext ? 'rgba(217,119,6,0.34)' : 'rgba(30,41,59,0.88)');
        const bd = r.claimed ? '#4dff9e' : (r.isNext ? '#fde047' : 'rgba(255,255,255,0.16)');
        fillRoundRect(ctx, rx, bodyY, cw4, 92, 12, bg, bd, r.isNext ? 2 : 1.2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('第' + r.day + '天', rx + cw4 * 0.5, bodyY + 18);
        ctx.font = '24px sans-serif'; ctx.fillText(r.ico, rx + cw4 * 0.5, bodyY + 50);
        ctx.fillStyle = r.claimed ? '#4dff9e' : '#fef08a'; ctx.font = 'bold 10.5px sans-serif';
        drawTextEllipsis(ctx, r.claimed ? '✅已领' : r.shortLabel, rx + cw4 * 0.5, bodyY + 76, cw4 - 8);
      });
      const row2Y = bodyY + 102;
      const r5 = checkin.rewards[4];
      const r6 = checkin.rewards[5];
      const r7 = checkin.rewards[6];
      [r5, r6].forEach(function (r, idx) {
        if (!r) return;
        const rx = m.mx + 14 + idx * (cw4 + gap);
        const bg = r.claimed ? 'rgba(16,185,129,0.22)' : (r.isNext ? 'rgba(217,119,6,0.34)' : 'rgba(30,41,59,0.88)');
        const bd = r.claimed ? '#4dff9e' : (r.isNext ? '#fde047' : 'rgba(255,255,255,0.16)');
        fillRoundRect(ctx, rx, row2Y, cw4, 96, 12, bg, bd, r.isNext ? 2 : 1.2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('第' + r.day + '天', rx + cw4 * 0.5, row2Y + 18);
        ctx.font = '24px sans-serif'; ctx.fillText(r.ico, rx + cw4 * 0.5, row2Y + 52);
        ctx.fillStyle = r.claimed ? '#4dff9e' : '#fef08a'; ctx.font = 'bold 10.5px sans-serif';
        drawTextEllipsis(ctx, r.claimed ? '✅已领' : r.shortLabel, rx + cw4 * 0.5, row2Y + 78, cw4 - 8);
      });
      if (r7) {
        const rx = m.mx + 14 + 2 * (cw4 + gap);
        const rw = cw4 * 2 + gap;
        const bg = r7.claimed ? 'rgba(16,185,129,0.25)' : (r7.isNext ? 'rgba(217,119,6,0.45)' : 'rgba(120,53,15,0.55)');
        const bd = r7.claimed ? '#4dff9e' : '#fde047';
        fillRoundRect(ctx, rx, row2Y, rw, 96, 12, bg, bd, 1.8);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif';
        ctx.fillText('⭐ 第 7 天大奖', rx + rw * 0.5, row2Y + 20);
        ctx.font = '26px sans-serif'; ctx.fillText(r7.ico, rx + rw * 0.5, row2Y + 54);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11.5px sans-serif';
        drawTextEllipsis(ctx, r7.claimed ? '✅ 西装吗喽已永久解锁' : '免费送「西装吗喽」皮肤', rx + rw * 0.5, row2Y + 80, rw - 12);
      }
      const ctaY = row2Y + 110;
      const btnH = checkin.canClaim ? 44 : 48;
      drawButton(
        checkin.canClaim ? 'claimCheckin' : null,
        m.mx + 20, ctaY, m.mw - 40, btnH,
        checkin.canClaim ? '🎁 立即打卡领今日奖励！' : (checkin.count >= 7 ? '🎉 7天打卡已全部圆满完成' : '✅ 今日已打卡，明天继续！'),
        checkin.canClaim ? '#059669' : '#334155',
        checkin.canClaim ? '#86efac' : '#64748b',
        null, 15
      );
      if (checkin.canClaim) {
        const canDbl = typeof storage.canUseDailyAd !== 'function' || storage.canUseDailyAd('checkinDouble');
        if (canDbl) {
          drawAdPillButton('claimCheckinDoubleAd', m.mx + 20, ctaY + 52, m.mw - 40, 46, getAdWord(state) + '双倍领取今日福利', '#d97706', '#fef08a', null, 14);
        }
      }
    } else {
      const ch = chInfo.challenge;
      if (ch) {
        fillRoundRect(ctx, m.mx + 14, bodyY, m.mw - 28, 174, 16, 'rgba(30,41,59,0.94)', '#f59e0b', 1.8);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 17px sans-serif';
        drawTextEllipsis(ctx, '🔥 ' + ch.title, W * 0.5, bodyY + 34, m.mw - 48);
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12.5px sans-serif';
        drawWrappedText(ctx, ch.desc, W * 0.5, bodyY + 76, m.mw - 60, 18, 2);
        fillRoundRect(ctx, m.mx + 34, bodyY + 114, m.mw - 68, 38, 12, 'rgba(6,78,59,0.85)', '#4dff9e', 1.2);
        ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 12.5px sans-serif';
        ctx.fillText(chInfo.clearedToday ? '✅ 今日挑战首通奖励 +¥400 已领' : '🎁 今日首次通关额外奖励 +¥400 金币', W * 0.5, bodyY + 137);

        drawButton('startDailyChallenge', m.mx + 20, bodyY + 186, m.mw - 40, 48, '🚀 立即接受今日挑战！', '#dc2626', '#fef08a', null, 15);
        if (typeof storage.canUseDailyAd !== 'function' || storage.canUseDailyAd('challengeAd')) {
          drawAdPillButton('retryChallengeAd', m.mx + 20, bodyY + 244, m.mw - 40, 46, getAdWord(state) + '再战今日挑战（不扣次数）', '#d97706', '#fef08a', null, 13.5);
        }
      }
    }
    drawButton('closeModal', m.mx + 16, m.my + m.mh - 54, m.mw - 32, 42, '返回大厅', '#334155');
  }

  function drawWardrobeModal(state, storage, W, H) {
    const tab = state.wardrobeTab || 'skins';
    const skins = storage.getSkinsState();
    const titles = storage.getTitleWall();
    const codex = typeof storage.getSlackCodexState === 'function' ? storage.getSlackCodexState() : { count: 0, total: 18, bonusPct: 0, items: [] };
    const unlockedCount = titles.filter(function (t) { return t.unlocked; }).length;
    const m = drawModalFrame(
      W, H,
      '👑 皮肤 · 称号 · 职场图鉴',
      '换装立刻更换大厅与局内角色形象 · 图鉴 +' + codex.bonusPct + '% 工资',
      { fullHeight: true }
    );

    const tabGap = 6;
    const tabW = (m.mw - 28 - tabGap * 2) / 3;
    const tabY = m.my + 66;
    const tabs = [
      { id: 'skins', label: '👔 皮肤柜' },
      { id: 'titles', label: '🏅 称号(' + unlockedCount + ')' },
      { id: 'codex', label: '📖 图鉴(' + codex.count + '/18)' }
    ];
    tabs.forEach(function (tb, idx) {
      const tx = m.mx + 14 + idx * (tabW + tabGap);
      const act = tab === tb.id;
      drawButton('setWardrobeTab', tx, tabY, tabW, 34, tb.label, act ? '#d97706' : '#1e293b', act ? '#fde047' : '#475569', tb.id, 11.5);
    });

    const bodyY = tabY + 44;
    const colW = (m.mw - 36) * 0.5;
    if (tab === 'skins') {
      const availH = (m.my + m.mh - 56) - bodyY;
      const stageH = Math.min(182, Math.max(146, Math.floor(availH * 0.36)));
      const activeSkin = skins.find(function (s) { return s.equipped; }) || skins[0];
      const pose = state.wardrobePreviewPose === 'work' ? 'work' : 'slack';
      const previewEntry = pose === 'work'
        ? (assets[activeSkin.workKey] || assets.char_malou_work)
        : (assets[activeSkin.slackKey] || assets[activeSkin.lobbyKey] || assets.char_malou_slack);

      // 上半部：实时聚光灯真人预览台
      fillRoundRect(ctx, m.mx + 14, bodyY, m.mw - 28, stageH, 16, 'rgba(15,23,42,0.92)', '#facc15', 1.6);
      const spotR = Math.min(62, Math.floor(stageH * 0.37));
      const spotCx = m.mx + 26 + spotR;
      const spotCy = bodyY + stageH * 0.5;
      ctx.save();
      const spotGrad = ctx.createRadialGradient(spotCx, spotCy, 8, spotCx, spotCy, spotR);
      spotGrad.addColorStop(0, '#fde047');
      spotGrad.addColorStop(0.65, '#f59e0b');
      spotGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.arc(spotCx, spotCy, spotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(spotCx, spotCy, spotR - 1, 0, Math.PI * 2);
      ctx.clip();
      const heroSz = Math.min(132, Math.floor(stageH * 0.76));
      const breathY = Math.sin(state.totalTime * 3.0) * 2;
      drawSpriteBottom(ctx, previewEntry, spotCx, spotCy + heroSz * 0.52 + breathY, heroSz, false);
      ctx.restore();

      const rx = spotCx + spotR + 14;
      const rw = (m.mx + m.mw - 26) - rx;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 15px sans-serif';
      drawTextEllipsis(ctx, activeSkin.ico + ' ' + activeSkin.name, rx, bodyY + 30, rw);

      const pillText = (activeSkin.onTrial && !activeSkin.owned) ? '✨ 限时试用预览中' : '✅ 当前穿戴预览中';
      fillRoundRect(ctx, rx, bodyY + 40, Math.min(rw, 134), 22, 11, 'rgba(6,78,59,0.88)', '#4dff9e', 1.1);
      ctx.textAlign = 'center'; ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText(pillText, rx + Math.min(rw, 134) * 0.5, bodyY + 54.5);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#cbd5e1'; ctx.font = '10.5px sans-serif';
      drawTextEllipsis(ctx, '专属装忙/摸鱼双姿态（' + (pose === 'work' ? '装忙中' : '摸鱼中') + '）', rx, bodyY + 80, rw);
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px sans-serif';
      drawTextEllipsis(ctx, activeSkin.perkTag || activeSkin.desc, rx, bodyY + 97, rw);

      drawButton('toggleWardrobePose', rx, bodyY + stageH - 42, Math.max(120, rw), 32, '🔄 切换摸鱼/装忙姿态', '#2563eb', '#93c5fd', null, 11);

      // 下半部：2×2 真头像皮肤卡（铺满剩余空间）
      const gridTop = bodyY + stageH + 10;
      const cardH = Math.max(124, Math.floor((availH - stageH - 18) / 2));
      const avSz = Math.min(72, Math.max(52, Math.floor(cardH * 0.42)));
      skins.forEach(function (sk, i) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = m.mx + 14 + col * (colW + 8);
        const y = gridTop + row * (cardH + 8);
        const bgCol = sk.equipped ? 'rgba(16,185,129,0.88)' : 'rgba(30,41,59,0.92)';
        const borderCol = sk.equipped ? '#4dff9e' : 'rgba(148,163,184,0.32)';
        fillRoundRect(ctx, x, y, colW, cardH, 14, bgCol, borderCol, sk.equipped ? 1.8 : 1.2);

        const avX = x + (colW - avSz) * 0.5;
        const avY = y + 10;
        fillRoundRect(ctx, avX, avY, avSz, avSz, 12, 'rgba(15,23,42,0.88)', sk.equipped ? '#a7f3d0' : 'rgba(255,255,255,0.16)', 1.2);
        ctx.save();
        roundRectPath(ctx, avX + 1, avY + 1, avSz - 2, avSz - 2, 11);
        ctx.clip();
        drawSpriteBottom(ctx, assets[sk.lobbyKey || sk.slackKey] || assets.char_malou_slack, avX + avSz * 0.5, avY + avSz - 1, avSz - 2, false);
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12.5px sans-serif';
        drawTextEllipsis(ctx, sk.name, x + colW * 0.5, avY + avSz + 18, colW - 14);
        ctx.fillStyle = sk.equipped ? '#d1fae5' : '#94a3b8'; ctx.font = '10px sans-serif';
        drawTextEllipsis(ctx, sk.desc, x + colW * 0.5, avY + avSz + 33, colW - 14);

        const btnX = x + 10;
        const btnW = colW - 20;
        const btnY = y + cardH - 38;
        if (sk.equipped) {
          drawButton('equipSkin', btnX, btnY, btnW, 30, '✅ 使用中', 'rgba(6,78,59,0.55)', '#a7f3d0', sk.id, 11.5);
        } else if (sk.owned || sk.onTrial) {
          drawButton('equipSkin', btnX, btnY, btnW, 30, (sk.onTrial && !sk.owned) ? '穿戴(试用)' : '穿戴', '#2563eb', '#93c5fd', sk.id, 11.5);
        } else {
          drawAdPillButton('trySkinAd', btnX, btnY, btnW, 30, '试用1局', '#d97706', '#fef08a', sk.id, 11.5);
        }
      });
    } else if (tab === 'titles') {
      titles.forEach(function (t, i) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = m.mx + 14 + col * (colW + 8);
        const y = bodyY + row * 48;
        if (y + 42 > m.my + m.mh - 56) return;
        fillRoundRect(
          ctx, x, y, colW, 42, 10,
          t.selected ? 'rgba(245,158,11,0.3)' : (t.unlocked ? 'rgba(30,41,59,0.9)' : 'rgba(15,23,42,0.5)'),
          t.selected ? '#fbbf24' : (t.unlocked ? '#64748b' : '#334155'), 1.1
        );
        ctx.textAlign = 'left';
        ctx.fillStyle = t.unlocked ? '#fff' : '#64748b';
        ctx.font = 'bold 11.5px sans-serif';
        drawTextEllipsis(ctx, (t.unlocked ? (t.selected ? '⭐ ' : '🏅 ') : '🔒 ') + t.name, x + 10, y + 18, colW - 20);
        ctx.fillStyle = '#94a3b8'; ctx.font = '9.5px sans-serif';
        drawTextEllipsis(ctx, t.desc, x + 10, y + 34, colW - 20);
        if (t.unlocked) addHit('selectTitle', x, y, colW, 42, t.id);
      });
    } else {
      fillRoundRect(ctx, m.mx + 14, bodyY, m.mw - 28, 34, 12, 'rgba(15,23,42,0.9)', '#fde047', 1.2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px sans-serif';
      drawTextEllipsis(ctx, '已收集 ' + codex.count + '/18 · 全局工资 +' + codex.bonusPct + '%（6/12/18档分别+5%/10%/15%）', W * 0.5, bodyY + 21, m.mw - 42);

      const gap = 6;
      const cw3 = (m.mw - 28 - gap * 2) / 3;
      const gridTop = bodyY + 42;
      const availH = (m.my + m.mh - 56) - gridTop;
      const cellH = Math.max(40, Math.min(56, Math.floor((availH - gap * 5) / 6)));
      codex.items.forEach(function (c, i) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = m.mx + 14 + col * (cw3 + gap);
        const y = gridTop + row * (cellH + gap);
        fillRoundRect(
          ctx, x, y, cw3, cellH, 9,
          c.unlocked ? 'rgba(16,185,129,0.20)' : 'rgba(15,23,42,0.65)',
          c.unlocked ? '#4dff9e' : '#334155', 1.1
        );
        ctx.textAlign = 'center';
        ctx.fillStyle = c.unlocked ? '#fff' : '#64748b';
        ctx.font = 'bold 11px sans-serif';
        drawTextEllipsis(ctx, (c.unlocked ? c.ico : '🔒') + ' ' + c.name, x + cw3 * 0.5, y + cellH * 0.44, cw3 - 8);
        ctx.fillStyle = c.unlocked ? '#a7f3d0' : '#475569';
        ctx.font = '9px sans-serif';
        drawTextEllipsis(ctx, c.desc, x + cw3 * 0.5, y + cellH * 0.80, cw3 - 8);
      });
    }

    drawButton('closeModal', m.mx + 16, m.my + m.mh - 52, m.mw - 32, 40, '返回大厅', '#334155');
  }

  function drawLevelsModal(state, storage, W, H) {
    const save = storage.get();
    const m = drawModalFrame(W, H, '📅 选择打工日（10 关大世界）', '通关解锁下一关，预警时长公平不低于 0.5 秒');
    const colW = (m.mw - 36) * 0.5;
    LEVELS.forEach(function (lv, i) {
      const col = i % 2, row = Math.floor(i / 2);
      const x = m.mx + 14 + col * (colW + 8);
      const y = m.my + 68 + row * 70;
      const unlocked = lv.id <= save.unlockedLevel;
      const st = save.stars[lv.id] || 0;
      fillRoundRect(ctx, x, y, colW, 63, 12, unlocked ? 'rgba(30,41,59,0.92)' : 'rgba(30,41,59,0.4)', unlocked ? lv.theme.accent : '#475569', 1.4);
      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? '#4dff9e' : '#64748b'; ctx.font = 'bold 10px sans-serif';
      ctx.fillText('第' + lv.id + '关  ' + (unlocked ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒未解锁'), x + 9, y + 18);
      ctx.fillStyle = unlocked ? '#fff' : '#64748b'; ctx.font = 'bold 12px sans-serif';
      drawTextEllipsis(ctx, lv.name, x + 9, y + 36, colW - 18);
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px sans-serif';
      drawTextEllipsis(ctx, lv.bossName + ' · ¥' + lv.target, x + 9, y + 53, colW - 18);
      if (unlocked) addHit('pickLevel', x, y, colW, 63, i);
    });
    drawButton('closeModal', m.mx + 16, m.my + m.mh - 52, m.mw - 32, 40, '返回大厅', '#334155');
  }

  function drawUltModal(state, W, H) {
    const locked = state.popupLockTimer > 0;
    const m = drawModalFrame(
      W, H,
      '⚡ 摸鱼整活大招（二选一）',
      locked ? '⏳ 防误触保护中，请看清效果…' : '✅ 已暂停时钟，选一个绝技扭转局势！'
    );
    ULT_SKILLS.forEach(function (sk, i) {
      const y = m.my + 84 + i * 124;
      ctx.save();
      if (locked) ctx.globalAlpha = 0.72;
      fillRoundRect(ctx, m.mx + 16, y, m.mw - 32, 108, 16, 'rgba(30,41,59,0.95)', locked ? '#64748b' : '#f59e0b', 2);
      ctx.textAlign = 'left';
      ctx.font = '28px sans-serif'; ctx.fillText(sk.ico, m.mx + 30, y + 56);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 16px sans-serif';
      ctx.fillText(sk.name, m.mx + 74, y + 40);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif';
      drawTextEllipsis(ctx, sk.desc, m.mx + 74, y + 68, m.mw - 104);
      ctx.restore();
      addHit('castUlt', m.mx + 16, y, m.mw - 32, 108, sk.id);
    });
    drawButton('closeUltModal', m.mx + 24, m.my + m.mh - 56, m.mw - 48, 42, '暂不释放（返回）', '#334155');
  }

  function drawRankModal(state, storage, W, H) {
    const rows = storage.getLeaderboard().slice(0, 8);
    const m = drawModalFrame(W, H, '🏆 本地趣味同事榜（含 NPC）', '⚠️ ' + GAME_META.bottomPenaltyCopy + ' · 花名：' + state.playerName);
    rows.forEach(function (r, i) {
      const y = m.my + 72 + i * 44;
      fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 38, 10, r.isPlayer ? 'rgba(16,185,129,0.28)' : 'rgba(30,41,59,0.8)', r.isPlayer ? '#4dff9e' : 'rgba(255,255,255,0.1)', 1.2);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText(i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1), m.mx + 24, y + 24);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      drawTextEllipsis(ctx, r.name + ' · ' + r.tag, m.mx + 54, y + 24, m.mw - 140);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffd166';
      ctx.fillText('¥' + r.score, m.mx + m.mw - 24, y + 24);
    });
    const hw = (m.mw - 40) * 0.5;
    drawButton('editName', m.mx + 14, m.my + m.mh - 54, hw, 42, '✏️ 修改花名', '#2563eb');
    drawButton('closeModal', m.mx + 26 + hw, m.my + m.mh - 54, hw, 42, '返回', '#334155');
  }

  function drawRogueModal(state, W, H) {
    const locked = state.popupLockTimer > 0;
    const m = drawModalFrame(
      W, H,
      state.rogueTitle || '⚡ 本局摸鱼加点（三选一）',
      locked ? '⏳ 防误触保护中，请先看清卡片效果再选择…' : '✅ 已暂停游戏时钟，点击任意卡片生效（每局仅 1 次）'
    );
    state.rogueChoices.forEach(function (c, i) {
      const y = m.my + 84 + i * 130;
      ctx.save();
      if (locked) ctx.globalAlpha = 0.68;
      fillRoundRect(ctx, m.mx + 16, y, m.mw - 32, 114, 16, 'rgba(30,41,59,0.95)', locked ? '#64748b' : '#c084fc', 2);
      ctx.textAlign = 'left';
      ctx.font = '30px sans-serif'; ctx.fillText(c.ico, m.mx + 32, y + 58);
      ctx.fillStyle = '#e9d5ff'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText('[' + c.tag + ']', m.mx + 78, y + 32);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif';
      ctx.fillText(c.name, m.mx + 78, y + 58);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '13px sans-serif';
      drawTextEllipsis(ctx, c.desc, m.mx + 78, y + 86, m.mw - 110);
      ctx.restore();
      addHit('pickRogue', m.mx + 16, y, m.mw - 32, 114, i);
    });
  }

  function drawPauseModal(W, H) {
    const m = drawModalFrame(W, H, '⏸ 带薪暂离', '老板已定身，喘口气回来继续摸鱼');
    drawButton('resume', m.mx + 26, m.my + 110, m.mw - 52, 48, '▶ 继续摸鱼', '#10b981', '#86efac');
    drawButton('restart', m.mx + 26, m.my + 174, m.mw - 52, 46, '🔄 重开本关', '#2563eb');
    drawButton('toMenu', m.mx + 26, m.my + 236, m.mw - 52, 46, '🏠 返回大厅', '#334155');
  }

  function drawDebugStatsModal(state, storage, W, H) {
    const s = storage.getAnalyticsSummary();
    const save = storage.get();
    const cp = typeof storage.getRunCheckpoint === 'function' ? storage.getRunCheckpoint() : null;
    const adInfo = state.adDebugSummary || { mode: AD_CONFIG.MODE || 'REVIEW_FREE', defaultRewardReady: false };
    const m = drawModalFrame(W, H, '📊 本地指标与存档面板（调试）', '连续点击大厅版本号 5 次开启');
    const lines = [
      'SCHEMA_VERSION: ' + (save.schemaVersion || 3) + ' | lastPlayedDate: ' + (save.lastPlayedDate || '-'),
      'unlockedLevel: ' + (save.unlockedLevel || 1) + ' | lastLevelIdx: ' + (save.lastLevelIdx || 0) + ' (第' + ((save.lastLevelIdx || 0) + 1) + '关)',
      'checkpoint: ' + (cp ? ('第' + (cp.levelIdx + 1) + '关 ' + (cp.clockText || '') + ' ¥' + Math.floor(cp.salary || 0)) : '无断点'),
      'AD_MODE: ' + adInfo.mode + '（主ID: ' + (adInfo.defaultRewardReady ? '已配' : '未配') + '）',
      '开局/完局/通关: ' + s.runStartCount + '/' + s.runEndCount + '/' + s.runWinCount + ' · 次日留存: ' + (s.retainedNextDay ? '是' : '否'),
      '完成率/通关率: ' + Math.round(s.completionRate * 100) + '% / ' + Math.round(s.winRate * 100) + '% · 均时 ' + s.avgRunDurationSec + 's',
      '广告点击/完播: ' + s.totalAdClicks + ' / ' + s.totalAdCompletes + '（人均 ' + s.avgAdsPerRun + ' 次）'
    ];
    lines.forEach(function (line, i) {
      const y = m.my + 82 + i * 44;
      fillRoundRect(ctx, m.mx + 16, y, m.mw - 32, 36, 10, 'rgba(30,41,59,0.88)', 'rgba(255,255,255,0.12)', 1);
      ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11.5px sans-serif';
      drawTextEllipsis(ctx, line, m.mx + 26, y + 22, m.mw - 52);
    });
    drawButton('closeDebugStats', m.mx + 16, m.my + m.mh - 54, m.mw - 32, 42, '关闭面板', '#334155');
  }

  function drawShopFallbackModal(storage, W, H) {
    const save = storage.get();
    const m = drawModalFrame(W, H, '🛒 摸鱼点永久升级', '当前可用摸鱼点：' + save.slackingPoints + '（纯免费局内赚取）');
    UPGRADES.forEach(function (u, i) {
      const y = m.my + 76 + i * 86;
      const lv = save.upgrades[u.id] || 0;
      const maxed = lv >= u.maxLv;
      const cost = u.baseCost + lv * u.stepCost;
      fillRoundRect(ctx, m.mx + 14, y, m.mw - 28, 76, 13, 'rgba(30,41,59,0.9)', 'rgba(255,255,255,0.14)', 1);
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif';
      ctx.fillText(u.ico + ' ' + u.name + ' Lv.' + lv + '/' + u.maxLv, m.mx + 26, y + 30);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      drawTextEllipsis(ctx, u.desc, m.mx + 26, y + 54, m.mw - 135);
      const can = !maxed && save.slackingPoints >= cost;
      drawButton('buyUp', m.mx + m.mw - 98, y + 18, 74, 38, maxed ? '满级' : '🪙' + cost, can ? '#d97706' : '#475569', null, u.id);
    });
    drawButton('closeModal', m.mx + 16, m.my + m.mh - 54, m.mw - 32, 42, '返回', '#334155');
  }

  function drawMockAdOverlay(mockAd, W, H) {
    if (!mockAd || !mockAd.active) return;
    hitRects = [];
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fillRect(0, 0, W, H);

    const mw = W - 40;
    const mx = 20;
    const my = H * 0.27;
    fillRoundRect(ctx, mx, my, mw, 266, 22, '#0f172a', '#fbbf24', 2.5);

    const sec = Math.max(1, Math.ceil(mockAd.remainSec || 0));
    if (mockAd.isReviewFree) {
      if (assets.prop_wechat_ad_ticket && assets.prop_wechat_ad_ticket.loaded) {
        ctx.drawImage(assets.prop_wechat_ad_ticket.img, W * 0.5 - 24, my + 20, 48, 48);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 17px sans-serif';
      ctx.fillText('职场福利派发中… (' + sec + 's)', W * 0.5, my + 90);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11.5px sans-serif';
      ctx.fillText(mockAd.subHint || '正在为您派发打工人专属福利，即将生效', W * 0.5, my + 114);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14.5px sans-serif';
      drawTextEllipsis(ctx, mockAd.title || '职场福利派发', W * 0.5, my + 142, mw - 36);
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 17px sans-serif';
      ctx.fillText(mockAd.hint || '🎬 精彩推荐播放中…', W * 0.5, my + 48);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px sans-serif';
      drawTextEllipsis(ctx, mockAd.title || '激励视频奖励', W * 0.5, my + 84, mw - 36);
      ctx.fillStyle = '#4dff9e'; ctx.font = 'bold 34px sans-serif';
      ctx.fillText(sec + 's', W * 0.5, my + 134);
    }

    const pct = Math.max(0, Math.min(1, 1 - (mockAd.remainSec || 0) / Math.max(0.1, mockAd.totalSec || 2)));
    fillRoundRect(ctx, mx + 28, my + 164, mw - 56, 12, 6, 'rgba(255,255,255,0.14)');
    fillRoundRect(ctx, mx + 28, my + 164, Math.max(6, (mw - 56) * pct), 12, 6, mockAd.isReviewFree ? '#f59e0b' : '#10b981');

    drawButton('cancelMockAd', mx + 36, my + 196, mw - 72, 42, '取消', '#334155', '#64748b', null, 13);
  }

  function render(state, storage) {
    hitRects = [];
    _curAdMode = (state && state.adMode) || (AD_CONFIG && AD_CONFIG.MODE) || 'REVIEW_FREE';
    preloadLevelAssets(state.levelIdx || 0);
    const W = layout.width;
    const H = layout.height;
    const lv = LEVELS[state.levelIdx];
    const basePlayH = layout.playAreaHeight || Math.floor(H * (CONFIG.screenPlayAreaRatio || 0.75));
    const playH = (!state.zonesUnlocked && state.phase !== 'MENU') ? Math.floor(H * 0.79) : basePlayH;

    ctx.save();
    if (state.shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }

    const stageTop = Math.max(layout.safeTop + 70, layout.capsuleBottom + 30);
    const stageH = Math.max(180, playH - stageTop - 6);
    const isLobbyBg = state.phase === 'MENU'
      || state.phase === 'BUFF_MODAL'
      || ((state.phase === 'GEAR' || state.phase === 'DAILY' || state.phase === 'WARDROBE'
        || state.phase === 'LEVELS' || state.phase === 'RANK' || state.phase === 'NAME_MODAL'
        || state.phase === 'DEBUG_STATS') && state.returnPhase === 'MENU');
    const backdropH = isLobbyBg ? H : playH;

    const sceneInfo = drawSceneBackdrop(state, lv, W, H, stageTop, stageH, backdropH, isLobbyBg);
    if (!isLobbyBg && state.phase !== 'OFFWORK_ANIM') {
      drawBoss(state, lv, W, playH, sceneInfo.sceneCfg, stageTop);
      drawZoneProps(state, lv, W, playH, sceneInfo.sceneCfg);
      drawPlayer(state, W, playH, sceneInfo.sceneCfg);
    }

    if (state.phase === 'PLAYING' || state.phase === 'CATCH_FREEZE' || state.phase === 'REVIVE_PROMPT' || state.phase === 'NPC_CHAT' || state.phase === 'LUNCH_CHOICE') {
      drawInGameHUD(state, storage, lv, W, H, playH, stageTop);
    }

    if (state.phase === 'MENU') {
      drawMenuOverlay(state, storage, W, H);
    } else if (state.phase === 'BUFF_MODAL' || state.phase === 'PRE_RUN_BUFF') {
      drawOpeningBuffModal(state, W, H);
    } else if (state.phase === 'ZONE_TUTORIAL') {
      drawZoneTutorialModal(state, W, H);
    } else if (state.phase === 'RULES') {
      drawRulesModal(W, H);
    } else if (state.phase === 'COMBO_SAVE_PROMPT') {
      drawComboSaveModal(state, W, H);
    } else if (state.phase === 'OFFWORK_ANIM') {
      drawOffworkAnimOverlay(state, lv, W, H, playH);
    } else if (state.phase === 'NPC_CHAT') {
      drawNpcChatModal(state, W, H);
    } else if (state.phase === 'LUNCH_CHOICE') {
      drawLunchChoiceModal(state, W, H);
    } else if (state.phase === 'CATCH_FREEZE') {
      drawCatchFreezeModal(state, W, H);
    } else if (state.phase === 'REVIVE_PROMPT') {
      drawReviveModal(state, W, H);
    } else if (state.phase === 'RESULT') {
      drawResultModal(state, storage, W, H);
    } else if (state.phase === 'NAME_MODAL') {
      drawNameModal(state, W, H);
    } else if (state.phase === 'GEAR') {
      drawGearModal(state, storage, W, H);
    } else if (state.phase === 'DAILY') {
      drawDailyModal(state, storage, W, H);
    } else if (state.phase === 'WARDROBE') {
      drawWardrobeModal(state, storage, W, H);
    } else if (state.phase === 'LEVELS') {
      drawLevelsModal(state, storage, W, H);
    } else if (state.phase === 'RANK') {
      drawRankModal(state, storage, W, H);
    } else if (state.phase === 'ROGUE') {
      drawRogueModal(state, W, H);
    } else if (state.phase === 'ULT_MODAL') {
      drawUltModal(state, W, H);
    } else if (state.phase === 'PAUSED') {
      drawPauseModal(W, H);
    } else if (state.phase === 'DEBUG_STATS') {
      drawDebugStatsModal(state, storage, W, H);
    } else if (state.phase === 'SHOP') {
      drawShopFallbackModal(storage, W, H);
    }

    drawFloatTips(state, W, H);

    if (state.mockAd && state.mockAd.active) {
      drawMockAdOverlay(state.mockAd, W, H);
    }

    // V8 全局动效覆盖层：奖池礼花 & 顶部图鉴解锁滑入扫光 Toast
    if (state.rewardBurst && state.rewardBurst.particles) {
      const rb = state.rewardBurst;
      const alpha = Math.max(0, 1 - rb.elapsed / Math.max(0.1, rb.dur));
      ctx.save();
      ctx.globalAlpha = alpha;
      rb.particles.forEach(function (p) {
        ctx.save();
        ctx.translate(p.x * W, p.y * H);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.restore();
      });
      ctx.restore();
    }

    // V9 图鉴解锁 Toast 避让顶部 HUD：局内渲染于底部安全槽，非局内渲染于底栏上方
    if (state.codexToast && state.codexToast.entry) {
      const ct = state.codexToast;
      const el = ct.elapsed || 0;
      const dur = ct.dur || 2.8;
      const inPlayPhase = state.phase === 'PLAYING' || state.phase === 'CATCH_FREEZE' || state.phase === 'OFFWORK_ANIM';
      const targetY = inPlayPhase ? (playH - 54) : (H - layout.safeBottom - 62);
      const hiddenY = H + 20;
      let ty = targetY;
      if (el < 0.35) {
        ty = hiddenY + (targetY - hiddenY) * easeOutBack(el / 0.35);
      } else if (el > dur - 0.40) {
        ty = targetY + (hiddenY - targetY) * easeInCubic((el - (dur - 0.40)) / 0.40);
      }
      const tw = Math.min(312, W - 28);
      const tx = (W - tw) * 0.5;
      const th = 44;
      ctx.save();
      fillRoundRect(ctx, tx, ty, tw, th, 22, 'rgba(15, 23, 42, 0.94)', '#facc15', 1.8);
      if (el >= 0.40 && el <= 1.10) {
        const sp = (el - 0.40) / 0.70;
        const sx = tx - 40 + (tw + 80) * sp;
        ctx.save();
        roundRectPath(ctx, tx, ty, tw, th, 22);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.moveTo(sx, ty);
        ctx.lineTo(sx + 24, ty);
        ctx.lineTo(sx + 8, ty + th);
        ctx.lineTo(sx - 16, ty + th);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (assets.prop_codex_badge && assets.prop_codex_badge.loaded) {
        ctx.drawImage(assets.prop_codex_badge.img, tx + 10, ty + 7, 30, 30);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px sans-serif';
      drawTextEllipsis(ctx, '📖 解锁图鉴：' + ct.entry.ico + ' ' + ct.entry.name, tx + 46, ty + 20, tw - 56);
      ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 10px sans-serif';
      drawTextEllipsis(ctx, '已收集 ' + ct.count + '/' + ct.total + ' · 全局摸鱼工资 +' + ct.bonusPct + '%', tx + 46, ty + 35, tw - 56);
      ctx.restore();
    }

    // V12 右上角自动存档提示条
    if (state.saveToastTimer > 0) {
      const alpha = Math.min(1, state.saveToastTimer * 2.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      const stW = 148;
      const stX = W - stW - 14;
      const stY = Math.max(layout.safeTop + 44, layout.capsuleBottom + 8);
      fillRoundRect(ctx, stX, stY, stW, 28, 14, 'rgba(15, 23, 42, 0.92)', '#10b981', 1.4);
      if (assets.prop_save_badge && assets.prop_save_badge.loaded) {
        ctx.drawImage(assets.prop_save_badge.img, stX + 8, stY + 5, 18, 18);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(state.saveToastText || '进度已自动存档', stX + 30, stY + 18);
      ctx.restore();
    }

    ctx.restore();
  }

  return { render: render, hitTest: hitTest };
}

module.exports = { createRenderer };
