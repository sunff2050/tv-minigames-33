/* 小游戏合集统一桥：按键映射（同时给 key/code）、长按/松开配对、整局结算与中途快照上报。 */
(function () {
  'use strict';
  var GAME_ID = window.__MINI_ID__ || '';
  var SID = String(Date.now()) + '-' + String(Math.floor(Math.random() * 1000000));
  var active = {};
  var prevSt = null;
  var seq = 0;
  var sessionRaw = 0;
  var sessionE1 = 0;
  var lastReport = '';
  var fishEnded = false;
  var fishTicks = 0;
  var fishBaseCaught = 0;
  var clawBaseWon = 0;
  var tileHot = 0;
  var gcyc = 0;
  var townTool = 0;
  var townEnded = false;
  var townTicks = 0;
  var mbGX = 8, mbGY = 6, mbBoxEl = null, mbBoxGame = '';

  function ensureBox() {
    if (mbBoxEl) return mbBoxEl;
    mbBoxEl = document.createElement('div');
    mbBoxEl.style.cssText = 'position:fixed;border:4px solid #ffe066;border-radius:8px;' +
      'background:rgba(255,224,102,0.12);box-shadow:0 0 0 2px #141824,0 0 14px rgba(255,224,102,.7);' +
      'pointer-events:none;z-index:999998;display:none;box-sizing:border-box';
    (document.body || document.documentElement).appendChild(mbBoxEl);
    return mbBoxEl;
  }

  function placeBox(l, t, w, h) {
    try {
      var el = ensureBox();
      el.style.display = 'block';
      el.style.left = l + 'px';
      el.style.top = t + 'px';
      el.style.width = w + 'px';
      el.style.height = h + 'px';
    } catch (e) {}
  }

  function resetPadCell(gx, gy) {
    mbGX = gx; mbGY = gy;
  }

  function pondKeys() {
    var keys = [];
    try {
      if (typeof cards !== 'undefined' && cards && cards.length) {
        for (var i = 0; i < cards.length; i++) if (cards[i].dataset && cards[i].dataset.type) keys.push(cards[i].dataset.type);
      }
    } catch (e) {}
    if (!keys.length) {
      try { for (var k in types) keys.push(k); } catch (e) {}
    }
    return keys;
  }

  function pondSyncCell() {
    try {
      if (typeof choice !== 'undefined' && choice) hover = { gx: mbGX, gy: mbGY };
      var r = field.getBoundingClientRect();
      var cw = r.width / 16, ch = r.height / 12;
      placeBox(r.left + mbGX * cw, r.top + mbGY * ch, cw, ch);
    } catch (e) {}
  }

  function pondPickCard(dir) {
    var keys = pondKeys();
    if (!keys.length) return;
    var idx = -1;
    try { for (var i = 0; i < keys.length; i++) if (keys[i] === choice) idx = i; } catch (e) {}
    gcyc = idx < 0 ? ((gcyc + dir) % keys.length + keys.length) % keys.length
                   : ((idx + dir) % keys.length + keys.length) % keys.length;
    try {
      choice = keys[gcyc]; picked = null; hover = null; noticeUntil = 0;
      refresh();
    } catch (e) {}
  }

  function townSyncCell() {
    try {
      hover = { x: mbGX, y: mbGY };
      var r = world.getBoundingClientRect();
      placeBox(r.left + (left + mbGX * T) / W * r.width, r.top + (topY + mbGY * S) / H * r.height,
               T / W * r.width, S / H * r.height);
    } catch (e) {}
  }

  function townSelectToolIndex(idx) {
    townTool = ((idx % TOWN_TOOLS.length) + TOWN_TOOLS.length) % TOWN_TOOLS.length;
    try { window.__town.selectTool(TOWN_TOOLS[townTool]); } catch (e) {}
  }

  function K(code, key) {
    return { code: code, key: key === undefined ? code : key };
  }

  function log(msg) {
    try { console.log('[MiniBridge] ' + msg); } catch (e) {}
  }

  var KEYMAP = {
    gomoku: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('KeyH', 'h'), y: K('KeyU', 'u'), b: K('KeyU', 'u')
    },
    pinball: {
      left: K('ArrowLeft'), right: K('ArrowRight'), lb: K('ArrowLeft'), rb: K('ArrowRight'),
      x: K('ArrowLeft'), y: K('ArrowRight'),
      ok: K('Space', ' '), b: K('Space', ' '), down: K('ArrowDown'), sel: K('Enter', 'Enter')
    },
    racer: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      b: K('ArrowDown'),
      x: K('ShiftLeft', 'Shift'), y: K('ShiftLeft', 'Shift'), lb: K('ShiftLeft', 'Shift'), rb: K('ShiftLeft', 'Shift')
    },
    bubble: {
      left: K('ArrowLeft'), right: K('ArrowRight'), ok: K('Space', ' '),
      x: K('KeyC', 'c'), y: K('KeyC', 'c'), b: K('KeyC', 'c'), sel: K('KeyC', 'c')
    },
    fighter: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      x: K('KeyU', 'u'), y: K('KeyK', 'k'), b: K('KeyS', 's'), lb: K('KeyI', 'i'), rb: K('KeyI', 'i')
    },
    drift: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('ShiftLeft', 'Shift'), y: K('ShiftLeft', 'Shift'),
      b: K('KeyR', 'r'), lb: K('ShiftLeft', 'Shift'), rb: K('ShiftLeft', 'Shift')
    },
    dock: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('ShiftLeft', 'Shift'), y: K('KeyQ', 'q'), b: K('ArrowDown'),
      lb: K('KeyQ', 'q'), rb: K('KeyE', 'e')
    },
    pilot: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      b: K('ArrowUp'), x: K('ShiftLeft', 'Shift'), y: K('ControlLeft', 'Control')
    },
    deep: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('Space', ' '), b: K('Space', ' '), lb: K('Space', ' '), rb: K('Space', ' ')
    },
    run: {
      left: K('ArrowLeft'), right: K('ArrowRight'), down: K('ArrowDown'), up: K('ArrowUp'),
      x: K('Space', ' '), b: K('ArrowDown')
    },
    leap: {
      left: K('ArrowLeft'), right: K('ArrowRight'), x: K('Space', ' '), b: K('Space', ' ')
    },
    gems: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('KeyH', 'h'), y: K('KeyH', 'h'), b: K('KeyH', 'h'), sel: K('KeyH', 'h')
    },
    merge: {
      left: K('ArrowLeft'), right: K('ArrowRight'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('ArrowDown'), b: K('Space', ' ')
    },
    bricks: {
      left: K('ArrowLeft'), right: K('ArrowRight'), ok: K('Space', ' '), x: K('Space', ' '),
      b: K('Space', ' '), lb: K('ArrowLeft'), rb: K('ArrowRight')
    },
    archer: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('Space', ' '), b: K('Space', ' ')
    },
    fishing: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), x: K('Space', ' '), b: K('Space', ' '), sel: K('ArrowUp')
    },
    hole: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown')
    },
    helix: {
      left: K('ArrowLeft'), right: K('ArrowRight'), x: K('KeyP', 'p')
    },
    claw: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), y: K('Space', ' '), x: K('KeyC', 'c'), sel: K('KeyC', 'c')
    },
    tiles: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      x: K('KeyH', 'h'), y: K('KeyU', 'u'), b: K('KeyS', 's'), sel: K('KeyH', 'h')
    },
    pondtd: {},
    neon: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('Space', ' '), y: K('Space', ' '), b: K('Space', ' '), sel: K('Enter', 'Enter')
    },
    gardtd: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), y: K('Space', ' ')
    },
    beat: {
      left: K('KeyD', 'd'), down: K('KeyF', 'f'), up: K('KeyJ', 'j'), right: K('KeyK', 'k'),
      x: K('KeyF', 'f'), y: K('KeyJ', 'j'), b: K('KeyJ', 'j'), lb: K('KeyD', 'd'), rb: K('KeyK', 'k')
    },
    doge: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Space', ' '), b: K('KeyJ', 'j'), x: K('KeyJ', 'j'),
      y: K('KeyE', 'e'), lb: K('KeyQ', 'q'), rb: K('KeyE', 'e'), sel: K('KeyQ', 'q')
    },
    snake: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('Space', ' '), b: K('Space', ' ')
    },
    ttt: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('KeyH', 'h'), y: K('KeyU', 'u'), b: K('Enter', 'Enter')
    },
    word: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      ok: K('Enter', 'Enter'), x: K('KeyH', 'h'), sel: K('KeyH', 'h')
    },
    metro: {
      left: K('ArrowLeft'), right: K('ArrowRight'), up: K('ArrowUp'), down: K('ArrowDown'),
      x: K('Space', ' '), b: K('ArrowDown')
    },
    ski: {
      up: K('ArrowUp'), x: K('Space', ' '), b: K('Space', ' '), y: K('ArrowUp')
    },
    cospin: {
      left: K('ArrowLeft'), right: K('ArrowRight'), lb: K('ArrowLeft'), rb: K('ArrowRight'),
      ok: K('Space', ' '), b: K('Space', ' '), down: K('ArrowDown'), x: K('Enter', 'Enter'), sel: K('Enter', 'Enter')
    },
    town: {},
    vine: {
      left: K('ArrowLeft'), right: K('ArrowRight'), ok: K('Space', ' '), x: K('Space', ' '), b: K('Space', ' ')
    }
  };

  var TOWN_TOOLS = ['cottage', 'apartment', 'shop', 'cafe', 'park', 'pond', 'road', 'windmill'];

  function readGomokuMode() {
    try { return { m: typeof mode !== 'undefined' ? mode : '', p: typeof phase !== 'undefined' ? phase : '' }; }
    catch (e) { return { m: '', p: '' }; }
  }

  function mapFor(action) {
    var table = KEYMAP[GAME_ID] || {};
    if (GAME_ID === 'racer' && action === 'ok') {
      var rm = readGomokuMode().m;
      return rm === 'race' ? K('Space', ' ') : K('Enter', 'Enter');
    }
    if (GAME_ID === 'fighter' && action === 'ok') {
      try {
        var fighting = (phase === 'fight') && !paused && !menu;
        return fighting ? K('KeyJ', 'j') : K('Enter', 'Enter');
      } catch (e) {
        return K('KeyJ', 'j');
      }
    }
    if (GAME_ID === 'pilot' && action === 'ok') {
      try {
        if (flight.crashed) return K('Space', ' ');
        if (paused) return K('KeyP', 'p');
      } catch (e) {}
      return null;
    }
    if (GAME_ID === 'run' && action === 'ok') {
      try { return game.phase === 'running' ? K('ArrowUp') : K('Enter', 'Enter'); } catch (e) {}
    }
    if (GAME_ID === 'leap' && action === 'ok') {
      try { return phase === 'playing' ? K('Space', ' ') : K('Enter', 'Enter'); } catch (e) {}
    }
    if (GAME_ID === 'metro' && action === 'ok') {
      try { return phase === 'running' ? K('Space', ' ') : K('Enter', 'Enter'); } catch (e) {}
    }
    if (GAME_ID === 'ski' && action === 'ok') {
      try { return phase === 'playing' ? K('ArrowUp') : K('Enter', 'Enter'); } catch (e) {}
    }
    if (GAME_ID === 'neon' && action === 'ok') {
      try { return (mode === 'menu' || mode === 'finish' || mode === 'paused') ? K('Enter', 'Enter') : K('Space', ' '); } catch (e) { return K('Enter', 'Enter'); }
    }
    if (GAME_ID === 'racer' && action === 'sel') {
      return readGomokuMode().m === 'race' ? null : K('Enter', 'Enter');
    }
    if (GAME_ID === 'fighter' && action === 'sel') {
      try { return (phase === 'fight' && !paused && !menu) ? null : K('Enter', 'Enter'); } catch (e) { return null; }
    }
    if (GAME_ID === 'dock' && action === 'sel') {
      try { return (typeof mode !== 'undefined' && mode !== 'flight') ? K('ArrowRight') : null; } catch (e) { return null; }
    }
    if (action === 'a') action = 'ok';
    return table[action] || null;
  }

  function repeatable(action) {
    return (GAME_ID === 'gomoku' || GAME_ID === 'gems' || GAME_ID === 'ttt' ||
      GAME_ID === 'word' || GAME_ID === 'gardtd') &&
      (action === 'left' || action === 'right' || action === 'up' || action === 'down');
  }

  function fireKey(type, code, key) {
    try {
      var el = document.activeElement;
      if (el && el !== document.body && typeof el.blur === 'function') el.blur();
    } catch (e) {}
    var ev = new KeyboardEvent(type, {
      key: key, code: code, bubbles: true, cancelable: true, composed: true
    });
    // ep92 找单词的 Enter/空格确认要求 e.target===grid||document.body，向 body 派发（冒泡到 document）
    if (GAME_ID === 'word') (document.body || document).dispatchEvent(ev);
    else document.dispatchEvent(ev);
  }

  function cycleLevel(d) {
    try {
      if (phase !== 'ready' || menu) return false;
      var n = levels.length;
      level = ((level - 1 + d) % n + n) % n + 1;
      if (typeof controls === 'function') controls();
      log('level=' + level);
      return true;
    } catch (e) {
      return false;
    }
  }

  function releaseAll() {
    var keys = Object.keys(active);
    for (var i = 0; i < keys.length; i++) {
      var info = active[keys[i]];
      delete active[keys[i]];
      fireKey('keyup', info.code, info.key);
    }
  }

  function probe() {
    try {
      if (GAME_ID === 'gomoku') {
        var lv = level;
        var gdemo = !!autopilot;
        if (phase === 'win' || phase === 'lose' || phase === 'draw') {
          return { st: 'end', demo: gdemo, flushable: false, outcome: phase, raw: score, stars: stars, level: lv, e1: lv, e2: stars };
        }
        if (phase === 'play') {
          return { st: 'play', demo: gdemo, flushable: false, outcome: 'play', raw: 0, stars: 0, level: lv, e1: lv, e2: 0 };
        }
        return { st: 'title', demo: gdemo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: lv, e1: lv, e2: 0 };
      }
      if (GAME_ID === 'pinball') {
        if (phase === 'gameover') {
          return { st: 'end', demo: !!auto, flushable: false, outcome: 'over', raw: score, stars: 0, level: ballNo, e1: ballNo, e2: 0 };
        }
        if (phase === 'start') {
          return { st: 'title', demo: !!auto, flushable: false, outcome: 'start', raw: score, stars: 0, level: ballNo, e1: ballNo, e2: 0 };
        }
        return { st: 'play', demo: !!auto, flushable: score > 0, outcome: 'play', raw: score, stars: 0, level: ballNo, e1: ballNo, e2: 0 };
      }
      if (GAME_ID === 'racer') {
        if (mode === 'over') {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score, stars: 0, level: 1, e1: gates || 0, e2: bestCombo || 0 };
        }
        if (mode === 'race' || mode === 'pause') {
          return { st: 'play', demo: false, flushable: score > 0, outcome: 'play', raw: score, stars: 0, level: 1, e1: gates || 0, e2: bestCombo || 0 };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'title', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'bubble') {
        if (mode !== 'play') {
          return { st: 'title', demo: mode === 'demo', flushable: false, outcome: 'title', raw: score || 0, stars: 0, level: level || 1, e1: level || 1, e2: 0 };
        }
        if (phase === 'over') {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score, stars: 0, level: level, e1: level, e2: 0 };
        }
        return { st: 'play', demo: false, flushable: score > 0, outcome: 'play', raw: score, stars: 0, level: level, e1: level, e2: 0 };
      }
      if (GAME_ID === 'fighter') {
        var sw0 = scores ? scores[0] : 0;
        var sw1 = scores ? scores[1] : 0;
        var isDemo = (mode === 'demo');
        if (phase === 'matchEnd') {
          var out = sw0 >= 2 ? 'win' : (sw0 === sw1 ? 'draw' : 'lose');
          return { st: 'end', demo: isDemo, flushable: false, outcome: out, raw: best, stars: 0, level: roundNo, e1: sw0, e2: best };
        }
        if (phase === 'fight' || phase === 'roundEnd') {
          return { st: 'play', demo: isDemo, flushable: sw0 > 0 || best > 0, outcome: 'play', raw: best, stars: 0, level: roundNo, e1: sw0, e2: best };
        }
        return { st: 'title', demo: isDemo, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'drift') {
        var dlap = Math.max(1, (player && player.lap) || 1);
        if (demo) return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: Math.floor(driftScore || 0), stars: 0, level: dlap, e1: (player && player.gate) || 0, e2: Math.round(combo || 1) };
        if (phase === 'finished') {
          var dfin = Math.floor(driftScore || 0);
          return { st: 'end', demo: false, flushable: false, outcome: position === 1 ? 'win' : 'over', raw: dfin, stars: 0, level: dlap, e1: (player && player.gate) || 0, e2: Math.round(combo || 1) };
        }
        if (phase === 'ready') return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: dlap, e1: 0, e2: 1 };
        var drun = Math.floor(driftScore || 0);
        return { st: 'play', demo: false, flushable: drun > 0, outcome: 'play', raw: drun, stars: 0, level: dlap, e1: (player && player.gate) || 0, e2: Math.round(combo || 1) };
      }
      if (GAME_ID === 'dock') {
        if (mode === 'docked') return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: score || 0, stars: 0, level: level || 1, e1: Math.round(p ? p.fuel : 0), e2: best || 0 };
        if (mode === 'crashed') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: 0, stars: 0, level: level || 1, e1: 0, e2: best || 0 };
        if (mode === 'flight') return { st: 'play', demo: false, flushable: false, outcome: 'play', raw: 0, stars: 0, level: level || 1, e1: Math.floor(p ? p.fuel : 0), e2: best || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'title', raw: 0, stars: 0, level: level || 1, e1: 0, e2: best || 0 };
      }
      if (GAME_ID === 'pilot') {
        var plv = Math.floor((flight.rings || 0) / 12) + 1;
        if (auto) return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: flight.score || 0, stars: 0, level: plv, e1: flight.rings || 0, e2: flight.combo || 0 };
        if (flight.crashed) return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: flight.score || 0, stars: 0, level: plv, e1: flight.rings || 0, e2: flight.combo || 0 };
        return { st: 'play', demo: false, flushable: (flight.score || 0) > 0, outcome: 'play', raw: flight.score || 0, stars: 0, level: plv, e1: flight.rings || 0, e2: flight.combo || 0 };
      }
      if (GAME_ID === 'deep') {
        var dlv = Math.max(1, Math.floor((best || 0) / 100));
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: points || 0, stars: 0, level: dlv, e1: best || 0, e2: count || 0 };
        if (phase === 'over') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: points || 0, stars: 0, level: dlv, e1: best || 0, e2: count || 0 };
        if (phase === 'playing') return { st: 'play', demo: false, flushable: (points || 0) > 0, outcome: 'play', raw: points || 0, stars: 0, level: dlv, e1: best || 0, e2: count || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'run') {
        var rlv = Math.max(1, Math.floor((game.distance || 0) / 100));
        if (game.mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: game.score || 0, stars: 0, level: rlv, e1: game.turns || 0, e2: game.gems || 0 };
        if (game.phase === 'over') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: game.score || 0, stars: 0, level: rlv, e1: game.turns || 0, e2: game.gems || 0 };
        if (game.phase === 'running' || game.phase === 'paused') return { st: 'play', demo: false, flushable: (game.score || 0) > 0, outcome: 'play', raw: game.score || 0, stars: 0, level: rlv, e1: game.turns || 0, e2: game.gems || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'leap') {
        var lraw = Math.max(0, Math.round(score()));
        var llv = Math.max(1, Math.floor((height || 0) / 300) + 1);
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: lraw, stars: 0, level: llv, e1: height || 0, e2: stomps || 0 };
        if (phase === 'gameover') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: lraw, stars: 0, level: llv, e1: height || 0, e2: stomps || 0 };
        if (phase === 'playing' || phase === 'paused') return { st: 'play', demo: false, flushable: lraw > 0, outcome: 'play', raw: lraw, stars: 0, level: llv, e1: height || 0, e2: stomps || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'gems') {
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: score || 0, stars: stars(), level: level || 1, e1: level || 1, e2: stars() };
        if (phase === 'won') return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: score || 0, stars: stars(), level: level || 1, e1: level || 1, e2: stars() };
        if (phase === 'lost') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score || 0, stars: stars(), level: level || 1, e1: level || 1, e2: stars() };
        if (phase !== 'start') return { st: 'play', demo: false, flushable: (score || 0) > 0, outcome: 'play', raw: score || 0, stars: stars(), level: level || 1, e1: level || 1, e2: stars() };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: level || 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'merge') {
        var mlv = Math.max(1, 1 + Math.floor((biggest || 0) / 3));
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: score || 0, stars: 0, level: mlv, e1: merges || 0, e2: biggest || 0 };
        if (phase === 'over') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score || 0, stars: 0, level: mlv, e1: merges || 0, e2: biggest || 0 };
        if (phase === 'play') return { st: 'play', demo: false, flushable: (score || 0) > 0, outcome: 'play', raw: score || 0, stars: 0, level: mlv, e1: merges || 0, e2: biggest || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'title', raw: 0, stars: 0, level: mlv, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'bricks') {
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: score || 0, stars: 0, level: level || 1, e1: level || 1, e2: combo || 0 };
        if (phase === 'over') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score || 0, stars: 0, level: level || 1, e1: level || 1, e2: combo || 0 };
        if (phase !== 'title') return { st: 'play', demo: false, flushable: (score || 0) > 0, outcome: 'play', raw: score || 0, stars: 0, level: level || 1, e1: level || 1, e2: combo || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'title', raw: 0, stars: 0, level: level || 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'archer') {
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: score || 0, stars: 0, level: level || 1, e1: bullseyes || 0, e2: bestStreak || 0 };
        if (phase === 'clear') return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: score || 0, stars: 0, level: level || 1, e1: bullseyes || 0, e2: bestStreak || 0 };
        if (phase === 'fail') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score || 0, stars: 0, level: level || 1, e1: bullseyes || 0, e2: bestStreak || 0 };
        if (phase !== 'start') return { st: 'play', demo: false, flushable: (score || 0) > 0, outcome: 'play', raw: score || 0, stars: 0, level: level || 1, e1: bullseyes || 0, e2: bestStreak || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: level || 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'fishing') {
        if (phase !== 'playing' || mode === 'demo') {
          fishEnded = false; fishTicks = 0; fishBaseCaught = caught || 0;
          return { st: 'title', demo: mode === 'demo', flushable: false, outcome: phase, raw: 0, stars: 0, level: 1, e1: 0, e2: power || 1 };
        }
        if (prevSt !== 'play' && !fishEnded) { fishBaseCaught = caught || 0; fishTicks = 0; }
        var fc = Math.max(0, (caught || 0) - fishBaseCaught);
        var fraw = fc * 100;
        if (!fishEnded) {
          fishTicks++;
          if (fishTicks >= 240 || fc >= 40) fishEnded = true;
        }
        if (fishEnded) return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: fraw, stars: 0, level: 1, e1: fc, e2: power || 1 };
        return { st: 'play', demo: false, flushable: fraw > 0, outcome: 'play', raw: fraw, stars: 0, level: 1, e1: fc, e2: power || 1 };
      }
      if (GAME_ID === 'hole') {
        var hraw = me ? (me.score || 0) : 0;
        var hcnt = me ? (me.count || 0) : 0;
        if (demo) return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: hraw, stars: 0, level: 1, e1: hcnt, e2: 1 };
        if (phase === 'results') {
          var hrk = ranking && me ? (ranking.indexOf(me) + 1) : 2;
          return { st: 'end', demo: false, flushable: false, outcome: hrk === 1 ? 'win' : 'over', raw: hraw, stars: 0, level: 1, e1: hcnt, e2: hrk };
        }
        if (phase === 'play') return { st: 'play', demo: false, flushable: hraw > 0, outcome: 'play', raw: hraw, stars: 0, level: 1, e1: hcnt, e2: 1 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'helix') {
        if (mode === 'demo') return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: score || 0, stars: 0, level: level || 1, e1: cleared || 0, e2: smashes || 0 };
        if (phase === 'gameover') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: score || 0, stars: 0, level: level || 1, e1: cleared || 0, e2: smashes || 0 };
        if (phase !== 'start') return { st: 'play', demo: false, flushable: (score || 0) > 0, outcome: 'play', raw: score || 0, stars: 0, level: level || 1, e1: cleared || 0, e2: smashes || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: level || 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'claw') {
        if (auto) return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: 0, stars: 0, level: 1, e1: 0, e2: collected() };
        if (!playing) return { st: 'title', demo: false, flushable: false, outcome: 'start', raw: 0, stars: 0, level: 1, e1: 0, e2: collected() };
        if (prevSt !== 'play') clawBaseWon = won || 0;
        var cw = Math.max(0, (won || 0) - clawBaseWon);
        if (phase === 'results') return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: cw * 250, stars: 0, level: 1, e1: cw, e2: collected() };
        return { st: 'play', demo: false, flushable: cw > 0, outcome: 'play', raw: cw * 250, stars: 0, level: 1, e1: cw, e2: collected() };
      }
      if (GAME_ID === 'tiles') {
        var tdone = Math.floor(((tiles ? tiles.length : 0) - (left || 0)) / 2);
        var traw = tdone * 100 + (phase === 'win' ? (stars || 0) * 200 : 0);
        if (auto) return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: traw, stars: 0, level: level || 1, e1: tdone, e2: 0 };
        if (phase === 'win') return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: traw, stars: stars || 0, level: level || 1, e1: tdone, e2: stars || 0 };
        if (phase !== 'ready') return { st: 'play', demo: false, flushable: tdone > 0, outcome: 'play', raw: traw, stars: 0, level: level || 1, e1: tdone, e2: chain || 0 };
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: level || 1, e1: 0, e2: 0 };
      }
      // ---- R184 新增 12 款 probe ----
      if (GAME_ID === 'pondtd') {
        var pdScore = (typeof score !== 'undefined' ? score : 0) || 0;
        var pdWave = (typeof wave !== 'undefined' ? wave : 0) || 0;
        var pdTowers = (typeof towers !== 'undefined' && towers) ? towers.length : 0;
        var pdCoins = (typeof coins !== 'undefined' ? coins : 0) || 0;
        var pdLives = (typeof lives !== 'undefined' ? lives : 0) || 0;
        if (typeof gameOver !== 'undefined' && gameOver) {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: pdScore, stars: 0, level: pdWave, e1: pdWave, e2: pdCoins };
        }
        if (pdWave > 0 || pdTowers > 0) {
          return { st: 'play', demo: false, flushable: pdScore > 0, outcome: 'play', raw: pdScore, stars: 0, level: pdWave, e1: pdTowers, e2: pdLives };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 0, e1: 0, e2: pdCoins };
      }
      if (GAME_ID === 'neon') {
        var nrs = JSON.parse(window.render_game_to_text());
        var nraw = Math.round((nrs.distance || 0) * 2 + Math.max(0, 600 - (nrs.time || 0)) * 2);
        if (nrs.mode === 'finish') {
          return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: nraw, stars: (nrs.rank || nrs.place || 3) === 1 ? 3 : 1, level: 1, e1: nrs.lap || 3, e2: Math.round((nrs.power || 0) * 100) };
        }
        if (nrs.mode === 'racing' || nrs.mode === 'countdown' || nrs.mode === 'paused') {
          return { st: 'play', demo: false, flushable: (nrs.distance || 0) > 0, outcome: 'play', raw: nraw, stars: 0, level: 1, e1: nrs.lap || 0, e2: Math.round((nrs.power || 0) * 100) };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'gardtd') {
        var gWave = (typeof wave !== 'undefined' ? wave : 0) || 0;
        var gKills = (typeof stopped !== 'undefined' ? stopped : 0) || 0;
        var gSun = (typeof sun !== 'undefined' ? sun : 0) || 0;
        var graw = gWave * 100 + gKills * 10;
        if (typeof mode !== 'undefined' && mode === 'demo') {
          return { st: 'title', demo: true, flushable: false, outcome: 'demo', raw: graw, stars: 0, level: gWave, e1: gWave, e2: gKills };
        }
        if (phase === 'gameover') {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: graw, stars: 0, level: gWave, e1: gWave, e2: gKills };
        }
        if (phase === 'playing') {
          return { st: 'play', demo: false, flushable: graw > 0, outcome: 'play', raw: graw, stars: 0, level: gWave, e1: gWave, e2: gSun };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 0, e1: 0, e2: gSun };
      }
      if (GAME_ID === 'beat') {
        var bs = window.__rhythm.state();
        var bov = false;
        try { var bel = document.getElementById('overlay'); bov = !!bel && !bel.hidden; } catch (e2) {}
        var bstars = bs.grade === 'S' ? 3 : (bs.grade === 'A' ? 2 : (bs.grade === 'B' ? 1 : 0));
        if (bov) {
          return { st: 'end', demo: !!bs.demo, flushable: false, outcome: 'win', raw: bs.score || 0, stars: bstars, level: 1, e1: bs.maxCombo || 0, e2: Math.round((bs.accuracy || 0) * 100) };
        }
        if (bs.playing) {
          return { st: 'play', demo: !!bs.demo, flushable: (bs.score || 0) > 0, outcome: 'play', raw: bs.score || 0, stars: 0, level: 1, e1: bs.maxCombo || 0, e2: Math.round((bs.accuracy || 0) * 100) };
        }
        return { st: 'title', demo: !!bs.demo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'doge') {
        var dg = window.__game;
        var dgs = dg ? dg.state : '';
        var dgKills = (dg && dg.kills && dg.kills[dg.stageIdx]) ? dg.kills[dg.stageIdx].size : 0;
        var dgraw = ((dg && dg.stageIdx) || 0) * 150 + dgKills * 20;
        if (dgs === 'gameover') {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: dgraw, stars: 0, level: ((dg && dg.stageIdx) || 0) + 1, e1: (dg && dg.lives) || 0, e2: dgKills };
        }
        if (dgs === 'getweapon') {
          return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: dgraw + 200, stars: 1, level: ((dg && dg.stageIdx) || 0) + 1, e1: (dg && dg.lives) || 0, e2: dgKills };
        }
        if (dgs === 'ending') {
          return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: dgraw + 800, stars: 3, level: 9, e1: (dg && dg.lives) || 0, e2: dgKills };
        }
        if (typeof STAGE_LIVE !== 'undefined' && STAGE_LIVE[dgs]) {
          return { st: 'play', demo: false, flushable: dgKills > 0, outcome: 'play', raw: dgraw, stars: 0, level: ((dg && dg.stageIdx) || 0) + 1, e1: (dg && dg.lives) || 0, e2: dgKills };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: ((dg && dg.stageIdx) || 0) + 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'snake') {
        var ss = window.__snake.state();
        var sdemo = ss.mode === 'demo';
        if (ss.phase === 'over') {
          return { st: 'end', demo: sdemo, flushable: false, outcome: 'over', raw: ss.score || 0, stars: 0, level: ss.rank || 1, e1: ss.length || 0, e2: ss.kills || 0 };
        }
        if (ss.phase === 'playing' || ss.phase === 'respawning') {
          return { st: 'play', demo: sdemo, flushable: (ss.score || 0) > 0, outcome: 'play', raw: ss.score || 0, stars: 0, level: ss.rank || 1, e1: ss.length || 0, e2: ss.kills || 0 };
        }
        return { st: 'title', demo: sdemo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'ttt') {
        var tScore = (typeof score !== 'undefined' ? score : 0) || 0;
        var tStreak = (typeof streak !== 'undefined' ? streak : 0) || 0;
        var tStars = (typeof starsWon !== 'undefined' ? starsWon : 0) || 0;
        var tLevel = (typeof level !== 'undefined' ? level : 1) || 1;
        var tLap = (typeof lap !== 'undefined' ? lap : 0) || 0;
        var tAuto = (typeof auto !== 'undefined' && !!auto);
        if (phase === 'win' || phase === 'lose' || phase === 'draw') {
          return { st: 'end', demo: tAuto, flushable: false, outcome: phase, raw: tScore, stars: tStars, level: tLevel, e1: tStreak, e2: tLap };
        }
        if (phase === 'play' && !tAuto) {
          return { st: 'play', demo: false, flushable: tScore > 0, outcome: 'play', raw: tScore, stars: 0, level: tLevel, e1: tStreak, e2: tLap };
        }
        return { st: 'title', demo: tAuto, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: tLevel, e1: 0, e2: tLap };
      }
      if (GAME_ID === 'word') {
        var wst = window.__pondSearch.state();
        var wraw = (wst.found || 0) * 100;
        if (wst.phase === 'win') {
          return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: wraw + 100, stars: 3, level: wst.level || 1, e1: wst.found || 0, e2: wst.total || 0 };
        }
        if (wst.phase === 'play') {
          return { st: 'play', demo: false, flushable: wraw > 0 || (wst.elapsed || 0) > 10, outcome: 'play', raw: wraw, stars: 0, level: wst.level || 1, e1: wst.found || 0, e2: wst.total || 0 };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: wst.level || 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'metro') {
        var mts = window.__metro.state();
        var mdemo = mts.mode === 'demo';
        if (mts.phase === 'over') {
          return { st: 'end', demo: mdemo, flushable: false, outcome: 'over', raw: mts.score || 0, stars: 0, level: 1, e1: Math.round(mts.distance || 0), e2: mts.coins || 0 };
        }
        if (mts.phase === 'running' || mts.phase === 'paused') {
          return { st: 'play', demo: mdemo, flushable: (mts.score || 0) > 0, outcome: 'play', raw: mts.score || 0, stars: 0, level: 1, e1: Math.round(mts.distance || 0), e2: mts.coins || 0 };
        }
        return { st: 'title', demo: mdemo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'ski') {
        var kss = window.__ski.state();
        var kdemo = kss.mode === 'demo';
        if (kss.phase === 'over') {
          return { st: 'end', demo: kdemo, flushable: false, outcome: 'over', raw: kss.score || 0, stars: 0, level: 1, e1: Math.round(kss.distance || 0), e2: kss.flips || 0 };
        }
        if (kss.phase === 'playing' || kss.phase === 'paused') {
          return { st: 'play', demo: kdemo, flushable: (kss.score || 0) > 0, outcome: 'play', raw: kss.score || 0, stars: 0, level: 1, e1: Math.round(kss.distance || 0), e2: kss.flips || 0 };
        }
        return { st: 'title', demo: kdemo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
      if (GAME_ID === 'cospin') {
        var cps = JSON.parse(window.render_game_to_text());
        if (cps.mode === 'over') {
          return { st: 'end', demo: false, flushable: false, outcome: 'over', raw: cps.score || 0, stars: 0, level: 1, e1: cps.ballNumber || 3, e2: cps.multiplier || 1 };
        }
        // 两球间歇 mode 回 'ready'，但已有分数或球序>1 说明本局未完，不能当新标题页
        if (cps.mode === 'ready' && ((cps.score || 0) > 0 || (cps.ballNumber || 1) > 1)) {
          return { st: 'play', demo: false, flushable: false, outcome: 'play', raw: cps.score || 0, stars: 0, level: 1, e1: cps.ballNumber || 1, e2: cps.multiplier || 1 };
        }
        if (cps.mode === 'playing' || cps.mode === 'drained' || cps.mode === 'paused') {
          return { st: 'play', demo: false, flushable: (cps.score || 0) > 0, outcome: 'play', raw: cps.score || 0, stars: 0, level: 1, e1: cps.ballNumber || 1, e2: cps.multiplier || 1 };
        }
        return { st: 'title', demo: false, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 1 };
      }
      if (GAME_ID === 'town') {
        var tsv = window.__town && window.__town.state ? window.__town.state() : null;
        if (!tsv) return null;
        var traw = Math.round((tsv.population || 0) * 20 + (tsv.happiness || 0) * 10 + Math.max(0, (tsv.coins || 0) - 900));
        if (prevSt !== 'play') townTicks = 0;
        if (!townEnded) {
          townTicks++;
          if (townTicks >= 240) townEnded = true;
        }
        if (townEnded) {
          return { st: 'end', demo: false, flushable: false, outcome: 'win', raw: traw, stars: 0, level: tsv.day || 1, e1: tsv.population || 0, e2: tsv.buildings || 0 };
        }
        return { st: 'play', demo: false, flushable: traw > 0, outcome: 'play', raw: traw, stars: 0, level: tsv.day || 1, e1: tsv.population || 0, e2: tsv.buildings || 0 };
      }
      if (GAME_ID === 'vine') {
        var vs = window.__frog.state();
        var vDemo = (typeof auto !== 'undefined' && !!auto);
        var vMode = (typeof mode !== 'undefined' ? mode : '');
        if (vMode === 'over') {
          return { st: 'end', demo: vDemo, flushable: false, outcome: 'over', raw: vs.score || 0, stars: (vs.deliveries || 0) >= 5 ? 3 : ((vs.deliveries || 0) >= 3 ? 2 : (vs.deliveries || 0) >= 1 ? 1 : 0), level: 1, e1: vs.deliveries || 0, e2: Math.round(vs.speed || 0) };
        }
        if (vs.playing || vMode === 'pause') {
          return { st: 'play', demo: vDemo, flushable: (vs.score || 0) > 0, outcome: 'play', raw: vs.score || 0, stars: 0, level: 1, e1: vs.deliveries || 0, e2: Math.round(vs.speed || 0) };
        }
        return { st: 'title', demo: vDemo, flushable: false, outcome: 'ready', raw: 0, stars: 0, level: 1, e1: 0, e2: 0 };
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  function emit(p, rawVal, e1Val) {
    var rkey = SID + '#' + seq;
    if (lastReport === rkey) return;
    lastReport = rkey;
    var payload = {
      game: GAME_ID, sid: SID, seq: seq,
      outcome: p.outcome, rawScore: Math.max(0, Math.round(rawVal || 0)),
      stars: p.stars || 0, level: p.level || 1,
      e1: Math.max(0, e1Val === undefined ? (p.e1 || 0) : e1Val),
      e2: p.e2 || 0
    };
    log('ROUND_END ' + JSON.stringify(payload));
    try {
      if (window.MiniHost && typeof window.MiniHost.onRoundResult === 'function') {
        window.MiniHost.onRoundResult(JSON.stringify(payload));
      }
    } catch (e) {
      log('onRoundResult error ' + e);
    }
  }

  var lastStateLog = '';
  var lastTipsState = null;
  function tick() {
    var p = probe();
    if (!p) return;
    if (GAME_ID === 'doge') {
      var dgPlay = !!(p.st === 'play' && window.__game && (window.__game.state === 'play' || window.__game.state === 'ready'));
      if (dgPlay !== lastTipsState) {
        lastTipsState = dgPlay;
        try { if (window.MiniHost && typeof window.MiniHost.onTipsState === 'function') window.MiniHost.onTipsState(dgPlay); } catch (e) {}
      }
    }
    var sline = p.st + '|' + p.outcome + '|' + p.raw + '|' + p.level + '|' + p.e1 + '|' + p.demo;
    if (sline !== lastStateLog) {
      lastStateLog = sline;
      log('STATE ' + GAME_ID + ' ' + sline);
    }
    if (prevSt === null) {
      if (p.st === 'play' && !p.demo) {
        seq++;
        sessionRaw = p.raw || 0;
        sessionE1 = p.e1 || 0;
      }
    } else if (p.st !== prevSt) {
      if (p.st === 'play' && prevSt !== 'play') {
        seq++;
        sessionRaw = p.raw || 0;
        sessionE1 = p.e1 || 0;
      } else if (p.st === 'end' && prevSt !== 'end') {
        if (prevSt === 'play') {
          sessionRaw = Math.max(sessionRaw, p.raw || 0);
          sessionE1 = Math.max(sessionE1, p.e1 || 0);
        }
        if (!p.demo) emit(p, sessionRaw, sessionE1);
      }
    }
    if (p.st === 'play' || p.st === 'end') {
      sessionRaw = Math.max(sessionRaw, p.raw || 0);
      sessionE1 = Math.max(sessionE1, p.e1 || 0);
    }
    prevSt = p.st;
  }

  function flush() {
    try { releaseAll(); } catch (e) {}
    var p = probe();
    if (!p || prevSt !== 'play' || p.demo || !p.flushable) return '';
    var payload = {
      game: GAME_ID, partial: true,
      outcome: 'partial', rawScore: Math.max(0, Math.round(sessionRaw || 0)),
      stars: 0, level: p.level || 1,
      e1: Math.max(0, sessionE1 || 0), e2: p.e2 || 0
    };
    log('FLUSH ' + JSON.stringify(payload));
    return JSON.stringify(payload);
  }

  function key(action, down, forceRepeat) {
    if (action === 'a') action = 'ok';
    if (GAME_ID === 'gomoku' && (action === 'lb' || action === 'rb' || action === 'sel')) {
      if (down) cycleLevel(action === 'lb' ? -1 : 1);
      return;
    }
    if (down && GAME_ID === 'drift' && action === 'ok') {
      try {
        if (phase === 'finished') { restart(); return; }
        if (paused) { pause(); return; }
        if (phase === 'ready') { start(); return; }
      } catch (e) {}
    }
    if (down && GAME_ID === 'helix' && action === 'ok') {
      try {
        if (phase === 'start') start();
        else if (phase === 'paused') pause();
        else if (phase === 'clear') next();
        else if (phase === 'gameover') again();
      } catch (e) {}
      return;
    }
    if (down && GAME_ID === 'hole' && action === 'ok') {
      try {
        if (phase !== 'play') start();
        else if (paused) togglePause();
      } catch (e) {}
      return;
    }
    if (down && GAME_ID === 'fishing' && action === 'ok' && fishEnded) {
      fishEnded = false; fishTicks = 0; fishBaseCaught = caught || 0;
      return;
    }
    if (GAME_ID === 'tiles') {
      if (down && (action === 'left' || action === 'right' || action === 'up' || action === 'down')) {
        try {
          if (!panel && phase === 'play' && !auto) {
            var tl = [];
            for (var ti = 0; ti < tiles.length; ti++) if (tiles[ti].alive && tiles[ti].free) tl.push(tiles[ti]);
            if (tl.length) {
              var ts = (action === 'up') ? -4 : (action === 'down') ? 4 : (action === 'left' ? -1 : 1);
              tileHot = ((tileHot + ts) % tl.length + tl.length) % tl.length;
              hot = 'tile' + tl[tileHot].id;
            }
          }
        } catch (e) {}
        return;
      }
      if (down && action === 'ok') {
        try {
          if (panel) closePanel();
          else if (phase === 'ready') start();
          else if (phase === 'win') next();
          else if (phase === 'nomoves') shuffle();
          else if (phase === 'play' && !auto) match();
        } catch (e) {}
        return;
      }
    }
    // ---- R184 新增 12 款按键特判 ----
    if (GAME_ID === 'pondtd') {
      if (!down) return;
      if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
        if (mbBoxGame !== 'pondtd') { mbBoxGame = 'pondtd'; resetPadCell(8, 6); }
        if (action === 'left') mbGX = Math.max(0, mbGX - 1);
        if (action === 'right') mbGX = Math.min(15, mbGX + 1);
        if (action === 'up') mbGY = Math.max(0, mbGY - 1);
        if (action === 'down') mbGY = Math.min(11, mbGY + 1);
        pondSyncCell();
        return;
      }
      try {
        if (action === 'ok') {
          if (gameOver) { reset(); mbBoxGame = ''; pondSyncCell(); return; }
          if (mode) { modal(null); pondSyncCell(); return; }
          var towerHere = at(mbGX, mbGY);
          if (towerHere) { picked = towerHere; choice = null; hover = null; refresh(); }
          else {
            if (!choice) pondPickCard(0);
            if (choice && !build(choice, mbGX, mbGY)) {
              try { say(spot(mbGX, mbGY) ? '金币不够，发波打虫赚钱' : '此处不可建塔，请选空地'); } catch (e2) {}
            }
          }
          pondSyncCell();
        } else if (action === 'x' || action === 'sel') {
          pondPickCard(1);
          pondSyncCell();
        } else if (action === 'y') {
          if (!upgrade(mbGX, mbGY)) { try { if (!at(mbGX, mbGY)) say('本格还没有塔可升级'); } catch (e3) {} }
          pondSyncCell();
        } else if (action === 'b') {
          if (mode) modal(null); else deselect();
          pondSyncCell();
        } else if (action === 'lb') {
          sendWave();
        } else if (action === 'rb') {
          setSpeed(speed % 3 + 1);
        }
      } catch (e) {}
      return;
    }
    if (GAME_ID === 'town') {
      if (!down) return;
      if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
        if (mbBoxGame !== 'town') { mbBoxGame = 'town'; resetPadCell(4, 4); }
        if (action === 'left') mbGX = Math.max(0, mbGX - 1);
        if (action === 'right') mbGX = Math.min(9, mbGX + 1);
        if (action === 'up') mbGY = Math.max(0, mbGY - 1);
        if (action === 'down') mbGY = Math.min(9, mbGY + 1);
        townSyncCell();
        return;
      }
      try {
        if (action === 'ok') {
          if (townEnded) { townEnded = false; townTicks = 0; window.__town.reset(); townSyncCell(); return; }
          window.__town.place(typeof tool === 'string' ? tool : TOWN_TOOLS[townTool], mbGX, mbGY);
          townSyncCell();
        } else if (action === 'x' || action === 'sel') {
          townSelectToolIndex(townTool + 1);
          townSyncCell();
        } else if (action === 'lb') {
          townSelectToolIndex(townTool - 1);
          townSyncCell();
        } else if (action === 'rb') {
          townSelectToolIndex(townTool + 1);
          townSyncCell();
        } else if (action === 'y') {
          if (typeof tool !== 'undefined' && tool === 'bulldozer') window.__town.selectTool(TOWN_TOOLS[townTool]);
          else window.__town.selectTool('bulldozer');
          townSyncCell();
        } else if (action === 'b') {
          if (typeof paused !== 'undefined' && typeof setPause === 'function') setPause(!paused);
        }
      } catch (e) {}
      return;
    }
    if (down && GAME_ID === 'beat' && action === 'ok') {
      try {
        var bstate = window.__rhythm.state();
        var bel2 = document.getElementById('overlay');
        if (bel2 && !bel2.hidden) window.__rhythm.start(bstate.difficulty || 'normal');
        else if (!bstate.playing) window.__rhythm.start('normal');
      } catch (e) {}
      return;
    }
    if (GAME_ID === 'gardtd' && action !== 'left' && action !== 'right' && action !== 'up' && action !== 'down') {
      if (down) {
        try {
          if (action === 'ok') {
            if (popup) show('');
            else if (phase === 'playing') useCell();
            else start();
          } else if (action === 'x' || action === 'sel' || action === 'lb' || action === 'rb') {
            var sd = action === 'lb' ? -1 : 1;
            var cur = (typeof selected !== 'undefined' && selected >= 0) ? selected : gcyc;
            var nid = ((cur + sd) % 6 + 6) % 6;
            choose(nid); gcyc = nid;
          } else if (action === 'y') {
            if (phase !== 'playing') start(); else collectSun();
          } else if (action === 'b') {
            if (popup) show('');
            else if (typeof selected !== 'undefined' && selected >= 0) { selected = -1; try { buttons(); } catch (eb) {} }
          }
        } catch (e) {}
      }
      return;
    }
    if (GAME_ID === 'claw' && action === 'b') {
      if (down) {
        try {
          if (typeof album !== 'undefined' && album) { fireKey('keydown', 'Escape', 'Escape'); fireKey('keyup', 'Escape', 'Escape'); }
        } catch (e) {}
      }
      return;
    }
    if (GAME_ID === 'word' && action === 'b') {
      if (down) {
        try {
          if (typeof tracing !== 'undefined' && tracing) { fireKey('keydown', 'Escape', 'Escape'); fireKey('keyup', 'Escape', 'Escape'); }
        } catch (e) {}
      }
      return;
    }
    if (down && GAME_ID === 'ttt') {
      try {
        if (action === 'ok') {
          if (phase === 'ready') start(1);
          else if (phase === 'win' || phase === 'lose' || phase === 'draw') nextDuel();
          else { fireKey('keydown', 'Enter', 'Enter'); fireKey('keyup', 'Enter', 'Enter'); }
          return;
        }
        if (action === 'x') { hint(); return; }
        if (action === 'y') { undo(); return; }
      } catch (e) {}
    }
    if (down && GAME_ID === 'doge' && action === 'ok') {
      try {
        var dogeState = window.__game ? window.__game.state : '';
        if (!(typeof STAGE_LIVE !== 'undefined' && STAGE_LIVE[dogeState])) {
          fireKey('keydown', 'Enter', 'Enter');
          fireKey('keyup', 'Enter', 'Enter');
          return;
        }
      } catch (e) {}
    }
    if (down) {
      if (active[action]) {
        if (forceRepeat && repeatable(action)) {
          var held = active[action];
          fireKey('keydown', held.code, held.key);
        }
        return;
      }
      var def = mapFor(action);
      if (!def) return;
      active[action] = { code: def.code, key: def.key };
      fireKey('keydown', def.code, def.key);
    } else {
      var info = active[action];
      if (!info) return;
      delete active[action];
      fireKey('keyup', info.code, info.key);
    }
  }

  try {
    var st = document.createElement('style');
    st.textContent = '*{-webkit-tap-highlight-color:transparent!important;-webkit-touch-callout:none!important;user-select:none!important;-webkit-user-select:none!important}html,body{overscroll-behavior:none!important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) releaseAll();
  });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  setInterval(tick, 250);

  window.MiniBridge = {
    key: key,
    releaseAll: releaseAll,
    flush: flush,
    tick: tick
  };
  log('READY game=' + GAME_ID);
})();
