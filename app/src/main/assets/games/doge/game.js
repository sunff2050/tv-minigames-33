'use strict';
// =====================================================================
// DOGE MAN: BATTLE FOR THE CITADEL
// A Mega Man 2-style action platformer starring Nifty League DEGENs
// owned by wallet DScheezy3. Sprites: Nifty Smashers DEGEN sprite sheets.
// Stage art: Nifty Smashers 2D maps (Nifty League public assets).
// =====================================================================

const W = 480, H = 272, T = 16, ROWS = 17;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
// Stage backgrounds scroll far slower than the ground. On the 480-pixel game canvas that meant one big jump every 7 or 8 frames,
// so they get their own canvas behind it, at the screen's real resolution, and glide one screen pixel at a time.
const bgcv = document.getElementById('gamebg'), bgx = bgcv && bgcv.getContext('2d');
let bgSeen = '';

// ---------------------------------------------------------------- layout
function fit() {
  const tvLand = innerWidth > innerHeight && innerWidth >= 1200;
  const pad = tvLand ? 0 : (matchMedia('(pointer: coarse)').matches ? 0 : 60);
  const fitS = Math.min((innerWidth - (tvLand ? 0 : 16)) / W, (innerHeight - pad) / H), s = pad ? Math.max(1, fitS) : fitS; // phones may shrink below 1x (portrait)
  const sc = tvLand ? s : (s >= 2 ? Math.floor(s) : s);
  cv.style.width = Math.round(W * sc) + 'px';
  cv.style.height = Math.round(H * sc) + 'px';
  if (bgx) { const d = Math.min(3, window.devicePixelRatio || 1); bgcv.style.width = cv.style.width; bgcv.style.height = cv.style.height; bgcv.width = Math.round(Math.round(W * sc) * d); bgcv.height = Math.round(Math.round(H * sc) * d); bgSeen = ''; }
  // tablets (lots of room around the game): sit WEAPON/START just above the game's top-right corner instead of up by the status bar
  const bs = document.getElementById('btnStart'), bw = document.getElementById('btnWeapon');
  if (bs && bw) {
    const cw = Math.round(W * sc), ch = Math.round(H * sc), gapY = (innerHeight - ch) / 2, gapX = Math.max(16, (innerWidth - cw) / 2);
    if (pad === 0 && innerWidth > innerHeight && gapY >= 34 + 24) { const top = Math.round(gapY - 34 - 10) + 'px'; bs.style.top = top; bw.style.top = top; bs.style.right = Math.round(gapX) + 'px'; bw.style.right = Math.round(gapX + 84) + 'px'; }
    else { bs.style.top = '40px'; bw.style.top = '40px'; bs.style.right = '16px'; bw.style.right = '100px'; }
  }
}
addEventListener('resize', fit); fit();
// in-app browsers (X, Instagram, Facebook, TikTok...) often never rotate: offer a hand-off to the real browser
(() => {
  const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
  const inApp = /Twitter|FBAN|FBAV|Instagram|LinkedInApp|Snapchat|TikTok|musical_ly|Bytedance|Discord|Line\//i.test(ua) || (ios && !/Safari\//.test(ua) && !navigator.standalone) || (android && /; wv\)/.test(ua));
  window.__fsTip = ios && !inApp && !navigator.standalone && !/CriOS|FxiOS|EdgiOS/.test(ua);
  const fx = document.getElementById('fsx'); if (fx) fx.addEventListener('click', () => { window.__fsTip = false; document.getElementById('fstip').classList.remove('show'); });
  const a = document.getElementById('openb'); if (!inApp || !a) return;
  document.body.classList.add('inapp');
  const url = location.href.split('#')[0].split('?')[0], how = document.getElementById('howto');
  if (android) a.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
  else a.addEventListener('click', e => { e.preventDefault(); releaseTouch(); how.classList.add('show'); }); // iOS apps block hand-off: show how to use the app's own menu
  a.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  const close = () => how.classList.remove('show');
  document.getElementById('howClose').addEventListener('click', close);
  const cp = document.getElementById('howCopy');
  cp.addEventListener('click', () => { const done = () => { cp.textContent = 'COPIED - PASTE IN SAFARI'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { prompt('Copy this link:', url); });
    else prompt('Copy this link:', url); });
})();
function releaseTouch() {
  if (window.__releaseJoy) window.__releaseJoy(); if (window.__releasePad) window.__releasePad();
  if (typeof touchK !== 'undefined') for (const k in touchK) if (touchK[k]) { touchK[k] = false; syncKey(k); }
  document.querySelectorAll('.tbtn.on').forEach(b => b.classList.remove('on'));
}
addEventListener('orientationchange', () => { releaseTouch(); setTimeout(fit, 250); });
if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => { releaseTouch(); setTimeout(fit, 250); });
addEventListener('blur', () => releaseTouch()); document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseTouch(); noteQuit(); } });
addEventListener('pagehide', () => noteQuit());
// Stats: the player left (closed / switched away from) the game while inside a level - sent once per level attempt
function noteQuit() { try { if (typeof game !== 'undefined') { if (game.state === 'story') introEnd('left'); else if (game.training) trainEnd('left'); } if (typeof game === 'undefined' || !game.level || game.quitSent || !({ play: 1, ready: 1, pause: 1, bossintro: 1, dying: 1 })[game.state]) return; game.quitSent = true; Stats.send('quit', { s: game.stageIdx, p: levelSpot(), st: game.state }); } catch (e) {} }
addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('selectstart', e => { if (!(e.target && (e.target.id === 'pwbox' || e.target.tagName === 'TEXTAREA'))) e.preventDefault(); });
// try to keep phones in landscape (works where the browser allows it, e.g. Android home-screen app)
addEventListener('pointerdown', () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (_) {} }, { once: true });

// ---------------------------------------------------------------- data
const FR = { IDLE: 0, RUN: [1, 2, 3, 4, 5, 6], HURT: [7, 8], FLAME: [9, 10, 11, 12], BUFF: [13, 14, 15], WIN: [16, 17], SPIN: [18, 19, 20, 21], FRONT: 22, FRONT2: 23, CLIMB: [24, 25], SHOOT: 26, RUNSHOOT: [27, 28, 29, 30], ESHOOT: 24, TOSS: [25, 26, 27], COIN: [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36] }; // ESHOOT = outstretched-arm frame added to every non-hero atlas // CLIMB frames exist only in Doge's (2808) atlas
const HERO = 2808; const FINAL = 795;
let MINIONS = [7642, 8326, 4132, 5933, 724, 559, 8231, 5504];

const WEAPONS = {
  buster: { name: 'D.BUSTER', color: '#ffd23f', color2: '#fff3b0' },
  blade:  { name: 'BLADE TOSS', color: '#dfe7ef', color2: '#7f8fa3' },
  horn:   { name: 'ZAP SPREAD', color: '#7dff6a', color2: '#d40f2f' },
  case:   { name: 'CASE BOMB', color: '#8b5a2b', color2: '#ffcf4a' , gun: '#4f6d9c' },
  lasso:  { name: 'LASSO LOOP', color: '#c98a4b', color2: '#f4d7a1' },
  visor:  { name: 'VISOR BEAM', color: '#ff3b5c', color2: '#ffd1da' },
  coin:   { name: 'COIN SHOT', color: '#ffc42e', color2: '#fff1a8' , gun: '#f7931a' },
  moon:   { name: 'MOON WAVE', color: '#7fd6ff', color2: '#ffffff' },
  plasma: { name: 'PLASMA RING', color: '#c86bff', color2: '#ffe3ff' },
};

// cryptic hint at which boss each weapon is strongest against (never names the boss)
const WEAPON_RIDDLES = {
  blade:  ['SPINNING STEEL', 'SINKS THE LILY PAD.'],
  horn:   ['A TRIPLE ZAP', 'DENTS THE BOWLER.'],
  case:   ['A CASE FULL OF TROUBLE', 'GROUNDS THE FLYING SAUCER.'],
  lasso:  ['A TIGHT LOOP', 'TANGLES THE YARN.'],
  visor:  ['A BEAM OF FOCUSED LIGHT', 'COOKS BANANAS.'],
  coin:   ['A FISTFUL OF COINS', 'BREAKS THE ROUND TABLE.'],
  moon:   ["THE MOON'S PULL", 'BENDS THE BEAM.'],
  plasma: ['A RING OF FIRE', 'MELTS THE CHEESE.'],
};
const BOSSES = [
  { id: 4304, name: 'BLADE APE',    stage: 'APE JUNGLE',     bg: 'ape',     weapon: 'blade',  weak: 'visor',   pattern: ['jump', 'fire', 'jump', 'dash', 'fire'], jumpV: -8, dashV: 3.4,
    pal: { top: '#47b04f', top2: '#8ee07a', body: '#6b4a2b', dark: '#3b2716', line: '#24160b' } },
  { id: 1886, name: 'ZAP ALIEN',    stage: 'AURORA STATION', bg: 'alien',   weapon: 'horn',   weak: 'case',   pattern: ['fire', 'hop', 'fire', 'jump', 'hop'], jumpV: -7, dashV: 3,
    pal: { top: '#a9b4c6', top2: '#2fd6e8', body: '#5b6478', dark: '#2e3342', line: '#1b1f2a' } },
  { id: 2713, name: 'SPY CAT',      stage: 'SUSHI CITY',     bg: 'cat',     weapon: 'case',   weak: 'lasso',  pattern: ['fire', 'dash', 'fire', 'jump'], jumpV: -7.2, dashV: 4,
    pal: { top: '#c25cff', top2: '#ff5ca8', body: '#4b3a6e', dark: '#241c38', line: '#150f22' } },
  { id: 1020, name: 'LASSO FROG',   stage: 'SMASHERS EXPRESS', bg: 'frog',  weapon: 'lasso',  weak: 'blade',  pattern: ['jump', 'fire', 'jump', 'fire'], jumpV: -7.6, dashV: 3, idle: 78, landShort: 44,
    pal: { top: '#c0584a', top2: '#e9a27a', body: '#5a4a44', dark: '#2b2422', line: '#171211' } },
  { id: 2150, name: 'VISOR MAN',    stage: 'MARS COLONY',    bg: 'human',   weapon: 'visor',  weak: 'moon',   pattern: ['fire', 'jumpfire', 'dash', 'fire'], jumpV: -7.6, dashV: 3.6,
    pal: { top: '#f0c08a', top2: '#ffe2b8', body: '#b3523a', dark: '#5a2218', line: '#2e110b' } },
  { id: 1720, name: 'BOWLER BARON', stage: 'SATOSHI AIRSHIP', bg: 'satoshi', weapon: 'coin',  weak: 'horn',   pattern: ['fire', 'walk', 'fire', 'jump'], jumpV: -7, dashV: 2.2,
    pal: { top: '#f5c242', top2: '#ffe58a', body: '#2a4d8f', dark: '#16264a', line: '#0b1426' } },
  { id: 3958, name: 'MOON DOGE',    stage: 'DOGE MOON BASE', bg: 'moon',    weapon: 'moon',   weak: 'plasma', pattern: ['jump', 'fire', 'jump', 'jump', 'fire'], jumpV: -9, dashV: 3,
    pal: { top: '#d2d2de', top2: '#ffffff', body: '#7a7a8c', dark: '#3a3a48', line: '#22222c' } },
  { id: 1417, name: 'LASER KNIGHT', stage: 'ORBITAL RING',   bg: 'space',   weapon: 'plasma', weak: 'coin',   pattern: ['fire', 'dash', 'jump', 'fire'], jumpV: -7.4, dashV: 4.2,
    pal: { top: '#4ad0ff', top2: '#b7f0ff', body: '#283a68', dark: '#121a33', line: '#080d1c' } },
];
const FINAL_BOSS = { id: FINAL, name: 'LORD BRAKK', stage: 'THE CITADEL', bg: 'citadel', weapon: null, weak: 'plasma', pattern: ['fire', 'jump', 'dash', 'fire', 'jump'], jumpV: -8, dashV: 4,
  pal: { top: '#dcdce6', top2: '#f2c94c', body: '#8a8fa3', dark: '#45495a', line: '#23252e' }, final: true, hp: 40 };
const SELECT_GRID = [3, 1, 2, 0, -1, 4, 5, 6, 7]; // Lasso Frog top-left (starting tile)

// ---------------------------------------------------------------- assets
const IMG = {};
let loaded = 0, toLoad = 0;
function loadImg(key, src) {
  toLoad++;
  const im = new Image();
  if (location.protocol !== 'file:') im.crossOrigin = 'anonymous';
  im.onload = () => { loaded++; };
  im.onerror = () => { loaded++; console.warn('missing', src); };
  im.src = src;
  IMG[key] = im;
}
function ensureDegen(id) { if (!IMG['d' + id]) loadImg('d' + id, 'assets/d/' + id + '.png' + (id === 5912 ? '?v=climb1' : id === 2808 ? '?v=leg1' : '')); }
[HERO, FINAL, ...BOSSES.map(b => b.id), ...MINIONS].forEach(ensureDegen);
// stage minions: drawn from the full owned roster (seeded per stage)
const BOSS_IDS = new Set([FINAL, ...BOSSES.map(b => b.id)]);
// Stage enemies: each stage's bad guys come from its boss's tribe (hand-picked villains).
// The most striking villains are held in reserve for future Doge Man sequels.
const STAGE_MINIONS = [
  [7642, 5523, 7860, 9282, 127],             // 0 Blade Ape - Apes
  [8326, 6436, 4137, 8914, 5365],             // 1 Zap Alien - Aliens
  [4132, 8608, 8245, 3741, 632],              // 2 Spy Cat - Cats
  [5933, 4258, 1506, 9143, 803],             // 3 Lasso Frog - Frogs
  [5148, 642, 9267, 6403, 8826],               // 4 Visor Man - Humans
  [559, 5635, 5603, 4762, 2565],              // 5 Bowler Baron - Apes
  [8231, 3516, 5441, 4818, 754],             // 6 Moon Doge - Doges
  [5504, 1956, 2208, 2132, 5617],             // 7 Laser Knight - Frogs
  [7642, 5635, 6436, 4132, 2208, 8826, 3516, 4137] // 8 Citadel - Brakk's army
];
function stageMinions(idx) {
  return (STAGE_MINIONS[idx] || STAGE_MINIONS[0]).filter(id => ROSTER.includes(id) && !BOSS_IDS.has(id) && id !== HERO);
}
['ape', 'alien', 'cat', 'frog', 'human', 'satoshi', 'moon', 'space', 'citadel'].forEach(k => loadImg('bg_' + k, 'assets/bg_' + k + '.png' + (k === 'human' ? '?v=5' : k === 'cat' ? '?v=7' : ['alien','moon','space','satoshi'].includes(k) ? '?v=3' : '')));
loadImg('companion', 'assets/companion.png?v=angry3');
loadImg('milkshake', 'assets/milkshake.png'); loadImg('comic', 'assets/comic_cover.png'); loadImg('citkey', 'assets/citadel_key.png'); loadImg('brakkRaise', 'assets/brakk_raise.png'); loadImg('burger', 'assets/burger.png'); loadImg('bomb_s', 'assets/bomb_s.png'); loadImg('banana_s', 'assets/banana_s.png'); loadImg('burger_s', 'assets/burger_s.png');

// Draw a degen frame. Feet anchor at (fx, fy). Sprites face right natively.
// Fire Doge (Degen #5912) replaces Doge once unlocked. His atlas has no shoot frames (climb frames 37-38 were added from Doge's), so map Doge's to his nearest poses.
const FOX = 5912;
const FOX_FRAME = { 24: 37, 25: 38, 26: 24, 27: 1, 28: 2, 29: 4, 30: 5 };
function drawDegen(id, frame, fx, fy, flip, scale = 1, alpha = 1) {
  if (id === HERO && game.superDoge && IMG['d' + FOX] && IMG['d' + FOX].naturalWidth) { id = FOX; if (FOX_FRAME[frame] !== undefined) frame = FOX_FRAME[frame]; }
  const im = IMG['d' + id];
  if (!im || !im.complete || !im.naturalWidth) return;
  const s = 96 * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(fx), Math.round(fy));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, frame * 96, 0, 96, 96, Math.round(-48 * scale), Math.round(-88 * scale), s, s);
  ctx.restore();
}

// ---------------------------------------------------------------- input
const keys = {}, pressed = {};
// ---- Anonymous play stats (hosted site only; silently off in the offline copy) ----
const Stats = (() => {
  const raw = window.__API_BASE__ || '';
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const api = !raw.startsWith('__PORT_') ? raw : (local && /[?&]stats=dev/.test(location.search) ? 'http://localhost:8000' : '');
  const sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const seen = {};
  function send(ev, d) { if (!api) return; try { fetch(api.replace(/\/$/, '') + '/api/e', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ev, sid, d: d || {} }), keepalive: true, credentials: 'same-origin' }).catch(() => {}); } catch (_) {} }
  function once(ev, d, key) { const k = ev + ':' + (key || ''); if (seen[k]) return; seen[k] = true; send(ev, d); }
  const dev = matchMedia('(pointer: coarse)').matches ? (/iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'phone') : 'desktop';
  // Where this visit came from: ?src= tag (first touch is remembered), hosting platform, and referring site
  const where = (() => { try {
    const tag = (new URLSearchParams(location.search).get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
    let first = ''; try { first = localStorage.getItem('dm_src') || ''; if (tag && !first) localStorage.setItem('dm_src', first = tag); } catch (_) {}
    const h = location.hostname;
    const plat = /itch\.(zone|io)$/.test(h) ? 'itch' : /gamejolt/.test(h) ? 'gamejolt' : /crazygames|1001juegos/.test(h) ? 'crazygames' : /pplx\.app$/.test(h) ? 'site' : local ? 'local' : h.slice(0, 24);
    let ref = ''; try { const r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; ref = r && r !== h ? r.slice(0, 24) : ''; } catch (_) {}
    const lg = ((navigator.language || '') + '').slice(0, 5).toLowerCase(); return { src: tag || 'none', first: first || tag || 'none', plat, ref: ref || 'direct', lang: lg || 'unknown', glang: (window.I18N && I18N.lang) || 'en', tz: (() => { try { return (Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown').slice(0, 40); } catch (_) { return 'unknown'; } })() };
  } catch (_) { return {}; } })();
  setTimeout(() => send('visit', Object.assign({ dev }, where)), 1500);
  return { send, once, api: api ? api.replace(/\/$/, '') : '', sid };
})();
// ---- Speedrun leaderboard (hosted site only): top 10 per board; boards = full-D/F and s0..s8-D/F (D = Doge, F = Fire Doge)
const Board = (() => {
  const api = Stats.api; let data = {}, token = null;
  const post = (path, body) => fetch(api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' }).then(r => r.json());
  function refresh() { if (!api) return; fetch(api + '/api/boards' + (fireSeen() ? '?f=1' : ''), { credentials: 'same-origin' }).then(r => r.json()).then(d => { if (d && typeof d === 'object' && !Array.isArray(d)) data = d; }).catch(() => {}); }
  function newRun() { token = null; if (!api) return; post('/api/run', { sid: Stats.sid }).then(d => { token = d && d.token || null; }).catch(() => {}); refresh(); }
  function list(b) { return b === 'me' || b === 'fire' ? [] : (data[b] || []); }
  function pb(b) { return data.me ? data.me[b] : undefined; }
  function qualifies(b, f) { if (!api || !token) return false; const l = list(b); return l.length < 100 || f < l[l.length - 1].frames; }
  function rankOf(b, f) { return list(b).filter(e => e.frames <= f).length + 1; } // projected place (top-10 cache)
  function submit(b, f, ini) { if (!api || !token) return Promise.resolve(null); return post('/api/score', { token, board: b, frames: f, ini, sid: Stats.sid, f: fireSeen() ? 1 : 0 }).then(d => { if (d && d.boards) data = d.boards; return d; }).catch(() => null); }
  setTimeout(refresh, 2500);
  return { get on() { return !!api; }, get fire() { return !!data.fire; }, list, pb, newRun, qualifies, rankOf, submit, refresh };
})();
function fmtTime(f) { const ms = Math.round(f * 1000 / 60), m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60; return m + ':' + String(sec).padStart(2, '0') + '.' + String(ms % 1000).padStart(3, '0'); } // leaderboard: m:ss.mmm
function fmtClock(f) { const sec = Math.floor(f / 60); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); } // in-game clock: m:ss
const boardKey = cat => cat + '-' + (game.run && game.run.ch || 'D'); // D = Doge run, F = Fire Doge run
// Fire Doge boards stay hidden until this device has unlocked him (so the leaderboard never spoils the secret)
function fireSeen() { return (typeof game !== 'undefined' && (game.superDoge || fireUnlocked())) || Board.fire; } // the server remembers who has unlocked him
function boardViews() { const v = BOARD_LIST.map(c => ({ c, ch: 'D' })); return fireSeen() ? v.concat(BOARD_LIST.map(c => ({ c, ch: 'F' }))) : v; }
const viewLabel = v => (fireSeen() ? (v.ch === 'F' ? 'FIRE DOGE - ' : 'DOGE - ') : '') + boardLabel(v.c);
const BOARD_LIST = ['full', 's0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
const boardLabel = c => c === 'full' ? 'WHOLE GAME' : (c === 's8' ? 'THE CITADEL' : BOSSES[+c.slice(1)].stage);
const kb = {}, touchK = {}, padK = {};
let lastLR = ''; // newest of left / right: it wins while both are held
function syncKey(k) { const on = !!(kb[k] || touchK[k] || padK[k]); if (on && !keys[k] && (k === 'left' || k === 'right')) lastLR = k; keys[k] = on; }
// Left stick, sideways: from rest, past 35% counts at once and 25%+ after 2 frames. A held direction lets go below 20%.
const stick = { dir: 0, n: 0, side: 0, was: 0, ago: 99, firm: 0, sus: false };
function stickDir(ax) {
  // A stick let go after a quick tap springs back past center for a moment. That bounce must not turn Doge around, so just after
  // one direction the other needs a firm push (80%+ at once, 60%+ for 2 frames) or to be held for 4 frames; from rest, light taps count.
  const side = ax < 0 ? -1 : 1, a = Math.abs(ax);
  if (stick.dir && (side !== stick.dir || a < 0.2)) { stick.was = stick.dir; stick.dir = 0; stick.ago = 0; }
  stick.ago++;
  if (a < 0.25 || side !== stick.side) { stick.n = 0; stick.firm = 0; stick.sus = false; }
  stick.side = side;
  if (a >= 0.25) { if (!stick.n && stick.was === -side && stick.ago <= 12) stick.sus = true; stick.n++; stick.firm = a >= 0.6 ? stick.firm + 1 : 0; }
  if (stick.sus ? a >= 0.8 || stick.firm >= 2 || stick.n >= 4 : a > 0.35 || stick.n >= 2) stick.dir = side;
  return stick.dir;
}
const keyDown = {}; // physical key or mouse button -> action it started, so letting go always releases the same action
function press(id, k) { keyDown[id] = k; if (!keys[k]) pressed[k] = true; kb[k] = true; syncKey(k); }
function release(id) { const k = keyDown[id]; delete keyDown[id]; if (!k) return false; kb[k] = Object.keys(keyDown).some(c => keyDown[c] === k); syncKey(k); return true; } // two keys for one action: it holds until both are up
const typing = e => !!(e.target && e.target.tagName === 'INPUT');
addEventListener('keydown', e => {
  if (typing(e)) return;
  if (ctlListening('kb')) { // CONTROLS screen: this key is the new one
    e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape') { game.ctl.listen = 0; return; }
    const t = Ctl.token(e); if (t && !/^(F\d+|Tab|Control|Alt|Meta|OS|ContextMenu)/.test(t)) ctlBind(t); return; }
  if (game.state === 'controls' && e.code === 'Escape') { e.preventDefault(); game.ctl.listen = 0; closeControls(); return; }
  const t = keyDown[e.code] ? null : Ctl.token(e), k = keyDown[e.code] || (t && Ctl.action('kb', t)); if (!k) return;
  e.preventDefault(); press(e.code, k);
  Audio.unlock(); Stats.once('input', { k: 'keyboard' }, 'kb');
});
addEventListener('keyup', e => { if (release(e.code)) e.preventDefault(); });
addEventListener('blur', () => { for (const c in keyDown) release(c); });
// Mouse: buttons work like keys while a stage is being played; on menus, clicks go to the menus
addEventListener('mousedown', e => {
  if (lastTouch) return; const id = 'Mouse' + e.button, t = e.target && e.target.closest ? e.target : document.body;
  if (t.closest('a, button, input, #touch, #reader, #howto, #fstip')) return;
  if (ctlListening('kb')) { e.preventDefault(); ctlBind(id); return; }
  if (game.state === 'controls') { if (t === cv && e.button === 0) ctlTap(e.clientX, e.clientY); return; }
  const k = Ctl.live() && Ctl.action('kb', id); if (!k) return;
  if (e.button) e.preventDefault(); press(id, k); Stats.once('input', { k: 'mouse' }, 'mouse');
});
addEventListener('mouseup', e => { if (release('Mouse' + e.button) && e.button) e.preventDefault(); });

// ---- Gamepad (Xbox / PlayStation, standard mapping) ----
// Standard layout: A = jump, B or X = shoot, Y = next weapon, LB/RB = prev/next weapon, Menu (Start) = start/pause, View = mute (players can change these: see Ctl)
// D-pad or left stick = move/climb/menus, always
const pad = { connected: false, name: '', toastT: 0, index: -1, ps: false };
// PlayStation controllers (DualSense / DualShock, Sony vendor 054c) use the same standard button layout; only the on-screen names change
const PS_RE = /dualsense|dualshock|playstation|054c/i;
// ---- Controls. Each action keeps a list of keys, mouse buttons or controller buttons; the first one is the one players see and change.
// Letters follow the printed key label, except on French AZERTY keyboards, where the position counts, so the WASD shape stays under the hand (it reads ZQSD).
// Menus always use the standard layout as well as the player's own, so nobody can lock themselves out.
const Ctl = (() => {
  const ACTS = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'wnext', 'wprev', 'start', 'mute'], PACTS = ACTS.slice(4);
  const DEF = {
    kb: { left: ['a', 'ArrowLeft'], right: ['d', 'ArrowRight'], up: ['w', 'ArrowUp'], down: ['s', 'ArrowDown'], jump: ['Space', 'z', 'k'], shoot: ['Mouse0', 'j', 'x', 'Mouse2', 'c'], wnext: ['e'], wprev: ['q'], start: ['Enter', 'p'], mute: ['m'] },
    pad: { jump: ['0'], shoot: ['1', '2'], wnext: ['5', '3'], wprev: ['4'], start: ['9'], mute: ['8'] } };
  const DIRS = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const copy = o => JSON.parse(JSON.stringify(o)), flip = m => { const r = {}; for (const a in m) for (const t of m[a]) r[t] = a; return r; };
  const acts = dev => dev === 'pad' ? PACTS : ACTS;
  let map = copy(DEF), inv = {}; const dinv = { kb: flip(DEF.kb), pad: flip(DEF.pad) };
  try { const s = JSON.parse(localStorage.getItem('dm_ctl3') || 'null');
    for (const dev of ['kb', 'pad']) { const seen = {}, m = s && s[dev]; if (m && acts(dev).every(a => Array.isArray(m[a]) && m[a].length && m[a].every(t => typeof t === 'string' && t.length < 24 && !seen[t] && (seen[t] = 1)))) { map[dev] = {}; acts(dev).forEach(a => (map[dev][a] = m[a].slice())); } } } catch (_) {}
  const sync = () => { inv = { kb: flip(map.kb), pad: flip(map.pad) }; }; sync();
  function changed() { sync(); try { localStorage.setItem('dm_ctl3', JSON.stringify(map)); } catch (_) {} ctlHints(); }
  const LIVE = { play: 1, ready: 1, bossintro: 1, bossdown: 1, dying: 1, keydrop: 1 };
  const live = () => typeof game !== 'undefined' && !!LIVE[game.state];
  function action(dev, t) {
    if (dev === 'pad' && DIRS[t]) return DIRS[t];
    const own = inv[dev][t]; if (live() || (own === 'start' && game.state === 'pause')) return own || null;
    return /^Mouse/.test(t) ? null : dinv[dev][t] || own || null; // clicks on menus are handled by the menus
  }
  function bind(dev, act, t) { // a key already in use swaps places with the one it replaces
    const m = map[dev], mine = m[act], other = acts(dev).find(a => a !== act && m[a].includes(t)), old = mine[0];
    if (old === t) return;
    if (other) { m[other][m[other].indexOf(t)] = old; mine[0] = t; }
    else m[act] = [t].concat(mine.filter((x, i) => i && x !== t));
    changed();
  }
  // French keyboards: guess from the device language, then trust the first telling key press
  let azerty = /^fr(?!-(ca|ch))/i.test(navigator.language || ''); const AZ = { q: 'a', w: 'z', a: 'q', z: 'w' };
  function setAz(v) { if (azerty !== v) { azerty = v; ctlHints(); } }
  try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(k => { if (k.get('KeyQ')) setAz(k.get('KeyQ') === 'a' && k.get('KeyW') === 'z'); }).catch(() => {}); } catch (_) {}
  function token(e) {
    const l = (e.key || '').toLowerCase(), c = e.code || '', pos = /^Key[A-Z]$/.test(c) ? c[3].toLowerCase() : '';
    if (e.ctrlKey || e.metaKey || e.altKey) return null; // leave browser shortcuts alone (Ctrl can't be a game key: Ctrl+W closes the tab)
    if (/^[a-z]$/.test(l)) { if ('qwa'.includes(pos) && pos) setAz(l === AZ[pos]); return azerty && l !== 'm' && pos ? pos : l; }
    return pos || c || null; // other alphabets (Cyrillic, Greek...) use the key's position
  }
  const NAMES = { Mouse0: 'LEFT CLICK', Mouse1: 'MIDDLE CLICK', Mouse2: 'RIGHT CLICK', Mouse3: 'MOUSE 4', Mouse4: 'MOUSE 5', ArrowLeft: 'LEFT ARROW', ArrowRight: 'RIGHT ARROW', ArrowUp: 'UP ARROW', ArrowDown: 'DOWN ARROW', Space: 'SPACE', Enter: 'ENTER', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT', Backspace: 'BACKSPACE', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', NumpadEnter: 'NUM ENTER', CapsLock: 'CAPS LOCK' };
  const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L STICK', 'R STICK'], PS = ['CROSS', 'CIRCLE', 'SQUARE', 'TRIANGLE', 'L1', 'R1', 'L2', 'R2', 'CREATE', 'OPTIONS', 'L3', 'R3'];
  function name(dev, t) { if (dev === 'pad') return (pad.ps ? PS : XB)[+t] || 'BUTTON ' + (+t + 1); if (/^[a-z]$/.test(t)) return ((azerty && AZ[t]) || t).toUpperCase(); return NAMES[t] || t.replace(/^(Digit)/, '').replace(/^Numpad/, 'NUM ').toUpperCase().slice(0, 12); }
  const short = (dev, t) => t === 'Mouse0' ? 'CLICK' : name(dev, t); // prompts and the key guide
  const label = (dev, a, n = 1) => map[dev][a].slice(0, n).map(t => short(dev, t)).join(' / ');
  function moveLabel() { const m = map.kb, d = ['up', 'left', 'down', 'right'], f = d.map(a => name('kb', m[a][0])), arrows = d.every(a => m[a].some(t => /^Arrow/.test(t)));
    if (f.every(x => x.length === 1)) return f.join('') + (arrows ? ' / ARROWS' : ''); return arrows ? 'ARROWS' : name('kb', m.left[0]) + ' / ' + name('kb', m.right[0]); }
  return { acts, action, bind, token, name, label, moveLabel, live, get map() { return map; }, reset(dev) { map[dev] = copy(DEF[dev]); changed(); }, isDefault: dev => JSON.stringify(map[dev]) === JSON.stringify(DEF[dev]) };
})();
const coarse = () => matchMedia('(pointer: coarse)').matches;
function ctlHints() { // key guide under the game
  const h = document.getElementById('kbhint'), p = document.getElementById('padhint'), row = a => a.map(([k, w]) => '<span><b>' + k.replace(/</g, '&lt;') + '</b> ' + w + '</span>').join(' ');
  const K = (a, n) => Ctl.label('kb', a, n), G = (a, n) => Ctl.label('pad', a, n).replace(' / ', '/');
  if (h) h.innerHTML = row([[Ctl.moveLabel(), 'move/climb'], [K('jump'), 'jump'], [K('shoot', 2), 'shoot'], [K('wprev') + ' / ' + K('wnext'), 'change weapon'], [K('start'), 'select/pause'], [K('mute'), 'mute']]);
  if (p) p.innerHTML = '<span><b>' + (pad.ps ? 'PLAYSTATION:' : 'XBOX:') + '</b></span> ' + row([[G('jump'), 'jump'], [G('shoot', 2), 'shoot'], [G('wprev') + '/' + G('wnext'), 'change weapon'], [G('start'), 'pause'], [G('mute'), 'mute']]);
}
// ---- CONTROLS screen (from the title menu or the pause screen)
const ACT_NAME = { left: 'MOVE LEFT', right: 'MOVE RIGHT', up: 'CLIMB UP', down: 'CLIMB DOWN', jump: 'JUMP', shoot: 'SHOOT', wnext: 'NEXT WEAPON', wprev: 'PREVIOUS WEAPON', start: 'PAUSE', mute: 'SOUND ON/OFF' };
const ctlOn = () => !coarse() || pad.connected; // phones without a controller keep their fixed touch buttons
function openControls(from) { game.ctl = { from, dev: pad.play || (coarse() && pad.connected) ? 'pad' : 'kb', sel: 0, listen: 0, hold: true }; setState('controls'); clearPressed(); Stats.once('controls', {}, 'open'); }
function closeControls() { const f = game.ctl.from; game.ctl = null; Audio.sfx('select'); setState(f === 'pause' ? 'pause' : 'titlemenu'); clearPressed(); }
const ctlRows = () => Ctl.acts(game.ctl.dev).concat('reset', 'back');
const ctlY = i => { const n = ctlRows().length; return 50 + i * (n > 9 ? 16 : 20) + (i >= n - 2 ? 4 : 0); };
function ctlListening(dev) { return typeof game !== 'undefined' && game.state === 'controls' && game.ctl && game.ctl.listen > 0 && game.ctl.dev === dev; }
function ctlBind(t) { const C = game.ctl; Ctl.bind(C.dev, ctlRows()[C.sel], t); C.listen = 0; C.hold = true; Audio.sfx('chime'); clearPressed(); Stats.once('controls', { set: C.dev }, 'set-' + C.dev); }
function ctlPick() { const C = game.ctl, r = ctlRows()[C.sel]; if (r === 'back') { closeControls(); return; } if (r === 'reset') { Ctl.reset(C.dev); Audio.sfx('chime'); return; } if (C.dev === 'pad' && !pad.connected) { Audio.sfx('tick'); return; } C.listen = 480; C.hold = true; Audio.sfx('select'); }
function ctlTap(cx, cy) { // mouse or finger on the screen itself
  const r = cv.getBoundingClientRect(), x = (cx - r.left) / r.width * W, y = (cy - r.top) / r.height * H, C = game.ctl; if (C.listen) { C.listen = 0; return; }
  if (y >= 24 && y < 44) { C.dev = C.dev === 'kb' ? 'pad' : 'kb'; C.sel = 0; Audio.sfx('tick'); return; }
  if (x < 50 || x > W - 50) return; const n = ctlRows().length; for (let i = 0; i < n; i++) if (y >= ctlY(i) - 5 && y < ctlY(i) + 11) { C.sel = i; ctlPick(); return; }
}
function updateControls() {
  const C = game.ctl; if (!C) { setState('title'); return; }
  if (C.listen) { if (--C.listen <= 0) C.listen = 0; return; }
  const n = ctlRows().length;
  if (pressed.up) { C.sel = (C.sel + n - 1) % n; Audio.sfx('tick'); } if (pressed.down) { C.sel = (C.sel + 1) % n; Audio.sfx('tick'); }
  if (pressed.left || pressed.right) { C.dev = C.dev === 'kb' ? 'pad' : 'kb'; C.sel = Math.min(C.sel, ctlRows().length - 1); Audio.sfx('tick'); }
  else if (game.stateT > 8 && (pressed.start || pressed.jump)) ctlPick(); else if (game.stateT > 8 && pressed.shoot) closeControls();
}
function renderControls() {
  starfield(); const C = game.ctl; if (!C) return; const isPad = C.dev === 'pad', rows = ctlRows();
  txt('CONTROLS', W / 2, 9, '#ffd23f', 12, 'center');
  txt('<', 96, 30, '#ffd23f', 8, 'center'); txt('>', W - 96, 30, '#ffd23f', 8, 'center');
  txt(isPad ? (pad.ps ? 'PS CONTROLLER' : 'XBOX CONTROLLER') : 'KEYBOARD AND MOUSE', W / 2, 30, '#f2eefc', 8, 'center');
  rows.forEach((r, i) => { const y = ctlY(i), on = i === C.sel; if (on) { ctx.fillStyle = '#3a2a66'; ctx.fillRect(56, y - 4, W - 112, 15); }
    if (r === 'reset' || r === 'back') { txt(r === 'reset' ? 'RESET TO DEFAULT' : 'BACK', W / 2, y, on ? '#ffd23f' : '#a89cc8', 8, 'center'); return; }
    txt(ACT_NAME[r], 66, y, on ? '#ffd23f' : '#f2eefc', 8);
    if (on && C.listen) { if (game.t % 30 < 22) txt(isPad ? 'PRESS A BUTTON' : 'PRESS A KEY OR CLICK', W - 66, y, '#7dff6a', window.I18N && I18N.lang !== 'en' ? 6 : 7, 'right'); }
    else { const l = Ctl.map[C.dev][r].slice(0, 2).map(t => Ctl.name(C.dev, t)); txt(l[0], W - 66 - 118, y, on ? '#ffd23f' : '#7dff6a', 7, 'right'); if (l[1]) txt(l[1], W - 66, y, '#a89cc8', 7, 'right'); } });
  txt(isPad ? (pad.connected ? 'MOVE AND CLIMB: D-PAD OR LEFT STICK' : 'CONNECT A CONTROLLER, THEN PRESS A BUTTON') : 'IF A KEY IS TAKEN, THE TWO SWAP PLACES', W / 2, H - 13, '#a89cc8', 6, 'center');
}
// ---- Password: copy and paste
const pwShown = () => typeof game !== 'undefined' && !!game.pwCode && (game.state === 'getweapon' || game.state === 'gameover');
let pwMsgT = 0, pwMsg = '';
function pwSay(m) { pwMsg = m; pwMsgT = 150; }
function pwManual(on, val) { const b = document.getElementById('pwbox'); if (!b) return; b.classList.toggle('show', !!on); if (on) { b.value = val || ''; b.readOnly = !!val; b.focus(); if (val) { b.select(); try { b.setSelectionRange(0, 9); } catch (_) {} } } else b.blur(); }
function copyPw() {
  if (!pwShown()) return; const code = game.pwCode; let ok = false;
  const done = () => { pwSay('COPIED!'); Audio.sfx('chime'); Stats.once('pwcopy', {}, code); };
  try { const t = document.createElement('textarea'); t.value = code; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.appendChild(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, 9); ok = document.execCommand('copy'); t.remove(); } catch (_) {}
  if (ok) { done(); return; }
  const fail = () => { if (pad.play) pwSay('CLICK HERE TO COPY'); else pwManual(true, code); }; // the site won't allow copying: show the code as text to select
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, fail); else fail();
}
function usePw(s) { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (game.state !== 'pwentry' || !c) return false;
  const ok = c.length === 6 && [...c].every(x => PW.AB.includes(x)); if (!ok) { game.pwErrT = 150; Audio.sfx('tick'); return false; }
  game.pwIn = c.split(''); game.pwPos = 5; pwManual(false); Stats.once('pwpaste', {}); pwSubmit(); return true; }
function pastePw() { if (game.state !== 'pwentry') return; const manual = () => pwManual(true, ''); if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(t => { if (t) usePw(t); else manual(); }, manual); else manual(); }
addEventListener('paste', e => { if (typeof game === 'undefined' || game.state !== 'pwentry') return; const t = e.clipboardData && e.clipboardData.getData('text'); if (t) { e.preventDefault(); usePw(t); } });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key || '').toLowerCase() === 'c' && pwShown() && !(e.target && e.target.id === 'pwbox')) { e.preventDefault(); copyPw(); } });
// ---- buttons drawn over the game: skip, copy, paste (tap, click, key or controller)
(() => {
  const on = (id, fn) => { const b = document.getElementById(id); if (!b) return; b.addEventListener('click', e => { e.preventDefault(); b.blur(); Audio.unlock(); fn(); }); };
  on('skip', () => { if (game.state === 'story' || (game.state === 'play' && game.training)) pressed.start = true; });
  on('pwbtn', () => { if (game.state === 'pwentry') pastePw(); else copyPw(); });
  const b = document.getElementById('pwbox'); if (b) b.addEventListener('input', () => { if (!b.readOnly && b.value.replace(/[^a-z0-9]/gi, '').length >= 6) usePw(b.value); });
})();
const uiWas = {};
function uiBtn(id, text, cls) { const k = text ? text + '|' + (cls || '') : ''; if (uiWas[id] === k) return; uiWas[id] = k; const b = document.getElementById(id); if (!b) return; if (text) b.textContent = text; b.className = text ? 'gbtn show ' + (cls || '') : 'gbtn'; }
function syncUi() {
  const st = game.state, key = a => pad.play ? ' (' + (st === 'play' ? Ctl.label('pad', a) : PB(a === 'start' ? 'START' : 'Y')) + ')' : coarse() ? '' : ' (' + (st === 'play' ? Ctl.label('kb', a) : a === 'start' ? 'ENTER' : 'E') + ')';
  uiBtn('skip', st === 'story' ? 'SKIP INTRO' + key('start') : st === 'play' && game.training ? 'SKIP TRAINING' + key('start') : '', st === 'story' ? 'top' : game.tip ? 'low' : '');
  if (pwMsgT > 0) pwMsgT--;
  const c = pwShown(), p = st === 'pwentry'; document.body.classList.toggle('pwv', c); uiBtn('pwbtn', c ? (pwMsgT > 0 ? pwMsg : 'COPY' + key('wnext')) : p ? 'PASTE' + (pad.play ? key('wnext') : '') : '', st === 'getweapon' ? 'w' : st === 'gameover' ? 'g' : 'p');
  if (!c && !p) { pwMsgT = 0; const b = document.getElementById('pwbox'); if (b && b.classList.contains('show')) pwManual(false); }
}
// ---- Passwords (Mega Man style): a 6-character code restores the beaten bosses (and their weapons) on any device.
// Each code mixes in a random salt, so the same progress gives a different-looking code every time, and a check value
// rejects mistyped or made-up codes (about 1 in 29,000 random codes passes). Lives, enemy counts and Fire Doge are not stored.
const PW = (() => {
  const AB = 'BCDFGHJKLMNPQRSTVWXZ23456789', L = AB.length, MOD = Math.pow(L, 6), A = 104729, B = 98765431, M = 29000;
  const mulmod = (a, b) => { const hi = Math.floor(b / 32768), lo = b % 32768; return ((a * hi % MOD) * 32768 + a * lo) % MOD; };
  const inv = (a, m) => { let [r0, r1, t0, t1] = [m, a % m, 0, 1]; while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; } return ((t0 % m) + m) % m; };
  const AI = inv(A, MOD);
  const chk = (b, s) => { let h = Math.imul(b + 1, 0x9E3779B1) ^ Math.imul(s + 7, 0x85EBCA77); h ^= h >>> 15; h = Math.imul(h, 0xC2B2AE3D); h ^= h >>> 13; return (h >>> 0) % M; };
  const mask = s => (Math.imul(s + 3, 0x2545F491) >>> 11) & 255;
  function encode(beaten) { let b = 0; beaten.forEach((v, i) => { if (v && i < 8) b |= 1 << i; }); const sl = Math.floor(Math.random() * 64);
    let x = (mulmod((chk(b, sl) * 64 + sl) * 256 + (b ^ mask(sl)), A) + B) % MOD, out = ''; for (let i = 0; i < 6; i++) { out = AB[x % L] + out; x = Math.floor(x / L); } return out; }
  function decode(str) { str = String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (str.length !== 6) return null; let x = 0;
    for (const ch of str) { const i = AB.indexOf(ch); if (i < 0) return null; x = x * L + i; }
    const n = mulmod((x - B + MOD) % MOD, AI), sl = Math.floor(n / 256) % 64, c = Math.floor(n / 16384), b = (n % 256) ^ mask(sl);
    return c < M && c === chk(b, sl) ? b : null; }
  return { AB, encode, decode };
})();
function pwRefresh() { game.pwCode = game.beaten.some(Boolean) ? PW.encode(game.beaten) : ''; }
function startFromPassword(b) {
  Audio.unlock(); game.menuResume = false; game.konamiClosed = true; game.konamiHit = false; resetProgress(true);
  for (let i = 0; i < 8; i++) if (b >> i & 1) { game.beaten[i] = true; game.weapons[BOSSES[i].weapon] = 28; }
  game.firstVisit = false; try { localStorage.setItem('dm_played', '1'); } catch (_) {}
  Stats.send('start', { konami: false, fire: !!game.superDoge, pw: 1 });
  game.srun = null; game.runStages = {}; game.runStagesCh = {}; game.runKills = {}; game.run = { on: true, frames: 0, done: false, ch: game.superDoge ? 'F' : 'D', pw: true }; Board.newRun(); // password games skip the whole-game board
  setState('select'); Audio.play(SONGS.select);
}
function comicUnlocked() { if (game.comicOk) return true; try { return localStorage.getItem('dm_comic') === '1'; } catch (_) { return false; } }
function tmItems() { return ['start', 'pw'].concat(ctlOn() ? 'ctl' : [], comicUnlocked() ? 'comic' : []); } // the comic joins the menu once the game has been beaten
function tmY(i, n) { return n > 3 ? 191 + i * 12 : n > 2 ? 195 + i * 12 : 206 + i * 14; }
function readerOpen() { const rd = document.getElementById('reader'); return !!(rd && rd.classList.contains('show')); }
function openTitleMenu() { game.tmSel = 0; setState('titlemenu'); }
function openPwEntry() { game.pwIn = (game.pwLast || 'BBBBBB').split(''); game.pwPos = 0; game.pwErrT = 0; setState('pwentry'); }
function pwSubmit() { const b = PW.decode(game.pwIn.join('')); game.pwLast = game.pwIn.join('');
  if (b == null) { game.pwErrT = 150; Audio.sfx('tick'); Stats.send('pwbad'); return; } Audio.sfx('chime'); startFromPassword(b); }
addEventListener('keydown', e => { if (game.state !== 'pwentry' || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; // keyboards can type the code directly
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (k.length === 1 && PW.AB.includes(k)) { game.pwIn[game.pwPos] = k; game.pwPos = Math.min(5, game.pwPos + 1); game.pwErrT = 0; Audio.sfx('tick'); }
  else if (k === 'Backspace') { game.pwPos = Math.max(0, game.pwPos - 1); Audio.sfx('tick'); }
  else if (k === 'Escape') { Audio.sfx('select'); setState('title'); }
  else if (k === 'Enter') { pwSubmit(); }
  else if (/^[A-Z0-9]$/.test(k)) Audio.sfx('tick'); // letters that passwords never use
  else return; e.preventDefault(); clearPressed(); game.pwKeyT = game.t; });
const PB = k => pad.ps ? ({ A: 'CROSS', B: 'CIRCLE', X: 'SQUARE', Y: 'TRIANGLE', START: 'OPTIONS', LB: 'L1' }[k] || k) : k;
function setPad(id) { pad.name = id || ''; const ps = PS_RE.test(pad.name); if (ps !== pad.ps || !setPad.done) { pad.ps = ps; setPad.done = true; ctlHints(); } }
ctlHints();
addEventListener('gamepadconnected', e => { pad.connected = true; setPad(e.gamepad.id); pad.index = e.gamepad.index; pad.toastT = 180; });
addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === pad.index) { pad.connected = false; padPlay(false); pad.index = -1; pad.toastT = 120; for (const k in padK) { padK[k] = false; syncKey(k); } } });
// On-screen buttons step aside once a controller is actually used (some phones report phantom gamepads), and come back on a screen tap or when it disconnects.
function padPlay(on) { if (!!pad.play === on) return; pad.play = on; if (on) releaseTouch(); document.body.classList.toggle('padplay', on); }
addEventListener('touchstart', () => padPlay(false), { capture: true, passive: true });
function pollPad() {
  let gps = [];
  try { gps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return; }
  let gp = null;
  for (const g of gps) if (g && g.connected) { if (!gp || g.index === pad.index) gp = g; }
  if (!gp) return;
  if (!pad.connected) { pad.connected = true; setPad(gp.id); pad.index = gp.index; pad.toastT = 180; }
  const now = {}, down = []; gp.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) down.push(i); });
  const C = game.ctl, mode = Ctl.live(), same = pad.mode === mode; pad.mode = mode;
  if (C && (C.listen || C.hold)) { // CONTROLS screen: wait for the last button to come up, then take the next one
    if (C.hold) { if (!down.length) C.hold = false; } else if (down.length) { const b = down.find(i => i < 12); if (C.dev === 'kb') C.listen = 0; else if (b !== undefined) { ctlBind(String(b)); } C.hold = true; }
    for (const k in padK) { padK[k] = false; syncKey(k); } if (down.length) padPlay(true); pad.gp = gp; return;
  }
  for (const i of down) { const k = Ctl.action('pad', String(i)); if (k) now[k] = true; }
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, DZ = 0.45;
  const sd = stickDir(ax); if (sd < 0) now.left = true; if (sd > 0) now.right = true;
  if (ay < -DZ - 0.1) now.up = true; if (ay > DZ + 0.1) now.down = true;
  const any = Object.keys(now).length > 0;
  for (const k of ['jump', 'shoot', 'wnext', 'wprev', 'start', 'mute', 'up', 'down', 'left', 'right']) {
    const v = !!now[k];
    if (v && !padK[k] && same) pressed[k] = true; // a button held while a menu opens or closes doesn't count as a new press
    padK[k] = v; syncKey(k);
  }
  if (any) { padPlay(true); lastTouch = false; Audio.unlock(); Stats.once('input', { k: 'controller' }, 'pad'); }
  pad.gp = gp;
}
function rumble(strong, weak, ms) {
  const gp = pad.gp; if (!gp || !gp.vibrationActuator) return;
  try { const r = gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
// ---- forgiving A/B action pad: any touch in the bottom-right zone presses the NEAREST button,
// a thumb resting between A and B presses both, sliding switches buttons, and drifting off never drops the press
(() => {
  const pad = document.getElementById('apad'); if (!pad) return;
  const btn = { jump: document.querySelector('.tbtn[data-k=jump]'), shoot: document.querySelector('.tbtn[data-k=shoot]') };
  const ptr = new Map();
  const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const pick = (x, y, prev) => {
    const [ax, ay] = center(btn.jump), [bx, by] = center(btn.shoot);
    const da = Math.hypot(x - ax, y - ay), db = Math.hypot(x - bx, y - by);
    if (prev && Math.min(da, db) > 110) return prev; // thumb drifted far away: keep holding what it was on
    if (Math.abs(da - db) < 22 && Math.max(da, db) < 90) return ['jump', 'shoot']; // between the two = both
    return [da < db ? 'jump' : 'shoot'];
  };
  const apply = () => {
    for (const k of ['jump', 'shoot']) {
      let on = false; for (const ks of ptr.values()) if (ks.includes(k)) on = true;
      if (on && !touchK[k] && !keys[k]) pressed[k] = true;
      if (on) Stats.once('input', { k: 'touch' }, 'touch');
      if (touchK[k] !== on) { touchK[k] = on; syncKey(k); }
      btn[k].classList.toggle('on', on);
    }
  };
  pad.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) ptr.set('t' + t.identifier, pick(t.clientX, t.clientY)); apply(); Audio.unlock(); }, { passive: false });
  document.addEventListener('touchmove', e => { let ch = false; for (const t of e.changedTouches) { const k = 't' + t.identifier; if (ptr.has(k)) { ptr.set(k, pick(t.clientX, t.clientY, ptr.get(k))); ch = true; } } if (ch) { e.preventDefault(); apply(); } }, { passive: false });
  const tEnd = e => { let ch = false; for (const t of e.changedTouches) if (ptr.delete('t' + t.identifier)) ch = true; if (ch) apply(); };
  document.addEventListener('touchend', tEnd); document.addEventListener('touchcancel', tEnd);
  pad.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (_) {} ptr.set(e.pointerId, pick(e.clientX, e.clientY)); apply(); Audio.unlock(); });
  pad.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || !ptr.has(e.pointerId)) return; e.preventDefault(); ptr.set(e.pointerId, pick(e.clientX, e.clientY, ptr.get(e.pointerId))); apply(); });
  const end = e => { if (e.pointerType !== 'touch' && ptr.delete(e.pointerId)) apply(); };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end);
  window.__releasePad = () => { ptr.clear(); apply(); };
})();
document.querySelectorAll('.tbtn:not(.ab)').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); if (!keys[k]) pressed[k] = true; touchK[k] = true; syncKey(k); b.classList.add('on'); Audio.unlock(); };
  const off = e => { e.preventDefault(); touchK[k] = false; syncKey(k); b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') off(e); });
});
// ---- floating on-screen joystick (mobile): knob follows the thumb, 8-way with a centre dead zone
(() => {
  const joy = document.getElementById('joy'), knob = document.getElementById('joyknob'); if (!joy) return;
  const R = 52, DEAD = 0.32; let id = null, menuDir = null;
  const setDir = (dx, dy) => {
    const m = Math.hypot(dx, dy) / R, a = Math.atan2(dy, dx);
    const want = { left: false, right: false, up: false, down: false };
    const menu = typeof game !== 'undefined' && !['play', 'ready', 'dying'].includes(game.state);
    if (menu) { // menus (boss select, pause, title...): 4-way only, clear dominant axis, one move per push
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (m >= 0.5) {
        let dir = null;
        if (ax > ay * 1.3) dir = dx > 0 ? 'right' : 'left'; else if (ay > ax * 1.3) dir = dy > 0 ? 'down' : 'up';
        if (!dir) dir = menuDir || (ax >= ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); // ambiguous angle: keep what was chosen
        menuDir = dir;
      } else if (m < 0.3) menuDir = null; // must return toward centre before the next move
      if (menuDir) want[menuDir] = true;
    } else if (m > DEAD) {
      const oct = Math.round(a / (Math.PI / 4)); // -4..4, 0 = right, 2 = down
      const o = ((oct % 8) + 8) % 8;
      if (o === 7 || o === 0 || o === 1) want.right = true;
      if (o === 3 || o === 4 || o === 5) want.left = true;
      if (o === 1 || o === 2 || o === 3) want.down = true;
      if (o === 5 || o === 6 || o === 7) want.up = true;
    }
    for (const k in want) { if (want[k]) tapMoved = true; if (want[k] && !touchK[k] && !keys[k]) pressed[k] = true; touchK[k] = want[k]; syncKey(k); }
  };
  // floating stick: the base appears wherever the left thumb lands in #jzone and trails the thumb if it drifts too far
  let zone = document.getElementById('jzone'); let cx = 0, cy = 0;
  if (!zone) { zone = document.createElement('div'); zone.id = 'jzone'; zone.style.cssText = 'position:absolute;pointer-events:auto;left:0;top:64px;bottom:0;width:46vw;touch-action:none;z-index:1'; joy.parentNode.insertBefore(zone, joy); } // stale cached page: build the touch zone ourselves
  joy.style.pointerEvents = 'none';
  const place = (x, y) => { cx = x; cy = y; joy.classList.add('float'); joy.style.left = (x - 75) + 'px'; joy.style.top = (y - 75) + 'px'; };
  const move = e => {
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy), FOL = R * 1.6;
    if (d > FOL) { const k = (d - FOL) / d; place(cx + dx * k, cy + dy * k); dx = e.clientX - cx; dy = e.clientY - cy; }
    const d2 = Math.hypot(dx, dy); if (d2 > R) { dx *= R / d2; dy *= R / d2; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; setDir(dx, dy);
  };
  let tapStart = false, tapMoved = false;
  const begin = e => { place(e.clientX, e.clientY); joy.classList.add('on'); Audio.unlock(); tapStart = typeof game !== 'undefined' && (game.state === 'title' || game.state === 'story'); tapMoved = false; move(e); };
  const release = () => { if (tapStart && !tapMoved && typeof game !== 'undefined') { if (game.state === 'title') pressed.start = true; else if (game.state === 'story') pressed.jump = true; } tapStart = false; id = null; tid = null; joy.classList.remove('on', 'float'); joy.style.left = ''; joy.style.top = ''; knob.style.transform = ''; setDir(0, 0); };
  let tid = null; // active touch identifier (phones use touch events; they are not cancelled mid-hold like pointers can be)
  const findT = list => { for (const t of list) if (t.identifier === tid) return t; return null; };
  zone.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; if (typeof charPickAt === 'function') { const pk = charPickAt(t.clientX, t.clientY); if (pk) { game.charTap = pk; return; } } /* stage select: the DOGE / FIRE DOGE pictures sit over the joystick zone */ if (tid !== null) { if (findT(e.touches)) return; release(); } tid = t.identifier; begin(t); }, { passive: false });
  document.addEventListener('touchmove', e => { if (tid === null) return; const t = findT(e.changedTouches); if (t) { e.preventDefault(); move(t); } }, { passive: false });
  const tEnd = e => { if (tid !== null && findT(e.changedTouches)) release(); };
  document.addEventListener('touchend', tEnd); document.addEventListener('touchcancel', tEnd);
  zone.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; e.preventDefault(); id = e.pointerId; zone.setPointerCapture(id); begin(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && e.pointerId === id) { e.preventDefault(); move(e); } });
  const end = e => { if (e.pointerType !== 'touch' && e.pointerId === id) release(); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
  window.__releaseJoy = release;
})();
cv.addEventListener('pointerdown', e => { Audio.unlock(); if (game.state === 'controls') { if (e.pointerType === 'touch') ctlTap(e.clientX, e.clientY); return; } { const pk = charPickAt(e.clientX, e.clientY); if (pk) game.charTap = pk; } if (game.state === 'titlemenu') { if (readerOpen()) return; const r = cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * H, n = tmItems().length, g = n > 2 ? 12 : 14, i = Math.floor((y - tmY(0, n) + g / 2 + 2) / g); if (i >= 0 && i < n) { game.tmSel = i; pressed.jump = true; } } else if (game.state === 'title') pressed.start = true; else if (game.state === 'story') pressed.jump = true; });
const muteBtn = document.getElementById('mute');
muteBtn.addEventListener('click', () => { const wasBlocked = Audio.suspended; Audio.unlock(); if (!(wasBlocked && !Audio.muted)) Audio.toggle(); });
// Browsers only allow sound after a real click/tap/key on the page (controller buttons don't count),
// so unlock on the first gesture anywhere in the document.
for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click']) addEventListener(ev, () => Audio.unlock(), { capture: true, passive: true });
// Remember whether the last input was a finger tap: only a tap skips the title screen (one-tap start on phones).
// A controller or keyboard press stops on the title so the Konami code can still be entered.
let lastTouch = false;
addEventListener('touchstart', () => { lastTouch = true; }, { capture: true, passive: true });
addEventListener('pointerdown', e => { lastTouch = e.pointerType === 'touch'; }, { capture: true, passive: true });
addEventListener('keydown', () => { lastTouch = false; }, { capture: true, passive: true });
// Block pinch / two-thumb / double-tap zoom on phones (iOS Safari ignores user-scalable=no)
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1) || e.target.closest('#touch, canvas')) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const now = Date.now(); if (now - lastTouchEnd < 400 && !e.target.closest('a, button, input')) e.preventDefault(); lastTouchEnd = now; }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
addEventListener('focus', () => Audio.unlock());
// iOS only lets sound start on a finger LIFT or tap (touchend/click), never on touchstart - our controls react on touchstart,
// so listen for the lift everywhere.
['touchend', 'click', 'pointerup', 'keydown'].forEach(ev => addEventListener(ev, () => {
  if (Audio.suspended && !Audio.muted) Audio.unlock();
}, { capture: true, passive: true }));

// ---------------------------------------------------------------- audio (procedural chiptune)
const Audio = (() => {
  let ac = null, master = null, bus = null, mg = 1, muted = false, song = null, nextT = 0, step = 0, timer = null;
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function freq(n, tr = 0) {
    const m = /^([A-G][#b]?)(\d)$/.exec(n); if (!m) return 0;
    const midi = NOTE[m[1]] + (parseInt(m[2]) + 1) * 12 + tr;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  let noiseBuf = null;
  // iOS: a 1-sample silent buffer started inside a real gesture (tap/touchend) is what actually wakes Web Audio
  function kick() { try { const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch (e) {} }
  function unlock() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: play like a game, not like a ringtone
    if (ac) { if (ac.state !== 'running') { kick(); ac.resume().catch(() => {}); } return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
      bus = ac.createGain(); bus.gain.value = 1; bus.connect(master); // music bus (kick side-chain pump)
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      kick(); if (ac.state !== 'running') ac.resume().catch(() => {});
      if (pending) { const p = pending; pending = null; play(p); }
    } catch (e) { ac = null; }
  }
  let pending = null;
  const waves = {};
  function pulseWave(duty) {
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ac.createPeriodicWave(re, im);
  }
  function tone(type, f, t, dur, vol, slide) {
    if (!ac || !f) return; vol *= mg; // mg: per-song music gain (1 for sound effects)
    const o = ac.createOscillator(), g = ac.createGain();
    if (type === 'pulse25' || type === 'pulse12') { if (!waves[type]) waves[type] = pulseWave(type === 'pulse25' ? 0.25 : 0.125); o.setPeriodicWave(waves[type]); }
    else o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function toneX(type, f, t, dur, vol, o2 = {}) { // music voice: optional detune (cents), low-pass, routed to the music bus
    if (!ac || !f) return; vol *= mg;
    const o = ac.createOscillator(), g = ac.createGain();
    if (type === 'pulse25' || type === 'pulse12') { if (!waves[type]) waves[type] = pulseWave(type === 'pulse25' ? 0.25 : 0.125); o.setPeriodicWave(waves[type]); } else o.type = type;
    o.frequency.setValueAtTime(f, t); if (o2.detune) o.detune.setValueAtTime(o2.detune, t);
    g.gain.setValueAtTime(0.0008, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let src = o;
    if (o2.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o2.lp, t); if (o2.lpEnd) fl.frequency.exponentialRampToValueAtTime(o2.lpEnd, t + dur); fl.Q.value = o2.q || 1; o.connect(fl); src = fl; }
    if (o2.vib && dur > 0.16) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.09); lg.gain.linearRampToValueAtTime(o2.vib, t + Math.min(0.3, dur * 0.6)); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + 0.02); } // delayed NES-style vibrato
    src.connect(g); g.connect(bus || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function supersaw(f, t, dur, vol, lp) { [-14, -5, 5, 14].forEach(c => toneX('sawtooth', f, t, dur, vol, { detune: c, lp })); }
  function sweep(t, dur, vol) { // riser: noise through a rising band-pass
    if (!ac) return; vol *= mg;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); g.gain.linearRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || master); s.start(t); s.stop(t + dur + 0.02);
  }
  function pumpAt(t, sp, depth = 0.35) { if (!bus) return; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(depth, t); bus.gain.linearRampToValueAtTime(1, t + sp * 3); }
  function noise(t, dur, vol, hp) {
    if (!ac) return; vol *= mg;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  function parse(str) { return str.replace(/\|/g, ' ').trim().split(/\s+/); }
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], sus: [0, 5, 7] };
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function chordInfo(c) { const m = /^([A-G][#b]?)(maj7|m7|7|m|dim|aug|sus)?$/.exec(c) || ['', 'C', '']; return { root: m[1], semis: QUAL[m[2] || ''] }; }
  function noteAt(root, semi, oct) { const v = NOTE[root] + semi; return NAMES[((v % 12) + 12) % 12] + (oct + Math.floor(v / 12)); }
  function build(def) {
    const lead = parse(def.lead), steps = lead.length;
    const chords = def.chords.map(chordInfo);
    const style = def.bass || 'pump';
    const bass = [], arp = [], stab = [];
    for (let i = 0; i < steps; i++) {
      const ch = chords[Math.floor(i / 16) % chords.length], r = ch.root, j = i % 16;
      let b = '-';
      switch (style) {
        case 'pump': if (i % 2 === 0) b = (i % 4 === 0 ? r + '2' : r + '3'); break;
        case 'pump16': b = (i % 2 === 0 ? r + '2' : r + '3'); break;
        case 'chug': b = (j % 4 === 3) ? noteAt(r, 7, 2) : r + '2'; break;
        case 'off': if (i % 4 === 2) b = r + '3'; else if (i % 8 === 0) b = r + '2'; break;
        case 'walk': if (i % 2 === 0) b = noteAt(r, [0, 7, 12, 10, 0, 7, 9, 7][(j / 2) | 0], 2); break;
        case 'drone': if (j === 0) b = r + '2'; else if (j === 8) b = noteAt(r, 7, 2); break;
        case 'gallop': if (j % 4 === 0) b = r + '2'; else if (j % 4 === 2 || j % 4 === 3) b = r + '3'; break;
        case 'march': if (j % 4 === 0) b = (j % 8 === 0 ? r + '2' : noteAt(r, 7, 2)); break;
        case 'rave': if (j % 4 !== 0) b = (j % 4 === 2 ? r + '3' : r + '2'); break; // rolling off-beat trance bass
      }
      if (def.bassPat) { const c = def.bassPat[i % def.bassPat.length]; b = c === 'r' ? r + '2' : c === 'R' ? r + '3' : c === '5' ? noteAt(r, 7, 2) : '-'; } // 90s house bass patterns
      const bar = Math.floor(i / 16);
      if (def.bassMask && def.bassMask[bar % def.bassMask.length] === '0') b = '-';
      bass[i] = b;
      if (def.stab) stab[i] = ((def.stabPat ? def.stabPat[j] === 'x' : j % 4 === 2) && !(def.stabMask && def.stabMask[bar % def.stabMask.length] === '0')) ? ch.semis.map(sm => noteAt(r, sm, def.stabOct || 4)) : null;
      if (def.arp) { const order = def.arpOrder || [0, 1, 2, 1]; const k = order[i % order.length]; arp[i] = (i % (def.arpRate || 1) === 0) ? noteAt(r, ch.semis[k] + (k === 3 ? 12 : 0), def.arpOct || 4) : '-'; }
    }
    return { bpm: def.bpm, lead, bass, arp: def.arp ? arp : null, steps, drums: def.drums || 'k.h.s.h.k.h.s.hh', loop: def.loop !== false, ls: (def.loopBar || 0) * 16, leadLp: def.leadLp || 0, vib: def.vib || 0, noOct: !!def.noOct, stabLp: def.stabLp || 0, tr: def.tr || 0,
      duty: def.duty || 'square', leadVol: def.leadVol || 0.075, leadBoost: def.leadBoost || null, gain: def.gain || 1, organ: !!def.organ, organ5: def.organ5 !== false, snMul: def.snMul || 1, crMul: def.crMul || 1, supersaw: !!def.supersaw, chip: !!def.chip, echo: !!def.echo, stab: def.stab ? stab : null, stabVol: def.stabVol || 0.012, pump: !!def.pump, bassLp: def.bassLp || 0, arpType: def.arpType || 'pulse12', arpMask: def.arpMask || null, bassType: def.bassType || 'triangle', bassLen: def.bassLen || 1.6, arpVol: def.arpVol || 0.03 };
  }
  function schedule() { mg = (song && song.gain) || 1; try { scheduleMusic(); } finally { mg = 1; } }
  function scheduleMusic() {
    if (!ac || !song) return;
    const sp = 60 / song.bpm / 4;
    while (nextT < ac.currentTime + 0.12) {
      const i = step < song.steps ? step : song.ls + (step - song.ls) % (song.steps - song.ls);
      if (!song.loop && step >= song.steps) { song = null; return; }
      if (!muted) {
        const n = song.lead[i];
        if (n !== '.' && n !== '-') {
          const lv = song.leadVol * ((song.leadBoost && song.leadBoost[Math.floor(i / 16)]) || 1); // per-bar lead level (lowered climb bars)
          let len = 1; while (song.lead[(i + len) % song.steps] === '.' && len < 16 && i + len < song.steps) len++;
          if (song.supersaw) { supersaw(freq(n, song.tr), nextT, sp * len * 0.95, lv, 5200); toneX('square', freq(n, song.tr - 12), nextT, sp * len * 0.9, lv * 0.5, { lp: 1800 }); }
          else if (song.leadLp || song.vib) toneX(song.duty, freq(n, song.tr), nextT, sp * len * 0.95, lv, { lp: song.leadLp || 0, vib: song.vib || 0 });
          else tone(song.duty, freq(n, song.tr), nextT, sp * len * 0.95, lv);
          if (song.echo) tone('pulse12', freq(n, song.tr), nextT + sp * 1.5, sp * Math.max(1, len - 1) * 0.9, lv * 0.35);
          if (song.supersaw || song.chip) {}
          else if (song.organ) { tone('sawtooth', freq(n, song.tr - 12), nextT, sp * len * 0.95, lv * 0.55); if (song.organ5) tone('square', freq(n, song.tr + 7), nextT, sp * len * 0.9, lv * 0.18); } // organ5: false drops the high fifth layer
          else if (!song.noOct) tone('square', freq(n, song.tr + 12) * 1.003, nextT, sp * len * 0.5, 0.012);
        }
        const b = song.bass[i]; if (b && b !== '-') { if (song.bassLp) toneX(song.bassType, freq(b, song.tr), nextT, sp * song.bassLen, 0.13, { lp: song.bassLp, lpEnd: song.bassLp * 0.35, q: 6 }); else tone(song.bassType, freq(b, song.tr), nextT, sp * song.bassLen, song.bassType === 'triangle' ? 0.22 : 0.07); }
        const barI = Math.floor(i / 16);
        if (song.arp && !(song.arpMask && song.arpMask[barI % song.arpMask.length] === '0')) { const a = song.arp[i]; if (a && a !== '-') { if (song.arpType === 'pluck') toneX('sawtooth', freq(a, song.tr), nextT, sp * 0.9, song.arpVol, { lp: 3800, lpEnd: 600, q: 4 }); else tone(song.arpType, freq(a, song.tr), nextT, sp * 0.8, song.arpVol); } }
        if (song.stab && song.chip) { const st = song.stab[i]; if (st) { const q = 1 / 50; for (let k = 0; k * q < sp * 1.2; k++) { const sv = song.stabVol * (1 - k * q / (sp * 1.6)); if (song.stabLp) toneX('pulse25', freq(st[k % st.length], song.tr + 12), nextT + k * q, q * 0.95, sv, { lp: song.stabLp }); else tone('pulse25', freq(st[k % st.length], song.tr + 12), nextT + k * q, q * 0.95, sv); } } }
        else if (song.stab) { const st = song.stab[i]; if (st) st.forEach(nn => { toneX('sawtooth', freq(nn, song.tr), nextT, sp * 1.3, song.stabVol, { detune: -9, lp: 3200, lpEnd: 900 }); toneX('sawtooth', freq(nn, song.tr), nextT, sp * 1.3, song.stabVol, { detune: 9, lp: 3200, lpEnd: 900 }); }); }
        const d = song.drums[i % song.drums.length];
        if (d === 'k' || d === 'x' || d === 'C') { tone(song.chip ? 'triangle' : 'sine', song.chip ? 180 : 150, nextT, 0.12, song.chip ? 0.5 : 0.35, 40); if (song.pump) pumpAt(nextT, sp, song.chip ? 0.6 : 0.35); }
        if (d === 'x') { noise(nextT, 0.03, 0.12, 1200); noise(nextT + 0.012, 0.03, 0.12, 1200); noise(nextT + 0.024, 0.14, 0.14, 1100); } // clap
        if (d === 'C') noise(nextT, 0.9, 0.07 * song.crMul, 4000); // crMul / snMul: per-song cymbal and snare level
        if (d === 'R') { if (song.chip) { for (let k = 0; k < 32; k++) noise(nextT + k * sp, sp * 0.8, 0.02 + k * 0.0025, 400 * Math.pow(1.11, k)); } else sweep(nextT, sp * 32, 0.09); noise(nextT, 0.1, 0.12, 1500); }
        if (d === 'K') { tone('sine', 110, nextT, 0.3, 0.45, 30); noise(nextT, 0.15, 0.08, 100); }
        if (d === 's') noise(nextT, 0.1, 0.16 * song.snMul, 1500);
        if (d === 'S') { noise(nextT, 0.25, 0.2 * song.snMul, 800); tone('triangle', 180, nextT, 0.12, 0.1 * song.snMul, 90); }
        if (d === 'h') noise(nextT, 0.03, 0.05, 7000);
        if (d === 'o') noise(nextT, 0.12, 0.05, 6000);
        if (d === 't') tone('sine', 240, nextT, 0.14, 0.28, 110);
        if (d === 'T') tone('sine', 150, nextT, 0.18, 0.3, 70);
        if (d === 'c') { noise(nextT, 0.6, 0.07, 4000); }
      }
      nextT += sp; step++;
    }
  }
  function play(def) {
    if (!ac) { pending = def; return; }
    song = build(def); step = 0; nextT = ac.currentTime + 0.05;
    if (!timer) timer = setInterval(schedule, 25);
  }
  function stop() { song = null; pending = null; }
  function sfx(name) {
    if (!ac || muted) return; const t = ac.currentTime;
    switch (name) {
      case 'shoot': tone('square', 880, t, 0.06, 0.06, 1400); break;
      case 'jump': break;
      case 'land': noise(t, 0.04, 0.05, 400); break;
      case 'hit': tone('square', 300, t, 0.08, 0.08, 120); noise(t, 0.06, 0.08, 2000); break;
      case 'hurt': tone('square', 600, t, 0.25, 0.09, 90); break;
      case 'boom': noise(t, 0.4, 0.22, 200); tone('sawtooth', 120, t, 0.35, 0.08, 30); break;
      case 'thunder': { // NES-style rolling thunder: slowed noise (crunchy, stepped) + a wobbling square growl, swelling for ~1s
        const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.playbackRate.value = 0.16;
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(1100, t + 1.0);
        const g = ac.createGain(); g.gain.setValueAtTime(0.02, t); g.gain.linearRampToValueAtTime(0.5, t + 0.95); g.gain.exponentialRampToValueAtTime(0.0008, t + 2.0);
        n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 2.05);
        const o = ac.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(82, t); o.frequency.linearRampToValueAtTime(58, t + 1.3);
        const lfo = ac.createOscillator(); lfo.frequency.value = 7; const lg = ac.createGain(); lg.gain.value = 9; lfo.connect(lg); lg.connect(o.frequency);
        const of = ac.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 700;
        const og = ac.createGain(); og.gain.setValueAtTime(0.005, t); og.gain.linearRampToValueAtTime(0.13, t + 0.9); og.gain.exponentialRampToValueAtTime(0.0008, t + 1.8);
        o.connect(of); of.connect(og); og.connect(master); o.start(t); lfo.start(t); o.stop(t + 1.85); lfo.stop(t + 1.85); break; }
      case 'crack': noise(t, 0.16, 0.22, 1800); noise(t + 0.04, 0.6, 0.2, 90); tone('square', 70, t + 0.03, 0.3, 0.05, 40); break;
      case 'chime': [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => { tone('triangle', f, t + k * 0.09, 0.32, 0.22); tone('square', f, t + k * 0.09, 0.12, 0.03); }); break;
      case 'pickup': [0, 1, 2].forEach(k => tone('square', 660 * (1 + k * 0.25), t + k * 0.05, 0.05, 0.06)); break;
      case 'tick': tone('square', 1200, t, 0.025, 0.04); break;
      case 'select': tone('square', 990, t, 0.05, 0.06); tone('square', 1320, t + 0.05, 0.06, 0.06); break;
      case 'door': noise(t, 0.5, 0.06, 300); break;
      case 'beam': tone('square', 200, t, 0.25, 0.06, 1600); break;
      case 'boss_m': tone('square', 220, t, 0.18, 0.1, 60); for (let k = 0; k < 12; k++) { const d = t + 0.23 + k * 0.1 - k * k * 0.0013; noise(d, 0.22, 0.1 + k * 0.006, 120 + (k % 3) * 160); tone('triangle', 150 - (k % 4) * 18, d, 0.16, 0.2, 45); } // chain, then the big one
        for (let k = 0; k < 4; k++) noise(t + 1.46 + k * 0.28, 0.5, 0.34 - k * 0.07, 40 + k * 30); tone('triangle', 130, t + 1.46, 1.3, 0.5, 24); tone('square', 80, t + 1.46, 0.8, 0.12, 25); break;
      case 'boss_o': tone('sawtooth', 55, t, 1.3, 0.09, 330); tone('triangle', 82, t + 0.1, 1.2, 0.2, 494); for (let k = 0; k < 11; k++) tone('square', 196 + k * 26, t + 0.2 + k * 0.09, 0.06, 0.05); tone('triangle', 440, t + 1.18, 0.16, 0.14, 60); // charge, silence, release
        for (let k = 0; k < 4; k++) noise(t + 1.6 + k * 0.26, 0.5, 0.32 - k * 0.07, 60 + k * 80); tone('triangle', 165, t + 1.6, 1.3, 0.5, 26); [392, 494, 587, 494, 392, 330].forEach((f, k) => tone('triangle', f, t + 2.0 + k * 0.12, 0.2, 0.09)); break;
      case 'boss_p': tone('triangle', 520, t + 0.08, 0.46, 0.16, 110); for (let k = 0; k < 3; k++) noise(t + 0.565 + k * 0.2, 0.45, 0.36 - k * 0.11, 40 + k * 60); tone('triangle', 120, t + 0.565, 0.8, 0.55, 26); tone('square', 70, t + 0.565, 0.4, 0.14, 24); // whistle, slam
        tone('triangle', 130, t + 1.4, 0.35, 0.14, 330); noise(t + 2.2, 0.35, 0.2, 300); tone('square', 392, t + 2.2, 0.2, 0.07, 98); break;
      case 'defeat': tone('square', 294, t, 0.3, 0.07, 110); [262, 294, 330, 392, 440, 523, 587, 659, 523].forEach((f, k) => { tone('triangle', f, t + 0.43 + k * 0.15, 0.09, 0.2 - k * 0.012); noise(t + 0.43 + k * 0.15, 0.03, 0.04, 500); }); break; // soft footsteps climbing away
      case 'laser': tone('sawtooth', 1500, t, 0.12, 0.05, 300); break;
      case 'bossfire': tone('square', 420, t, 0.1, 0.06, 200); break;
    }
  }
  function toggle() { muted = !muted; muteBtn.textContent = 'SOUND: ' + (muted ? 'OFF' : 'ON'); if (master) master.gain.value = muted ? 0 : 0.55; }
  return { unlock, play, stop, sfx, toggle, get muted() { return muted; }, get suspended() { return !ac || ac.state !== 'running'; } };
})();

const SONGS = {
  title: { bpm: 160, chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'], duty: 'pulse25', leadVol: 0.075, bass: 'pump', arp: true, arpOrder: [0, 1, 2, 1], arpRate: 2, arpOct: 4, arpVol: 0.018, drums: 'k.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hsSSSSk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsK.S.K.S.SSSSSSSc', lead:
    'G4 . C5 . E5 . G5 . . . E5 . G5 . C6 . | B5 . . . A5 . E5 . A5 . . . G5 . E5 . | F5 . . . A5 . C6 . A5 . F5 . C5 . F5 . | G5 . . . . . . . D5 . G5 . B5 . D6 . | E6 . . . D6 . C6 . G5 . . . E5 . G5 . | A5 . . . C6 . B5 . A5 . E5 . C5 . E5 . | F5 . . . A5 . G5 . F5 . . . E5 . D5 . | G5 . . . . . . . B4 . D5 . G5 . B5 .' },
  select: { bpm: 150, chords: ['C', 'G', 'A', 'F'], drums: 'k.h.s.h.k.k.s.h.', lead:
    'C5 - E5 - G5 - E5 - C6 . B5 . G5 . - - | B4 - D5 - G5 - D5 - B5 . A5 . G5 . - - | A4 - C5 - E5 - C5 - A5 . G5 . E5 . - - | F4 - A4 - C5 - F5 - E5 . D5 . C5 . D5 .' },
  // ---- 9 unique stage themes (30-35s loops; loopBar = one-time intro bars) ----
  // Ape Jungle
  ape: {"bpm": 124, "duty": "pulse25", "organ": true, "leadVol": 0.1, "leadLp": 2000, "pump": true, "bass": "pump", "bassPat": "..r...r...r...r.", "bassType": "triangle", "bassLen": 1.2, "drums": "k.thx.tok.thx.Tok.thx.tok.thxTTo", "chords": ["Fm", "Fm", "Db", "Eb", "Fm", "Fm", "Db", "C"], lead:
    "F3 . . F3 . . Ab3 . C4 . . Ab3 . F3 Eb3 . | F3 . . F3 . . Ab3 . Bb3 . . C4 . . Eb4 . | Db3 . . Db3 . . F3 . Ab3 . . F3 . Db3 C3 . | Eb3 . . Eb3 . . G3 . Bb3 . . G3 . Eb3 . . | F3 . . F3 . . Ab3 . C4 . . Ab3 . F3 Eb3 . | F3 . . F3 . . Ab3 . Bb3 . . C4 . . Eb4 . | Db3 . . Db3 . . F3 . Ab3 . . F3 . Db3 C3 . | C3 . . C3 . . E3 . G3 . . Bb3 . C4 . ." },
  // Aurora Station: 8-bit electro-pop (Calvin Harris-inspired): plucky offbeat hook, offbeat stabs, vi-IV-I-V, snare-roll build
  alien: {"gain": 1.24, "bpm": 128, "chip": true, "duty": "pulse25", "leadVol": 0.08, "leadLp": 2600, "noOct": true, "pump": true, "stab": true, "stabPat": "..x...x...x...x.", "stabOct": 3, "stabVol": 0.035, "stabLp": 2600, "stabMask": "11111100", "bass": "pump", "bassPat": "r.R...R...R...R.", "bassType": "triangle", "bassLen": 0.9, "bassMask": "11111110", "drums": "ChohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohR.s.s.s.s.s.s.s.ssssssssSSSSSSSS", "chords": ["Am", "F", "C", "G", "Am", "F", "C", "G"], lead:
    "E5 - E5 - C5 - E5 - - - D5 - C5 - A4 - | C5 - C5 - A4 - C5 - - - D5 - E5 - - - | E5 - E5 - G5 - E5 - - - D5 - C5 - G4 - | B4 - B4 - D5 - B4 - - - C5 - D5 - - - | E5 - E5 - C5 - E5 - - - D5 - C5 - A4 - | C5 - C5 - A4 - C5 - - - E5 - F5 - E5 - | E5 . . . . . . . G5 . . . . . . . | D5 - D5 - D5 - D5 - D5 D5 D5 D5 D5 D5 D5 D5" },
  // Sushi City spy theme
  // Sushi City: 8-bit cyberpunk / darksynth
  cat: {"gain": 1.23, "bpm": 118, "chip": true, "duty": "pulse25", "leadVol": 0.09, "leadLp": 1600, "pump": true, "bass": "pump", "bassPat": "rrRrrrRrrrRrrrRr", "bassType": "square", "bassLp": 1200, "bassLen": 0.7, "arp": true, "arpType": "pulse25", "arpOrder": [0, 1, 2, 1], "arpRate": 2, "arpOct": 4, "arpVol": 0.018, "drums": "k.h.S.h.k.k.S.hh", "chords": ["C#m", "C#m", "A", "A", "F#m", "F#m", "G#", "G#"], lead:
    "C#5 . . . . . . . E5 . . . D#5 . C#5 . | G#4 . . . . . . . . . . . B4 . C#5 . | E5 . . . . . . . C#5 . . . B4 . A4 . | C#5 . . . . . . . . . . . - - - - | F#4 . . . A4 . . . C#5 . . . F#5 . . . | E5 . . . C#5 . . . A4 . . . C#5 . . . | G#4 . . . C5 . . . D#5 . . . G#5 . . . | F#5 . . . D#5 . . . C5 . . . G#4 . . ." },
  // Smashers Express
  frog: {"gain": 1.53, "bpm": 156, "duty": "pulse25", "bass": "chug", "bassType": "square", "bassLen": 0.8, "drums": "k.hhs.hhk.hhs.hsk.hhs.hhk.hhsSSS", "chords": ["Bm", "G", "A", "F#", "Bm", "G", "A", "Bm", "G", "A", "F#m", "Bm", "G", "A", "F#", "F#", "Em", "F#", "G", "A"], "leadVol": 0.07, "leadLp": 2800, "noOct": true, lead:
    "B4 . D5 . F#5 . B5 . . A5 B5 . D6 . B5 . | D6 . . . B5 . G5 . A5 . B5 . G5 . D5 . | E5 . A5 . C#6 . E6 . . D6 C#6 . A5 . E5 . | F#5 . . . A#5 . . . C#6 . . . E6 . C#6 . | B4 . D5 . F#5 . B5 . . A5 B5 . D6 . B5 . | D6 . . . B5 . G5 . A5 . B5 . G5 . D5 . | C#6 . E6 . C#6 . A5 . E6 . D6 . C#6 . A5 . | B5 . . . . . . . F#5 B5 D6 F#6 . . . . | G5 - G5 - B5 - D6 . . . B5 . G5 . D5 . | A5 - A5 - C#6 - E6 . . . C#6 . A5 . E5 . | F#5 - F#5 - A5 - C#6 . E6 . C#6 . A5 . F#5 . | B5 . . . D6 . . . F#6 . . . D6 . B5 . | G5 - G5 - B5 - D6 . . . B5 . G5 . D5 . | A5 - A5 - C#6 - E6 . . . C#6 . A5 . E5 . | A#5 . . . C#6 . . . F#6 . . . E6 . C#6 . | A#5 . C#6 . A#5 . F#5 . C#5 . F#5 . A#5 . C#6 . | E5 . B4 . G4 . B4 . E5 . G5 . F#5 . E5 . | F#5 . C#5 . A#4 . C#5 . F#5 . E5 . C#5 . A#4 . | G5 . D5 . B4 . D5 . G5 . F#5 . D5 . B4 . | A4 . C#5 . E5 . A5 . . . G5 . E5 . C#5 ." },
  // Mars Colony (extended)
  human: {"bpm": 136, "duty": "sawtooth", "leadVol": 0.05, "leadBoost": {"12": 1.5, "13": 1.5, "14": 1.5}, "bass": "march", "drums": "k..sk.s.k..sk.ss", "chords": ["Cm", "Ab", "Eb", "G", "Cm", "Ab", "Eb", "G", "Fm", "Fm", "Cm", "Cm", "Ab", "Bb", "G", "G", "Cm", "Ab", "Eb", "G"], lead:
    "C5 . . G4 C5 . Eb5 . G5 . . . Eb5 . C5 . | Ab4 . . . C5 . Eb5 . Ab5 . G5 . F5 . Eb5 . | G5 . . . Bb5 . G5 . Eb5 . . . G5 . Bb5 . | B4 . D5 . G5 . . . F5 . D5 . B4 . G4 . | C5 . . G4 C5 . Eb5 . G5 . . . Eb5 . C5 . | Ab4 . . . C5 . Eb5 . Ab5 . G5 . F5 . Eb5 . | G5 . . . Bb5 . G5 . Eb5 . . . G5 . Bb5 . | B4 . D5 . G5 . B5 . D6 . . . B5 . G5 . | F5 . . C5 F5 . Ab5 . C6 . . . Ab5 . F5 . | Ab5 . G5 . F5 . Eb5 . F5 . . . C5 . . . | Eb5 . . C5 Eb5 . G5 . C6 . . . G5 . Eb5 . | G5 . F5 . Eb5 . D5 . C5 . . . - - G4 . | Eb5 . . . Ab5 . . . C6 . . . Ab5 . Eb5 . | F5 . . . Bb5 . . . D6 . . . Bb5 . F5 . | G5 . . . B5 . . . D6 . . . B5 . G5 . | B5 . G5 . F5 . D5 . B4 . . . G4 . . . | C5 . . G4 C5 . Eb5 . G5 . . . Eb5 . C5 . | Ab4 . . . C5 . Eb5 . Ab5 . G5 . F5 . Eb5 . | G5 . . . Bb5 . G5 . Eb5 . . . G5 . Bb5 . | B4 . D5 . G5 . . . F5 . D5 . B4 . G4 ." },
  // Satoshi Airship: NES-style galloping action theme (replaced the electro-swing version, Dec 2026)
  satoshi: {"bpm": 172, "duty": "pulse25", "leadVol": 0.075, "leadLp": 2200, "noOct": true, "bass": "gallop", "arp": true, "arpType": "pulse12", "arpOrder": [0, 1, 2, 1], "arpRate": 1, "arpOct": 4, "arpVol": 0.014, "arpMask": "0011111111111111", "drums": "k.hhs.hhk.hhs.hhk.hhs.hhk.hsSsSs", "chords": ["Dm", "Dm", "Bb", "C", "Dm", "Dm", "Gm", "A", "Bb", "C", "Am", "Dm", "Gm", "A", "Dm", "A"], "lead": "D5 . A4 . D5 . F5 . A5 . . . G5 . F5 . | E5 . F5 . E5 . D5 . A4 . . . . . . . | D5 . F5 . Bb5 . . . A5 . G5 . F5 . . . | E5 . G5 . C6 . . . Bb5 . A5 . G5 . . . | D5 . A4 . D5 . F5 . A5 . . . G5 . F5 . | E5 . F5 . G5 . A5 . D6 . . . . . - - | Bb5 . A5 . G5 . D5 . G5 . . . Bb5 . . . | A5 . . . C#6 . . . E5 . . . A4 . . . | F5 . . F5 F5 . G5 . A5 . . . F5 . . . | G5 . . G5 G5 . A5 . Bb5 . . . G5 . . . | E5 . A5 . C6 . A5 . E5 . A5 . C6 . . . | D6 . . . A5 . . . F5 . . . D5 . . . | G5 . Bb5 . D6 . Bb5 . G5 . D5 . G5 . . . | A5 . C#6 . A5 . E5 . C#5 . E5 . A5 . . . | F5 . E5 . D5 . C5 . D5 . F5 . A5 . . . | G5 . F5 . E5 . C#5 . A4 . . . - - - -"}, // Satoshi Airship: "Sky Pirate Gallop" - 172 BPM D minor NES gallop
  // RESERVED for a future game's boss battle (not used in Doge Man): SOAD-inspired alt-metal
  reservedSoadBoss: {"bpm": 152, "duty": "pulse25", "leadVol": 0.08, "leadLp": 2200, "noOct": true, "bass": "pump", "bassPat": "rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr", "bassType": "square", "bassLp": 1800, "bassLen": 0.6, "drums": "k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.ssssC.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.ssssC.s.k.s.k.s.k.s.k.s.k.s.ssssSSSS", "chords": ["D", "Eb", "D", "Eb", "Gm", "D", "Gm", "D", "D", "Eb"], lead:
    "D4 D4 Eb4 D4 F#4 D4 G4 F#4 Eb4 D4 Eb4 F#4 G4 . A4 . | Bb4 A4 G4 F#4 Eb4 F#4 G4 A4 Bb4 . A4 . G4 . F#4 . | D4 D4 Eb4 D4 F#4 D4 G4 F#4 Eb4 D4 Eb4 F#4 G4 . A4 . | Bb4 A4 G4 F#4 Eb4 F#4 G4 A4 D5 . . . C5 . Bb4 . | D5 . D5 . D5 . C5 . Bb4 . A4 . G4 . . . | F#4 . G4 . A4 . Bb4 . A4 . . . - - - - | D5 . D5 . D5 . C5 . Bb4 . A4 . Bb4 . C5 . | D5 . . . . . . . A4 . Bb4 . C5 . D5 . | D4 D4 Eb4 D4 F#4 D4 G4 F#4 Eb4 D4 Eb4 F#4 G4 . A4 . | Bb4 A4 G4 F#4 Eb4 F#4 G4 A4 Bb4 A4 G4 F#4 Eb4 . D4 ." },
  // Doge Moon Base: 8-bit post-hardcore (Chiodos-style), continuous punk drive: tapped intro, verse, double chorus
  moon: {"bpm": 168, "duty": "pulse25", "leadVol": 0.08, "leadLp": 2000, "noOct": true, "bass": "pump", "bassPat": "r.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rrr.rr", "bassType": "square", "bassLp": 1800, "bassLen": 0.6, "drums": "C.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.C.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.ssssC.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.C.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.ssssSSSS", "chords": ["C#m", "A", "C#m", "B", "A", "G#", "E", "B", "E", "B", "A", "G#"], lead:
    "C#5 G#4 E5 G#4 C#5 G#4 E5 G#4 D#5 G#4 E5 G#4 F#5 G#4 E5 G#4 | C#5 A4 E5 A4 C#5 A4 E5 A4 B4 A4 C#5 A4 E5 . . . | G#4 . . . . . B4 . C#5 . . . B4 . G#4 . | F#4 . . . . . . . D#4 . F#4 . B4 . . . | E4 . . . A4 . . . C#5 . . . B4 . A4 . | G#4 . . . . . . . C5 . . . D#5 . . . | E5 . . . . . . . D#5 . . . B4 . . . | F#5 . . . . . . . E5 . D#5 . B4 . . . | E5 . . . . . . . D#5 . . . B4 . . . | F#5 . . . . . . . G#5 . F#5 . E5 . D#5 . | C#5 . . . . . . . B4 . . . A4 . . . | G#4 . . . . . . . G#4 A4 B4 C5 D#5 E5 F#5 G#5" },
  // Orbital Ring: 8-bit trance (Sandstorm-inspired): stuttering repeated-note riff, rolling bass, four-on-the-floor, riser
  space: {"bpm": 136, "chip": true, "duty": "pulse25", "leadVol": 0.075, "leadLp": 2600, "noOct": true, "pump": true, "bass": "rave", "bassType": "triangle", "bassLen": 0.85, "drums": "ChohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohkhohxhohChohxhohkhohxhohkhohxhohkhohxhohRhohxhohkhohxhohkhohxhohssssSSSS", "chords": ["Gm", "Gm", "Eb", "F", "Gm", "Gm", "Eb", "F"], lead:
    "G4 G4 G4 - G4 G4 G4 - D5 D5 D5 - C5 C5 Bb4 - | G4 G4 G4 - G4 G4 G4 - Bb4 Bb4 Bb4 - A4 A4 F4 - | G4 G4 G4 - G4 G4 G4 - Eb5 Eb5 Eb5 - D5 D5 C5 - | F4 F4 F4 F4 F4 F4 F4 F4 A4 A4 A4 A4 C5 C5 C5 C5 | G4 G4 G4 - G4 G4 G4 - D5 D5 D5 - C5 C5 Bb4 - | G4 G4 G4 - G4 G4 G4 - Bb4 Bb4 Bb4 - A4 A4 F4 - | G4 G4 G4 - G4 G4 G4 - Eb5 Eb5 Eb5 - D5 D5 C5 - | A4 A4 A4 - C5 C5 C5 - D5 D5 D5 D5 D5 D5 D5 D5" },
  // The Citadel: "Judgment Drop" (replaced Requiem, Dec 2026)
  reservedRequiem: {"bpm": 150, "chip": true, "duty": "pulse25", "organ": true, "organ5": false, "leadVol": 0.065, "leadLp": 1500, "stab": true, "stabPat": "x...............", "stabOct": 3, "stabVol": 0.022, "stabLp": 1600, "bassPat": "r.......5.......", "bassType": "triangle", "bassLen": 6, "drums": "C...T..Tk...T.T.k...T..Tk.TTTSSS", "chords": ["Dm", "Dm", "Bb", "A", "Dm", "Gm", "Bb", "A", "Dm", "Daug", "Gm", "C#dim", "Dm", "Bb", "A", "A"], "lead": "F4 . . . E4 . . . F4 . . . D4 . . . | E4 . . . C4 . . . D4 . . . . . . . | F4 . . . F4 . . . G4 . . . F4 . . . | E4 . . . D4 . . . C#4 . . . . . . . | F4 . . . E4 . . . F4 . . . D4 . . . | E4 . . . C4 . . . D4 . . . . . . . | Bb4 . . . A4 . . . G4 . . . F4 . . . | E4 . F4 . E4 . D4 . C#4 . . . . . . . | A4 . . . G#4 . . . A4 . . . F4 . . . | A#4 . . . F#4 . . . D4 . . . . . . . | Bb4 . . . A4 . . . Bb4 . . . G4 . . . | G4 . . . E4 . . . C#4 . . . . . . . | D5 . . . C#5 . . . D5 . . . A4 . . . | Bb4 . . . A4 . . . G4 . . . F4 . . . | E4 . . . F4 . . . G4 . . . Bb4 . . . | A4 . . . . . . . C#4 . . . . . . .", "snMul": 0.55, "crMul": 0.45}, // RESERVED: "Requiem" doom theme (Dies Irae), kept for a future stage or sequel
  reservedJudgment: {"bpm": 150, "chip": true, "pump": true, "duty": "pulse25", "organ": true, "organ5": false, "leadVol": 0.06, "leadLp": 1700, "stab": true, "stabPat": "..x...x...x...x.", "stabOct": 4, "stabVol": 0.018, "stabLp": 2400, "stabMask": "1111111100000000", "bassPat": "r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.r.R.rrrrrrrr....RRRRr.r.rrrr5...rrrrrrrrrrrr....RRRRr.r.rrrr5...rrrrrrrrrrrr....RRRRr.r.rrrr5...rrrrrrrrrrrr....RRRRr.r.rrrr5...rrrr", "bassType": "sawtooth", "bassLp": 1000, "bassLen": 0.9, "arp": true, "arpType": "pulse12", "arpOrder": [0, 1, 2, 1], "arpRate": 1, "arpOct": 4, "arpVol": 0.01, "arpMask": "0011111100000000", "drums": "k.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohk.ohx.ohR.ohx.ohk.ohx.ohk.ohx.ohk.sSsSSSK..h..h.S..h.Kh.K..hK.h.S..h.hSsK..h..h.S..h.Kh.K..hK.h.S..h.hSsK..h..h.S..h.Kh.K..hK.h.S..h.hSsK..h..h.S..h.Kh.K..hK.h.STTTSSSS", "chords": ["Fm", "Fm", "Db", "Db", "Ab", "Ab", "Eb", "C", "Fm", "Fm", "Db", "Db", "Bbm", "Bbm", "C", "C"], "lead": "F4 . . . Ab4 . . . C5 . . . . . Bb4 . | Ab4 . . . G4 . . . F4 . . . . . . . | F4 . . . Ab4 . . . Db5 . . . . . C5 . | Bb4 . . . Ab4 . . . F4 . . . . . . . | Eb5 . . . C5 . . . Ab4 . . . . . Bb4 . | C5 . . . . . . . Eb5 . . . . . . . | G5 . . . F5 . . . Eb5 . . . Bb4 . . . | E5 . . . . . . . C5 . . . G4 . . . | F5 . - - - - - - Eb5 . - - C5 . . . | Ab5 . - - G5 . - - F5 . . . . . . . | Db5 . - - - - - - F5 . - - Ab5 . . . | G5 . . . F5 . . . Db5 . . . . . . . | Bb4 . - - Db5 . - - F5 . . . Ab5 . . . | G5 . . . F5 . . . Db5 . . . Bb4 . . . | C5 . . . E5 . . . G5 . . . Bb5 . . . | C6 . . . G5 . . . E5 . . . - - - -"}, // The Citadel: "Judgment Drop" - 150 BPM F minor electro house into a half-time wobble drop (style of Nero's Doomsday, original melody)
  citadel: {"bpm":146,"duty":"sawtooth","leadVol":0.05,"leadBoost":{"8":1.15,"9":1.15,"10":1.15,"11":1.15,"12":1.3,"13":1.3,"14":1.2},"bass":"pump","drums":"k.hsk.hsk.hsk.Ss","chords":["Gm","Eb","Cm","D","Gm","Eb","Cm","D","Cm","D","Gm","Eb","Cm","D","Eb","D","Gm","Eb","Cm","D"],"lead":"G4 . Bb4 . D5 . G5 . . . F#5 . G5 . A5 . | Bb5 . A5 . G5 . Eb5 . . . D5 . Eb5 . . . | C5 . Eb5 . G5 . C6 . . . Bb5 . A5 . G5 . | F#5 . . . A5 . . . D6 . C6 . A5 . F#5 . | G4 . Bb4 . D5 . G5 . . . F#5 . G5 . A5 . | Bb5 . A5 . G5 . Eb5 . . . D5 . Eb5 . . . | C5 . Eb5 . G5 . C6 . . . Bb5 . A5 . G5 . | D5 . F#5 . A5 . D6 . . . C6 . A5 . F#5 . | C6 . . . Bb5 . . . G5 . Eb5 . C5 . Eb5 . | D6 . . . A5 . . . F#5 . D5 . F#5 . A5 . | D6 . . . Bb5 . G5 . D5 . G5 . Bb5 . D6 . | D6 . C6 . Bb5 . A5 . G5 . . . D5 . . . | C5 - C5 - Eb5 - G5 . . . C6 . Bb5 . G5 . | D5 - D5 - F#5 - A5 . . . C6 . A5 . F#5 . | Bb5 . . . G5 . . . Eb5 . . . Bb4 . . . | D5 - D5 - F#5 - A5 - D6 . C6 . A5 . F#5 . | G4 . Bb4 . D5 . G5 . . . F#5 . G5 . A5 . | Bb5 . A5 . G5 . Eb5 . . . D5 . Eb5 . . . | C5 . Eb5 . G5 . C6 . . . Bb5 . A5 . G5 . | F#5 . . . A5 . . . D6 . C6 . A5 . F#5 ."},
  // ---- shared Robot-Master boss theme: frantic ----
  // Robot-Master boss theme: G# minor, MM3-style long form (intro, A, B in the relative major, chromatic climbing bridge), galloping bass
  boss: { bpm: 176, chords: ['G#m', 'A', 'G#m', 'G#m', 'E', 'F#', 'G#m', 'G#m', 'E', 'D#', 'B', 'F#', 'G#m', 'E', 'B', 'F#', 'C#m', 'D#', 'E', 'F', 'F#', 'G'], duty: 'pulse25', leadVol: 0.07, bass: 'gallop', drums: 'k.hsk.hskkhsk.hsk.hsk.hskkhsSshs', arp: true, arpOrder: [0, 1, 2, 3], arpRate: 1, arpOct: 5, arpVol: 0.016, lead:
    'G#4 - G#4 - D#5 - G#5 - - - G#5 - A5 . . . | A4 - A4 - E5 - A5 - - - A5 - A#5 . B5 . | G#5 . . D#5 . . G#5 . A#5 . B5 . A#5 . G#5 . | F#5 . G#5 . . . D#5 . . . . . - - D#5 E5 | E5 . . B4 . . E5 . F#5 . G#5 . F#5 . E5 . | F#5 . . C#5 . . F#5 . G#5 . A#5 . B5 . C#6 . | G#5 . . D#5 . . G#5 . A#5 . B5 . C#6 . D#6 . | E6 . D#6 . C#6 . B5 . A#5 . B5 . G#5 . . . | E5 . G#5 . B5 . E6 . D#6 . B5 . G#5 . E5 . | D#5 . G5 . A#5 . D#6 . . . C#6 . A#5 . G5 . | D#6 . . B5 . . F#5 . B5 . D#6 . F#6 . D#6 . | C#6 . . A#5 . . F#5 . C#6 . . . A#5 . F#5 . | B5 . . G#5 . . D#5 . G#5 . B5 . D#6 . B5 . | G#5 . . . E5 . . . G#5 . B5 . E6 . . . | D#6 . F#6 . D#6 . B5 . D#6 . F#6 . B5 . . . | A#5 . . F#5 . . C#6 . . . A#5 . F#5 . . . | G#5 . C#6 . E6 . G#5 . F#5 . E5 . C#5 . . . | D#5 . . . . . G5 . A#5 . D#6 . G5 . A#5 . | E5 - E6 - B5 - E6 - E5 - E6 - B5 - G#5 - | F5 - F6 - C6 - F6 - F5 - F6 - C6 - A5 - | F#5 - F#6 - C#6 - F#6 - F#5 - F#6 - C#6 - A#5 - | G5 - G6 - D6 - G6 - G5 . A5 . B5 . D6 .' },
  // ---- Lord Brakk: ominous final boss ----
  // Lord Brakk: ominous C minor organ theme; 8-bar main loop + 8-bar bridge (F minor / flat-II Gb, then a climbing Ab-A-Bb-G turnaround)
  finalboss: { bpm: 122, chords: ['Cm', 'Cm', 'Ab', 'Gdim', 'Cm', 'Ab', 'Db', 'G', 'Fm', 'Gb', 'Fm', 'Gb', 'Ab', 'Adim', 'Bb', 'G'], duty: 'sawtooth', organ: true, leadVol: 0.055, bass: 'drone', bassType: 'sawtooth', bassLen: 7, arp: true, arpOrder: [0, 1, 2, 1], arpRate: 2, arpOct: 3, arpVol: 0.035, drums: 'K.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.....S.K.K...ScK.h.S.h.K.KhS.hSK.h.S.h.K.KhS.hSK.h.S.h.K.KhS.hSK.h.S.h.K.KhS.hSK.h.S.h.K.KhS.hSK.h.S.h.K.KhS.hSK.K.S.K.KKS.SSScK.K.S.K.KKS.SSSc', lead:
    'C5 . . . . . . . Gb4 . . . . . . . | Eb5 . . . D5 . . . C5 . . . B4 . . . | Ab4 . . . . . C5 . Eb5 . . . D5 . C5 . | B4 . . . . . . . G4 . B4 . D5 . F5 . | C6 . . . . . B5 . C6 . . . Gb5 . . . | Ab5 . . . G5 . . . Eb5 . . . D5 . . . | Db5 . . . . . C5 . Db5 . F5 . Ab5 . . . | G5 . . . F5 . . . D5 . . . B4 . . . | F4 . . . Ab4 . . . C5 . . . Db5 . C5 . | Bb4 . . . Gb4 . . . Db5 . . . C5 . Bb4 . | Ab4 . . . F4 . . . C5 . . . F5 . . . | Gb5 . . . F5 . . . Db5 . . . Bb4 . . . | Eb5 . C5 . Ab4 . C5 . Eb5 . Ab5 . G5 . Eb5 . | Eb5 . C5 . A4 . C5 . Eb5 . Gb5 . Eb5 . C5 . | F5 . D5 . Bb4 . D5 . F5 . Bb5 . A5 . F5 . | G5 . . . B5 . . . D6 . . . F6 . D6 .' },
  victory: { bpm: 150, chords: ['C', 'C'], loop: false, drums: 'k...............', lead:
    'C5 E5 G5 C6 . . G5 . C6 . . . . . . . | - - - - - - - - - - - - - - - -' },
  weapon: { bpm: 140, chords: ['G', 'C', 'D', 'G'], lead:
    'D5 . G5 . B5 . D6 . . . B5 . D6 . . . | E6 . D6 . C6 . B5 . A5 . . . G5 . . . | A5 . B5 . C6 . A5 . D6 . . . F#5 . . . | G5 . . . . . . . - - - - - - - -' },
  over: { bpm: 90, chords: ['A', 'F'], loop: false, drums: '................', lead:
    'E5 . D5 . C5 . B4 . A4 . . . . . . . | - - - - - - - - - - - - - - - -' },
  story: { bpm: 152, chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'Dm', 'A'], duty: 'pulse25', leadVol: 0.08, bass: 'gallop', arp: true, arpOrder: [0, 1, 2, 1], arpRate: 1, arpOct: 4, arpVol: 0.018, drums: 'K..K..K.S.......K..K..K.S.......K..K..K.S.......S.S.S.S.SSSSSSSSk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsk.hsk.hskkhsk.hsK.hSk.hSK.hSk.hSK.hSk.hSK.hSk.hSK.hSk.hSK.hSk.hSK.S.K.SSSSSSScSS', lead:
    'D5 . . D5 . . D5 . F5 . . . E5 . . . | D5 . . D5 . . D5 . F5 . . . G5 . . . | E5 . . E5 . . E5 . G5 . . . A5 . . . | C#5 . E5 . A5 . . . . . . . A4 B4 C#5 E5 | F5 . . . E5 . D5 . A5 . . . G5 F5 E5 . | F5 . . . D5 . Bb4 . D5 . F5 . Bb5 . A5 . | A5 . . . G5 . F5 . C5 . F5 . A5 . C6 . | G5 . . . . . . . E5 . C5 . E5 . G5 . | F5 . . . E5 . D5 . A5 . . . D6 . C6 . | Bb5 . . . A5 . F5 . D5 . F5 . A5 . Bb5 . | G5 . . . A5 . Bb5 . D6 . . . C6 . Bb5 . | A5 . . . . . . . C#6 . . . E6 . . . | D6 . . . . . C6 . Bb5 . . . A5 . . . | C6 . . . . . Bb5 . A5 . . . G5 . . . | A5 . . . F5 . D5 . A5 . F5 . D6 . A5 . | E5 . C#5 . E5 . A5 . C#6 . A5 . E5 F5 G5 A5' },
  ending: { bpm: 118, chords: ['F', 'G', 'E', 'A', 'D', 'G', 'C', 'C'], lead:
    'A4 . C5 . F5 . . . E5 . F5 . G5 . . . | B4 . D5 . G5 . . . F5 . G5 . A5 . . . | G#4 . B4 . E5 . . . D5 . E5 . G#5 . . . | A5 . . . G5 . E5 . C5 . . . A4 . . . | F#4 . A4 . D5 . . . C5 . D5 . F#5 . . . | G5 . . . F5 . D5 . B4 . . . G4 . . . | C5 . E5 . G5 . C6 . . . . . B5 . G5 . | C6 . . . . . . . - - - - - - - -' },
};
const STAGE_SONG = ['ape', 'alien', 'cat', 'frog', 'human', 'satoshi', 'moon', 'space', 'citadel', 'satoshi']; // 9 = training

// ---------------------------------------------------------------- rng
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- level generation
// tiles: 0 empty, 1 solid, 2 ladder, 3 spike, 5 door
function genLevel(bossIdx) {
  const rnd = mulberry(1000 + bossIdx * 7919);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const COLS = 212, ROOM = 182;
  const m = []; for (let r = 0; r < ROWS; r++) m.push(new Array(COLS).fill(0));
  const enemies = [];
  const fill = (c, g) => { for (let r = g; r < ROWS; r++) m[r][c] = 1; };
  const isFinal = bossIdx === 8;
  const minionPool = stageMinions(bossIdx);
  const pick = () => minionPool[ri(0, minionPool.length - 1)];
  let c = 0, g = 13;
  for (; c < 14; c++) fill(c, g);
  let checkpoint = 0;
  const diff = isFinal ? 1.4 : 1 + (bossIdx % 4) * 0.08;
  const easy = bossIdx === 3; // Smashers Express is the starting stage: shorter pit gaps and wider floating platforms so new players aren't knocked out by pits
  while (c < 152) {
    if (!checkpoint && c > 86) { checkpoint = c; for (let k = 0; k < 6; k++, c++) fill(c, g); continue; }
    const seg = rnd();
    if (seg < 0.17) { // flat with walkers
      const len = ri(7, 11);
      for (let k = 0; k < len; k++, c++) fill(c, g);
      enemies.push({ type: rnd() < 0.5 ? 'walker' : 'hopper', x: (c - 2) * T, y: g * T - 36, id: pick() });
      if (rnd() < 0.5 * diff) enemies.push({ type: 'walker', x: (c - 5) * T, y: g * T - 36, id: pick() });
    } else if (seg < 0.31) { // step
      const ng = Math.max(8, Math.min(14, g + (rnd() < 0.5 ? -1 : 1) * ri(1, 2)));
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      g = ng; for (let k = 0; k < 5; k++, c++) fill(c, g);
      if (rnd() < 0.5) enemies.push({ type: 'shooter', x: (c - 2) * T, y: g * T - 36, id: pick() });
    } else if (seg < 0.45) { // pit
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      const gap = ri(2, 4); c += easy ? Math.min(gap, 2) : gap;
      if (rnd() < 0.4) enemies.push({ type: 'flyer', x: (c - 1) * T, y: (g - 5) * T });
      for (let k = 0; k < 4; k++, c++) fill(c, g);
    } else if (seg < 0.58) { // floating platforms over pit
      for (let k = 0; k < 2; k++, c++) fill(c, g);
      const spikes = rnd() < 0.5;
      const pr = Math.max(7, g - ri(0, 2));
      const n = ri(2, 3);
      for (let p = 0; p < n; p++) {
        const pg = ri(2, 3); c += easy ? 2 : pg;
        if (spikes) for (let k = -3; k < 3; k++) m[ROWS - 1][c + k] = 3;
        const pw = easy ? 4 : 3; for (let k = 0; k < pw; k++) m[pr][c + k] = 1;
        c += pw;
      }
      if (spikes) for (let k = 0; k < 3; k++) m[ROWS - 1][c + k] = 3;
      const eg = ri(2, 3); c += easy ? 2 : eg;
      if (!easy) enemies.push({ type: 'flyer', x: (c - 6) * T, y: (pr - 4) * T });
      g = Math.max(9, Math.min(14, pr + ri(-1, 1)));
      for (let k = 0; k < 4; k++, c++) fill(c, g);
    } else if (seg < 0.70) { // ladder up to high ground
      const hi = Math.max(7, g - ri(4, 5));
      if (hi === g) { for (let k = 0; k < 4; k++, c++) fill(c, g); continue; }
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      fill(c, g); for (let r = hi; r < g; r++) m[r][c] = 2; c++;
      for (let k = 0; k < 7; k++, c++) fill(c, hi);
      enemies.push({ type: 'shooter', x: (c - 3) * T, y: hi * T - 36, id: pick() });
      g = hi;
      // drop back down with stairs
      const lo = Math.min(14, g + ri(3, 4));
      for (let s = g + 1; s <= lo; s++) { fill(c, s); c++; }
      g = lo;
      for (let k = 0; k < 3; k++, c++) fill(c, g);
    } else if (seg < 0.82) { // spike strip with stepping platform
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      const len = ri(4, 6);
      for (let k = 0; k < len; k++) { fill(c + k, g + 1); m[g][c + k] = 3; }
      const pc = c + Math.floor(len / 2) - 1;
      for (let k = 0; k < 2; k++) m[g - 3][pc + k] = 1;
      c += len;
      for (let k = 0; k < 4; k++, c++) fill(c, g);
      enemies.push({ type: 'flyer', x: (c - 6) * T, y: (g - 6) * T });
    } else if (seg < 0.92) { // pillar fortress with shooter on top
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      const ph = Math.max(6, g - 3);
      for (let k = 0; k < 3; k++, c++) fill(c, ph);
      enemies.push({ type: 'shooter', x: (c - 2) * T, y: ph * T - 36, id: pick() });
      for (let k = 0; k < 4; k++, c++) fill(c, g);
      enemies.push({ type: 'hopper', x: (c - 2) * T, y: g * T - 36, id: pick() });
    } else { // descending ladder shaft
      const lo = Math.min(14, g + 4);
      if (lo - g < 3) { for (let k = 0; k < 4; k++, c++) fill(c, g); continue; }
      for (let k = 0; k < 3; k++, c++) fill(c, g);
      // ladder top at g, ladder goes down to lo
      for (let r = g; r < lo; r++) m[r][c] = 2; fill(c, lo);
      for (let r = 0; r < g; r++) if (r < g - 6) m[r][c] = 0;
      c++;
      for (let k = 0; k < 3; k++, c++) { for (let r = g - 0; r < lo; r++) m[r][c] = 0; fill(c, lo); }
      // overhang so they must use the ladder
      for (let k = -1; k < 4; k++) m[g][c - 4 + k + 1] = m[g][c - 4 + k + 1] === 2 ? 2 : m[g][c - 4 + k + 1];
      g = lo;
      for (let k = 0; k < 5; k++, c++) fill(c, g);
      enemies.push({ type: 'walker', x: (c - 2) * T, y: g * T - 36, id: pick() });
    }
    if (rnd() < 0.18) enemies.push({ type: 'flyer', x: c * T, y: ri(3, 6) * T });
  }
  // transition to boss corridor, floor 14
  for (let cc = c; cc < COLS; cc++) for (let r = 0; r < ROWS; r++) m[r][cc] = 0;
  while (g !== 14) { fill(c, g); c++; fill(c, g); c++; g += g < 14 ? 1 : -1; }
  for (; c < ROOM - 8; c++) fill(c, 14);
  for (; c < ROOM; c++) { fill(c, 14); for (let r = 0; r < 7; r++) m[r][c] = 1; }
  // boss room
  for (let cc = ROOM; cc < COLS; cc++) { fill(cc, 14); m[0][cc] = 1; }
  for (let r = 0; r < 14; r++) { m[r][ROOM] = r >= 11 ? 5 : 1; m[r][COLS - 1] = 1; }
  if (isFinal) { for (let k = 0; k < 4; k++) { m[10][ROOM + 5 + k] = 1; m[10][COLS - 9 + k] = 1; } }
  // clean up overlapping enemies with walls
  const out = enemies.filter(e => e.x > 20 * T && e.x < (ROOM - 8) * T);
  // every Degen in the stage lineup appears at least once: seeded shuffle, then deal in order
  { const ord = minionPool.slice(), r2 = mulberry(5000 + bossIdx * 131);
    for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    const ided = out.filter(e => e.id);
    for (let tries = 0; ided.length < ord.length && tries < ided.length * 3; tries++) { // too few slots: add a walker on open flat ground near an existing one
      const e = ided[tries % ided.length], dx = (tries < ided.length ? -4 : 4) * T, nx = e.x + dx;
      const col = Math.floor(nx / T), gr = Math.round((e.y + 36) / T);
      const ok = col > 20 && col < ROOM - 8 && gr < ROWS && m[gr] && [col, col + 1].every(cc => m[gr][cc] === 1 && m[gr - 1][cc] === 0 && m[gr - 2][cc] === 0) && !out.some(o => Math.abs(o.x - nx) < 3 * T && Math.abs(o.y - e.y) < 3 * T);
      if (ok) { const w = { type: 'walker', x: nx, y: e.y, id: 1 }; out.push(w); ided.push(w); }
    }
    ided.sort((p, q) => p.x - q.x).forEach((e, i) => { e.id = ord[i % ord.length]; }); }
  if (easy) { // Smashers Express (first stage): no bottomless pits - every gap becomes a shallow 2-tile ditch you can jump back out of
    let gl = 13;
    for (let cc = 14; cc < ROOM; cc++) {
      let top = -1; for (let r = 0; r < ROWS; r++) if (m[r][cc] === 1 || m[r][cc] === 2) { top = r; break; }
      const open = top < 0 || (m[ROWS - 1][cc] !== 1 && m[ROWS - 2][cc] !== 1 && m[ROWS - 1][cc] !== 2);
      if (!open) { if (m[top][cc] === 1) gl = top; continue; }
      if (cc === 72 || cc === 73) continue; // one real bottomless pit: a 2-tile gap with level ground on both sides, ~40% into the stage
      for (let r = ROWS - 1; r >= 0; r--) if (m[r][cc] === 3) m[r][cc] = 0; // no spikes at the bottom of the ditch
      fill(cc, Math.min(ROWS - 1, gl + 2));
    }
  }
  if (easy) { // first stage: a calmer opening - no flying bots and half the ground enemies in the first ~35 tiles (every stage Degen still appears)
    const early = out.filter(e => e.x < 56 * T); const drop = new Set();
    early.forEach((e, i) => { if (e.type === 'flyer') drop.add(e); else if (i % 2 === 1 && out.filter(o => o.id === e.id && !drop.has(o)).length > 1) drop.add(e); });
    for (let i = out.length - 1; i >= 0; i--) if (drop.has(out[i])) out.splice(i, 1);
  }
  return { m, cols: COLS, room: ROOM, enemies: out, checkpoint: (checkpoint || 90) * T };
}

// ---------------------------------------------------------------- tile cache per theme
function makeTiles(pal) {
  const mk = (fn) => { const c = document.createElement('canvas'); c.width = T; c.height = T; const x = c.getContext('2d'); fn(x); return c; };
  const top = mk(x => {
    x.fillStyle = pal.body; x.fillRect(0, 0, T, T);
    x.fillStyle = pal.top; x.fillRect(0, 0, T, 5);
    x.fillStyle = pal.top2; x.fillRect(0, 0, T, 1); x.fillRect(2, 2, 3, 1); x.fillRect(10, 3, 2, 1);
    x.fillStyle = pal.dark; x.fillRect(0, 5, T, 1); x.fillRect(7, 9, 1, 7); x.fillRect(0, 12, 7, 1);
    x.fillStyle = pal.line; x.fillRect(15, 0, 1, T);
  });
  const body = mk(x => {
    x.fillStyle = pal.body; x.fillRect(0, 0, T, T);
    x.fillStyle = pal.dark; x.fillRect(0, 7, T, 1); x.fillRect(0, 15, T, 1); x.fillRect(4, 0, 1, 7); x.fillRect(12, 8, 1, 7);
    x.fillStyle = pal.top; x.globalAlpha = 0.25; x.fillRect(0, 0, T, 1); x.fillRect(0, 8, T, 1);
  });
  const ladder = mk(x => {
    x.fillStyle = pal.top2; x.fillRect(2, 0, 2, T); x.fillRect(12, 0, 2, T);
    x.fillStyle = pal.top; for (let y = 2; y < T; y += 5) x.fillRect(2, y, 12, 2);
    x.fillStyle = pal.line; x.fillRect(4, 0, 1, T); x.fillRect(14, 0, 1, T);
  });
  const spike = mk(x => {
    for (let i = 0; i < 4; i++) {
      x.fillStyle = '#e8edf5'; x.beginPath(); x.moveTo(i * 4, T); x.lineTo(i * 4 + 2, 4); x.lineTo(i * 4 + 4, T); x.fill();
      x.fillStyle = '#7f8798'; x.fillRect(i * 4 + 2, 6, 1, 10);
    }
  });
  const door = mk(x => {
    x.fillStyle = '#3a3f52'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#9aa3bd'; for (let y = 1; y < T; y += 4) x.fillRect(1, y, 14, 2);
    x.fillStyle = '#ffd23f'; x.fillRect(7, 0, 2, T);
  });
  return { top, body, ladder, spike, door };
}

// ---------------------------------------------------------------- game state
const game = {
  firstVisit: (() => { try { return /[?&]training\b/.test(location.search) || !localStorage.getItem('dm_played'); } catch (_) { return true; } })() /* storage blocked (some embedded viewers): treat as a first visit */, // first visit: one tap, then the training level (no story, no title wait)
  state: 'loading', t: 0, beaten: [false, false, false, false, false, false, false, false], lives: 3,
  sel: 0, stageIdx: 0, level: null, tiles: null, camX: 0, player: null, enemies: [], shots: [], eshots: [], items: [], fx: [], boss: null,
  weapons: { buster: 28 }, curWeapon: 'buster', bossDef: null, stateT: 0, msg: '', doorOpen: 0, doorState: 'closed', bossLocked: false, pauseSel: 0,
  shake: 0, finalUnlocked: false, spawned: null,
  continues: 3, citadelBeaten: false, konami: false, kIdx: 0, titleGo: 0, superDoge: false, superMsgT: 0,
  kills: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => new Set()), totals: [],
};
// ---- Easter eggs: Konami code (10 lives), 3 continues, Fire Doge (Degen #5912, 'superDoge' flag) for a 100% clear (every enemy + boss in all 8 stages AND the Citadel; announced after the credits)
const KONAMI = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'shoot', 'jump'];
function stageTotal(i) { if (game.totals[i] === undefined) game.totals[i] = genLevel(i).enemies.length; return game.totals[i]; }
function stagePerfect(i) { return (i === 8 ? game.citadelBeaten : game.beaten[i]) && game.kills[i].size >= stageTotal(i); }
function fireUnlocked() { if (game.fireOk) return true; try { return (game.fireOk = localStorage.getItem('dm_fire') === '1'); } catch (_) { return false; } } // 100% once on this device: Fire Doge stays available
function fireClear() { if (game.fireClearOk) return true; try { return (game.fireClearOk = localStorage.getItem('dm_fireclear') === '1'); } catch (_) { return false; } } // beat the game as Fire Doge: the DOGE / FIRE DOGE switch opens
const charSwitchOn = () => fireUnlocked() && fireClear();
function saveChar() { game.charPref = game.superDoge ? 'F' : 'D'; try { localStorage.setItem('dm_char', game.charPref); } catch (_) {} }
function charSwitch(to) { // stage select: DOGE <-> FIRE DOGE (only after beating the game as Fire Doge)
  if (!charSwitchOn()) return; const nx = to === undefined ? !game.superDoge : !!to; if (nx === game.superDoge) return; game.superDoge = nx; if (game.superDoge) ensureDegen(FOX); saveChar(); game.charFlashT = 18; Audio.sfx(game.superDoge ? 'chime' : 'select');
  const r = game.run; if (r && r.on) { if (Object.keys(game.runStages || {}).length) { if ((game.superDoge ? 'F' : 'D') !== r.ch) r.mixed = true; } else r.ch = game.superDoge ? 'F' : 'D'; } // a run that switches character skips the whole-game board
  Stats.send('charswitch', { fire: !!game.superDoge });
}
const CHAR_SW = { x: 4, w: 58, th: 34, gap: 52, y0: 20 }; // DOGE / FIRE DOGE picks: thumbnails + names stacked in the empty left margin
function charPickAt(cx, cy) { if (typeof game === 'undefined' || game.state !== 'select' || !charSwitchOn()) return null; const r = cv.getBoundingClientRect(), x = (cx - r.left) / r.width * W, y = (cy - r.top) / r.height * H;
  for (const i of [0, 1]) { const b = charBox(i); if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 3 && y <= b.y + b.h + 3) return i ? 'F' : 'D'; } return null; }
const charBox = i => ({ x: CHAR_SW.x, y: CHAR_SW.y0 + i * CHAR_SW.gap, w: CHAR_SW.w, h: CHAR_SW.th + 12 });
try { game.charPref = localStorage.getItem('dm_char') || 'D'; } catch (_) { game.charPref = 'D'; } if (fireUnlocked() && (!fireClear() || game.charPref === 'F')) { game.superDoge = true; ensureDegen(FOX); } // returning players keep their pick
function checkSuperDoge() { if (!fireUnlocked() && [0, 1, 2, 3, 4, 5, 6, 7, 8].every(stagePerfect)) { game.fireOk = true; try { localStorage.setItem('dm_fire', '1'); } catch (_) {} game.superDoge = true; saveChar(); game.superMsgT = 260; ensureDegen(FOX); setTimeout(Board.refresh, 1500); Audio.sfx('chime'); Stats.send('firedoge'); } }
function resetProgress(keepSuper) {
  const sup = keepSuper && game.superDoge; game.menuResume = false;
  game.beaten = game.beaten.map(() => false); game.weapons = { buster: 28 }; game.curWeapon = 'buster';
  game.lives = 3; game.continues = 3; game.konami = false; game.superDoge = false; game.superMsgT = 0;
  game.kills = game.kills.map(() => new Set()); game.citadelBeaten = false; game.finalUnlocked = false; game.sel = 0; game.checkpointReached = false;
  game.superDoge = !!sup || (fireUnlocked() && (!fireClear() || game.charPref === 'F')); // after the 100% unlock new games start as Fire Doge; once he has beaten the game, the last pick carries over
}
const weaponList = () => ['buster', ...BOSSES.map(b => b.weapon).filter(w => game.weapons[w] !== undefined)];

function soundBlocked() { if (matchMedia('(pointer: coarse)').matches && Audio.suspended) return true; // phones: don't create audio before the first tap (iOS keeps it stuck)
  Audio.unlock(); return Audio.suspended && !(navigator.userActivation && navigator.userActivation.isActive); }
// 100% must be earned in one attempt: beating the boss or using a continue resets a stage's kill count unless it is already complete
function resetKillsIfIncomplete(i) { if (game.kills[i] && game.kills[i].size < stageTotal(i)) game.kills[i] = new Set(); }
function openCard() { if (!game.beaten[3]) return 0; /* new players start on Smashers Express (Lasso Frog), the top-left tile */ for (let i = 0; i < 9; i++) { const bi = SELECT_GRID[i]; if (bi !== -1 && !game.beaten[bi]) return i; } return 4; } // cursor starts on a playable stage, not the locked centre card
function setState(s) {
  if (s === 'ending') { game.comicOk = true; try { localStorage.setItem('dm_comic', '1'); } catch (_) {} if (game.superDoge && fireUnlocked() && !fireClear()) { game.fireClearOk = true; try { localStorage.setItem('dm_fireclear', '1'); } catch (_) {} Stats.send('fireclear'); } } // beating the game unlocks the comic on the title menu
  if (s === 'bossdown' || s === 'keydrop') { // the boss is down: stop the stage clock (and the full-run clock on Lord Brakk)
    if (game.srun && !game.srun.done) { const sr = game.srun; sr.done = true;
      if (sr.replay) { const rk = game.runKills || (game.runKills = {}); rk[sr.idx] = Math.max(rk[sr.idx] || 0, Math.min(game.kills[sr.idx].size, stageTotal(sr.idx))); }
      else { const bk = 's' + sr.idx + '-' + (sr.ch || 'D'), prev = Math.min(Board.pb(bk) ?? Infinity, (game.pbs || {})[bk] ?? Infinity);
      sr.pb = sr.frames < prev; sr.prev = isFinite(prev) ? prev : null; game.pbs = game.pbs || {}; if (sr.pb) game.pbs[bk] = sr.frames;
      { const rk = game.runKills || (game.runKills = {}); rk[sr.idx] = Math.max(rk[sr.idx] || 0, Math.min(game.kills[sr.idx].size, stageTotal(sr.idx))); } const rs = game.runStages || (game.runStages = {}); if (rs[sr.idx] == null) { rs[sr.idx] = sr.frames; (game.runStagesCh || (game.runStagesCh = {}))[sr.idx] = sr.ch || 'D'; } } }
    if (game.run && game.run.on && game.bossDef && game.bossDef.final) { game.run.on = false; game.run.done = true; }
  }
  game.state = s; game.stateT = 0; game.charCur = false;
}
const RUN_PAUSED = { title: 1, titlemenu: 1, pwentry: 1, pause: 1, controls: 1, boot: 1, loading: 1, ending: 1, entry: 1, board: 1 };
const STAGE_LIVE = { ready: 1, play: 1, bossintro: 1, dying: 1 }; // the level clock only runs while you're in a level (not paused, not on menus or cutscenes)
function runTotal() { const rs = game.runStages || {}; return Object.keys(rs).reduce((t, k) => t + rs[k], 0); } // whole game = sum of each level's clear time
function tickTimers(st) {
  if (game.run && game.run.on && !RUN_PAUSED[st] && !game.training) game.run.frames++;
  if (game.srun && !game.srun.done && !game.srun.replay && STAGE_LIVE[st]) game.srun.frames++;
}

function tileAt(c, r) {
  const L = game.level; if (!L) return 0;
  if (c < 0 || c >= L.cols) return 1;
  if (r < 0 || r >= ROWS) return 0;
  const t = L.m[r][c];
  if (t === 5) return game.doorState === 'open' ? 0 : 1;
  return t;
}
const solid = t => t === 1;

function overlapsSolid(x, y, w, h) {
  const c0 = Math.floor(x / T), c1 = Math.floor((x + w - 0.01) / T), r0 = Math.floor(y / T), r1 = Math.floor((y + h - 0.01) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solid(tileAt(c, r))) return true;
  return false;
}
function overlapsType(x, y, w, h, type) {
  const c0 = Math.floor(x / T), c1 = Math.floor((x + w - 0.01) / T), r0 = Math.floor(y / T), r1 = Math.floor((y + h - 0.01) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileAt(c, r) === type) return true;
  return false;
}
function isLadderTop(c, r) { return tileAt(c, r) === 2 && tileAt(c, r - 1) !== 2; }

function moveBody(e, useLadderTop = true) {
  e.hitWall = false;
  e.x += e.vx;
  if (overlapsSolid(e.x, e.y, e.w, e.h)) {
    if (e.vx > 0) e.x = Math.floor((e.x + e.w) / T) * T - e.w - 0.01; else if (e.vx < 0) e.x = (Math.floor(e.x / T) + 1) * T + 0.01;
    e.hitWall = true;
  }
  const prevBottom = e.y + e.h;
  e.y += e.vy;
  const was = e.onGround; e.onGround = false;
  if (e.vy > 0) {
    const bottom = e.y + e.h;
    const r = Math.floor((bottom - 0.01) / T);
    const c0 = Math.floor(e.x / T), c1 = Math.floor((e.x + e.w - 0.01) / T);
    let land = false;
    for (let c = c0; c <= c1; c++) {
      const t = tileAt(c, r);
      if (solid(t)) land = true;
      if (useLadderTop && !e.dropLadder && isLadderTop(c, r) && prevBottom <= r * T + 0.5) land = true;
    }
    if (land) { e.y = r * T - e.h; e.vy = 0; e.onGround = true; }
  } else if (e.vy < 0) {
    if (overlapsSolid(e.x, e.y, e.w, e.h)) { e.y = (Math.floor(e.y / T) + 1) * T; e.vy = 0; }
  }
  if (e.vy === 0 && !e.onGround) {
    // check standing
    const r = Math.floor((e.y + e.h + 0.5) / T);
    const c0 = Math.floor(e.x / T), c1 = Math.floor((e.x + e.w - 0.01) / T);
    for (let c = c0; c <= c1; c++) { const t = tileAt(c, r); if (solid(t) || (useLadderTop && !e.dropLadder && isLadderTop(c, r))) e.onGround = true; }
  }
  e.justLanded = e.onGround && !was;
}

const rect = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------------------------------------------------------------- player
function newPlayer(x, y) {
  return { x, y, w: 14, h: 36, vx: 0, vy: 0, face: 1, onGround: false, climb: false, hp: 28, inv: 0, hurt: 0, shootT: 0, anim: 0, beam: 40, dropLadder: false, dead: false, charge: 0 };
}

// ---------------------------------------------------------------- training (first visit only): a short, safe level that teaches the controls
const TRAIN = 9;
const TRAIN_SKIPS_INTRO = /[?&]cg\b/.test(location.search); // CrazyGames build (Jan): straight to training; everywhere else the intro story plays first
function genTraining() {
  const COLS = 118, ROOM = 88;
  const m = []; for (let r = 0; r < ROWS; r++) m.push(new Array(COLS).fill(0));
  const fill = (c, g) => { for (let r = g; r < ROWS; r++) m[r][c] = 1; };
  for (let c = 0; c < 16; c++) fill(c, 14);
  for (let c = 16; c < 22; c++) fill(c, 12);           // step up: JUMP
  for (let c = 22; c < 28; c++) fill(c, 14);
  for (let c = 28; c < 31; c++) fill(c, 16);           // shallow ditch you can hop back out of
  for (let c = 31; c < 46; c++) fill(c, 14);           // one slow walker: SHOOT
  for (let r = 10; r < 14; r++) m[r][45] = 2;          // ladder up to a ledge: CLIMB
  m[14][45] = 1;
  for (let c = 46; c < 55; c++) fill(c, 10);
  for (let c = 55; c < ROOM; c++) fill(c, 14);
  for (let c = ROOM - 8; c < ROOM; c++) for (let r = 0; r < 7; r++) m[r][c] = 1;
  for (let cc = ROOM; cc < COLS; cc++) { fill(cc, 14); m[0][cc] = 1; }
  for (let r = 0; r < 14; r++) { m[r][ROOM] = r >= 11 ? 5 : 1; m[r][COLS - 1] = 1; }
  const id = stageMinions(5)[0];
  const enemies = [{ type: 'walker', x: 40 * T, y: 14 * T - 36, id }];
  const signs = [[11, 'GO RIGHT >>', 11], [18, 'JUMP UP!', 9], [36, 'SHOOT!', 11], [45, 'UP: CLIMB', 9],
    [60, 'BURGER', 10, 'REFILLS HEALTH'], [69, 'MILKSHAKE', 10, 'REFILLS WEAPON ENERGY'], [78, 'EXTRA LIFE', 10, 'ONE MORE TRY'], [84, 'DOOR >>', 11]];
  const items = [[60, 'hp_l'], [69, 'wp_l'], [78, 'life']]; // pickups section: one of each, with a sign above
  return { m, cols: COLS, room: ROOM, enemies, checkpoint: 999 * T, signs, items };
}
function startTraining() {
  try { localStorage.setItem('dm_played', '1'); } catch (_) {}
  game.training = true; game.trainStat = { t: game.t }; game.srun = null; game.tip = { m: 0, j: 0, s: 0, t: 0 };
  game.stageIdx = TRAIN; game.kills[TRAIN] = new Set(); game.totals[TRAIN] = 1;
  game.bossDef = { ...BOSSES[5], name: 'TRAINING', stage: 'TRAINING' };
  stageMinions(5).forEach(ensureDegen);
  game.level = genTraining(); game.quitSent = true; // no death/quit stats for training
  game.tiles = makeTiles(game.bossDef.pal); game.trainLives = game.lives; // the training 1UP is a demo: lives are restored after
  game.checkpointReached = false; game.bossReached = false; game.respawnRefill = false;
  respawn();
}
function finishTraining(done) {
  trainEnd(done ? 'done' : 'skipped');
  if (game.trainLives != null) { game.lives = game.trainLives; game.trainLives = null; }
  game.training = false; game.tip = null; game.tipDone = true; game.autoWalk = false;
  game.doorState = 'closed'; game.bossLocked = false; game.level = null;
  game.trainMsgT = done ? 0 : 200; game.sel = 0; // walked through the door: the boss-room note already said it
  Audio.stop(); Audio.sfx('select'); setState('select'); Audio.play(SONGS.select); clearPressed();
}
function startStage(idx) {
  try { localStorage.setItem('dm_played', '1'); } catch (_) {}
  if (!game.tipDone) game.tip = { m: 0, j: 0, s: 0, t: 0 }; // control prompt on the first stage of each visit
  game.srun = game.run ? { idx, frames: 0, done: false, ch: game.superDoge ? 'F' : 'D', replay: (game.runStages || {})[idx] != null } : null; // replays are not timed: a level's first clear time is final
  Stats.send('stage', { s: idx, fire: !!game.superDoge });
  game.stageIdx = idx;
  game.bossDef = idx === 8 ? FINAL_BOSS : BOSSES[idx];
  game.level = genLevel(idx); game.totals[idx] = game.level.enemies.length; game.quitSent = false;
  game.tiles = makeTiles(game.bossDef.pal);
  game.checkpointReached = false; game.bossReached = false;
  respawn();
}
function respawn() {
  const L = game.level;
  let sx = game.bossReached ? L.room * T - 12 * T : game.checkpointReached ? L.checkpoint + 8 : (game.training ? 8 * T : 3 * T); // training starts Doge clear of the phone joystick // died at the boss: restart ~12 tiles before the boss gate, gate in view at the right edge
  if (game.bossReached) while (sx < L.room * T - 3 * T && !L.m[ROWS - 1][Math.floor((sx + 7) / T)]) sx += T; // never over a pit
  // find ground under sx
  let r = 0; const c = Math.floor((sx + 7) / T);
  while (r < ROWS && solid(L.m[r][c])) r++; // skip any ceiling (the boss gate has a roof above it)
  while (r < ROWS && !solid(L.m[r][c])) r++;
  game.player = newPlayer(sx, r * T - 36);
  game.player.beamY = -40;
  game.enemies = []; game.shots = []; game.eshots = []; game.items = []; game.fx = []; game.boss = null;
  if (game.training && L.items) for (const [c, kind] of L.items) game.items.push({ kind, x: c * T - 5, y: 14 * T - 10, w: 10, h: 10, vx: 0, vy: 0, life: 1e9, onGround: true });
  game.spawned = new Set();
  game.doorState = 'closed'; game.bossLocked = false;
  game.camX = game.bossReached ? Math.max(0, L.room * T - W + 26) : Math.max(0, sx - 160);
  game.player.hp = 28;
  for (const k in game.weapons) game.weapons[k] = 28; // every restart refills special-weapon energy (player feedback, Dec 2026)
  game.curWeapon = 'buster';
  setState('ready');
  Audio.play(SONGS[STAGE_SONG[game.stageIdx]]);
}

function hurtPlayer(dmg, fromX, cause) {
  const p = game.player;
  if (p.inv > 0 || p.dead) return;
  game.lastCause = cause || 'other';
  if (game.stageIdx === 3 && dmg > 1) dmg = Math.max(1, Math.round(dmg * 0.7)); // first stage (Smashers Express): hits hurt ~30% less
  p.hp -= dmg; if (game.training) p.hp = Math.max(1, p.hp); p.inv = 90; p.hurt = 20; p.climb = false;
  p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 0.8; p.vy = Math.min(p.vy, -1.5);
  Audio.sfx('hurt'); rumble(0.8, 0.6, 220);
  if (p.hp <= 0) killPlayer();
}
// Where in the level the player is, for death/quit stats: 0, 10, ... 90 (% of the way to the boss door), or 'boss'
function levelSpot() { const L = game.level, p = game.player; if (!L || !p) return '?'; if (game.boss || p.x >= L.room * T) return 'boss'; return Math.min(90, Math.floor(p.x / (L.room * T) * 10) * 10); }
function killPlayer() {
  const p = game.player; if (p.dead) return;
  p.dead = true; p.hp = 0;
  Stats.send('die', { s: game.stageIdx, p: levelSpot(), c: game.lastCause || 'other' }); game.lastCause = null;
  Audio.stop(); defeatFx(p, HERO, FR.HURT[0], '#ffd23f');
  rumble(1, 1, 500);
  setState('dying');
}
// ---- Doge's own defeat: a glow, then a trail of paw prints pads up and away
const DEFEAT_LEN = 150;
function defeatFx(o, id, fr, color, sc = 1) { // o = the fallen character (feet anchor kept on screen for pit falls)
  game.fx.push({ kind: 'defeat', id, fr, x: o.x + o.w / 2, y: Math.min(o.y + o.h, H - 6), flip: o.face < 0, sc, color, life: DEFEAT_LEN });
  Audio.sfx('defeat');
}
// ---- boss defeat: Overload for Lord Brakk; on the eight stage bosses, Giant Paw as Doge and Meltdown as Fire Doge
const BOSSFX_LEN = 230;
// explosion sheets rendered with pixelfx by Patch (MIT, see assets/fx/LICENSE and NOTICE.md): [w, h, columns, frames, pivot x, pivot y]
const FXS = {boom:[301,259,13,68,153,232],pop:[140,141,28,34,83,123],implode:[165,165,24,30,86,86],plasma:[202,184,19,40,104,92],slam:[235,165,17,72,118,125],poof:[82,71,38,38,37,62]};
for (const k in FXS) loadImg('fx_' + k, 'assets/fx/' + k + '.png');
function fxSheet(k, x, y, i, sc = 1, a = 1) { const m = FXS[k], im = IMG['fx_' + k]; i = Math.floor(i); if (i < 0 || i >= m[3] || a <= 0 || !im || !im.naturalWidth) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(im, i % m[2] * m[0], Math.floor(i / m[2]) * m[1], m[0], m[1], Math.round(x - m[4] * sc), Math.round(y - m[5] * sc), Math.round(m[0] * sc), Math.round(m[1] * sc)); ctx.globalAlpha = 1; }
const lo = document.createElement('canvas'); lo.width = W / 2; lo.height = H / 2; const lox = lo.getContext('2d'); // half-size layer: light rays get chunky pixel edges
function bossFx(b) {
  const style = b.def.final ? 'o' : game.superDoge ? 'm' : 'p';
  game.fx.push({ kind: 'bossfx', style, id: b.def.id, x: b.x + b.w / 2, y: Math.min(b.y + b.h, 14 * T), air: Math.max(0, 14 * T - b.y - b.h), flip: b.face < 0, sc: b.phase === 2 ? 2 : 1, color: b.def.weapon ? WEAPONS[b.def.weapon].color : '#ff3b5c', life: BOSSFX_LEN });
  Audio.sfx('boss_' + style);
}
const hsh = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
// Controller rumble for the whole boss defeat: a build-up, full force for 1.7 s from the big hit, then a fade. Sent in short overlapping pieces, so it stops at once if the game is paused.
function bossFxRumble(t, hit) {
  if (t !== hit && (t % 12 !== 1 || (t < hit && hit - t < 4))) return;
  const u = t - hit, k = u < 0 ? 0.2 + 0.35 * t / hit : u < 102 ? 1 : Math.max(0, 1 - (u - 102) / (BOSSFX_LEN - hit - 102));
  if (k > 0.05) rumble(k, u < 0 ? k * 0.8 : k, 260);
}
function bossFxShake(f) { // timing of the screen shake
  const t = BOSSFX_LEN - f.life, hit = { m: 88, o: 96, p: 34 }[f.style];
  bossFxRumble(t, hit);
  if (t === hit) { game.shakeAmp = 12; game.shake = 34; }
  else if (t < hit && ((f.style === 'm' && t > 14 && t % 14 < 5) || (f.style === 'o' && t > 40 && t < 80))) { game.shakeAmp = 3; game.shake = 2; }
  else if (t > hit && t % 9 === 0) game.shakeAmp = Math.max(4, (game.shakeAmp || 4) * 0.75);
  if (f.life <= 1) game.shakeAmp = 4;
}
function flashScreen(a) { if (a <= 0) return; ctx.globalAlpha = Math.min(0.9, a); ctx.fillStyle = '#fff'; ctx.fillRect(-10, -10, W + 20, H + 20); ctx.globalAlpha = 1; }
function chunks(f, x, y, t, sz, pow) { // big pieces of the boss's own sprite, thrown out, falling and bouncing
  const im = IMG['d' + f.id]; if (!im || !im.naturalWidth || t < 0 || t > 84) return;
  const sc = f.sc, gy = y;
  for (let j = 3; j < 8; j++) for (let i = 1; i < 7; i++) {
    const h = hsh(i * 9 + j * 31), h2 = hsh(i * 17 + j * 5 + 3), x0 = (i * 12 + 6 - 48) * sc, y0 = (j * 12 + 6 - 88) * sc;
    let vx = (x0 / (14 * sc) + (h - 0.5) * 3) * pow, vy = -(2.6 + h2 * 4.2) * pow, py = y0 + vy * t + 0.13 * t * t, px2 = x0 + vx * t;
    if (py > -4) { const tl = (-vy + Math.sqrt(Math.max(0, vy * vy - 0.52 * (y0 + 4)))) / 0.26, q = t - tl, v2 = 2 + h2 * 1.4; py = -4 - Math.max(0, v2 * q - 0.13 * q * q); px2 = x0 + vx * tl + vx * 0.45 * Math.min(q, v2 / 0.13); }
    if (t > 60 && (t + i + j) % 4 < 2) continue;
    ctx.save(); ctx.translate(Math.round(x + (f.flip ? -px2 : px2)), Math.round(gy + py)); ctx.rotate(t * (h - 0.5) * 0.35); if (f.flip) ctx.scale(-1, 1);
    ctx.drawImage(im, FR.HURT[0] * 96 + i * 12, j * 12, 12, 12, -6 * sc, -6 * sc, 12 * sc, 12 * sc); ctx.restore();
  }
}
function drawBossFx(f) {
  const t = BOSSFX_LEN - f.life, x = Math.round(f.x - game.camX), y = Math.round(f.y), gy = Math.round(f.y + f.air), sc = f.sc, cy = y - 24 * sc;
  const body = (dx = 0, dy = 0) => drawDegen(f.id, FR.HURT[0], x + dx, y + dy, f.flip, sc);
  const hot = (dx, dy) => { body(dx, dy); ctx.globalCompositeOperation = 'lighter'; body(dx, dy); body(dx, dy); ctx.globalCompositeOperation = 'source-over'; };
  if (f.style === 'm') { // MELTDOWN: explosions chain across the boss, then one huge blast throws the pieces across the room
    if (t < 88) {
      const j = t < 14 ? 0 : 1 + t / 40; const dx = Math.round((hsh(t) - 0.5) * 2 * j), dy = 0;
      (t < 8 || (t > 58 && t % 20 < 8) ? hot : body)(dx, dy);
      for (let n = 0; n < 11; n++) { const u = t - 14 - n * 7 + n * n * 0.15; if (u >= 0) fxSheet('pop', x + (hsh(n * 3) - 0.5) * 54 * sc, y - (4 + hsh(n * 7 + 2) * 40) * sc, u / 2, 0.8 + n * 0.05 + (sc - 1) * 0.5); }
    } else {
      const u = t - 88, q = u / 2; fxSheet('boom', x, gy, q < 40 ? q : 40 + (q - 40) / 2, sc > 1 ? 1.15 : 0.95, f.life / 30);
      chunks(f, x, gy, u, 12, 1);
      flashScreen(0.95 - u / 14);
    }
  } else if (f.style === 'o') { // OVERLOAD: the room goes dark, light tears out of the boss, it caves in to a spark... then a pillar of light
    const dark = t < 96 ? Math.min(0.78, t / 36) : Math.max(0, 0.78 - (t - 96) / 40); ctx.globalAlpha = dark; ctx.fillStyle = '#05020c'; ctx.fillRect(-10, -10, W + 20, H + 20); ctx.globalAlpha = 1;
    const lift = -Math.min(34, Math.max(0, t - 10) * 0.6), oy = cy + lift;
    if (t < 80) {
      const n = Math.min(11, Math.floor(Math.max(0, t - 12) / 5));
      lox.setTransform(1, 0, 0, 1, 0, 0); lox.clearRect(0, 0, lo.width, lo.height); lox.setTransform(0.5, 0, 0, 0.5, 0, 0);
      for (let k = 0; k < n; k++) { const an = k * 2.399 + t * 0.012 * (k % 2 ? 1 : -1), L = Math.min(420, (t - 12 - k * 5) * 16), w = 0.045 + 0.035 * hsh(k); for (const [c, q] of [[shade(f.color, 0.55), 1.5], [f.color, 1], ['#ffffff', 0.4]]) { lox.fillStyle = c; lox.beginPath(); lox.moveTo(x, oy); lox.lineTo(x + Math.cos(an - w * q) * L, oy + Math.sin(an - w * q) * L); lox.lineTo(x + Math.cos(an + w * q) * L, oy + Math.sin(an + w * q) * L); lox.fill(); } }
      ctx.globalAlpha = 0.85; ctx.imageSmoothingEnabled = false; ctx.drawImage(lo, 0, 0, W, H); ctx.globalAlpha = 1;
      for (let k = 0; k < 22; k++) { const q = (t * 1.3 + k * 13) % 44, d = (44 - q) * 3.2 * sc, an = k * 1.7; if (t < 16) break; ctx.fillStyle = k % 2 ? '#fff' : f.color; ctx.fillRect(Math.round(x + Math.cos(an) * d), Math.round(oy + Math.sin(an) * d), 3, 3); }
      const j = Math.round((hsh(t) - 0.5) * t / 14); if (t < 68) (t > 30 ? hot : body)(j, lift); else { const k = Math.max(0.04, (80 - t) / 12); ctx.save(); ctx.translate(x, oy); ctx.scale(k, k); ctx.translate(-x, -oy); hot(0, lift); ctx.restore(); }
      fxSheet('implode', x, oy, (t - 36) / 2, sc > 1 ? 1.5 : 1.1);
    } else if (t < 96) { fxSheet('implode', x, oy, (t - 36) / 2, sc > 1 ? 1.5 : 1.1); const z = 3 + (t % 4 < 2 ? 1 : 0); ctx.fillStyle = '#fff'; ctx.fillRect(x - z, oy - 1, z * 2, 2); ctx.fillRect(x - 1, oy - z, 2, z * 2); } // a beat of silence
    else {
      const u = t - 96, pw = (u < 8 ? u / 8 : Math.max(0, 1 - (u - 8) / 46)) * 62 * (sc > 1 ? 1.5 : 1);
      if (pw > 0) for (let yy = -8; yy < gy; yy += 4) { const j = (hsh(yy * 3 + Math.floor(u / 3)) - 0.5) * 8, flare = Math.max(0, 1 - (gy - yy) / 34) ** 2 * 26 * Math.min(1, pw / 30); // ragged-edged column that flares at the floor
        for (const [c, q] of [[shade(f.color, 0.5), 1.18], [f.color, 0.95], [shade(f.color, 1.6), 0.72], ['#ffffff', 0.5]]) { const hw = Math.max(1, Math.round(pw * q + j * q + flare * q)); ctx.fillStyle = c; ctx.fillRect(x - hw, yy, hw * 2, 4); } }
      fxSheet('plasma', x, oy, u / 2.4, sc > 1 ? 1.9 : 1.5); fxSheet('slam', x, gy, u / 2, sc > 1 ? 1.4 : 1.15);
      for (let k = 0; k < 46; k++) { const q = u - 6 - hsh(k) * 26; if (q < 0) continue; const py = -6 + q * (2.2 + hsh(k + 9) * 2), px2 = x + (hsh(k + 77) - 0.5) * 330 + Math.sin(q / 8 + k) * 4; if (py > gy - 2) continue; ctx.fillStyle = k % 3 ? f.color : '#fff'; ctx.fillRect(Math.round(px2), Math.round(py), 3, 3); } // glittering rain in the weapon's color
      flashScreen(0.95 - u / 14);
    }
  } else { // GIANT PAW: a colossal Doge paw drops from the sky and flattens the boss
    const Z = sc > 1 ? 4 : 3, footW = 40 * Z, flat = () => { const k = t < 112 ? 0 : (t - 112) / 24; ctx.save(); ctx.translate(x, gy); ctx.scale(1.75, 0.13 + (k > 0 ? 0.05 * Math.sin(t) : 0)); ctx.translate(-x, -y); (t > 104 && t % 8 < 4 ? hot : body)(0, 0); ctx.restore(); };
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#05020c'; if (t < 96) { const k = Math.min(1, t / 30); ctx.beginPath(); ctx.ellipse(x, gy, footW * 0.62 * k, 5 * k, 0, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; // its shadow grows first
    if (t < 33) body(t > 10 ? Math.round((hsh(t) - 0.5) * 3) : 0); else if (t < 132) flat();
    if (t >= 34) fxSheet('slam', x, gy + 2, (t - 34) / 2, sc > 1 ? 1.9 : 1.55, (150 - t) / 24); // dust and rubble burst out from under the paw
    const fall = t < 26 ? null : t < 34 ? (1 - (t - 26) / 8) * 260 : t < 84 ? 0 : Math.pow((t - 84) / 24, 2) * 260;
    if (fall !== null && fall < 262) { const by = gy - fall; const cell = (cx2, cyy, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + cx2 * Z), Math.round(by - cyy * Z), Z, Z); };
      const inFoot = (i, j) => { const q = j < 0 || j > 13 ? 0 : j < 2 ? 18 + j : j < 9 ? 20 : 20 - (j - 8) * 1.6; return Math.abs(i + 0.5) < q; }, inLeg = (i, j) => j > 9 && Math.abs(i + 0.5) < 11 + (j > 60 ? 0 : 0), ins = (i, j) => j >= 0 && (inFoot(i, j) || inLeg(i, j));
      for (let j = 1; j < 90; j++) { if (by - j * Z < -Z * 2) break; for (let i = -21; i < 21; i++) if (ins(i, j - 1)) { const edge = !ins(i - 1, j - 1) || !ins(i + 1, j - 1) || !ins(i, j) || j === 1, toe = j < 8 && (Math.abs(i + 7) < 1 || Math.abs(i - 6) < 1); cell(i, j, edge || toe ? '#1b1430' : j > 24 + ((i + 40) % 4 < 2 ? 1 : 0) ? (i > 6 ? '#d9601a' : '#f7842a') : i > 13 || j < 3 ? '#cfcfe0' : '#ffffff'); } } }
    if (t >= 34 && t < 44) flashScreen(0.75 - (t - 34) / 11);
    if (t >= 132) { const u = t - 132; fxSheet('poof', x, gy, u / 2, sc > 1 ? 2 : 1.5); for (let k = 0; k < 20; k++) { const an = -Math.PI * (0.1 + 0.8 * hsh(k)), v = 2 + hsh(k + 3) * 3.4, px2 = x + Math.cos(an) * v * u, py = gy - 8 + Math.sin(an) * v * u + 0.06 * u * u; if (py > gy) continue; ctx.fillStyle = k % 2 ? f.color : '#ffd23f'; ctx.fillRect(Math.round(px2), Math.round(py), 4, 4); } }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const PAW = ['...##.##...', '...##.##...', '##.##.##.##', '##.......##', '##..###..##', '...#####...', '..#######..', '..#######..', '...##.##...'];
function drawPaw(x, y, u, c, dark) { // one pixel paw print, centered
  for (const [col, d] of dark ? [[dark, 1], [c, 0]] : [[c, 0]]) for (let r = 0; r < 9; r++) for (let k = 0; k < 11; k++) if (PAW[r][k] === '#') { ctx.fillStyle = col; const X = Math.round(x + (k - 5.5) * u), Y = Math.round(y + (r - 4.5) * u); ctx.fillRect(X + d, Y + d, Math.round(x + (k - 4.5) * u) - X, Math.round(y + (r - 3.5) * u) - Y); }
}
function drawDefeat(f) {
  const t = DEFEAT_LEN - f.life, x = Math.round(f.x - game.camX), y = Math.round(f.y), sc = f.sc, dir = f.flip ? 1 : -1; // debris blows backwards
  const body = () => { drawDegen(f.id, f.fr, x, y, f.flip, sc); };
  const glow = () => { body(); ctx.globalCompositeOperation = 'lighter'; body(); body(); body(); ctx.globalCompositeOperation = 'source-over'; };
  if (t < 22) { (t % 6 < 3 ? glow : body)(); return; }
  if (t < 30) { const k = (30 - t) / 8; ctx.save(); ctx.translate(x, y); ctx.scale(1 + (1 - k) * 0.5, k); ctx.translate(-x, -y); glow(); ctx.restore(); }
  for (let n = 0; n < 9; n++) { const a = t - 26 - n * 9; if (a < 0 || a > 46) continue;
    const px2 = x - dir * (n * 7 * sc) + (n % 2 ? 9 : -9) * sc, py = y - 10 - n * 17 * Math.min(1.35, sc);
    if (a > 32 && a % 4 < 2) continue; drawPaw(px2, py + (a < 4 ? 3 - a : 0), a < 5 ? 2 : (sc > 1 ? 2 : 1.5), a < 5 ? '#ffffff' : f.color, '#0b0716'); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function fireWeapon() {
  const p = game.player, wk = game.curWeapon;
  const mine = game.shots.filter(s => s.weapon === wk);
  const cx = p.x + p.w / 2 + p.face * 26, cy = p.y + 13;
  const energy = game.weapons[wk];
  const spend = n => { if (wk === 'buster') return true; if (game.weapons[wk] < n) return false; game.weapons[wk] = Math.max(0, game.weapons[wk] - n); return true; };
  const add = s => game.shots.push(Object.assign({ team: 'p', weapon: wk, t: 0, life: 120, pierce: false, near: true }, s));
  switch (wk) {
    case 'buster': if (game.superDoge) { if (mine.length >= 10) return; [-0.3, -0.15, 0, 0.15, 0.3].forEach(a => add({ kind: 'spread', x: cx - 4, y: cy - 4, w: 8, h: 8, vx: p.face * Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, dmg: 3, super: true })); break; }
      if (mine.length >= 3) return; add({ kind: 'pellet', x: cx - 3, y: cy - 2, w: 6, h: 5, vx: p.face * 6, vy: 0, dmg: 1 }); break;
    case 'blade': if (mine.length >= 2 || !spend(1)) return; add({ kind: 'blade', x: cx - 6, y: cy - 6, w: 12, h: 12, vx: p.face * 6.5, vy: 0, dmg: 2, pierce: true }); break;
    case 'horn': if (mine.length >= 6 || !spend(1)) return; [-0.32, 0, 0.32].forEach(a => add({ kind: 'spread', x: cx - 4, y: cy - 4, w: 8, h: 8, vx: p.face * Math.cos(a) * 5, vy: Math.sin(a) * 5, dmg: 2 })); break;
    case 'case': if (mine.length >= 1 || !spend(2)) return; add({ kind: 'bomb', x: cx - 5, y: cy - 6, w: 10, h: 9, vx: p.face * 3.2, vy: -4.2, dmg: 3, grav: 0.25 }); break;
    case 'lasso': if (mine.length >= 1 || !spend(1)) return; add({ kind: 'boomer', x: cx - 7, y: cy - 7, w: 14, h: 14, vx: p.face * 6.5, vy: 0, dmg: 2, pierce: true, owner: p, dir: p.face, life: 200 }); break;
    case 'visor': if (mine.length >= 1 || !spend(2)) return; add({ kind: 'laser', x: cx - 12, y: cy - 2, w: 26, h: 4, vx: p.face * 10, vy: 0, dmg: 3, pierce: true }); Audio.sfx('laser'); return;
    case 'coin': if (mine.length >= 5 || !spend(0.5)) return; add({ kind: 'coin', x: cx - 3, y: cy - 3, w: 6, h: 6, vx: p.face * 7, vy: 0, dmg: 1 }); break;
    case 'moon': if (mine.length >= 2 || !spend(1)) return; add({ kind: 'wave', x: cx - 5, y: cy - 5, w: 10, h: 10, vx: p.face * 4.5, vy: 0, dmg: 2, baseY: cy - 5, amp: 18 }); break;
    case 'plasma': {
      const orbit = mine.filter(s => s.orbit);
      if (orbit.length) { orbit.forEach(s => { s.orbit = false; s.near = true; s.vx = p.face * 6; s.vy = 0; s.life = 90; }); Audio.sfx('shoot'); return; }
      if (mine.length || !spend(3)) return;
      for (let i = 0; i < 4; i++) add({ kind: 'ring', x: cx, y: cy, w: 10, h: 10, vx: 0, vy: 0, dmg: 3, pierce: true, orbit: true, ang: i * Math.PI / 2, owner: p, life: 9999 });
      break;
    }
  }
  p.shootT = 16;
  Audio.sfx('shoot');
}

function updatePlayer() {
  const p = game.player; if (p.dead) return;
  if (p.inv > 0) p.inv--;
  const L = game.level;
  if (p.hurt > 0) {
    p.hurt--; p.vy = Math.min(p.vy + 0.32, 7); moveBody(p);
    return;
  }
  const both = keys.left && keys.right;
  const left = keys.left && !(both && lastLR === 'right') && !game.autoWalk, right = (keys.right && !(both && lastLR === 'left') && !game.autoWalk) || game.autoWalk;
  if (game.tip) { if (left || right) game.tip.m = 1; if (pressed.jump) game.tip.j = 1; if (pressed.shoot) game.tip.s = 1; } // first-stage control prompt: tick off each move once used
  const cx = p.x + p.w / 2;
  if (p.climb) {
    p.vx = 0; p.vy = 0;
    if (left) p.face = -1; if (right) p.face = 1;
    if (p.shootT <= 0) { if (keys.up) p.vy = -1.4; else if (keys.down) p.vy = 1.4; }
    p.y += p.vy;
    const c = Math.floor(cx / T);
    const feetR = Math.floor((p.y + p.h - 1) / T);
    if (keys.up && tileAt(c, feetR) !== 2 && tileAt(c, feetR + 1) === 2) { p.y = (feetR + 1) * T - p.h; p.climb = false; p.onGround = true; p.dropLadder = false; }
    else if (!overlapsType(p.x + 3, p.y, p.w - 6, p.h, 2)) { p.climb = false; p.dropLadder = false; }
    if (keys.down && overlapsSolid(p.x, p.y + 1, p.w, p.h)) { p.climb = false; p.y = Math.floor((p.y + p.h) / T) * T - p.h; }
    if (pressed.jump) { p.climb = false; p.dropLadder = true; }
    if (p.vy !== 0) p.anim++;
  } else {
    p.vx = 0;
    const spd = game.superDoge ? 2.8 : 2;
    if (left) { p.vx = -spd; p.face = -1; }
    if (right) { p.vx = spd; p.face = 1; }
    // ladder grab
    const lc = Math.floor(cx / T);
    if (keys.up && overlapsType(cx - 2, p.y + 6, 4, p.h - 10, 2)) { p.climb = true; p.x = lc * T + 8 - p.w / 2; p.vy = 0; return; }
    if (keys.down && p.onGround && isLadderTop(lc, Math.floor((p.y + p.h + 2) / T))) { p.climb = true; p.dropLadder = true; p.x = lc * T + 8 - p.w / 2; p.y += 6; return; }
    if (pressed.jump && p.onGround && !game.autoWalk) { p.vy = game.superDoge ? -7.7 : -6.6; Audio.sfx('jump'); }
    if (!keys.jump && p.vy < -1.5) p.vy = -1.5; // variable jump height
    p.vy = Math.min(p.vy + 0.32, 7);
    p.dropLadder = false;
    moveBody(p);
    if (p.justLanded) Audio.sfx('land');
    if (p.vx !== 0 && p.onGround) p.anim++;
  }
  if (p.shootT > 0) p.shootT--;
  if (!game.autoWalk) {
    if (pressed.shoot) fireWeapon();
    else if (keys.shoot && game.curWeapon === 'coin' && game.t % 7 === 0) fireWeapon();
  }
  // hazards
  if (overlapsType(p.x + 2, p.y + 4, p.w - 4, p.h - 4, 3)) { game.lastCause = 'spikes'; killPlayer(); }
  if (p.y > H + 20) { game.lastCause = 'pit'; killPlayer(); }
  // checkpoint
  if (!game.checkpointReached && p.x > L.checkpoint) game.checkpointReached = true;
  // boss door
  const doorX = L.room * T;
  if (!game.bossLocked && game.doorState === 'closed' && p.x + p.w >= doorX - 2 && p.y + p.h > 11 * T) {
    game.doorState = 'opening'; game.doorOpen = 0; game.autoWalk = true; Audio.sfx('door'); game.bossReached = true;
  }
  if (game.autoWalk && game.doorState === 'open' && p.x > doorX + 40) {
    game.autoWalk = false; game.doorState = 'closed'; game.bossLocked = true; Audio.sfx('door');
    if (game.training) { setState('traindone'); return; } // empty boss room: celebrate, then on to boss select
    spawnBoss();
  }
}

// ---------------------------------------------------------------- enemies
function spawnEnemies() {
  const L = game.level;
  L.enemies.forEach((e, i) => {
    if (game.spawned.has(i)) return;
    if (e.x > game.camX + W + 8 || e.x < game.camX - 24) return;
    if (e.x < game.camX + W - 8 && e.x > game.camX + 8) return; // only spawn at screen edges
    game.spawned.add(i);
    const base = { x: e.x, y: e.y, vx: 0, vy: 0, w: 14, h: 36, face: -1, t: 0, anim: 0, flash: 0, onGround: false, type: e.type, id: e.id, idx: i };
    if (e.type === 'walker') Object.assign(base, { hp: 2, speed: 1.0 });
    if (e.type === 'hopper') Object.assign(base, { hp: 3, speed: 1.6 });
    if (e.type === 'shooter') Object.assign(base, { hp: 4, speed: 0 });
    if (e.type === 'flyer') { Object.assign(base, { hp: 1, w: 20, h: 16, baseY: e.y, speed: game.stageIdx === 8 ? 1.2 : 0.55, // slower coin bots (the Citadel keeps its original speed)
      cx: e.x + 10, cy: e.y + 8 }); botBox(base); }
    if (e.type === 'walker' || e.type === 'hopper' || e.type === 'shooter') { // Nifty Smashers tribe attack (shooters alternate with the pink gun)
      base.tribe = (typeof TRIBE !== 'undefined' && TRIBE[e.id]) || '';
      base.atkCd = 45 + ((i * 37) % 50); base.atk = null;
      if (base.tribe === 'C') base.speed *= 1.3; // cats are quicker
      base.nShots = 0;
    }
    game.enemies.push(base);
  });
}
// ---- Nifty Smashers tribe attacks (moving enemies only) ----
// Human: lobbed bomb (fuse, then blast)  Ape: banana toss (bounces once)  Frog: tongue lash
// Alien: pre-teleport flash -> expanding shock ring  Cat: crouch + pounce  Doge: Dogecoin roll
const TRIBE_ATK = {
  H: { range: 150, wind: 20, cd: 150 }, A: { range: 170, wind: 14, cd: 95 }, F: { range: 112, wind: 20, cd: 110 },
  L: { range: 100, wind: 34, cd: 150 }, C: { range: 120, wind: 14, cd: 90 }, D: { range: 170, wind: 18, cd: 150 }
};
function tribeAttack(e, p, dx, force) {
  const cfg = TRIBE_ATK[e.tribe]; if (!cfg) return false;
  const dy = (p.y + p.h / 2) - (e.y + e.h / 2);
  if (!e.atk) {
    if (e.atkCd > 0) { e.atkCd--; return false; }
    if (!e.onGround || p.dead) return false;
    if (!force && (Math.abs(dx) > cfg.range || Math.abs(dy) > 70)) return false;
    if (!force && e.tribe === 'F' && Math.abs(dy) > 22) return false; // tongue only reaches straight ahead
    if (!force && (e.x < game.camX + 4 || e.x > game.camX + W - 18)) return false; // only on screen
    e.face = dx < 0 ? -1 : 1;
    e.atk = { kind: { H: 'bomb', A: 'banana', F: 'tongue', L: 'flash', C: 'pounce', D: 'roll' }[e.tribe], ph: 0, t: 0 };
  }
  const a = e.atk; a.t++;
  const cx = e.x + e.w / 2, end = (cd) => { e.atk = null; e.atkCd = cd; };
  switch (a.kind) {
    case 'bomb': case 'banana': {
      e.vx = 0;
      if (a.t === cfg.wind) {
        const tx = Math.max(-150, Math.min(150, dx)), g = a.kind === 'bomb' ? 0.24 : 0.22, vy = a.kind === 'bomb' ? -4.6 : -3.6;
        const hgt = (e.y + e.h) - (e.y - 10), air = (-vy + Math.sqrt(vy * vy + 2 * g * hgt)) / g, vx = Math.max(-3.2, Math.min(3.2, tx / air)) || e.face * 1.5;
        if (a.kind === 'bomb') game.eshots.push({ kind: 'ebomb', x: cx - 5 + e.face * 8, y: e.y - 20, w: 10, h: 10, vx, vy, grav: g, dmg: 4, life: 400, t: 0, fuse: 0, pierce: true });
        else game.eshots.push({ kind: 'banana', x: cx - 5 + e.face * 8, y: e.y - 18, w: 11, h: 9, vx: vx * 1.15, vy, grav: g, dmg: 2, life: 220, t: 0, bounces: 1 });
        Audio.sfx('jump');
      }
      if (a.t >= cfg.wind + 16) end(cfg.cd);
      return true;
    }
    case 'tongue': {
      e.vx = 0;
      if (a.t === cfg.wind) { a.shot = { kind: 'tongue', owner: e, face: e.face, len: 0, x: cx, y: e.y + 14, w: 1, h: 6, vx: 0, vy: 0, dmg: 3, life: 30, t: 0, pierce: true }; game.eshots.push(a.shot); Audio.sfx('lasso'); }
      if (a.t >= cfg.wind + 32) end(cfg.cd);
      return true;
    }
    case 'flash': {
      e.vx = 0;
      if (a.t === cfg.wind) { game.eshots.push({ kind: 'ering', cx: cx, cy: e.y + e.h / 2, r: 8, x: cx, y: e.y, w: 1, h: 1, vx: 0, vy: 0, dmg: 3, life: 34, t: 0, pierce: true }); Audio.sfx('beam'); }
      if (a.t >= cfg.wind + 24) end(cfg.cd);
      return true;
    }
    case 'pounce': {
      if (a.ph === 0) { e.vx = 0; if (a.t >= cfg.wind) { a.ph = 1; e.vy = -5.6; e.vx = e.face * 3.6; e.onGround = false; Audio.sfx('jump'); } return true; }
      if (e.onGround && a.t > cfg.wind + 4) { end(cfg.cd); e.vx = 0; return true; }
      e.vx = e.face * 3.6; e.anim++; return true;
    }
    case 'roll': {
      if (a.ph === 0) { e.vx = 0; e.anim++; if (a.t >= cfg.wind) { a.ph = 1; a.t = 0; Audio.sfx('coin'); } return true; }
      if (e.onGround) {
        const ahead = Math.floor((e.x + (e.face > 0 ? e.w + 2 : -2)) / T), below = Math.floor((e.y + e.h + 4) / T);
        if (e.hitWall || !solid(tileAt(ahead, below))) e.face *= -1;
      }
      e.vx = e.face * 4.2; a.spin = (a.spin || 0) + e.face * 0.42;
      if (a.t >= 80) end(cfg.cd);
      return true;
    }
  }
  return false;
}
function updateEnemies() {
  const p = game.player;
  for (const e of game.enemies) {
    e.t++; if (e.flash > 0) e.flash--;
    const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
    if (e.type === 'flyer') {
      e.face = dx < 0 ? -1 : 1;
      // smooth steering: velocities ease toward their targets so the bot glides instead of starting/stopping abruptly
      let tvx = e.face * e.speed * (Math.abs(dx) > 8 ? 1 : 0);
      for (const o of game.enemies) if (o !== e && o.type === 'flyer') { const d = e.cx - o.cx; if (Math.abs(d) < 30 && Math.abs(e.cy - o.cy) < 30) tvx += (d >= 0 ? 1 : -1) * 0.45 * (1 - Math.abs(d) / 30); } // spread out instead of clumping
      e.svx = (e.svx || 0) + (tvx - (e.svx || 0)) * 0.06;
      e.cx += e.svx;
      // stay on Doge's firing line: ease toward his buster height (body centre = cy + 3, pellets fly at p.y + 13), with a gentle bob
      if (p.onGround || p.climb || e.lineY === undefined) e.lineY = p.y; // follow Doge's standing height, not every jump arc
      // sweep the whole shooting range: from Doge's standing buster height (lineY + 10) up to his jump-apex shot (~62px higher; full jump = 68px), ~4s per cycle
      const ph = e.ph === undefined ? (e.ph = Math.asin(Math.max(-1, Math.min(1, (e.cy - (e.lineY + 10 - 31)) / 31)))) : e.ph; // start the sweep wherever the bot already is
      const line = e.lineY + 10 - 31 + Math.sin(e.t / 40 + ph) * 31;
      const tvy = Math.max(-0.9, Math.min(0.9, (line - e.cy) * 0.06));
      e.svy = (e.svy || 0) + (tvy - (e.svy || 0)) * 0.08;
      e.cy += e.svy;
      botBox(e);
    } else {
      if ((e.type === 'walker' || e.type === 'hopper') && tribeAttack(e, p, dx)) {
        // attack in progress controls movement
      } else if (e.type === 'walker') {
        if (e.onGround) {
          if (e.t < 3) e.face = dx < 0 ? -1 : 1;
          const ahead = Math.floor((e.x + (e.face > 0 ? e.w + 2 : -2)) / T), below = Math.floor((e.y + e.h + 4) / T);
          if (e.hitWall || !solid(tileAt(ahead, below))) e.face *= -1;
        }
        e.vx = e.face * e.speed; e.anim++;
      } else if (e.type === 'hopper') {
        if (e.onGround) { e.vx = 0; if (e.t % 70 === 0) { e.face = dx < 0 ? -1 : 1; e.vy = -6; e.vx = e.face * e.speed; } }
        e.anim++;
      } else if (e.type === 'shooter' && e.atk) {
        tribeAttack(e, p, dx); // stationary Degen mid tribe attack
      } else if (e.type === 'shooter') {
        e.face = dx < 0 ? -1 : 1; e.vx = 0;
        let fired = false;
        if (e.t % 110 === 60 && Math.abs(dx) < W * 0.7 && e.tribe && TRIBE_ATK[e.tribe]) {
          // Citadel: tribe attack every time. Other stages: tribe attack first, then the pink gun, alternating.
          const useTribe = game.stageIdx === 8 || e.nShots % 2 === 0;
          e.nShots++;
          if (useTribe && e.onGround) { e.atkCd = 0; fired = tribeAttack(e, p, dx, true); }
          if (useTribe && !fired) e.nShots--;
          if (fired) e.shootT = 0;
        }
        if (!fired && e.t % 110 === 60 && Math.abs(dx) < W * 0.7 && (game.stageIdx !== 8 || !e.tribe)) {
          const ang = Math.atan2((p.y + 18) - (e.y + 18), dx);
          game.eshots.push({ kind: 'epellet', x: e.x + e.w / 2 + e.face * 24 - 3, y: e.y + e.h - 24, w: 6, h: 6, vx: Math.cos(ang) * 2.6, vy: Math.sin(ang) * 2.6, dmg: 3, life: 200, t: 0, color: '#ff5c8a' });
          e.shootT = 22;
        }
        if (e.shootT > 0) e.shootT--;
      }
      e.vy = Math.min(e.vy + 0.32, 7);
      moveBody(e, true);
      if (e.y > H + 40) { e.dead = true; game.spawned.delete(e.idx); } // fell in a pit: can respawn so a 100% clear stays possible
    }
    const body = e.type === 'flyer' ? { x: Math.round(e.cx) - 10, y: Math.round(e.cy) - 8, w: 20, h: 16 } : e.atk && e.atk.kind === 'roll' && e.atk.ph === 1 ? { x: e.x - 4, y: e.y + e.h - 22, w: e.w + 8, h: 22 } : e; // flyer: original small contact box
    if (rect(body, p) && !p.dead) hurtPlayer(e.type === 'flyer' ? 3 : 4, e.x + e.w / 2, 'enemy: ' + e.type);
    if (e.x < game.camX - 120 || e.x > game.camX + W + 160) { e.dead = true; game.spawned.delete(e.idx); }
  }
  game.enemies = game.enemies.filter(e => !e.dead);
}
function killEnemy(e) {
  e.dead = true;
  if (e.idx !== undefined) game.kills[game.stageIdx].add(e.idx);
  game.fx.push({ kind: 'pop', x: e.x + e.w / 2, y: e.y + e.h / 2, life: 18 });
  Audio.sfx('boom');
  const r = Math.random();
  if (r < 0.18) dropItem(e, 'hp_s'); else if (r < 0.26) dropItem(e, 'hp_l'); else if (r < 0.34) dropItem(e, 'wp_s'); else if (r < 0.39) dropItem(e, 'wp_l'); else if (r < 0.41) dropItem(e, 'life');
}
function dropItem(e, kind) { game.items.push({ kind, x: e.x + e.w / 2 - 5, y: e.y + e.h / 2, w: 10, h: 10, vx: 0, vy: -2, life: 420, onGround: false }); }

// ---------------------------------------------------------------- boss
function spawnBoss() {
  for (const n in FXS) { const im = IMG['fx_' + n]; if (im && im.naturalWidth) { ctx.globalAlpha = 0.01; ctx.drawImage(im, 0, 0, im.width, im.height, 0, 0, 1, 1); ctx.globalAlpha = 1; } } // upload the explosion sheets before the fight so the finish doesn't hitch on phones
  const L = game.level, d = game.bossDef;
  game.boss = { def: d, x: (L.room + 22) * T, y: -60, w: 18, h: 36, vx: 0, vy: 0, face: -1, hp: 0, maxHp: d.hp || 28, state: 'drop', t: 0, inv: 0, onGround: false, pi: 0, queue: [], phase: 1, anim: 0 };
  Audio.stop();
  setState('bossintro');
}
function bossDamage(wk) {
  const d = game.bossDef;
  if (d.final) return wk === 'plasma' ? 3 : wk === 'buster' ? 1 : 2;
  if (wk === d.weak) return 6; // 28 HP bar: weakness defeats a boss in 5 hits
  if (wk === 'buster') return 1;
  if (wk === d.weapon) return 0;
  return 1;
}
function bossFire(b, kind) {
  const p = game.player;
  const cx = b.x + b.w / 2, cy = b.y + 18;
  const dx = (p.x + p.w / 2) - cx, dy = (p.y + 18) - cy;
  const ang = Math.atan2(dy, dx);
  const E = s => game.eshots.push(Object.assign({ t: 0, life: 260, dmg: 4 }, s));
  Audio.sfx('bossfire');
  switch (kind) {
    case 'blade':
      E({ kind: 'blade', x: cx - 6, y: cy - 6, w: 12, h: 12, vx: b.face * 4.2, vy: 0, color: '#dfe7ef' });
      b.queue.push({ at: 14, fn: () => E({ kind: 'blade', x: b.x + b.w / 2 - 6, y: b.y + 8, w: 12, h: 12, vx: b.face * 3.6, vy: -1.6, grav: 0.06, color: '#dfe7ef' }) });
      break;
    case 'horn': [-0.42, -0.14, 0.14, 0.42].forEach(a => E({ kind: 'spread', x: cx - 4, y: cy - 4, w: 8, h: 8, vx: Math.cos(ang + a) * 3.2, vy: Math.sin(ang + a) * 3.2, color: '#7dff6a' })); break;
    case 'case': {
      const tt = 52, g = 0.25;
      [0, 1].forEach(k => b.queue.push({ at: k * 26, fn: () => { const px = p.x + p.w / 2 + (k ? p.vx * 12 : 0); E({ kind: 'bomb', x: b.x + b.w / 2 - 5, y: b.y + 8, w: 10, h: 9, vx: (px - (b.x + b.w / 2)) / tt, vy: -g * tt / 2 - 0.8, grav: g, color: '#8b5a2b' }); } }));
      break;
    }
    case 'lasso': E({ kind: 'boomer', x: cx - 7, y: cy - 7, w: 14, h: 14, vx: b.face * 5, vy: dy / 60, owner: b, dir: b.face, color: '#c98a4b', life: 220 }); break;
    case 'visor': { const ey = b.y + b.h - 34; /* visor eye line (sprite row 54) */ E({ kind: 'laser', x: b.face > 0 ? cx + 8 : cx - 8 - 26, y: ey - 2, w: 26, h: 5, vx: b.face * 7, vy: 0, color: '#ff3b5c' }); Audio.sfx('laser'); break; }
    case 'coin': for (let k = 0; k < 5; k++) b.queue.push({ at: k * 8, fn: () => { const a2 = Math.atan2((p.y + 18) - (b.y + 18), (p.x + p.w / 2) - (b.x + b.w / 2)); E({ kind: 'coin', x: b.x + b.w / 2 - 3, y: b.y + 16, w: 7, h: 7, vx: Math.cos(a2) * 3.8, vy: Math.sin(a2) * 3.8, color: '#ffc42e', dmg: 3 }); } }); break;
    case 'moon': [0, 1].forEach(k => E({ kind: 'wave', x: cx - 6, y: cy - 6, w: 12, h: 12, vx: b.face * 2.8, vy: 0, baseY: cy - 6, amp: 34, phase: k * Math.PI, color: '#7fd6ff' })); break;
    case 'plasma':
      for (let i = 0; i < 4; i++) E({ kind: 'ring', x: cx, y: cy, w: 10, h: 10, vx: 0, vy: 0, orbit: true, owner: b, ang: i * Math.PI / 2, color: '#c86bff', life: 400, launchAt: 70 });
      break;
    case 'stomp':
      [-1, 1].forEach(dir => E({ kind: 'shock', x: cx - 6, y: (14 * T) - 14, w: 12, h: 14, vx: dir * 3.4, vy: 0, color: '#f2c94c', life: 160 }));
      game.shake = 14; Audio.sfx('boom'); rumble(0.8, 0.3, 220);
      break;
  }
}
function updateBoss() {
  const b = game.boss; if (!b || b.dead) return; const p = game.player, d = b.def;
  b.t++; if (b.inv > 0) b.inv--;
  for (const q of b.queue) { q.at--; if (q.at <= 0 && !q.done) { q.done = true; q.fn(); } }
  b.queue = b.queue.filter(q => !q.done);
  const dx = (p.x + p.w / 2) - (b.x + b.w / 2);
  if (b.state === 'idle') {
    b.vx = 0;
    if (b.onGround) b.face = dx < 0 ? -1 : 1;
    if (b.t > (b.phase === 2 ? 26 : d.idle || 40)) {
      let act = d.pattern[b.pi % d.pattern.length]; b.pi++;
      if (d.final && b.phase === 2) act = ['stomp', 'fire', 'jump', 'stomp', 'dash'][b.pi % 5];
      b.state = act; b.t = 0;
      if (act === 'jump' || act === 'jumpfire') { b.vy = d.jumpV; const tt = Math.abs(2 * d.jumpV / 0.32); const aim = d.landShort ? dx - Math.sign(dx) * Math.min(Math.abs(dx), d.landShort) : dx; b.vx = Math.max(-3.2, Math.min(3.2, aim / tt)); } // landShort: land beside Doge instead of on him
      if (act === 'hop') { b.vy = -5; b.vx = b.face * 1.6; }
      if (act === 'dash') { b.vx = b.face * d.dashV; }
      if (act === 'walk') { b.vx = b.face * d.dashV; }
      if (act === 'stomp') { b.vy = -9; b.vx = Math.max(-2.5, Math.min(2.5, dx / 56)); }
    }
  } else if (b.state === 'fire') {
    if (b.t === 10) {
      if (d.final) { const ws = ['horn', 'coin', 'case', 'visor', 'blade', 'moon', 'lasso']; bossFire(b, ws[Math.floor(Math.random() * ws.length)]); }
      else bossFire(b, d.weapon);
    }
    if (b.t > 50) { b.state = 'idle'; b.t = 0; }
  } else if (b.state === 'jump' || b.state === 'hop' || b.state === 'jumpfire' || b.state === 'stomp') {
    if (b.state === 'jumpfire' && b.vy > -1 && !b.fired) { b.fired = true; bossFire(b, d.weapon); }
    if (b.onGround && b.t > 4) {
      if (b.state === 'stomp') bossFire(b, 'stomp');
      if (d.id === 1020 && b.state === 'jump' && Math.random() < 0.25) bossFire(b, 'lasso');
      b.state = 'idle'; b.t = 0; b.vx = 0; b.fired = false;
    }
  } else if (b.state === 'dash' || b.state === 'walk') {
    b.anim++;
    if (b.hitWall || b.t > (b.state === 'walk' ? 50 : 42)) { b.state = 'idle'; b.t = 0; b.vx = 0; if (b.state === 'walk') bossFire(b, d.weapon); }
  }
  b.vy = Math.min(b.vy + 0.32, 8);
  moveBody(b, false);
  if (rect(b, p)) hurtPlayer(d.final ? (b.phase === 2 ? 6 : 4) : 3, b.x + b.w / 2, 'boss contact'); // stage bosses: contact 3 (was 4)
  if (d.final && b.phase === 1 && game.state === 'play' && b.hp <= 20) { // only once the fight has started (not while the HP bar fills during the intro)
    b.phase = 2; b.state = 'transform'; b.t = 0; b.inv = 80; b.vx = 0;
  }
  if (b.state === 'transform') { b.vx = 0; if (b.t > 70) { b.state = 'idle'; b.t = 0; const oldB = b.y + b.h; b.w = 28; b.h = 70; b.x -= 5; b.y = oldB - b.h; if (overlapsSolid(b.x, b.y, b.w, b.h)) b.x = Math.max(game.level.room * T + 18, Math.min(b.x, (game.level.cols - 1) * T - b.w - 2)); for (let q = 1, x0 = b.x; q < 160 && overlapsSolid(b.x, b.y, b.w, b.h); q++) b.x = x0 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 2; /* grew into a platform: step out to the nearest open spot so he can't get stuck */ } }
}

// ---------------------------------------------------------------- projectiles
function updateShot(s, list) {
  s.t++; s.life--;
  if (s.grav) s.vy += s.grav;
  if (s.kind === 'wave') { s.x += s.vx; s.y = s.baseY + Math.sin(s.t / 7 + (s.phase || 0)) * s.amp; }
  else if (s.kind === 'boomer') {
    const o = s.owner; const target = { x: o.x + o.w / 2, y: o.y + 16 };
    if (s.t > 22) { const ax = target.x - (s.x + s.w / 2), ay = target.y - (s.y + s.h / 2); const dd = Math.hypot(ax, ay) || 1; s.vx += ax / dd * 0.55; s.vy += ay / dd * 0.55; const sp = Math.hypot(s.vx, s.vy); if (sp > 6) { s.vx *= 6 / sp; s.vy *= 6 / sp; } if (dd < 12 && s.t > 30) s.life = 0; }
    else { s.vx *= 0.97; }
    s.x += s.vx; s.y += s.vy;
  } else if (s.kind === 'ring' && s.orbit) {
    const o = s.owner; s.ang += 0.12; s.x = o.x + o.w / 2 + Math.cos(s.ang) * 28 - s.w / 2; s.y = o.y + 18 + Math.sin(s.ang) * 28 - s.h / 2;
    if (s.launchAt && s.t > s.launchAt) { const p = game.player; const a = Math.atan2(p.y + 18 - (s.y + 5), p.x + p.w / 2 - (s.x + 5)); s.orbit = false; s.vx = Math.cos(a) * 4; s.vy = Math.sin(a) * 4; s.life = 140; }
    if (o.dead) s.life = 0;
  } else if (s.kind === 'tongue') {
    const o = s.owner, L = 104; if (!o || o.dead) { s.life = 0; return; }
    s.len = s.t < 10 ? L * s.t / 10 : s.t < 18 ? L : Math.max(0, L * (1 - (s.t - 18) / 10));
    if (s.t >= 28) s.life = 0;
    const ox = o.x + o.w / 2 + s.face * 10; s.y = o.y + 3; s.h = 6; s.w = Math.max(1, s.len); s.x = s.face > 0 ? ox : ox - s.w;
    return;
  } else if (s.kind === 'ering') {
    s.r = 8 + s.t * 3.2; const p = game.player, d = Math.hypot(p.x + p.w / 2 - s.cx, p.y + p.h / 2 - s.cy);
    // hit only when the expanding ring edge passes over the player
    if (Math.abs(d - s.r) < 9) { s.x = p.x + 3; s.y = p.y + 5; s.w = p.w - 6; s.h = p.h - 8; } else { s.x = -999; s.y = -999; s.w = 1; s.h = 1; }
    return;
  } else if (s.kind === 'ebomb') {
    if (s.fuse > 0) { s.fuse++; if (s.fuse > 46) { s.life = 0; game.eshots.push({ kind: 'blast', x: s.x + 5 - 22, y: s.y + 5 - 22, w: 44, h: 44, vx: 0, vy: 0, t: 0, life: 16, dmg: 4, pierce: true, color: '#ff8a3a' }); Audio.sfx('boom'); game.shake = Math.max(game.shake || 0, 4); } return; }
    s.x += s.vx; if (overlapsSolid(s.x, s.y, s.w, s.h)) { s.x -= s.vx; s.vx = 0; }
    s.y += s.vy; if (overlapsSolid(s.x, s.y, s.w, s.h)) { s.y -= s.vy; if (s.vy > 0) { s.fuse = 1; s.vx = 0; } s.vy = 0; }
    if (s.y > H + 40) s.life = 0; return;
  } else if (s.kind === 'banana') {
    s.x += s.vx; if (overlapsSolid(s.x, s.y, s.w, s.h)) { s.life = 0; return; }
    s.y += s.vy; if (overlapsSolid(s.x, s.y, s.w, s.h)) { s.y -= s.vy; if (s.vy > 0 && s.bounces > 0) { s.bounces--; s.vy = -2.6; } else s.life = 0; }
  } else { s.x += s.vx; s.y += s.vy; }
  if (s.kind === 'bomb' && (overlapsSolid(s.x, s.y, s.w, s.h) || s.life <= 0)) { explode(s, list); return; }
  if (s.kind === 'shock') { if (!overlapsSolid(s.x, s.y + s.h + 2, s.w, 1) || overlapsSolid(s.x, s.y, s.w, s.h)) s.life = 0; }
  else if (['pellet', 'coin', 'spread', 'epellet'].includes(s.kind) && !s.super && overlapsSolid(s.x, s.y, s.w, s.h)) s.life = 0; // Fire Doge's spread passes through walls
  if (s.x < game.camX - 40 || s.x > game.camX + W + 40 || s.y > H + 40 || s.y < -80) if (!s.orbit) s.life = 0;
}
function explode(s, list) {
  s.life = 0;
  list.push({ kind: 'blast', x: s.x + s.w / 2 - 22, y: s.y + s.h / 2 - 22, w: 44, h: 44, vx: 0, vy: 0, t: 0, life: 16, dmg: s.dmg + 1, pierce: true, team: s.team, weapon: s.weapon, color: s.color });
  Audio.sfx('boom');
}

// Sprite outlines (4px bands from the idle frame: first band, then left/right edges from the feet anchor), so shots that visibly touch ears, hats or arms count.
const SHAPE = {7642:[10,-7,7,-9,9,-10,9,-11,9,-11,9,-9,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],5523:[8,-1,7,-8,10,-11,10,-9,11,-9,9,-11,9,-11,9,-8,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,8],7860:[10,-7,7,-9,9,-9,9,-11,9,-11,9,-8,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],9282:[9,-7,4,-10,7,-10,9,-11,11,-11,12,-11,10,-8,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],127:[9,-9,9,-9,9,-9,9,-9,9,-11,9,-11,9,-8,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],8326:[10,-5,5,-10,9,-11,10,-11,11,-10,10,-7,9,-9,10,-10,11,-11,11,-10,11,-6,7,-6,7],6436:[10,-5,5,-10,9,-11,10,-11,11,-10,10,-7,9,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],4137:[8,-4,4,-9,9,-9,9,-10,12,-11,10,-11,12,-10,12,-7,11,-9,10,-10,11,-11,12,-11,12,-6,7,-6,8],8914:[9,-8,8,-11,8,-12,9,-12,10,-11,15,-10,14,-7,9,-9,10,-10,13,-10,30,-10,29,-6,7,-6,7],5365:[9,-8,8,-11,8,-12,9,-12,10,-11,11,-10,10,-7,9,-9,10,-10,11,-21,11,-22,14,-18,16,-6,16],4132:[10,-5,3,-7,5,-9,10,-11,12,-13,12,-12,11,-9,10,-10,11,-10,11,-10,11,-9,7,-9,7],8608:[10,-5,3,-7,5,-9,10,-11,12,-13,12,-12,11,-9,10,-10,11,-10,11,-10,11,-9,7,-9,7],8245:[10,-5,3,-7,5,-9,10,-11,12,-13,12,-12,11,-9,10,-10,11,-10,11,-10,11,-9,7,-9,7],3741:[9,-4,1,-9,6,-10,8,-11,11,-11,13,-13,12,-12,12,-9,10,-10,13,-10,30,-10,29,-9,8,-9,9],632:[10,-5,3,-7,5,-9,10,-11,12,-13,12,-12,11,-9,10,-10,11,-12,12,-12,16,-9,16,-9,16],5933:[12,-3,14,-5,14,-7,14,-7,13,-9,10,-10,11,-10,14,-10,35,-6,10,-6,7],4258:[9,5,10,-2,14,-7,14,-6,15,-5,15,-7,14,-7,13,-9,11,-10,11,-11,12,-11,18,-6,17,-6,7],1506:[11,-2,3,-5,14,-6,14,-9,14,-7,14,-9,10,-10,11,-10,12,-12,16,-13,16,-12,16],9143:[12,-3,14,-5,14,-7,14,-7,13,-9,10,-10,13,-10,30,-10,29,-6,7,-6,8],803:[12,-3,14,-5,14,-7,14,-7,13,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],5148:[9,-6,7,-13,13,-13,13,-10,11,-11,13,-11,12,-8,13,-9,12,-10,11,-10,11,-17,11,-16,7,-6,7],642:[9,-4,4,-8,8,-9,13,-9,13,-11,13,-11,12,-8,10,-9,10,-10,20,-10,20,-14,20,-14,19,-14,8],9267:[9,-6,6,-8,8,-12,12,-11,14,-11,14,-11,14,-8,10,-9,10,-10,11,-13,15,-14,15,-14,13,-13,11],6403:[8,-13,14,-15,16,-15,16,-13,14,-9,11,-11,14,-11,12,-8,10,-9,10,-10,11,-10,11,-10,11,-6,7,-6,8],8826:[9,-6,7,-13,13,-13,13,-10,11,-11,14,-11,12,-8,11,-9,10,-10,13,-10,30,-14,29,-14,7,-13,8],559:[9,-7,4,-10,7,-10,9,-11,12,-11,11,-11,12,-9,9,-9,10,-10,11,-12,11,-12,11,-7,7,-6,8],5635:[9,-4,9,-9,9,-11,9,-11,9,-11,9,-11,9,-8,9,-9,10,-10,11,-11,12,-11,12,-6,7,-6,8],5603:[9,-7,7,-8,8,-12,12,-9,9,-11,9,-11,10,-8,10,-9,10,-10,11,-10,15,-10,15,-6,13,-6,11],4762:[10,-10,9,-12,11,-12,9,-11,25,-11,29,-8,30,-9,30,-10,29,-10,13,-10,11,-6,9,-6,7],2565:[10,-8,7,-11,9,-11,12,-11,11,-11,12,-8,12,-9,10,-10,11,-13,21,-16,21,-15,19,-6,8],8231:[10,-9,7,-9,9,-9,12,-10,13,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,8],3516:[9,-4,9,-9,9,-11,9,-11,13,-11,13,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],5441:[10,-9,7,-9,9,-9,12,-10,13,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],4818:[10,-9,7,-9,9,-10,16,-10,15,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],754:[10,-9,7,-9,9,-9,12,-10,13,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],5504:[10,-3,10,-10,16,-10,16,-7,14,-7,14,-7,14,-9,10,-10,11,-10,19,-17,19,-16,7,-6,8],1956:[10,-2,10,-5,13,-11,19,-9,17,-8,19,-7,19,-9,11,-10,11,-10,14,-10,18,-6,17,-6,8],2208:[10,-5,13,-5,13,-8,17,-9,17,-7,19,-7,19,-9,10,-10,13,-11,30,-11,29,-6,7,-6,8],2132:[12,-5,16,-5,16,-7,14,-7,13,-9,11,-10,11,-10,14,-10,35,-6,10,-6,8],5617:[12,-3,14,-5,14,-7,14,-7,13,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],4304:[9,-9,9,-9,9,-9,9,-11,12,-11,25,-11,29,-8,30,-9,30,-10,29,-10,35,-10,39,-6,33,-6,25],1886:[9,-8,5,-10,8,-11,9,-11,10,-11,11,-10,10,-7,9,-9,10,-10,11,-10,11,-10,12,-6,7,-6,7],2713:[10,-5,3,-7,5,-9,10,-11,12,-13,12,-12,11,-9,10,-10,11,-12,12,-12,16,-9,16,-9,16],1020:[10,-2,10,-10,18,-10,18,-8,15,-7,14,-7,14,-9,10,-10,11,-15,11,-16,11,-16,7,-19,7],2150:[10,-7,7,-10,10,-11,14,-11,13,-11,14,-8,10,-9,10,-10,11,-11,12,-11,12,-6,7,-6,8],1720:[9,-7,7,-8,8,-12,12,-11,9,-11,9,-11,14,-8,14,-9,13,-10,11,-12,12,-12,16,-7,16,-6,16],3958:[10,-9,7,-9,9,-9,12,-10,13,-10,13,-9,11,-9,10,-10,11,-10,11,-10,11,-6,7,-6,7],1417:[10,-5,13,-5,13,-5,14,-5,14,-7,14,-7,13,-9,11,-10,25,-11,40,-11,40,-8,19,-6,7],795:[9,-9,9,-13,13,-13,13,-10,9,-11,9,-11,14,-8,22,-9,24,-10,34,-11,31,-13,35,-13,31,-12,32,23,24]};
function hitsShape(s, o, id, sc = 1) {
  if (rect(s, o)) return true;
  const sh = SHAPE[id]; if (!sh) return false;
  const fx = o.x + o.w / 2, fy = o.y + o.h, flip = o.face < 0;
  for (let i = 1, k = sh[0]; i < sh.length; i += 2, k++) {
    const a = sh[i], b = sh[i + 1]; if (a === b) continue;
    const y = fy + (k * 4 - 88) * sc, l = fx + (flip ? -b : a) * sc - 1, r = fx + (flip ? -a : b) * sc + 1;
    if (s.x < r && s.x + s.w > l && s.y < y + 4 * sc && s.y + s.h > y) return true;
  }
  return false;
}
// Shots appear at the end of Doge's arm, so on its first frame a shot also covers the gap from the middle of Doge to there: enemies right up against him get hit.
function nearShot(s) {
  const p = game.player, m = p.x + p.w / 2, x = Math.min(m, s.x), r = Math.max(m, s.x + s.w);
  return { x, y: s.y, w: r - x, h: s.h };
}
function nearClear(s, o) { // no hitting through a wall
  const m = game.player.x + game.player.w / 2, e = Math.max(o.x, Math.min(o.x + o.w, m)), x = Math.min(m, e);
  return s.super || !overlapsSolid(x, s.y, Math.max(1, Math.abs(e - m)), s.h);
}
function updateShots() {
  const p = game.player;
  for (const s of game.shots) {
    const nb = s.near ? nearShot(s) : null; s.near = false;
    updateShot(s, game.shots);
    const alive = s.life > 0, spent = !alive && nb && s.kind !== 'bomb'; // it started inside a wall: it still counts for whoever stands between Doge and the wall
    if (!alive && !spent) continue;
    if (spent) s.life = 1;
    const touch = (o, f) => (alive && f(s, o)) || (nb && f(nb, o) && nearClear(s, o));
    for (const e of game.enemies) {
      if (e.dead || !touch(e, e.type === 'flyer' || (e.atk && e.atk.kind === 'roll') ? rect : (q, o) => hitsShape(q, o, o.id))) continue;
      if (s.hitSet && s.hitSet.has(e)) continue;
      e.hp -= s.weapon === 'buster' ? 1 : s.dmg; e.flash = 6; Audio.sfx('hit');
      if (s.kind === 'bomb') explode(s, game.shots);
      if (!s.pierce) s.life = 0; else (s.hitSet = s.hitSet || new Set()).add(e);
      if (e.hp <= 0) killEnemy(e);
      if (s.life <= 0) break;
    }
    const b = game.boss;
    if (b && s.life > 0 && game.state === 'play' && b.hp > 0 && touch(b, (q, o) => hitsShape(q, o, o.def.id, o.phase === 2 ? 2 : 1))) {
      if (s.kind === 'bomb') { if (nb) s.x = Math.max(b.x - s.w, Math.min(b.x + b.w, s.x)); explode(s, game.shots); continue; }
      if (b.inv > 0 || b.state === 'transform') { if (!s.pierce) { s.life = 0; s.deflect = true; } continue; }
      const dmg = s.super ? Math.max(3, bossDamage(s.weapon)) : bossDamage(s.weapon);
      if (dmg <= 0) { s.life = 0; Audio.sfx('tick'); continue; }
      b.hp -= dmg; b.inv = dmg >= 4 ? 40 : 22; Audio.sfx('hit');
      if (dmg >= 4) game.shake = 6;
      if (!s.pierce || s.kind === 'blast') s.life = s.kind === 'blast' ? s.life : 0;
      if (s.pierce && s.kind !== 'blast') s.life = Math.min(s.life, 1);
      if (b.hp <= 0) { b.hp = 0; bossDefeated(); }
    }
    if (spent) s.life = 0;
  }
  game.shots = game.shots.filter(s => s.life > 0);
  for (const s of game.eshots) {
    updateShot(s, game.eshots);
    if (s.life > 0 && !p.dead && rect(s, { x: p.x + 2, y: p.y + (s.kind === 'laser' ? -2 : 4), w: p.w - 4, h: p.h - (s.kind === 'laser' ? 0 : 6) })) { if (s.kind === 'ebomb') { if (s.fuse < 40) s.fuse = 40; } else { hurtPlayer(s.dmg, s.x + s.w / 2, game.boss ? 'boss attack' : 'enemy shot'); } if (s.kind === 'ebomb') {} else if (s.kind !== 'laser' && s.kind !== 'blast' && s.kind !== 'shock' && s.kind !== 'tongue' && s.kind !== 'ering') s.life = 0; }
  }
  game.eshots = game.eshots.filter(s => s.life > 0);
}

function updateItems() {
  const p = game.player;
  for (const it of game.items) {
    it.life--; it.vy = Math.min(it.vy + 0.25, 5); moveBody(it, true);
    if (rect(it, p)) {
      it.life = 0; Audio.sfx('pickup');
      if (it.kind === 'hp_s') p.hp = Math.min(28, p.hp + 4);
      if (it.kind === 'hp_l') p.hp = Math.min(28, p.hp + 12);
      if (it.kind === 'wp_s' || it.kind === 'wp_l') { const wk = game.curWeapon === 'buster' ? null : game.curWeapon; /* classic rule: weapon energy only refills the weapon in hand */ if (wk) game.weapons[wk] = Math.min(28, game.weapons[wk] + (it.kind === 'wp_l' ? 20 : 8)); }
      if (it.kind === 'life') game.lives = Math.min(99, game.lives + 1);
    }
  }
  game.items = game.items.filter(i => i.life > 0 && i.y < H + 20);
}

function bossDefeated() {
  const b = game.boss;
  game.eshots = []; game.shots = [];
  Audio.stop(); bossFx(b);
  b.dead = true;
  if (b.def.final) { // Lord Brakk drops the Citadel Key; Doge must pick it up
    game.citKey = { x: b.x + b.w / 2, y: b.y + 10, vx: (game.player.x < b.x ? -1.2 : 1.2), vy: -5, onGround: false, t: 0, wait: 175 }; // the key flies out once the blast has cleared
    setState('keydrop'); return;
  }
  setState('bossdown');
}
function updateCitKey() {
  const k = game.citKey; if (!k) return; if (k.wait > 0) { k.wait--; return; } k.t++;
  if (!k.onGround) {
    k.vy = Math.min(k.vy + 0.25, 6); k.x += k.vx; k.y += k.vy;
    const L = game.level, minX = L.room * T + 20, maxX = (L.cols - 1) * T - 20;
    if (k.x < minX || k.x > maxX) { k.x = Math.max(minX, Math.min(maxX, k.x)); k.vx = -k.vx * 0.5; }
    if (k.y + 24 >= 14 * T) { k.y = 14 * T - 24; if (k.vy > 2) { k.vy = -k.vy * 0.35; k.vx *= 0.5; Audio.sfx('land'); } else { k.onGround = true; k.vx = 0; } }
  }
}
function citKeyTouched() { if (game.citKey && game.citKey.wait > 0) return false; const k = game.citKey, p = game.player; return k && k.t > 30 && p.x < k.x + 8 && p.x + p.w > k.x - 8 && p.y < k.y + 24 && p.y + p.h > k.y - 6; }

// ---------------------------------------------------------------- camera
function updateCamera() {
  const p = game.player, L = game.level;
  const roomX = L.room * T;
  let target;
  if (game.bossLocked || (game.autoWalk && game.doorState === 'open' && p.x > roomX - 4)) target = roomX;
  else target = Math.max(0, Math.min(p.x + p.w / 2 - W * 0.45, roomX - W + 24));
  if (game.autoWalk && game.doorState === 'open') game.camX += Math.max(-4, Math.min(4, target - game.camX));
  else if (Math.abs(target - game.camX) > 60 && !game.bossLocked) game.camX = target;
  else game.camX += (target - game.camX) * 0.25;
  game.camX = Math.max(0, Math.min(game.camX, L.cols * T - W));
}

// ---------------------------------------------------------------- update loop
function update() {
  pollPad(); if (pad.toastT > 0) pad.toastT--;
  game.t++; game.stateT++;
  tickTimers(game.state);
  if (pressed.mute) Audio.toggle();
  const st = game.state;
  if (st === 'loading') { const ready = loaded >= toLoad && ((document.fonts && document.fonts.status === 'loaded') || game.t > 600); if (ready) { const phone = matchMedia('(pointer: coarse)').matches; setState(phone || !soundBlocked() ? 'title' : 'boot'); } } // phones open on the title screen: the first tap turns the sound on, and START begins (the D-pad can still enter the Konami code)
  else if (st === 'boot') {
    // Browsers need one real click/key before sound can play; controller presses only sometimes count.
    // phones: the tap that turns the sound on also starts the game (one tap instead of two)
    if (!Audio.suspended) { game.autoBegin = (lastTouch && !pad.connected) || game.firstVisit; setState('title'); }
    else if (pressed.start || pressed.jump || pressed.shoot) {
      Audio.unlock();
      if (game.bootTries > 0 && game.stateT - game.bootT > 20) { game.autoBegin = (lastTouch && !pad.connected) || game.firstVisit; setState('title'); }
      else { game.bootTries = (game.bootTries || 0) + 1; game.bootT = game.stateT; }
    }
  }
  else if (st === 'title') {
    if (game.stateT === 1) Audio.play(SONGS.title);
    const begin = () => { Audio.unlock(); game.konamiClosed = true; // the Konami code only works on the first title screen after the page loads
      if (game.menuResume && !game.konamiHit) { game.menuResume = false; setState('select'); Audio.play(SONGS.select); return; } // back to the game in progress
      game.menuResume = false; resetProgress(true); if (game.konamiHit) { game.konami = true; game.lives = 10; } game.konamiHit = false; Stats.send('start', { konami: !!game.konami, fire: !!game.superDoge }); game.srun = null; game.runStages = {}; game.runStagesCh = {}; game.runKills = {}; game.run = { on: true, frames: 0, done: false, ch: game.superDoge ? 'F' : 'D' }; Board.newRun(); if (game.firstVisit) { game.firstVisit = false; if (TRAIN_SKIPS_INTRO) { startTraining(); return; } startStory(STORY_INTRO, startTraining); return; } startStory(STORY_INTRO, () => { setState('select'); Audio.play(SONGS.select); }); };
    game.tmBegin = begin;
    if (game.autoBegin) { if (game.stateT >= 2) { game.autoBegin = false; Audio.sfx('select'); if (game.firstVisit) begin(); else { Audio.unlock(); openTitleMenu(); } } return; } // returning phone players land on GAME START / PASSWORD
    if (Object.keys(pressed).some(k => pressed[k])) game.titleIdle = 0; else game.titleIdle = (game.titleIdle || 0) + 1;
    if (!game.titleGo && game.kIdx === 0 && game.titleIdle > 600 && Board.on) { game.titleIdle = 0; showBoards(attractPages(), 'title'); clearPressed(); return; }
    if (!game.titleGo && pressed.wnext && Board.on) { Audio.sfx('select'); showBoards([{ type: 'browse' }], 'title'); clearPressed(); return; }
    if (game.titleGo) { if (game.stateT >= game.titleGo) { game.titleGo = 0; begin(); } }
    else {
      let fin = false;
      for (const k of ['up', 'down', 'left', 'right', 'shoot', 'jump']) {
        if (!pressed[k] || game.konamiClosed) continue;
        if (k === KONAMI[game.kIdx]) { game.kIdx++; if (game.kIdx === KONAMI.length) { fin = true; game.kIdx = 0; } }
        else game.kIdx = k === 'up' ? (game.kIdx === 2 ? 2 : 1) : 0;
      }
      if (fin) { game.konamiHit = true; Audio.sfx('chime'); Stats.send('konami'); game.titleGo = game.stateT + 60; }
      else if (pressed.start || (pressed.jump && game.kIdx === 0) || (pressed.shoot && game.kIdx === 0)) { Audio.sfx('select'); game.kIdx = 0; if (game.firstVisit) begin(); else { Audio.unlock(); game.tmBegin = begin; openTitleMenu(); } }
    }
  }
  else if (st === 'titlemenu') {
    if (readerOpen()) { if (pressed.shoot || pressed.start || pressed.jump) { window.__comicReader.close(); game.stateT = 0; } return; } // XBox/PS controllers: A, B or START close the comic
    const its = tmItems(), n = its.length; if (game.tmSel >= n) game.tmSel = 0;
    if (pressed.up) { game.tmSel = (game.tmSel + n - 1) % n; Audio.sfx('tick'); } else if (pressed.down) { game.tmSel = (game.tmSel + 1) % n; Audio.sfx('tick'); }
    if (game.stateT > 8 && (pressed.start || pressed.jump)) { Audio.sfx('select'); const it = its[game.tmSel]; if (it === 'pw') openPwEntry(); else if (it === 'ctl') openControls('title'); else if (it === 'comic') { window.__comicReader && window.__comicReader.open(); Stats.send('comicmenu'); } else { setState('title'); game.tmBegin && game.tmBegin(); } }
    else if (game.stateT > 8 && pressed.shoot) { Audio.sfx('select'); setState('title'); }
  }
  else if (st === 'pwentry') {
    if (pad.play && pressed.wnext && game.stateT > 10) { pastePw(); return; }
    if (game.pwKeyT === game.t) return;
    const P = PW.AB, i = P.indexOf(game.pwIn[game.pwPos]);
    if (pressed.up) { game.pwIn[game.pwPos] = P[(i + 1) % P.length]; game.pwErrT = 0; Audio.sfx('tick'); }
    if (pressed.down) { game.pwIn[game.pwPos] = P[(i - 1 + P.length) % P.length]; game.pwErrT = 0; Audio.sfx('tick'); }
    if (pressed.left && game.pwPos > 0) { game.pwPos--; Audio.sfx('tick'); }
    if (pressed.right && game.pwPos < 5) { game.pwPos++; Audio.sfx('tick'); }
    if (game.stateT > 10 && pressed.jump) { if (game.pwPos < 5) { game.pwPos++; Audio.sfx('select'); } else pwSubmit(); }
    else if (game.stateT > 10 && pressed.start) pwSubmit();
    else if (game.stateT > 10 && pressed.shoot) { if (game.pwPos > 0) { game.pwPos--; Audio.sfx('tick'); } else { Audio.sfx('select'); setState('title'); } }
    if (game.pwErrT > 0) game.pwErrT--;
  }
  else if (st === 'controls') updateControls();
  else if (st === 'select') updateSelect();
  else if (st === 'intro') { if (game.stateT > 200 || (game.stateT > 40 && (pressed.start || pressed.jump))) startStage(game.pendingStage); }
  else if (st === 'ready') {
    const p = game.player;
    if (game.stateT > 70) {
      p.beam = Math.max(0, p.beam - 1);
      p.beamY += 9;
      const groundY = p.y; if (p.beamY >= groundY) { p.beamY = groundY; if (!p.landedBeam) { p.landedBeam = true; Audio.sfx('beam'); } }
      if (p.landedBeam && game.stateT > 110) setState('play');
    }
    updateCamera();
  }
  else if (st === 'play') {
    if (pressed.start && game.training) { finishTraining(); return; }
    if (pressed.start) { setState('pause'); game.pauseSel = Math.max(0, weaponList().indexOf(game.curWeapon)); Audio.sfx('select'); clearPressed(); return; }
    if (pressed.wnext || pressed.wprev) { const wl = weaponList(); let i = wl.indexOf(game.curWeapon); i = (i + (pressed.wnext ? 1 : -1) + wl.length) % wl.length; switchWeapon(wl[i]); }
    if (game.doorState === 'opening') { game.doorOpen++; if (game.doorOpen > 24) game.doorState = 'open'; }
    updatePlayer(); spawnEnemies(); updateEnemies(); updateBoss(); updateShots(); updateItems(); updateCamera();
  }
  else if (st === 'pause') {
    const wl = weaponList();
    const pn = wl.length + (ctlOn() ? 1 : 0); // last line: CONTROLS
    if (pressed.down) { game.pauseSel = (game.pauseSel + 1) % pn; Audio.sfx('tick'); }
    if (pressed.up) { game.pauseSel = (game.pauseSel - 1 + pn) % pn; Audio.sfx('tick'); }
    if (game.pauseSel >= wl.length && pressed.jump) { Audio.sfx('select'); openControls('pause'); return; }
    if (game.pauseSel >= wl.length && (pressed.start || pressed.shoot)) { Audio.sfx('select'); setState('play'); clearPressed(); return; }
    if (pressed.start || pressed.jump || pressed.shoot) { switchWeapon(wl[game.pauseSel]); setState('play'); }
  }
  else if (st === 'bossintro') {
    const b = game.boss;
    const groundY = 14 * T - b.h;
    if (b.y < groundY) { b.y = Math.min(groundY, b.y + 6); if (b.y === groundY) Audio.sfx('land'); }
    else {
      b.t++;
      if (!b.musicOn) { b.musicOn = true; Audio.play(game.bossDef.final ? SONGS.finalboss : SONGS.boss); }
      if (b.t > 50 && b.hp < b.maxHp && game.t % 2 === 0) { b.hp++; Audio.sfx('tick'); }
      if (b.hp >= b.maxHp && b.t > 110) { b.state = 'idle'; b.t = 0; b.onGround = true; setState('play'); }
    }
    updatePlayerIdle(); updateCamera();
  }
  else if (st === 'keydrop') { // Brakk is gone; walk over and grab the Citadel Key
    updateFx(); updateCitKey(); updatePlayer(); updateShots(); updateCamera();
    if (citKeyTouched()) { game.citKey.held = true; game.citadelBeaten = true; Stats.send('clear', { s: 8, all: game.kills[8].size >= stageTotal(8) }); Stats.send('brakk', { fire: !!game.superDoge }); Audio.sfx('pickup'); rumble(0.6, 0.6, 300); Audio.play(SONGS.victory); setState('keyget'); }
  }
  else if (st === 'keyget') { // completion fanfare, Doge holds the Key aloft
    updateFx(); updatePlayerIdle();
    if (game.stateT === 150) Audio.play(SONGS.weapon);
    if (game.stateT > 330 || (game.stateT > 120 && (pressed.start || pressed.jump || pressed.shoot))) { game.citKey = null; startStory(STORY_EPILOGUE, () => { setState('ending'); Audio.play(SONGS.ending); }); }
  }
  else if (st === 'traindone') {
    const p = game.player, mid = game.level.room * T + W / 2 - p.w / 2;
    if (game.stateT === 1) game.trainAt = 0;
    updatePlayerIdle(); updateFx(); updateCamera();
    if (!game.trainAt) { if (p.x < mid) { p.x = Math.min(mid, p.x + 1.6); p.vx = 1.6; p.anim++; p.face = 1; } else { p.vx = 0; game.trainAt = game.stateT; Audio.play(SONGS.victory); } } // walk to the middle of the room, then celebrate
    const tt = game.trainAt ? game.stateT - game.trainAt : 0;
    if (tt > 260 || (tt > 90 && (pressed.start || pressed.jump || pressed.shoot))) finishTraining(true);
  }
  else if (st === 'bossdown') {
    updateFx();
    if (game.stateT === 165) Audio.play(SONGS.victory);
    if (game.stateT > 305) { // the stage clock already stopped on the final hit
      if (game.bossDef.final) { if (!game.citadelBeaten) { Stats.send('clear', { s: 8 }); Stats.send('brakk', { fire: !!game.superDoge }); } game.citadelBeaten = true; }
      if (game.bossDef.final) startStory(STORY_EPILOGUE, () => { setState('ending'); Audio.play(SONGS.ending); });
      else { Stats.send('clear', { s: game.stageIdx, all: game.kills[game.stageIdx].size >= stageTotal(game.stageIdx) }); const w = game.bossDef.weapon; game.weapons[w] = 28; game.beaten[game.stageIdx] = true; resetKillsIfIncomplete(game.stageIdx); pwRefresh(); setState('getweapon'); Audio.play(SONGS.weapon); }
    }
    updatePlayerIdle();
  }
  else if (st === 'story') updateStory();
  else if (st === 'getweapon') { updateWeaponDemo(); if (pressed.wnext) copyPw(); if (game.stateT > 120 && (pressed.start || pressed.jump || pressed.shoot) || game.stateT > 1200) {
    game.sel = openCard(); checkSuperDoge();
    game.srun = null; setState('select'); Audio.play(SONGS.select);
  } }
  else if (st === 'entry') updateEntry();
  else if (st === 'board') updateBoardView();
  else if (st === 'dying') {
    updateFx();
    if (game.stateT > 170) {
      game.lives--;
      if (game.lives < 0) { game.srun = null; Stats.send('gameover', { s: game.stageIdx }); pwRefresh(); setState('gameover'); Audio.play(SONGS.over); }
      else respawn();
    }
  }
  else if (st === 'gameover') { if (pressed.wnext) copyPw(); if (game.stateT > 90 && (pressed.start || pressed.jump)) { resetKillsIfIncomplete(game.stageIdx); Stats.send('continue'); game.lives = 3; setState('select'); Audio.play(SONGS.select); /* unlimited continues: beaten bosses and weapons are always kept (player feedback, Dec 2026) */ } }
  else if (st === 'ending') {
    if (game.stateT > REWARD_AT + 20 && pressed.wnext) { const a = document.getElementById('rewardDl'); if (a) a.click(); }
    if (game.stateT > 300 && (pressed.start)) {
      checkSuperDoge(); resetKillsIfIncomplete(8);
      game.srun = null;
      if (game.run && game.run.done) openResults(); else { game.run = null; setState('title'); }
    } // 100% incl. the Citadel: Fire Doge is announced on the title screen
  }
  if (st === 'play' || st === 'ready' || st === 'pause') updateFx();
  clearPressed();
}
function clearPressed() { for (const k in pressed) pressed[k] = false; }
function updatePlayerIdle() { const p = game.player; if (p.dead) return; p.vx = 0; p.vy = Math.min(p.vy + 0.32, 7); moveBody(p); if (p.inv > 0) p.inv--; p.hurt = 0; }
function switchWeapon(w) {
  if (w === game.curWeapon) return;
  game.shots = game.shots.filter(s => !s.orbit);
  game.curWeapon = w; Audio.sfx('select');
}
function updateFx() {
  for (const f of game.fx) { f.life--; if (f.kind === 'bossfx') bossFxShake(f); }
  game.fx = game.fx.filter(f => f.life > 0);
  if (game.shake > 0) game.shake--;
}

function updateSelect() {
  if (game.stateT > 6 && (pressed.wprev || game.charTap)) { const t = game.charTap; game.charTap = false; charSwitch(t ? t === 'F' : undefined); } game.charTap = false;
  if (pressed.wnext && game.stateT > 10) { Audio.sfx('select'); game.menuResume = true; setState('title'); return; } // MAIN MENU: progress is kept, START on the title continues
  const allBeaten = game.beaten.every(Boolean);
  let r = Math.floor(game.sel / 3), c = game.sel % 3;
  if (game.charCur && !charSwitchOn()) game.charCur = false;
  if (game.charCur) { // cursor is on the DOGE / FIRE DOGE picks: up/down switches, right or a button goes back to the boss it came from
    if (pressed.right || pressed.start || pressed.jump || pressed.shoot) { game.charCur = false; Audio.sfx('tick'); }
    else if (pressed.up) charSwitch(false); else if (pressed.down) charSwitch(true);
    return;
  }
  if (pressed.left && c === 0 && charSwitchOn()) { game.charCur = true; game.lockMsgT = 0; Audio.sfx('tick'); return; } // left from the left-hand column (Lasso Frog, Blade Ape, Bowler Baron)
  // solid edges: the cursor stops at the grid border (no wrap-around)
  const r0 = r, c0 = c;
  if (pressed.left) c = Math.max(0, c - 1);
  if (pressed.right) c = Math.min(2, c + 1);
  if (pressed.up) r = Math.max(0, r - 1);
  if (pressed.down) r = Math.min(2, r + 1);
  if (r !== r0 || c !== c0) { Audio.sfx('tick'); game.lockMsgT = 0; }
  game.sel = r * 3 + c;
  if (game.stateT > 20 && (pressed.start || pressed.jump || pressed.shoot)) { // short guard: the tap that skipped the intro can't also pick a stage
    const bi = SELECT_GRID[game.sel];
    if (bi === -1) { if (!allBeaten) { Audio.sfx('tick'); game.lockMsgT = 150; return; } game.pendingStage = 8; }
    else game.pendingStage = bi;
    Audio.sfx('select'); Audio.stop();
    game.respawnRefill = false;
    stageMinions(game.pendingStage).forEach(ensureDegen);
    setState('intro'); Audio.play({ ...SONGS.weapon, bpm: 170, loop: false });
  }
}

// ---------------------------------------------------------------- rendering
function txt(s, x, y, color = '#f2eefc', size = 8, align = 'left', shadow = true) {
  let A = null; if (window.I18N) { s = I18N.tr(s); A = I18N.accents(s); if (A) s = A.base; if (I18N.jp(s)) size = I18N.big ? (size >= 14 ? 24 : size >= 10 ? 12 : 8) : (size >= 14 ? 16 : 8); } // Japanese pixel font is crisp at 8px steps
  ctx.font = size + "px 'Press Start 2P', 'Misaki Gothic', monospace"; ctx.textAlign = align; ctx.textBaseline = 'top';
  if (shadow) { ctx.fillStyle = '#000'; ctx.fillText(s, x + 1, y + 1); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
  if (A) I18N.drawMarks(ctx, A, x, y, size, align, color, shadow);
}
function drawBg(key, par) {
  const im = IMG['bg_' + key]; if (!im || !im.naturalWidth) { ctx.fillStyle = '#120a24'; ctx.fillRect(0, 0, W, H); return; }
  const L = game.level; const maxScroll = im.width - W;
  let ox = 0; bgUnder = null;
  if (par && L) { const span = L.room * T - W; ox = Math.min(maxScroll, Math.max(0, game.camX / span * maxScroll)); if (game.camX >= L.room * T - 8) ox = maxScroll / 2; }
  else ox = maxScroll / 2;
  if (par && bgx && !window.__flatBg) { // __flatBg: everything on one canvas, for recording clips
    const k = bgcv.width / W, ky = bgcv.height / H, m = ctx.getTransform(), X = Math.round((m.e - ox) * k), Y = Math.round(m.f * ky), seen = key + X + ',' + Y;
    if (seen !== bgSeen) { bgSeen = seen; bgx.imageSmoothingEnabled = false; bgx.fillStyle = '#000'; bgx.fillRect(0, 0, bgcv.width, bgcv.height); bgx.drawImage(im, X, Y, im.width * k, im.height * ky); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.restore();
    bgUnder = [im, Math.round(ox)]; return;
  }
  ctx.drawImage(im, Math.round(ox), 0, W, H, 0, 0, W, H);
}
let bgUnder = null;
function under(x, y) { // white flashes add light to what is behind them, so put that patch of background back on the game canvas first
  if (!bgUnder) return;
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-over'; ctx.beginPath(); ctx.rect(Math.round(x) - 40, Math.round(y) - 64, 80, 80); ctx.clip();
  ctx.drawImage(bgUnder[0], bgUnder[1], 0, W, H, 0, 0, W, H); ctx.restore();
}
function drawLevel() {
  const L = game.level, tl = game.tiles;
  const c0 = Math.floor(game.camX / T), c1 = Math.min(L.cols - 1, c0 + Math.ceil(W / T) + 1);
  const ox = -Math.round(game.camX);
  for (let r = 0; r < ROWS; r++) for (let c = c0; c <= c1; c++) {
    const t = L.m[r][c]; if (!t) continue;
    const x = c * T + ox, y = r * T;
    if (t === 1) ctx.drawImage((r > 0 && L.m[r - 1][c] === 1) ? tl.body : tl.top, x, y);
    else if (t === 2) ctx.drawImage(tl.ladder, x, y);
    else if (t === 3) ctx.drawImage(tl.spike, x, y);
    else if (t === 5) {
      const open = game.doorState === 'open' ? 1 : game.doorState === 'opening' ? game.doorOpen / 24 : 0;
      const hh = Math.round(T * (1 - open));
      if (hh > 0) ctx.drawImage(tl.door, 0, 0, T, hh, x, y, T, hh);
    }
  }
}
function heroFrame(p) {
  if (game.state === 'traindone' && game.trainAt && p.onGround) { p.face = 1; return FR.WIN[Math.floor(game.stateT / 10) % 2]; } // celebration pose (no bat)
  if (game.state === 'keyget') return FR.FRONT;
  const sh = p.shootT > 0;
  if (p.hurt > 0) return FR.HURT[0];
  if (p.climb) return sh ? FR.SHOOT : FR.CLIMB[Math.floor(p.anim / 8) % 2];
  if (!p.onGround) return sh ? FR.RUNSHOOT[2] : (p.vy < 0 ? FR.RUN[0] : FR.RUN[3]);
  if (p.vx !== 0) return sh ? FR.RUNSHOOT[Math.floor(p.anim / 5) % 4] : FR.RUN[Math.floor(p.anim / 5) % 6];
  return sh ? FR.SHOOT : FR.IDLE;
}
// Player and camera are rounded together: rounded apart, Fire Doge (2.8 px a frame) shook by a pixel while the screen scrolled.
function heroX() { const p = game.player; return Math.round(p.x + p.w / 2 - game.camX + 0.001); }
function drawPlayer() {
  const p = game.player; if (p.dead) return;
  if (p.inv > 0 && Math.floor(p.inv / 3) % 2 === 0 && game.state === 'play') return;
  const fx = heroX();
  if (game.state === 'ready') {
    if (!p.landedBeam) { // teleport beam
      const y = p.beamY + p.h;
      ctx.fillStyle = WEAPONS.buster.color; ctx.fillRect(fx - 2, y - 30, 4, 30); ctx.fillStyle = '#fff'; ctx.fillRect(fx - 1, y - 30, 2, 30);
      return;
    }
    if (game.stateT > 96) drawDegen(HERO, FR.IDLE, fx, p.y + p.h, p.face < 0); // fully materialized: no flame behind him
    else drawDegen(HERO, FR.FLAME[Math.min(3, Math.floor((game.stateT - 70) / 6) % 4)], fx, p.y + p.h, p.face < 0);
    return;
  }
  const fr = heroFrame(p);
  const flip = p.climb && p.shootT <= 0 ? false : p.face < 0;
  drawDegen(HERO, fr, fx, p.y + p.h, flip);
  // gold gun (always in Doge's hand; muzzle flash tinted by current weapon)
  if (p.hurt <= 0 && p.shootT > 0) { // gun only appears while firing, arm outstretched
    const wc = WEAPONS[game.curWeapon];
    if (game.superDoge && game.curWeapon === 'buster') { // Fire Doge: no gun, fireballs burst straight from his hand
      if (p.shootT > 8) { const hx = fx + p.face * 22, hy = p.y + 15, r = p.shootT > 12 ? 5 : 3; ctx.fillStyle = '#e8261c'; ctx.beginPath(); ctx.arc(hx, hy, r + 1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(hx, hy, r - 1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffe08a'; ctx.fillRect(hx - 1, hy - 1, 2, 2); }
    } else drawHeldGun(fx, p.y + p.h, p.face, 1, game.curWeapon, true, p.shootT > 11);
  }
}
// Pistol modeled on the "Gun" Left Item trait, recolored gold. Facing right; grip at the rear.
const GUN_PIX = [
  '.kkkkkkkkkk',
  'kllllllllgk',
  'kgggggggggk',
  'kdddgggkkk.',
  '.kdgk.k....',
  '.kdgkk.....',
  '.kdgk......',
  '.kkk.......'];
const GUN_COL = { k: '#2a1a05', l: '#fff2a8', g: '#f5c020', d: '#b07a0c' };
const GUN_HAND_X = 5, GUN_HAND_Y = 19; // raised-gun anchor relative to sprite center / top (grip sits in Doge's front paw)
// Doge's front paw is at x+6..9, ~13px above the feet. Gun is drawn there, then the paw is redrawn over the grip.
function drawHeldGun(fx, fy, face, sc, wk, raised, flash) {
  // Outstretched-arm pose (FR.SHOOT / RUNSHOOT): paw at x+14..17, 17-21px above the feet.
  const px = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(face > 0 ? fx + dx * sc : fx - (dx + w) * sc), Math.round(fy + dy * sc), w * sc, h * sc); };
  drawGun(fx + face * 13 * sc, fy - 25 * sc, face, sc, wk, flash);
  px(13, -21, 5, 5, '#1b1430'); px(14, -20, 3, 2, '#f4f4f4'); px(14, -18, 3, 1, '#d6d6e4');
}
function shade(hex, f) { // f<1 darker, f>1 lighter
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}
const gunPalCache = {};
function gunPalette(wk) { // same gun, recolored per weapon; buster = gold
  if (gunPalCache[wk]) return gunPalCache[wk];
  if (wk === 'epink') { const c = '#ff5c8a'; return (gunPalCache[wk] = { k: shade(c, 0.22), l: shade(c, 1.55), g: c, d: shade(c, 0.62) }); }
  if (wk === 'buster' || !WEAPONS[wk]) return (gunPalCache[wk] = GUN_COL);
  const c = WEAPONS[wk].gun || WEAPONS[wk].color;
  return (gunPalCache[wk] = { k: shade(c, 0.22), l: shade(c, 1.55), g: c, d: shade(c, 0.62) });
}
function drawGunDown(x, y, face, wk, sc = 1) { // lowered: barrel pointing at the ground, grip in hand
  const pal = gunPalette(wk || 'buster'), H = GUN_PIX.length;
  for (let r = 0; r < H; r++) for (let c = 0; c < 11; c++) {
    const ch = GUN_PIX[r][c]; if (ch === '.') continue;
    ctx.fillStyle = pal[ch];
    const dx = H - 1 - r; // rotate 90deg clockwise (barrel down, grip toward the back)
    ctx.fillRect(Math.round(face > 0 ? x + dx * sc : x - (dx + 1) * sc), Math.round(y + c * sc), sc, sc);
  }
}
function drawGun(x, y, face, sc, wk, flash) {
  // x = grip-rear anchor; gun extends 11px toward face
  const pal = gunPalette(wk || 'buster');
  for (let r = 0; r < GUN_PIX.length; r++) for (let c = 0; c < 11; c++) {
    const ch = GUN_PIX[r][c]; if (ch === '.') continue;
    ctx.fillStyle = pal[ch];
    const px = face > 0 ? x + c * sc : x - (c + 1) * sc;
    ctx.fillRect(Math.round(px), Math.round(y + r * sc), sc, sc);
  }
  if (flash) {
    const w = wk === 'epink' ? { color: '#ff5c8a' } : (WEAPONS[wk] || WEAPONS.buster);
    const mx = face > 0 ? x + 11 * sc : x - 11 * sc - 5 * sc;
    ctx.fillStyle = w.color; ctx.fillRect(mx, y - 1 * sc, 5 * sc, 5 * sc);
    ctx.fillStyle = '#fff'; ctx.fillRect(mx + (face > 0 ? 0 : 2 * sc), y + 0.5 * sc, 3 * sc, 2 * sc);
  }
}
function drawEnemies() {
  const ox = -Math.round(game.camX);
  for (const e of game.enemies) {
    const fx = e.x + e.w / 2 + ox;
    if (e.flash > 0 && e.flash % 2) { under(fx, e.type === 'flyer' ? e.cy + 24 : e.y + e.h); ctx.globalCompositeOperation = 'lighter'; }
    if (e.type === 'flyer') drawCoinBot(Math.round(e.cx) + ox, e.cy, e.t);
    else {
      let fr = FR.IDLE;
      if (e.type === 'walker') fr = FR.RUN[Math.floor(e.anim / 6) % 6];
      if (e.type === 'hopper') fr = e.onGround ? FR.IDLE : FR.RUN[0];
      const firing = e.type === 'shooter' && e.shootT > 0;
      if (firing) fr = FR.ESHOOT;
      const a = e.atk, fy = e.y + e.h;
      if (a) {
        const wind = TRIBE_ATK[e.tribe].wind;
        if (a.kind === 'bomb' || a.kind === 'banana') {
          // Nifty Smashers wind-up frames (item held back, from the Degen's own sheet), then the throw
          fr = a.t < wind * 0.4 ? FR.TOSS[1] : a.t < wind ? FR.TOSS[0] : a.t < wind + 12 ? FR.ESHOOT : FR.IDLE;
          drawDegen(e.id, fr, fx, fy, e.face < 0);
        } else if (a.kind === 'tongue') {
          const puff = a.t < wind ? 1 + 0.06 * Math.abs(Math.sin(a.t / 2.2)) : 1;
          ctx.save(); ctx.translate(fx, fy); ctx.scale(puff, puff); ctx.translate(-fx, -fy);
          drawDegen(e.id, FR.IDLE, fx, fy, e.face < 0); ctx.restore();
        } else if (a.kind === 'flash') {
          const k = Math.min(1, a.t / wind);
          if (a.t < wind) drawTeleFlash(fx, e.y + e.h / 2, k, a.t);
          drawDegen(e.id, FR.IDLE, fx, fy, e.face < 0, 1, a.t < wind ? 1 - 0.5 * k : 1);
          if (a.t < wind && a.t % 4 < 2) { under(fx, fy); ctx.globalCompositeOperation = 'lighter'; drawDegen(e.id, FR.IDLE, fx, fy, e.face < 0, 1, 0.6 * k); ctx.globalCompositeOperation = 'source-over'; }
        } else if (a.kind === 'pounce') {
          if (a.ph === 0) { ctx.save(); ctx.translate(fx, fy); ctx.scale(1.1, 0.84); ctx.translate(-fx, -fy); drawDegen(e.id, FR.IDLE, fx, fy, e.face < 0); ctx.restore(); }
          else drawDegen(e.id, FR.RUN[2], fx, fy, e.face < 0);
        } else if (a.kind === 'roll') {
          // Nifty Smashers Dogecoin roll frames from the Doge's own sheet
          if (a.ph === 0) drawDegen(e.id, a.t < 8 ? FR.SPIN[Math.floor(a.t / 2) % 4] : FR.COIN[Math.min(3, Math.floor((a.t - 8) / 3))], fx, fy, e.face < 0);
          else drawDegen(e.id, FR.COIN[4 + Math.floor(a.t / 3) % 8], fx, fy, e.face < 0);
        }
        ctx.globalCompositeOperation = 'source-over';
        continue;
      }
      drawDegen(e.id, fr, fx, e.y + e.h, e.face < 0);
      if (firing) { // pink gun in the outstretched hand; redraw the hand over the grip
        drawGun(fx + e.face * 13, e.y + e.h - 25, e.face, 1, 'epink', e.shootT > 17);
        const im = IMG['d' + e.id];
        if (im && im.complete) { ctx.save(); ctx.translate(Math.round(fx), Math.round(e.y + e.h)); if (e.face < 0) ctx.scale(-1, 1); ctx.drawImage(im, FR.ESHOOT * 96 + 61, 67, 5, 5, 13, -21, 5, 5); ctx.restore(); }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
function px(c, x, y, w = 1, h = 1) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function drawBombSprite(x, y, t, lit) {
  const im = IMG.bomb_s;
  if (im && im.complete && im.naturalWidth) { // bomb cut from the Smashers Human sheet
    const X = Math.round(x) - 6, Y = Math.round(y) - 7;
    ctx.drawImage(im, X, Y);
    if (lit && t % (lit > 30 ? 4 : 8) < 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(im, X, Y); ctx.drawImage(im, X, Y); ctx.restore(); }
    return;
  }
  drawBombPixel(x, y, t, lit);
}
function drawBombPixel(x, y, t, lit) { // Nifty Smashers style bomb: dark navy ball, cap, fuse and spark
  x = Math.round(x); y = Math.round(y);
  const B = ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'];
  const blink = lit && (t % (lit > 30 ? 4 : 8) < 2);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (B[r][c] === '#') px(blink ? '#ff5a4a' : (r < 3 && c < 4 ? '#5b6a9a' : '#2c3354'), x + 1 + c, y + 2 + r);
  px('#11152a', x + 1, y + 6, 1, 2); px('#11152a', x + 8, y + 5, 1, 3); px('#11152a', x + 3, y + 9, 4, 1);
  px('#cfd7ff', x + 3, y + 4, 2, 1); px('#8a93b8', x + 4, y + 1, 3, 1); px('#c9b48a', x + 6, y, 1, 1); px('#c9b48a', x + 7, y - 1, 1, 1);
  if (t % 6 < 3) { px('#ffe14a', x + 7, y - 3, 2, 2); px('#ff5a2a', x + 8, y - 2, 1, 1); } else { px('#ffffff', x + 8, y - 3, 1, 1); px('#ffe14a', x + 7, y - 2, 1, 1); px('#ffe14a', x + 9, y - 2, 1, 1); }
}
function drawBananaSprite(cx, cy, ang) {
  const im = IMG.banana_s;
  if (im && im.complete && im.naturalWidth) { ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate(ang); ctx.drawImage(im, -5, -6); ctx.restore(); return; }
  drawBananaPixel(cx, cy, ang);
}
function drawBananaPixel(cx, cy, ang) {
  ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate(ang);
  const P = ['.......##', '......#y#', '.....#yy#', '#...#yyy#', '#y##yyyy#', '.#yyyyy#.', '..####..'];
  for (let r = 0; r < P.length; r++) for (let c = 0; c < 9; c++) { const ch = P[r][c]; if (ch === '#') px('#6b4a12', c - 5, r - 4); else if (ch === 'y') px(r > 3 ? '#e8b21e' : '#ffe14a', c - 5, r - 4); }
  ctx.restore();
}
function drawTeleFlash(cx, cy, k, t) { // alien pre-teleport flash: blue/white four-point burst with sparks
  const R = 6 + k * 22, r2 = R * 0.32;
  ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate(t * 0.05);
  ctx.globalAlpha = 0.5 + 0.5 * k;
  ctx.fillStyle = '#2f7fe0'; ctx.beginPath(); ctx.moveTo(0, -R); ctx.lineTo(r2, -r2); ctx.lineTo(R, 0); ctx.lineTo(r2, r2); ctx.lineTo(0, R); ctx.lineTo(-r2, r2); ctx.lineTo(-R, 0); ctx.lineTo(-r2, -r2); ctx.closePath(); ctx.fill();
  const R2 = R * 0.62, r3 = r2 * 0.55;
  ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.moveTo(0, -R2); ctx.lineTo(r3, -r3); ctx.lineTo(R2, 0); ctx.lineTo(r3, r3); ctx.lineTo(0, R2); ctx.lineTo(-r3, r3); ctx.lineTo(-R2, 0); ctx.lineTo(-r3, -r3); ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
  if (t % 6 < 3) { px('#ffe14a', cx - R * 0.8, cy - R * 0.7, 3, 3); px('#ff4a3a', cx - R * 0.8 + 1, cy - R * 0.7 + 1); px('#ffe14a', cx + R * 0.6, cy + R * 0.5, 3, 3); px('#ff4a3a', cx + R * 0.6 + 1, cy + R * 0.5 + 1); }
}
// per-frame bounds of the bot's box body (propeller excluded) in each 40x40 cell: shots hit anywhere on the body
const BOT_BOX = [[5,11,35,32],[4,11,36,32],[4,11,35,32],[7,12,33,33],[10,14,30,35],[7,16,34,37],[4,17,36,38],[4,18,36,39],[5,19,35,40],[4,19,36,40],[4,19,36,40],[7,18,34,39],[10,16,30,37],[7,14,34,35],[4,13,36,34],[3,12,36,33]];
function botBox(e) { const b = BOT_BOX[Math.floor(e.t / 6) % 16]; e.x = Math.round(e.cx) - 20 + b[0]; e.y = Math.round(e.cy) - 22 + b[1]; e.w = b[2] - b[0]; e.h = b[3] - b[1]; }
function drawCoinBot(x, y, t) { // Nifty League companion bot (16-frame spin, 40x40 cells)
  const im = IMG.companion;
  if (im && im.complete && im.naturalWidth) { const f = Math.floor(t / 6) % 16; ctx.drawImage(im, f * 40, 0, 40, 40, Math.round(x - 20), Math.round(y - 22), 40, 40); return; }
  ctx.fillStyle = '#ffc42e'; ctx.fillRect(x - 8, y - 6, 16, 12);
}
function drawShot(s, team) {
  const x = Math.round(s.x - game.camX), y = Math.round(s.y);
  const wc = s.weapon ? WEAPONS[s.weapon] : { color: s.color || '#ff5c8a', color2: '#fff' };
  const c1 = team === 'e' ? (s.color || '#ff5c8a') : wc.color, c2 = team === 'e' ? '#ffffff' : wc.color2;
  switch (s.kind) {
    case 'pellet': ctx.fillStyle = c1; ctx.fillRect(x, y, 6, 5); ctx.fillStyle = c2; ctx.fillRect(x + 1, y + 1, 3, 2); break;
    case 'epellet': ctx.fillStyle = c1; ctx.fillRect(x, y, 6, 6); ctx.fillStyle = c2; ctx.fillRect(x + 2, y + 2, 2, 2); break;
    case 'blade': {
      ctx.save(); ctx.translate(x + 6, y + 6); ctx.rotate(s.t * 0.5);
      ctx.fillStyle = c1; ctx.fillRect(-7, -1.5, 14, 3); ctx.fillRect(-1.5, -7, 3, 14); ctx.fillStyle = '#7f8fa3'; ctx.fillRect(-2, -2, 4, 4); ctx.restore(); break;
    }
    case 'spread': if (s.super) { const pr = 4 + (game.t % 6 < 3 ? 1 : 0); ctx.fillStyle = '#e8261c'; ctx.beginPath(); ctx.arc(x + 4, y + 4, pr + 1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(x + 4, y + 4, pr - 1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffe08a'; ctx.fillRect(x + 3, y + 3, 2, 2); break; }
      ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 8, y); ctx.lineTo(x + 8, y + 8); ctx.fill(); ctx.fillStyle = c2; ctx.fillRect(x + 3, y + 3, 2, 2); break;
    case 'ebomb': drawBombSprite(x, y, s.t, s.fuse); break;
    case 'banana': drawBananaSprite(x + 5, y + 4, s.t * 0.35 * Math.sign(s.vx || 1)); break;
    case 'tongue': {
      const o = s.owner; if (!o) break; const ox = Math.round(o.x + o.w / 2 + s.face * 10 - game.camX), ty = Math.round(s.y);
      const tipX = ox + s.face * s.len;
      ctx.fillStyle = '#7a1d3a'; ctx.fillRect(Math.min(ox, tipX), ty + 1, Math.abs(tipX - ox), 4);
      ctx.fillStyle = '#ff6f9a'; ctx.fillRect(Math.min(ox, tipX), ty + 2, Math.abs(tipX - ox), 2);
      ctx.fillStyle = '#7a1d3a'; ctx.fillRect(tipX - 4, ty - 1, 8, 8); ctx.fillStyle = '#ff6f9a'; ctx.fillRect(tipX - 3, ty, 6, 6); ctx.fillStyle = '#ffc2d4'; ctx.fillRect(tipX - 2, ty + 1, 2, 2);
      break;
    }
    case 'ering': {
      const cx = Math.round(s.cx - game.camX), cy = Math.round(s.cy), a = Math.max(0, 1 - s.t / 34);
      ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 4; ctx.strokeStyle = '#2f7fe0'; ctx.beginPath(); ctx.arc(cx, cy, s.r, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#e8f6ff'; ctx.beginPath(); ctx.arc(cx, cy, s.r, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffe14a'; for (let k = 0; k < 4; k++) { const q = k * 1.571 + s.t * 0.08; ctx.fillRect(Math.round(cx + Math.cos(q) * s.r) - 1, Math.round(cy + Math.sin(q) * s.r) - 1, 3, 3); }
      ctx.restore(); break;
    }
    case 'bomb': ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x, y + 1, 10, 8); ctx.fillStyle = team === 'e' ? '#8b5a2b' : '#a8743c'; ctx.fillRect(x + 1, y + 2, 8, 6); ctx.fillStyle = '#ffcf4a'; ctx.fillRect(x + 3, y, 4, 2); ctx.fillRect(x + 4, y + 4, 2, 2); break;
    case 'blast': {
      const r = 8 + s.t * 1.4; ctx.fillStyle = s.t % 4 < 2 ? '#fff3b0' : '#ff7a2f';
      ctx.beginPath(); ctx.arc(x + 22, y + 22, Math.min(22, r), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 22, y + 22, Math.min(14, r * 0.6), 0, Math.PI * 2); ctx.fill(); break;
    }
    case 'boomer': {
      ctx.save(); ctx.translate(x + 7, y + 7); ctx.rotate(s.t * 0.4); ctx.strokeStyle = c1; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = c2; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); break;
    }
    case 'laser': ctx.fillStyle = c1; ctx.fillRect(x, y, s.w, s.h); ctx.fillStyle = c2; ctx.fillRect(x, y + 1, s.w, Math.max(1, s.h - 3)); break;
    case 'coin': ctx.fillStyle = '#b57a00'; ctx.fillRect(x, y, s.w, s.h); ctx.fillStyle = '#ffc42e'; ctx.fillRect(x + 1, y, s.w - 2, s.h - 1); ctx.fillStyle = '#fff1a8'; ctx.fillRect(x + 2, y + 1, 2, 2); break;
    case 'wave': ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x + s.w / 2, y + s.h / 2, s.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = team === 'e' ? '#14213d' : '#0b1a33'; ctx.beginPath(); ctx.arc(x + s.w / 2 + 3, y + s.h / 2 - 1, s.w / 2 - 1, 0, Math.PI * 2); ctx.fill(); break;
    case 'ring': ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x + 5, y + 5, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 5, y + 5, 2.5, 0, Math.PI * 2); ctx.fill(); break;
    case 'shock': ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x, y + s.h); ctx.lineTo(x + s.w / 2, y + (s.t % 6 < 3 ? 0 : 4)); ctx.lineTo(x + s.w, y + s.h); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x + s.w / 2 - 1, y + 6, 2, s.h - 6); break;
  }
}
function drawItems() {
  for (const it of game.items) {
    if (it.life < 90 && it.life % 6 < 3) continue;
    const x = Math.round(it.x - game.camX), y = Math.round(it.y);
    if (it.kind === 'hp_s' || it.kind === 'hp_l') {
      const big = it.kind === 'hp_l', im = IMG[big ? 'burger' : 'burger_s'];
      if (im && im.complete && im.naturalWidth) ctx.drawImage(im, x + 5 - Math.floor(im.width / 2), y + 10 - im.height);
    } else if (it.kind === 'wp_s' || it.kind === 'wp_l') { // milkshake (wings removed), resting on the floor; big = full size
      const im = IMG.milkshake, big = it.kind === 'wp_l';
      if (im && im.complete && im.naturalWidth) { const dw = big ? im.width : 8, dh = big ? im.height : 22; ctx.drawImage(im, 0, 0, im.width, im.height, x + 5 - Math.floor(dw / 2), y + 10 - dh, dw, dh); }
    } else if (it.kind === 'life') {
      drawDegen(HERO, FR.FRONT, x + 5, y + 18, false, 0.5);
    }
  }
}
function drawBoss() {
  const b = game.boss; if (!b || b.dead) return;
  const ox = -Math.round(game.camX);
  const fx = b.x + b.w / 2 + ox, fy = b.y + b.h;
  if (game.state === 'bossintro' && b.y < 14 * T - b.h) { drawDegen(b.def.id, FR.FLAME[Math.floor(game.t / 4) % 4], fx, fy, b.face < 0); return; }
  if (b.inv > 0 && b.inv % 4 < 2 && game.state === 'play') return;
  let fr = FR.IDLE;
  if (game.state === 'bossintro') fr = b.t < 50 ? FR.FLAME[3] : (b.t < 70 ? FR.IDLE : FR.WIN[Math.floor(b.t / 8) % 2]);
  else if (b.state === 'transform') fr = FR.WIN[Math.floor(b.t / 8) % 2];
  else if (!b.onGround) fr = FR.RUN[b.vy < 0 ? 0 : 3];
  else if (b.state === 'dash' || b.state === 'walk') fr = FR.RUN[Math.floor(b.anim / 4) % 6];
  else if (b.state === 'fire') fr = b.t < 30 ? FR.WIN[1] : FR.IDLE;
  const sc = b.phase === 2 ? 2 : b.state === 'transform' ? 1 + Math.min(1, b.t / 70) : 1;
  if (b.phase === 2 || b.state === 'transform') {
    // aura
    ctx.globalAlpha = 0.25 + Math.sin(game.t / 6) * 0.1; ctx.fillStyle = '#ff3b5c';
    ctx.beginPath(); ctx.ellipse(fx, fy - 36 * sc / 2 - 6, 26 * sc, 30 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  drawDegen(b.def.id, fr, fx, fy, b.face < 0, sc);
}
function drawFx() {
  for (const f of game.fx) {
    const x = Math.round(f.x - game.camX), y = Math.round(f.y);
    if (f.kind === 'defeat') { drawDefeat(f); continue; } if (f.kind === 'bossfx') { drawBossFx(f); continue; }
    if (f.kind === 'pop') { const r = (18 - f.life) * 1.2 + 3; ctx.fillStyle = f.life % 4 < 2 ? '#fff' : '#ffd23f'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.fillRect(x + Math.cos(a) * r - 2, y + Math.sin(a) * r - 2, 4, 4); } }
  }
}
function drawBar(x, y, val, color, color2) {
  ctx.fillStyle = '#0b0716'; ctx.fillRect(x - 1, y - 1, 10, 28 * 2 + 2 + 28 * 0);
  ctx.fillStyle = '#0b0716'; ctx.fillRect(x - 1, y - 1, 10, 58);
  for (let i = 0; i < 28; i++) {
    const yy = y + 56 - (i + 1) * 2;
    if (i < Math.ceil(val)) { ctx.fillStyle = color; ctx.fillRect(x, yy, 8, 1); ctx.fillStyle = color2; ctx.fillRect(x + 2, yy, 4, 1); }
  }
}
function drawControlTip() { // picture-style prompt: device's own buttons, each turns green once used; gone after all three or ~15 s
  const tp = game.tip; if (game.state === 'play') tp.t++;
  if (tp.m && tp.j && tp.s && tp.done == null) tp.done = tp.t;
  if (tp.t > 900 || (tp.done != null && tp.t - tp.done > 45)) { game.tip = null; game.tipDone = true; return; }
  const touch = !pad.connected && matchMedia('(pointer: coarse)').matches;
  const k = pad.connected ? ['D-PAD', Ctl.label('pad', 'jump'), Ctl.label('pad', 'shoot')] : touch ? ['JOYSTICK', 'A', 'B'] : [Ctl.moveLabel(), Ctl.label('kb', 'jump'), Ctl.label('kb', 'shoot', 2)];
  const items = [[k[0], 'MOVE', tp.m], [k[1], 'JUMP', tp.j], [k[2], 'SHOOT', tp.s]];
  ctx.fillStyle = 'rgba(11,7,22,0.82)'; ctx.fillRect(W / 2 - 170, 30, 340, 26); ctx.fillStyle = '#ffd23f'; ctx.fillRect(W / 2 - 170, 30, 340, 1); ctx.fillRect(W / 2 - 170, 55, 340, 1);
  items.forEach(([key, word, ok], i) => { const cx = W / 2 - 112 + i * 112;
    txt(key, cx, 34, ok ? '#7dff6a' : '#ffd23f', 7, 'center'); txt((ok ? '+ ' : '') + word, cx, 45, ok ? '#7dff6a' : '#f2eefc', 7, 'center'); });
}
// ---- one-time note about the enemy counter: shows once per device, never pauses play (pickups are explained in training)
const NOTES = { foes: ['ENEMY COUNT: OPTIONAL', 'BEAT THEM ALL FOR A GOLD STAR'] };
const noteSeen = {}; try { (localStorage.getItem('dm_notes') || '').split(',').forEach(k => { if (k) noteSeen[k] = 1; }); } catch (_) {}
function note(k) { if (noteSeen[k] || game.training) return; noteSeen[k] = 1; (game.notes = game.notes || []).push({ k, t: 0 }); try { localStorage.setItem('dm_notes', Object.keys(noteSeen).join(',')); } catch (_) {} }
function drawNote() {
  if (game.state !== 'play' || game.tip) return;
  if (game.level && !game.training && !noteSeen.foes && game.stateT > 60) note('foes');
  const n = (game.notes || [])[0]; if (!n) return;
  if (++n.t > 210) { game.notes.shift(); return; }
  const [a, b] = NOTES[n.k], y = 30;
  ctx.fillStyle = 'rgba(11,7,22,0.82)'; ctx.fillRect(W / 2 - 130, y, 260, 26); ctx.fillStyle = '#ffd23f'; ctx.fillRect(W / 2 - 130, y, 260, 1); ctx.fillRect(W / 2 - 130, y + 25, 260, 1);
  txt(a, W / 2, y + 4, '#ffd23f', 7, 'center'); txt(b, W / 2, y + 15, '#f2eefc', 6, 'center');
}
function drawHUD() {
  const p = game.player;
  drawBar(14, 12, p.hp, '#ffd23f', '#fff3b0');
  if (game.curWeapon !== 'buster') { const wc = WEAPONS[game.curWeapon]; drawBar(26, 12, game.weapons[game.curWeapon], wc.color, wc.color2); }
  if (game.boss && (game.state === 'play' || game.state === 'bossintro')) drawBar(W - 24, 12, game.boss.hp * 28 / game.boss.maxHp, '#ff3b5c', '#ffd1da');
  txt(game.superDoge && game.curWeapon === 'buster' ? 'FIRE SPREAD' : WEAPONS[game.curWeapon].name, 40, 14, WEAPONS[game.curWeapon].color, 8);
  if (game.level) { const k = game.kills[game.stageIdx].size, n = game.level.enemies.length; txt('ENEMIES ' + Math.min(k, n) + '/' + n, W / 2, 4, k >= n ? '#ffd23f' : '#a89cc8', 6, 'center'); }
  txt('x' + Math.max(0, game.lives), 40, 26, '#f2eefc', 8);
  if (game.srun && !game.srun.replay) txt(fmtClock(game.srun.frames), W / 2, 13, game.srun.done ? '#ffd23f' : '#f2eefc', 6, 'center'); // no clock on replays // level clock: starts at 0:00 in every level
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  if (game.shake > 0) { const a = game.shakeAmp || 4; ctx.translate(Math.round((Math.random() - 0.5) * a), Math.round((Math.random() - 0.5) * a)); }
  const st = game.state;
  if (st === 'loading') { ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, W, H); txt('LOADING DEGENS... ' + loaded + '/' + toLoad, W / 2, H / 2 - 4, '#ffd23f', 8, 'center'); }
  else if (st === 'boot') renderBoot();
  else if (st === 'title' || st === 'titlemenu') renderTitle();
  else if (st === 'pwentry') renderPwEntry();
  else if (st === 'controls') renderControls();
  else if (st === 'select') renderSelect();
  else if (st === 'intro') renderIntro();
  else if (st === 'getweapon') renderGetWeapon();
  else if (st === 'gameover') { ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, W, H); txt('GAME OVER', W / 2, H / 2 - 30, '#ff3b5c', 16, 'center');
    if (game.pwCode) drawPw(H / 2 + 34);
    if (game.stateT > 90) txt('PRESS START TO CONTINUE', W / 2, H / 2 + 6, game.t % 60 < 40 ? '#f2eefc' : '#6a5d8f', 8, 'center'); }
  else if (st === 'ending') renderEnding();
  else if (st === 'story') renderStory();
  else if (st === 'entry') renderEntry();
  else if (st === 'board') renderBoardView();
  else {
    drawBg(game.bossDef.bg, true);
    ctx.fillStyle = 'rgba(11,7,22,0.38)'; ctx.fillRect(0, 0, W, H);
    drawLevel(); drawItems(); drawEnemies(); drawBoss(); drawPlayer();
    for (const s of game.shots) drawShot(s, 'p');
    for (const s of game.eshots) drawShot(s, 'e');
    drawFx();
    if (game.citKey && !(game.citKey.wait > 0) && (st === 'keydrop' || st === 'keyget')) {
      const k = game.citKey, p = game.player;
      if (k.held) { const hx = heroX(); drawKey(hx, p.y - 44 + Math.sin(game.t / 10) * 1.5, 1, 1); }
      else drawKey(Math.round(k.x - game.camX), Math.round(k.y), 1, 1);
    }
    drawHUD();
    if (game.training && game.level && game.level.signs) {
      for (const [c, t2, row, sub] of game.level.signs) { const sx = c * T - Math.round(game.camX), bob = Math.round(Math.sin(game.t / 12) * 2); if (sx > -120 && sx < W + 120) { txt(t2, sx, row * T - 18 + bob, '#ffd23f', 8, 'center'); if (sub) txt(sub, sx, row * T - 6 + bob, '#f2eefc', 6, 'center'); } }
      if (st === 'traindone' && game.trainAt) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 56, W, 46); ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 58, W, 42); txt('TRAINING COMPLETE!', W / 2, 65, '#7dff6a', 10, 'center'); txt('YOU ARE READY, DOGE MAN!', W / 2, 83, '#f2eefc', 8, 'center'); }
    }
    if (game.tip && (st === 'play' || st === 'ready')) drawControlTip(); drawNote();
    if (st === 'keydrop' && game.stateT > 235 && game.t % 60 < 40) txt('THE CITADEL KEY!', W / 2, 40, '#ffd23f', 10, 'center');
    if (st === 'keyget') { txt('CITADEL KEY RECOVERED', W / 2, 36, '#ffd23f', 12, 'center'); txt('THE NIFTYVERSE IS SAFE', W / 2, 56, '#c86bff', 8, 'center'); }
    if (st === 'ready' && game.stateT < 70 && game.stateT % 16 < 10) txt('READY', W / 2, H / 2 - 24, '#f2eefc', 12, 'center');
    if (st === 'bossintro' && game.boss && game.boss.t > 40) {
      txt(game.bossDef.name, W / 2, 40, '#ffd23f', 12, 'center');
      txt(game.bossDef.stage, W / 2, 58, '#a89cc8', 8, 'center');
    }
    if (st === 'pause') renderPause();
  }
  if (pad.toastT > 0) {
    const msg = pad.connected ? (pad.ps ? 'PLAYSTATION CONTROLLER CONNECTED' : 'CONTROLLER CONNECTED') : 'CONTROLLER DISCONNECTED';
    ctx.fillStyle = 'rgba(11,7,22,0.85)'; ctx.fillRect(W / 2 - 100, 4, 200, 18);
    txt(msg, W / 2, 9, pad.connected ? '#7dff6a' : '#ff3b5c', 7, 'center');
  } else if (Audio.suspended && !Audio.muted && game.t > 20 && game.state !== 'title' && game.state !== 'boot') {
    ctx.fillStyle = 'rgba(11,7,22,0.85)'; ctx.fillRect(W / 2 - 118, 4, 236, 18);
    txt(matchMedia('(pointer: coarse)').matches ? 'TAP THE SCREEN FOR SOUND' : 'CLICK OR PRESS ANY KEY FOR SOUND', W / 2, 9, game.t % 60 < 40 ? '#ffd23f' : '#a89cc8', 7, 'center');
  }
  ctx.restore();
}

function renderBoot() {
  ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, W, H);
  txt('DOGE MAN', W / 2, 70, '#ffd23f', 24, 'center');
  txt('BATTLE FOR THE CITADEL', W / 2, 104, '#f2eefc', window.I18N && I18N.big ? 10 : 8, 'center');
  if (game.t % 60 < 42) txt(matchMedia('(pointer: coarse)').matches ? 'TAP ANYWHERE TO START' : 'CLICK OR PRESS ANY KEY TO START', W / 2, 150, '#f2eefc', 10, 'center');
  // legal fine print
  txt('AN INDEPENDENT GAME BY DANIEL SCHAARSCHMIDT (DSCHEEZY)', W / 2, 200, '#ffd23f', 5, 'center', false);
  txt('INDEPENDENT COMMUNITY PROJECT. NOT AFFILIATED WITH OR ENDORSED BY', W / 2, 212, '#a89cc8', 5, 'center', false);
  txt('NIFTY LEAGUE INC. OR CAPCOM. DEGEN AND SHARED ART (C) NIFTY LEAGUE INC.', W / 2, 222, '#a89cc8', 5, 'center', false);
  txt('USED UNDER THEIR LICENSES (CBE-COMMERCIAL-NO-HATE, CC BY 4.0).', W / 2, 232, '#a89cc8', 5, 'center', false);
  txt('MEGA MAN IS A TRADEMARK OF CAPCOM. FREE TO PLAY.', W / 2, 242, '#a89cc8', 5, 'center', false);
  txt('ALL DEGENS SHOWN ARE OWNED BY DSCHEEZY3', W / 2, 252, '#a89cc8', 5, 'center', false);
}
function renderTitle() {
  drawBg('space', false);
  ctx.fillStyle = 'rgba(11,7,22,0.45)'; ctx.fillRect(0, 0, W, H);
  // title plate
  const t = game.t;
  ctx.fillStyle = '#6b2bd9'; ctx.fillRect(56, 34, W - 112, 64); ctx.fillStyle = '#ffd23f'; ctx.fillRect(56, 34, W - 112, 3); ctx.fillRect(56, 95, W - 112, 3);
  txt('DOGE MAN', W / 2, 46, '#ffd23f', 24, 'center');
  txt('BATTLE FOR THE CITADEL', W / 2, 78, '#f2eefc', window.I18N && I18N.big ? 10 : 8, 'center');
  // hero + villain
  const cy = game.state === 'titlemenu' ? (tmItems().length > 3 ? 184 : 188) : 196; // lift the pair so the longer menu never touches their feet
  drawDegen(HERO, FR.RUN[Math.floor(t / 6) % 6], W / 2 - 60, cy, false, 1.5);
  drawDegen(FINAL, FR.IDLE, W / 2 + 70, cy, true, 1.5);
  if (game.titleGo) txt('10 LIVES!', W / 2, 212, '#7dff6a', 12, 'center');
  else if (game.state === 'titlemenu') { const its = tmItems(); its.forEach((it, i) => { const on = game.tmSel === i, y = tmY(i, its.length);
      txt(it === 'pw' ? 'PASSWORD' : it === 'ctl' ? 'CONTROLS' : it === 'comic' ? 'READ COMIC' : (game.menuResume ? 'CONTINUE' : 'GAME START'), W / 2, y, on ? '#ffd23f' : '#a89cc8', 8, 'center'); if (on && game.t % 30 < 22) { txt('>', W / 2 - 78, y, '#ffd23f', 8, 'center'); txt('<', W / 2 + 78, y, '#ffd23f', 8, 'center'); } }); }
  else if (t % 60 < 40) txt(game.menuResume ? 'PRESS START TO CONTINUE' : (pad.connected ? 'PRESS ' + PB('START') + ' OR ' + PB('A') : 'PRESS START'), W / 2, 214, '#f2eefc', 10, 'center');
  if (game.state === 'titlemenu') {}
  else if (Audio.suspended && pad.connected) txt('CLICK THE SCREEN ONCE TO ENABLE SOUND', W / 2, 228, '#ffd23f', 6, 'center');
  else if (Board.on) { const b = Board.list('full-D')[0];
    txt((b ? 'BEST TIME ' + fmtTime(b.frames) + ' ' + b.ini + '   -   ' : '') + (pad.connected ? PB('Y') : (matchMedia('(pointer: coarse)').matches ? 'CHANGE WEAPON' : 'E')) + ': LEADERBOARDS', W / 2, 228, '#ffd23f', 6, 'center'); }
  txt('STARRING DOGE - SPRITES FROM NIFTY LEAGUE', W / 2, 240, '#a89cc8', 6, 'center');
  txt('ALL CHARACTERS OWNED BY DSCHEEZY3', W / 2, 251, '#a89cc8', 6, 'center');
  drawSuperBanner();
}

const PORTRAIT = {"4304": [18, 32, 1.75], "1886": [22, 34], "2713": [22, 39], "1020": [25, 39], "2808": [23, 39], "5912": [23, 39], "2150": [23, 39], "1720": [22, 36], "3958": [23, 39], "1417": [25, 39], "795": [22, 37]};
function thumb(id, x, y, w, h, dim) { // small head shot: the same crop as the stage select tiles, scaled down
  ctx.fillStyle = '#1b1430'; ctx.fillRect(x, y, w, h); const im = IMG['d' + id];
  if (im && im.naturalWidth) { const pp = PORTRAIT[id] || [22, 39], sc = pp[2] || 2, sw = Math.round(104 / sc), sh = Math.round(66 / sc), k = Math.min(w / sw, h / sh);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, pp[0], pp[1], sw, sh, Math.round(x + (w - sw * k) / 2), Math.round(y + h - sh * k), sw * k, sh * k); ctx.restore(); }
  if (dim) { ctx.fillStyle = 'rgba(11,7,22,0.6)'; ctx.fillRect(x, y, w, h); }
}
function portrait(id, x, y, w, h, beaten, sc = 2) {
  ctx.fillStyle = '#1b1430'; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const im = IMG['d' + id];
  if (im && im.naturalWidth) {
    // head crop: frame 0, region around head
    const pp = PORTRAIT[id] || [22, 39]; if (pp[2]) sc = pp[2];
    const sw = Math.round(104 / sc), sh = Math.round(66 / sc);
    ctx.drawImage(im, pp[0], pp[1], sw, sh, Math.round(x + (w - sw * sc) / 2), Math.round(y + h - sh * sc), sw * sc, sh * sc);
  }
  ctx.restore();
  if (beaten) { ctx.fillStyle = 'rgba(11,7,22,0.6)'; ctx.fillRect(x, y, w, h); }
}
function renderSelect() {
  ctx.fillStyle = '#120a24'; ctx.fillRect(0, 0, W, H);
  // starfield
  for (let i = 0; i < 60; i++) { const sx = (i * 97 + game.t * (1 + i % 3) * 0.3) % W, sy = (i * 53) % H; ctx.fillStyle = i % 5 ? '#3a2a66' : '#a89cc8'; ctx.fillRect(W - sx, sy, 1, 1); }
  txt('STAGE SELECT', W / 2, 4, '#ffd23f', 10, 'center');
  txt((pad.connected ? PB('Y') : (matchMedia('(pointer: coarse)').matches ? 'CHANGE WEAPON' : 'E')) + ': MAIN MENU', 6, 6, '#a89cc8', 6);
  const cw = 104, chh = 66, gx = (W - cw * 3 - 24) / 2, gy = 18;
  const allBeaten = game.beaten.every(Boolean);
  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3), c = i % 3, x = gx + c * (cw + 12), y = gy + r * (chh + 16);
    const bi = SELECT_GRID[i];
    const sel = game.sel === i && !game.charCur;
    if (sel) { ctx.fillStyle = charSwitchOn() && game.superDoge ? (game.t % 30 < 20 ? '#ff6a1a' : '#ffd23f') : (game.t % 30 < 20 ? '#ffd23f' : '#ffffff'); ctx.fillRect(x - 5, y - 4, cw + 10, chh + 7); } else { ctx.fillStyle = '#3a2a66'; ctx.fillRect(x - 3, y - 3, cw + 6, chh + 6); }
    if (bi === -1) {
      if (allBeaten) portrait(FINAL, x, y, cw, chh, false); else portrait(game.superDoge ? FOX : HERO, x, y, cw, chh, false); // Fire Doge takes the centre tile once unlocked
      txt(allBeaten ? 'THE CITADEL' : (game.superDoge ? 'FIRE DOGE' : 'DOGE'), x + cw / 2, y + chh + 4, allBeaten ? '#ff3b5c' : (game.superDoge ? '#ff8a1a' : '#f2eefc'), 7, 'center');
      if (allBeaten && stagePerfect(8)) drawStar(x + 10, y + 10, 8);
    } else {
      const b = BOSSES[bi];
      portrait(b.id, x, y, cw, chh, game.beaten[bi]); // beaten = shaded, with REPLAY (and a gold star when fully completed) // Fire Doge unlocked: portraits brighten again to show every stage can be replayed
      if (game.beaten[bi]) txt('CLEAR', x + cw / 2, y + chh / 2 - 4, '#7dff6a', 8, 'center'); // dead centre of the tile (8px text, top baseline)
      if (game.beaten[bi] && game.t % 50 < 36) txt('REPLAY', x + cw / 2, y + 4, '#ff8a1a', 7, 'center'); // centred along the top of the tile
            if (stagePerfect(bi)) drawStar(x + 10, y + 10, 8); // full completion: gold star in the tile's top-left corner
      txt(b.name, x + cw / 2, y + chh + 4, '#f2eefc', 7, 'center');
    }
  }
  const bi = SELECT_GRID[game.sel];
  const info = bi === -1 ? (allBeaten ? 'LORD BRAKK AWAITS' : 'DEFEAT ALL 8 TO OPEN THE CITADEL') : BOSSES[bi].stage;
  if (game.charCur) txt((game.superDoge ? 'FIRE DOGE' : 'DOGE') + '   -   ' + (pad.connected ? PB('A') : (matchMedia('(pointer: coarse)').matches ? 'A' : 'ENTER')) + ': OK', W / 2, H - 9 - (window.I18N && (I18N.big || I18N.lang === 'ja') ? 3 : 0), game.superDoge ? '#ff8a1a' : '#ffd23f', 7, 'center');
  else if (game.lockMsgT > 0) { game.lockMsgT--; ctx.fillStyle = '#0b0716'; ctx.fillRect(0, H - 12, W, 12); if (game.t % 20 < 14) txt(pad.connected ? 'LOCKED - USE THE D-PAD TO PICK A BOSS' : (matchMedia('(pointer: coarse)').matches ? 'LOCKED - USE THE JOYSTICK TO PICK A BOSS' : 'LOCKED - USE THE ARROW KEYS TO PICK A BOSS'), W / 2, H - 9 - (window.I18N && (I18N.big || I18N.lang === 'ja') ? 3 : 0), '#ff3b5c', 7, 'center'); }
  else { const go = pad.connected ? PB('A') : (matchMedia('(pointer: coarse)').matches ? 'A' : 'ENTER'); const locked = bi === -1 && !allBeaten; const asFire = charSwitchOn() && game.superDoge; txt(locked ? info : info + '   -   ' + go + (asFire ? ' TO PLAY AS FIRE DOGE' : ' TO PLAY'), W / 2, H - 9 - (window.I18N && (I18N.big || I18N.lang === 'ja') ? 3 : 0), locked ? '#a89cc8' : (asFire ? '#ff8a1a' : '#ffd23f'), 7, 'center'); }
  if (charSwitchOn()) { ensureDegen(FOX); const fl = game.charFlashT > 0 && game.charFlashT-- % 6 < 3; // DOGE / FIRE DOGE picks (left margin)
    [[HERO, 'DOGE', false, '#ffd23f'], [FOX, 'FIRE DOGE', true, '#ff6a1a']].forEach(([id, nm, f, col], i) => { const b = charBox(i), on = game.superDoge === f;
      if (on && game.charCur) { ctx.fillStyle = game.t % 30 < 20 ? '#ffffff' : col; ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8); } // the cursor box
      ctx.fillStyle = on ? (fl ? '#ffffff' : col) : '#3a2a66'; ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4); ctx.fillStyle = '#120a24'; ctx.fillRect(b.x, b.y + CHAR_SW.th, b.w, 12);
      thumb(id, b.x, b.y, b.w, CHAR_SW.th, !on); txt(nm, b.x + b.w / 2, b.y + CHAR_SW.th + 3, on ? col : '#6f5fa0', 6, 'center'); });
    const hint = pad.connected ? PB('LB') : (matchMedia('(pointer: coarse)').matches ? '' : Ctl.name('kb', 'q')); if (hint) { const b = charBox(1); txt(hint + ': SWITCH', b.x + b.w / 2, b.y + b.h + 6, '#a89cc8', 6, 'center'); }
    if (game.charCur) { const b = charBox(1), x = b.x + b.w / 2, y = b.y + b.h + (hint ? 18 : 8); ctx.fillStyle = '#ffd23f'; for (let k = 0; k < 4; k++) { ctx.fillRect(x - 9 - k, y + k, 2 * k + 1, 1); ctx.fillRect(x + 8 - k, y + 3 - k, 2 * k + 1, 1); } } } // up/down arrows
  if (game.trainMsgT > 0) { game.trainMsgT--; ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, H / 2 - 23, W, 46); ctx.fillStyle = '#0b0716'; ctx.fillRect(0, H / 2 - 21, W, 42);
    txt('TRAINING COMPLETE!', W / 2, H / 2 - 14, '#7dff6a', 10, 'center'); txt('PICK A BOSS TO FIGHT', W / 2, H / 2 + 4, '#f2eefc', 8, 'center'); }
  drawSuperBanner();
}
function drawStar(cx, cy, r) { // 5-point gold star with a dark outline
  const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  ctx.beginPath(); pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath();
  ctx.lineWidth = 2; ctx.strokeStyle = '#0b0716'; ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.fill();
  ctx.fillStyle = '#fff3b0'; ctx.fillRect(Math.round(cx - 1), Math.round(cy - r * 0.45), 2, 2); ctx.lineWidth = 1;
}
function drawSuperBanner() {
  if (game.superMsgT <= 0) return; game.superMsgT--;
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, H / 2 - 37, W, 74); ctx.fillStyle = '#0b0716'; ctx.fillRect(0, H / 2 - 35, W, 70);
  txt('100% CLEAR!', W / 2, H / 2 - 28, '#ffd23f', 12, 'center'); txt('FIRE DOGE UNLOCKED', W / 2, H / 2 - 9, '#ff6a1a', 10, 'center');
  txt('FASTER - HIGHER JUMP - 5-WAY SPREAD', W / 2, H / 2 + 7, '#f2eefc', 6, 'center'); txt('START A NEW GAME AS FIRE DOGE', W / 2, H / 2 + 20, '#a89cc8', 6, 'center');
}
function renderIntro() {
  const b = game.pendingStage === 8 ? FINAL_BOSS : BOSSES[game.pendingStage];
  drawBg(b.bg, false);
  ctx.fillStyle = 'rgba(11,7,22,0.55)'; ctx.fillRect(0, 0, W, H);
  const band = Math.min(1, game.stateT / 20);
  ctx.fillStyle = '#6b2bd9'; ctx.fillRect(0, H / 2 - 50 * band, W, 100 * band);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, H / 2 - 50 * band, W, 2); ctx.fillRect(0, H / 2 + 50 * band - 2, W, 2);
  if (game.stateT > 20) {
    drawDegen(b.id, game.stateT > 60 ? FR.WIN[Math.floor(game.stateT / 10) % 2] : FR.IDLE, 110, H / 2 + 38, false, 1);
    const name = b.name; const n = Math.min(name.length, Math.floor((game.stateT - 40) / 4));
    if (n > 0) txt(name.slice(0, n), 190, H / 2 - 18, '#ffd23f', 14);
    if (game.stateT > 110) txt(b.stage, 190, H / 2 + 8, '#f2eefc', 7);
  }
}
function demoPeriod(wk) { return { plasma: 90, lasso: 80, case: 60, visor: 40, moon: 45, blade: 36, horn: 36, coin: 18 }[wk] || 30; }
function updateWeaponDemo() {
  const wk = game.bossDef.weapon;
  if (game.stateT === 1 || !game.demo) game.demo = { shots: [], owner: { x: 0, y: 0, w: 14, h: 36, dead: false } };
  const dm = game.demo, o = dm.owner, ground = o.y + o.h;
  const ph = game.t % demoPeriod(wk);
  if (ph === 0) {
    // mirror fireWeapon(): same spawn point, sizes, speeds and counts
    const cx = o.x + o.w / 2 + 26, cy = o.y + 13;
    const add = s => dm.shots.push(Object.assign({ team: 'p', weapon: wk, t: 0, life: 120 }, s));
    switch (wk) {
      case 'blade': add({ kind: 'blade', x: cx - 6, y: cy - 6, w: 12, h: 12, vx: 6.5, vy: 0 }); break;
      case 'horn': [-0.32, 0, 0.32].forEach(a => add({ kind: 'spread', x: cx - 4, y: cy - 4, w: 8, h: 8, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5 })); break;
      case 'case': add({ kind: 'bomb', x: cx - 5, y: cy - 6, w: 10, h: 9, vx: 3.2, vy: -4.2, grav: 0.25 }); break;
      case 'lasso': add({ kind: 'boomer', x: cx - 7, y: cy - 7, w: 14, h: 14, vx: 6.5, vy: 0, owner: o, life: 200 }); break;
      case 'visor': add({ kind: 'laser', x: cx - 12, y: cy - 2, w: 26, h: 4, vx: 10, vy: 0 }); break;
      case 'coin': add({ kind: 'coin', x: cx - 3, y: cy - 3, w: 6, h: 6, vx: 7, vy: 0 }); break;
      case 'moon': add({ kind: 'wave', x: cx - 5, y: cy - 5, w: 10, h: 10, vx: 4.5, vy: 0, baseY: cy - 5, amp: 18 }); break;
      case 'plasma': for (let i = 0; i < 4; i++) add({ kind: 'ring', x: cx, y: cy, w: 10, h: 10, vx: 0, vy: 0, orbit: true, ang: i * Math.PI / 2, owner: o, life: 9999 }); break;
      default: add({ kind: 'pellet', x: cx - 3, y: cy - 2, w: 6, h: 5, vx: 6, vy: 0 });
    }
  }
  // plasma: rings orbit Doge, then he fires them forward (second press in-game)
  if (wk === 'plasma' && ph === 60) dm.shots.forEach(s => { if (s.orbit) { s.orbit = false; s.vx = 6; s.vy = 0; s.life = 90; } });
  for (const s of dm.shots) {
    s.t++; s.life--;
    if (s.grav) s.vy += s.grav;
    if (s.kind === 'wave') { s.x += s.vx; s.y = s.baseY + Math.sin(s.t / 7) * s.amp; }
    else if (s.kind === 'boomer') {
      const tx = o.x + o.w / 2, ty = o.y + 16;
      if (s.t > 22) { const ax = tx - (s.x + s.w / 2), ay = ty - (s.y + s.h / 2), dd = Math.hypot(ax, ay) || 1; s.vx += ax / dd * 0.55; s.vy += ay / dd * 0.55; const sp = Math.hypot(s.vx, s.vy); if (sp > 6) { s.vx *= 6 / sp; s.vy *= 6 / sp; } if (dd < 12 && s.t > 30) s.life = 0; }
      else s.vx *= 0.97;
      s.x += s.vx; s.y += s.vy;
    } else if (s.kind === 'ring' && s.orbit) { s.ang += 0.12; s.x = o.x + o.w / 2 + Math.cos(s.ang) * 28 - s.w / 2; s.y = o.y + 18 + Math.sin(s.ang) * 28 - s.h / 2; }
    else { s.x += s.vx; s.y += s.vy; }
    if (s.kind === 'bomb' && s.y + s.h >= ground) { s.life = 0; dm.shots.push({ kind: 'blast', x: s.x + s.w / 2 - 22, y: ground - 44, w: 44, h: 44, vx: 0, vy: 0, t: 0, life: 16, team: 'p', weapon: wk }); }
    if (s.x > o.x + 200) s.life = 0;
  }
  dm.shots = dm.shots.filter(s => s.life > 0);
}
function renderGetWeapon() {
  const d = game.bossDef, wc = WEAPONS[d.weapon];
  ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#1b1430' : '#140e26'; ctx.fillRect(0, i * 24 + (game.t % 24), W, 12); }
  txt('YOU GOT', W / 2, 18, '#f2eefc', 12, 'center');
  txt(wc.name, W / 2, 34, wc.color, 16, 'center');
  const ph = game.t % demoPeriod(d.weapon), gs = ph < 16 || d.weapon === 'coin' || (d.weapon === 'plasma' && ph >= 60 && ph < 76);
  drawDegen(HERO, gs ? FR.SHOOT : FR.IDLE, W / 2 - 40, 190, false, 2);
  if (gs) drawHeldGun(W / 2 - 40, 190, 1, 2, d.weapon, true, ph < 6 || (d.weapon === 'plasma' && ph >= 60 && ph < 66));
  // demo shots use the exact in-game projectile shapes/motion, at Doge's 2x scale
  const dm = game.demo; if (dm) {
    const cam = game.camX; game.camX = 0;
    ctx.save(); ctx.translate(W / 2 - 40, 190); ctx.scale(2, 2); ctx.translate(-(dm.owner.x + dm.owner.w / 2), -(dm.owner.y + dm.owner.h));
    ctx.beginPath(); ctx.rect(dm.owner.x - 60, dm.owner.y - 70, 260, 128); ctx.clip();
    for (const s of dm.shots) drawShot(s, 'p');
    ctx.restore(); game.camX = cam;
  }
  const sr = game.srun; if (sr && sr.done && sr.replay) txt('REPLAY - CLEAR TIME KEPT ' + fmtTime((game.runStages || {})[sr.idx] || 0), W / 2, 56, '#a89cc8', 7, 'center');
  else if (sr && sr.done) { txt('CLEAR TIME ' + fmtTime(sr.frames), W / 2, 56, '#f2eefc', 8, 'center');
    if (sr.pb) { if (game.t % 30 < 22) txt('NEW PERSONAL RECORD!', W / 2, 68, '#ffd23f', 8, 'center'); }
    else if (sr.prev != null) txt('PERSONAL BEST ' + fmtTime(sr.prev), W / 2, 68, '#a89cc8', 7, 'center'); }
  if (game.pwCode) drawPw(132, 84);
  (WEAPON_RIDDLES[d.weapon] || []).forEach((l, i) => txt(l, W / 2, 222 + i * 11, '#a89cc8', 7, 'center'));
  if (game.stateT > 120 && game.t % 60 < 40) txt('PRESS START', W / 2, 250, '#f2eefc', 8, 'center');
}
// ---- end-of-game results (speedrun table + one initials entry) and leaderboard pages
function drawPw(y, x = W / 2) { txt('PASSWORD', x, y, '#a89cc8', 7, 'center'); txt(game.pwCode.split('').join(' '), x, y + 11, '#7dff6a', 12, 'center'); txt('WRITE IT DOWN', x, y + 27, '#f2eefc', 6, 'center'); txt('TO CONTINUE LATER', x, y + 37, '#f2eefc', 6, 'center'); }
function renderPwEntry() {
  starfield();
  txt('ENTER PASSWORD', W / 2, 60, '#ffd23f', 14, 'center');
  for (let k = 0; k < 6; k++) { const x = W / 2 - 90 + k * 36, on = k === game.pwPos;
    ctx.fillStyle = on ? '#2b1a5a' : '#1b1430'; ctx.fillRect(x - 13, 100, 26, 26);
    if (on && game.t % 30 < 20) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 13, 127, 26, 2); }
    txt(game.pwIn[k], x, 105, on ? '#ffd23f' : '#f2eefc', 14, 'center'); }
  if (game.pwErrT > 0) txt('WRONG PASSWORD', W / 2, 146, '#ff3b5c', 8, 'center');
  const help = pad.connected ? 'D-PAD: CHOOSE   ' + PB('A') + ': NEXT   ' + PB('B') + ': BACK' : (matchMedia('(pointer: coarse)').matches ? 'JOYSTICK: CHOOSE   A: NEXT   B: BACK' : 'TYPE THE CODE   ENTER: OK   ESC: BACK');
  txt(help, W / 2, 170, '#a89cc8', 6, 'center');
}
const INI_CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function openResults() {
  const rs = game.runStages || {}, rows = [];
  let kAll = 0, nAll = 0;
  for (let i = 0; i < 9; i++) { const n = stageTotal(i), rk = (game.runKills || {})[i], k = rk != null ? rk : Math.min(game.kills[i].size, n); kAll += k; nAll += n;
    if (rs[i] != null) rows.push({ board: 's' + i + '-' + ((game.runStagesCh || {})[i] || game.run.ch || 'D'), label: boardLabel('s' + i), frames: rs[i], k, n }); }
  if (!game.run.pw && !game.run.mixed) rows.push({ board: boardKey('full'), label: 'WHOLE GAME', frames: runTotal(), k: kAll, n: nAll, whole: true });
  rows.forEach(r => { r.rank = Board.rankOf(r.board, r.frames); r.proj = true; });
  const ch = game.run.ch || 'D'; game.run = null;
  game.entry = { ch, recs: rows, ini: (game.lastIni || 'AAA').split(''), pos: 0, sent: false, saved: false, online: Board.on };
  setState('entry'); Audio.sfx('chime');
}
function updateEntry() {
  const E = game.entry; if (!E) { setState('title'); return; }
  if (!E.online || E.saved) { if (game.stateT > 30 && (pressed.start || pressed.jump || pressed.shoot)) { game.entry = null; setState('title'); } return; }
  if (E.sent) return;
  const i = INI_CH.indexOf(E.ini[E.pos]);
  if (pressed.up) { E.ini[E.pos] = INI_CH[(i + 1) % INI_CH.length]; Audio.sfx('tick'); }
  if (pressed.down) { E.ini[E.pos] = INI_CH[(i - 1 + INI_CH.length) % INI_CH.length]; Audio.sfx('tick'); }
  if (pressed.left && E.pos > 0) { E.pos--; Audio.sfx('tick'); }
  if (pressed.right && E.pos < 2) { E.pos++; Audio.sfx('tick'); }
  if (game.stateT > 20 && (pressed.jump || pressed.shoot)) { if (E.pos < 2) { E.pos++; Audio.sfx('select'); } else submitEntry(); }
  else if (game.stateT > 20 && pressed.start) submitEntry();
}
function submitEntry() {
  const E = game.entry, ini = E.ini.join(''); E.sent = true; E.status = 'SAVING...'; Audio.sfx('select');
  Promise.all(E.recs.map(r => Board.submit(r.board, r.frames, ini))).then(res => {
    if (res.some(d => d && d.error === 'bad score')) { E.sent = false; E.status = 'PLEASE CHOOSE DIFFERENT INITIALS'; return; }
    game.lastIni = ini;
    E.recs.forEach((r, k) => { if (res[k] && res[k].rank) { r.rank = res[k].rank; r.proj = false; } });
    const ok = res.filter(d => d && d.ok).length;
    E.status = ok === res.length ? 'SAVED!' : (ok ? 'SOME TIMES COULD NOT BE SAVED' : 'COULD NOT SAVE - TRY AGAIN LATER');
    E.saved = true; game.stateT = 0;
  });
}
function attractPages() { const p = [{ type: 'top', board: 'full-D' }, { type: 'stages', ch: 'D' }]; if (fireSeen()) p.push({ type: 'top', board: 'full-F' }, { type: 'stages', ch: 'F' }); return p; }
function showBoards(pages, back) { Board.refresh(); game.bview = { pages, i: 0, back, sel: 0, pg: 0 }; setState('board'); }
function updateBoardView() {
  const V = game.bview, pg = V.pages[V.i];
  if (pg.type === 'browse') { // title screen leaderboard browser: left/right through the whole game + every stage
    const BV = boardViews(); V.sel %= BV.length;
    if (pressed.left) { V.sel = (V.sel + BV.length - 1) % BV.length; V.pg = 0; Audio.sfx('tick'); }
    if (pressed.right) { V.sel = (V.sel + 1) % BV.length; V.pg = 0; Audio.sfx('tick'); }
    const pages = Math.max(1, Math.ceil(Board.list(BV[V.sel].c + '-' + BV[V.sel].ch).length / 10)); // top 100 = up to 10 pages of 10
    if (pressed.down && V.pg < pages - 1) { V.pg++; Audio.sfx('tick'); }
    if (pressed.up && V.pg > 0) { V.pg--; Audio.sfx('tick'); }
    if (game.stateT > 20 && (pressed.start || pressed.jump || pressed.shoot || pressed.wnext)) { game.bview = null; setState('title'); }
    return;
  }
  const any = pressed.start || pressed.jump || pressed.shoot || pressed.left || pressed.right || pressed.up || pressed.down;
  if (game.stateT > 30 && any) { game.bview = null; setState('title'); return; }
  if (game.stateT > 420) { V.i++; game.stateT = 0; if (V.i >= V.pages.length) { game.bview = null; setState('title'); } }
}
function starfield() { ctx.fillStyle = '#120a24'; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { const sx = (i * 97 + game.t * (1 + i % 3) * 0.3) % W, sy = (i * 53) % H; ctx.fillStyle = i % 5 ? '#3a2a66' : '#a89cc8'; ctx.fillRect(W - sx, sy, 1, 1); } }
function drawTop10(board, hi, start = 0) {
  const all = Board.list(board), l = all.slice(start, start + 10);
  txt('PLACE', 120, 46, '#a89cc8', 7); txt('NAME', 212, 46, '#a89cc8', 7); txt('TIME', 362, 46, '#a89cc8', 7, 'right');
  if (!all.length) txt('NO TIMES YET - BE THE FIRST!', W / 2, 110, '#a89cc8', 8, 'center');
  l.forEach((e, k) => { const y = 62 + k * 16, me = hi && e.ini === hi, n = start + k + 1; const c = me ? (game.t % 30 < 20 ? '#ffd23f' : '#fff3b0') : (n === 1 ? '#ffd23f' : '#f2eefc');
    txt(String(n).padStart(3, ' ') + '.', 112, y, c, 8); txt(e.ini, 212, y, c, 8); txt(fmtTime(e.frames), 362, y, c, 8, 'right'); });
}
function renderBoardView() {
  starfield();
  const V = game.bview; if (!V) return; const pg = V.pages[Math.min(V.i, V.pages.length - 1)];
  txt('SPEEDRUN LEADERBOARD', W / 2, 8, '#ffd23f', 10, 'center');
  if (pg.type === 'browse') {
    const BV = boardViews(), v = BV[V.sel % BV.length], bk = v.c + '-' + v.ch;
    txt('<  ' + viewLabel(v) + '  >', W / 2, 26, v.ch === 'F' ? '#ff8a1a' : '#f2eefc', 8, 'center');
    const n = Board.list(bk).length, pages = Math.max(1, Math.ceil(n / 10));
    drawTop10(bk, game.lastIni, V.pg * 10);
    if (n > 10) txt('PLACES ' + (V.pg * 10 + 1) + '-' + Math.min(n, V.pg * 10 + 10) + ' OF ' + n + (V.pg > 0 ? '   UP: BACK' : '') + (V.pg < pages - 1 ? '   DOWN: MORE' : ''), W / 2, 226, '#a89cc8', 6, 'center');
    txt((V.sel % BV.length + 1) + '/' + BV.length, W - 10, H - 12, '#5a4a8a', 6, 'right');
    txt((pad.connected ? 'D-PAD' : (matchMedia('(pointer: coarse)').matches ? 'JOYSTICK' : 'ARROWS')) + ': LEFT/RIGHT BOARD, UP/DOWN PAGE    ' + (pad.connected ? PB('START') : 'START') + ': BACK', W / 2, H - 14, '#a89cc8', 6, 'center');
    return;
  }
  if (pg.type === 'top') { const [c, ch] = pg.board.split('-'); txt(viewLabel({ c, ch }), W / 2, 26, ch === 'F' ? '#ff8a1a' : '#f2eefc', 8, 'center'); drawTop10(pg.board, pg.hi); }
  else {
    txt(fireSeen() ? (pg.ch === 'F' ? 'FIRE DOGE - STAGE RECORDS' : 'DOGE - STAGE RECORDS') : 'STAGE RECORDS', W / 2, 26, pg.ch === 'F' ? '#ff8a1a' : '#f2eefc', 8, 'center');
    txt('STAGE', 90, 44, '#a89cc8', 7); txt('RECORD', 390, 44, '#a89cc8', 7, 'right');
    BOARD_LIST.forEach((c, i) => { const y = 58 + i * 17, b = Board.list(c + '-' + (pg.ch || 'D'))[0];
      txt(boardLabel(c), 90, y, c === 'full' ? '#ffd23f' : '#f2eefc', 7); txt(b ? b.ini + '  ' + fmtTime(b.frames) : '---', 390, y, b ? '#ffd23f' : '#5a4a8a', 7, 'right'); });
  }
  if (V.pages.length > 1) txt((V.i + 1) + '/' + V.pages.length, W - 10, H - 12, '#5a4a8a', 6, 'right');
  if (game.t % 60 < 40) txt('PRESS START', W / 2, H - 14, '#f2eefc', 8, 'center');
}
function renderEntry() {
  starfield();
  const E = game.entry; if (!E) return;
  txt(E.ch === 'F' ? 'SPEEDRUN RESULTS - FIRE DOGE' : 'SPEEDRUN RESULTS', W / 2, 6, E.ch === 'F' ? '#ff8a1a' : '#ffd23f', 10, 'center');
  const X = { stage: 40, time: 290, kills: 362, place: 440 };
  txt('STAGE', X.stage, 22, '#a89cc8', 6); txt('CLEAR TIME', X.time, 22, '#a89cc8', 6, 'right'); txt('ENEMIES', X.kills, 22, '#a89cc8', 6, 'right'); if (E.online) txt('PLACE', X.place, 22, '#a89cc8', 6, 'right');
  E.recs.forEach((r, k) => { const y = 33 + k * 11 + (r.whole ? 3 : 0), c = r.whole ? '#ffd23f' : '#f2eefc';
    if (r.whole) { ctx.fillStyle = '#3a2a66'; ctx.fillRect(X.stage, y - 4, X.place - X.stage, 1); }
    txt(r.label, X.stage, y, c, 7); txt(fmtTime(r.frames), X.time, y, c, 7, 'right'); txt(r.k + '/' + r.n, X.kills, y, r.k >= r.n ? '#ffd23f' : c, 7, 'right');
    if (E.online) txt((r.proj ? '~' : '') + '#' + r.rank, X.place, y, r.rank === 1 ? '#ffd23f' : c, 7, 'right'); });
  const top = 33 + E.recs.length * 11 + 10;
  if (!E.online) { if (game.t % 60 < 40) txt('PRESS START', W / 2, top + 20, '#f2eefc', 8, 'center'); return; }
  if (E.saved) { txt('SAVED AS ' + E.ini.join(''), W / 2, top + 6, '#7dff6a', 8, 'center'); txt(E.status, W / 2, top + 20, E.status === 'SAVED!' ? '#7dff6a' : '#ffd23f', 7, 'center'); if (game.t % 60 < 40) txt('PRESS START', W / 2, top + 38, '#f2eefc', 8, 'center'); return; }
  txt('ENTER YOUR INITIALS', W / 2, top, '#a89cc8', 7, 'center');
  for (let k = 0; k < 3; k++) { const x = W / 2 - 36 + k * 36, on = k === E.pos && !E.sent;
    ctx.fillStyle = on ? '#2b1a5a' : '#1b1430'; ctx.fillRect(x - 13, top + 11, 26, 26);
    if (on && game.t % 30 < 20) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 13, top + 38, 26, 2); }
    txt(E.ini[k], x, top + 16, on ? '#ffd23f' : '#f2eefc', 14, 'center'); }
  const help = pad.connected ? 'D-PAD: CHOOSE   ' + PB('A') + ': NEXT   ' + PB('START') + ': SAVE' : (matchMedia('(pointer: coarse)').matches ? 'JOYSTICK: CHOOSE   A: NEXT' : 'ARROWS: CHOOSE   SPACE: NEXT   ENTER: SAVE');
  txt(E.status || help, W / 2, top + 46, E.status ? '#ffd23f' : '#a89cc8', 6, 'center');
}
function renderPause() {
  ctx.fillStyle = 'rgba(11,7,22,0.85)'; ctx.fillRect(W / 2 - 130, 30, 260, 212);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 130, 30, 260, 212);
  txt('WEAPONS', W / 2, 40, '#ffd23f', 10, 'center');
  const wl = weaponList(), pn = wl.length + (ctlOn() ? 1 : 0), ps = Math.min(19, Math.floor(158 / pn));
  if (pn > wl.length) { const y = 62 + wl.length * ps, on = game.pauseSel === wl.length; if (on) { ctx.fillStyle = '#3a2a66'; ctx.fillRect(W / 2 - 122, y - 4, 244, Math.min(16, ps)); } txt('CONTROLS', W / 2 - 112, y, on ? '#ffd23f' : '#a89cc8', 8); }
  wl.forEach((w, i) => {
    const y = 62 + i * ps, wc = WEAPONS[w], sel = i === game.pauseSel;
    if (sel) { ctx.fillStyle = '#3a2a66'; ctx.fillRect(W / 2 - 122, y - 4, 244, Math.min(16, ps)); }
    txt(wc.name, W / 2 - 112, y, sel ? wc.color : '#f2eefc', 8);
    const e = w === 'buster' ? 28 : game.weapons[w];
    ctx.fillStyle = '#0b0716'; ctx.fillRect(W / 2 + 22, y, 86, 7);
    ctx.fillStyle = wc.color; ctx.fillRect(W / 2 + 23, y + 1, Math.round(84 * e / 28), 5);
  });
  txt('LIVES x' + game.lives, W / 2, 226, '#a89cc8', 7, 'center');
}

// ---------------------------------------------------------------- story (intro + epilogue)
// Lore from Doge Adventures: Battle for the Citadel (Issue #0): the Citadel and its Key protect the Niftyverse;
// Lord Brakk seized the Key and sent his allies to make every district swear allegiance.
function drawKey(x, y, sc = 1, glow = 0) { // official Citadel Key (IMX item), 32-frame spin; x = center, y = top + 6*sc
  const im = IMG.citkey, s = sc * 0.5, fw = 50, fh = 59, dw = fw * s, dh = fh * s, top = y - 6 * sc;
  if (glow) { ctx.globalAlpha = 0.22 + 0.12 * Math.sin(game.t / 8); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(x, top + dh / 2, dh * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  if (im && im.complete && im.naturalWidth) ctx.drawImage(im, (Math.floor(game.t / 5) % 32) * fw, 0, fw, fh, Math.round(x - dw / 2), Math.round(top), Math.round(dw), Math.round(dh));
}

// Intro scene 2: the theft. Key hovers over the Citadel -> sky bleeds red, Brakk's giant shadow rises ->
// lightning rips the Key away -> Brakk crashes down and raises the Key overhead.
function drawBolt(x0, y0, x1, y1, seed, w = 2) {
  let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [[x0, y0]], n = 9;
  for (let i = 1; i < n; i++) { const k = i / n; pts.push([x0 + (x1 - x0) * k + (rnd() - 0.5) * 26, y0 + (y1 - y0) * k]); }
  pts.push([x1, y1]);
  for (const [lw, col] of [[w + 4, 'rgba(255,40,80,0.35)'], [w, '#ffe3ea']]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke();
  }
}
const SIL = {};
function silhouette(id, frame, col) { // sprite frame filled with one colour, cached (works on every browser)
  const k = id + ':' + frame + ':' + col; if (SIL[k]) return SIL[k];
  const im = IMG['d' + id]; if (!im || !im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = 96; c.height = 96; const g = c.getContext('2d');
  g.drawImage(im, frame * 96, 0, 96, 96, 0, 0, 96, 96); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, 96, 96);
  return (SIL[k] = c);
}
function drawBrakkSteal(t) {
  const keyHome = { x: W / 2 - 40, y: 62 }, bx = W / 2 + 80, groundY = 168, hand = { x: bx - 30, y: groundY - 59 };
  const red = Math.min(1, Math.max(0, (t - 30) / 60));
  // blood-red sky
  if (red > 0) { const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(110,0,20,' + 0.7 * red + ')'); gr.addColorStop(1, 'rgba(20,0,10,' + 0.5 * red + ')'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  // giant shadow of Brakk (crown + mace silhouette) rising behind the city. Drawn from a pre-tinted silhouette
  // (canvas ctx.filter is ignored by iPhone Safari, which made him show up in full colour).
  if (t > 40) {
    const rise = Math.min(1, (t - 40) / 70), s = 3.4, sx = W / 2 - 40, sy = 300 - rise * 115;
    const sil = silhouette(FINAL, 0, '#12030a'), rim = silhouette(FINAL, 0, '#ff2a48'), im = IMG['d' + FINAL];
    if (sil) {
      const strike = Math.max(t >= 96 && t < 124 ? 1 - (t - 96) / 28 : 0, t >= 70 && t < 82 ? 0.7 * (1 - (t - 70) / 12) : 0); // lightning lights him up for a moment (early distant flash, then the big strike)
      const dx = sx - 48 * s, dy = sy - 88 * s, ds = 96 * s;
      ctx.save();
      ctx.globalAlpha = 0.09 * rise + 0.2 * strike; ctx.drawImage(rim, dx - 2, dy, ds, ds); ctx.drawImage(rim, dx + 2, dy, ds, ds); // faint red rim light
      ctx.globalAlpha = 0.62 * rise; ctx.drawImage(sil, dx, dy, ds, ds);
      if (strike > 0 && im && im.complete) { ctx.globalAlpha = 0.45 * strike; ctx.drawImage(im, 0, 0, 96, 96, dx, dy, ds, ds); }
      ctx.restore();
      // glowing eye: flickers on as he rises, flares when the lightning hits
      if (rise > 0.35) {
        const on = Math.min(1, (rise - 0.35) / 0.3), fl = 0.75 + 0.25 * Math.sin(t / 4) + (Math.random() < 0.06 ? -0.4 : 0);
        const a = Math.max(0, Math.min(1, on * fl + strike)), ex = sx + (55 - 48) * s, ey = sy + (53.5 - 88) * s, R = 16 + 22 * strike;
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, R); g.addColorStop(0, 'rgba(255,60,80,' + 0.75 * a + ')'); g.addColorStop(0.4, 'rgba(255,20,50,' + 0.3 * a + ')'); g.addColorStop(1, 'rgba(255,0,40,0)');
        ctx.fillStyle = g; ctx.fillRect(ex - R, ey - R, R * 2, R * 2);
        ctx.globalAlpha = a; ctx.fillStyle = '#ff2d4a'; ctx.fillRect(Math.round(ex - s), Math.round(ey - s / 2), Math.round(s * 2), Math.round(s));
        ctx.fillStyle = '#ffd0d8'; ctx.fillRect(Math.round(ex - s / 2), Math.round(ey - s / 4), Math.round(s), Math.max(1, Math.round(s / 2))); ctx.globalAlpha = 1;
      }
    }
  }
  // the Key: peaceful hover + light beam, then ripped toward Brakk's hand
  let kx = keyHome.x, ky = keyHome.y + Math.sin(t / 15) * 3;
  if (t < 100) { ctx.globalAlpha = Math.max(0, 1 - red) * 0.35; ctx.fillStyle = '#ffe6a8'; ctx.fillRect(kx - 10, ky + 20, 20, 120); ctx.globalAlpha = 1; }
  if (t > 100) { const k = Math.min(1, (t - 100) / 30), e = k * k * (3 - 2 * k); kx = keyHome.x + (hand.x - keyHome.x) * e; ky = keyHome.y + (hand.y - 30 - keyHome.y) * e - Math.sin(k * Math.PI) * 30; }
  // Brakk crashes down from the sky
  const land = 118; let by = groundY;
  if (t < land) by = -40 + (groundY + 40) * Math.min(1, Math.max(0, (t - 92) / 26));
  if (t > 92) {
    const im = IMG.brakkRaise, held = t > 132;
    if (held && im && im.complete) { ctx.save(); ctx.translate(Math.round(bx), Math.round(by)); ctx.drawImage(im, -96, -176, 192, 192); ctx.restore(); }
    else drawDegen(FINAL, FR.IDLE, bx, by, false, 2);
    if (t >= land && t < land + 14) { ctx.fillStyle = 'rgba(200,190,210,0.6)'; for (let i = 0; i < 6; i++) ctx.fillRect(bx - 40 + i * 14 - (t - land) * (i < 3 ? 2 : -2), groundY - 4 - (t - land) * 0.6, 6, 4); }
  }
  // red aura + the Key in Brakk's raised hand
  if (t > 132) { const a = 0.35 + 0.2 * Math.sin(t / 5); ctx.fillStyle = 'rgba(255,30,60,' + a + ')'; ctx.beginPath(); ctx.arc(hand.x - 6, hand.y - 18, 24 + Math.sin(t / 4) * 2, 0, Math.PI * 2); ctx.fill(); kx = hand.x - 6; ky = hand.y - 30; }
  drawKey(kx, ky, t > 132 ? 1.1 : 1.3, t < 100 ? 1 : 0);
  // lightning: the strike that rips the Key away, then crackles around Brakk
  if (t >= 96 && t < 104) drawBolt(keyHome.x + 30, 0, keyHome.x, keyHome.y + 10, 7 + t);
  if (t > 140 && t % 46 < 5) drawBolt(hand.x + 60 - (t % 92), 0, hand.x, hand.y - 30, t, 1.5);
  // crown glint
  if (t > 140 && t % 40 < 8) { const cx = bx + 10, cy = groundY - 96, r = (t % 40) / 2; ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - r, cy, r * 2 + 1, 1); ctx.fillRect(cx, cy - r, 1, r * 2 + 1); }
  // the first, distant flash: a thin far-off bolt, a quick double flicker and a small shake
  if (t >= 70 && t < 74) drawBolt(W / 2 + 150, 0, W / 2 + 118, 104, 3 + t, 1);
  if (t >= 70 && t < 82) { const k = (t - 70) / 12, fl = (t === 72 || t === 73) ? 0.15 : 0.5; ctx.fillStyle = 'rgba(255,255,255,' + (1 - k) * fl + ')'; ctx.fillRect(0, 0, W, H); }
  if (t >= 70 && t < 76) game.shake = 2;
  // flash + shake on the strike and the landing
  if (t >= 96 && t < 112) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - (t - 96) / 16) * 0.8 + ')'; ctx.fillRect(0, 0, W, H); }
  if ((t >= 96 && t < 104) || (t >= land && t < land + 10)) game.shake = 4;
}
const STORY_INTRO = [
  { bg: 'citadel', dim: 0.35, draw: t => drawKey(W / 2, 60 + Math.sin(t / 20) * 3, 2, 1),
    lines: ['FOR AGES, THE CITADEL HAS GUARDED', 'THE NIFTYVERSE. ITS KEY KEEPS', 'EVERY DISTRICT SAFE.'] },
  { bg: 'citadel', dim: 0.35, draw: t => drawBrakkSteal(t),
    lines: ['THEN LORD BRAKK STOLE THE KEY', 'AND CROWNED HIMSELF RULER', 'OF THE NIFTYVERSE.'] },
  { bg: 'space', dim: 0.5, draw: t => BOSSES.forEach((b, i) => drawDegen(b.id, FR.IDLE, 52 + i * 54, 160 - (i % 2) * 10, false, 1)),
    lines: ['HIS EIGHT ALLIES SEIZED THE', 'DISTRICTS AND ORDERED EVERY DEGEN', 'TO SWEAR ALLEGIANCE TO THE CROWN.'] },
  { bg: 'moon', dim: 0.45, draw: t => drawDegen(HERO, FR.IDLE, W / 2, 168, false, 2),
    lines: ['ONE DEGEN REFUSED TO KNEEL.', '', 'HIS NAME IS DOGE.'] },
  { bg: 'moon', dim: 0.6, draw: t => { drawDegen(HERO, FR.SHOOT, W / 2 - 20, 168, false, 2); drawHeldGun(W / 2 - 20, 168, 1, 2, 'buster', true, t % 40 < 5); },
    lines: ['FREE THE EIGHT DISTRICTS.', 'STORM THE CITADEL.', 'TAKE BACK THE KEY.'] },
];
const STORY_EPILOGUE = [
  { bg: 'citadel', dim: 0.5, draw: t => { if (t < 60 ? t % 6 < 3 : t < 120) drawDegen(FINAL, FR.IDLE, W / 2 + 50, 168, true, 1.5); drawDegen(HERO, FR.IDLE, W / 2 - 60, 168, false, 1.5); drawKey(W / 2 - 60, 54 + Math.sin(t / 12) * 1.5, 1.5, 1); },
    lines: ["LORD BRAKK'S CROWN HITS THE FLOOR.", 'THE CITADEL KEY IS FREE AGAIN.'] },
  { bg: 'citadel', dim: 0.3, draw: t => { drawDegen(HERO, FR.SHOOT, W / 2 - 20, 168, false, 2); drawKey(W / 2 + 22, 100 + Math.sin(t / 15) * 1, 1.2, 1); },
    lines: ['DOGE RETURNS THE KEY TO THE', 'CITADEL. ITS LIGHT SHINES OVER', 'EVERY DISTRICT ONCE MORE.'] },
  { bg: 'space', dim: 0.4, draw: t => BOSSES.forEach((b, i) => drawDegen(b.id, FR.IDLE, 52 + i * 54, 160 - (i % 2) * 10 - Math.max(0, Math.sin((t + i * 9) / 7)) * 6, false, 1)),
    lines: ['THE EIGHT DISTRICTS ARE FREE.', 'NO DEGEN BOWS TO A CROWN TODAY.'] },
  { bg: 'space', dim: 0.75, tint: 'rgba(120,0,30,0.2)', draw: t => { ctx.globalAlpha = Math.min(0.7, t / 120); drawDegen(FINAL, FR.IDLE, W / 2, 168, true, 2); ctx.globalAlpha = 1; },
    lines: ['BUT FAR BEYOND THE STARS,', 'LORD BRAKK IS ALREADY PLOTTING', 'HIS RETURN...'] },
];
if (window.I18N) { I18N.story('intro', STORY_INTRO); I18N.story('epilogue', STORY_EPILOGUE); }
// Stats: how the intro and the training end for each player: watched / finished, skipped, or left the page (someone who comes back and carries on is counted by how it ended)
function introEnd(r) { const S = game.story; if (!S || S.scenes !== STORY_INTRO || S.told || (r === 'left' && S.gone)) return; if (r === 'left') S.gone = 1; else S.told = 1; Stats.send('intro', { r, n: S.i + 1, t: Math.round((game.t - S.t0) / 60), f: S.done === startTraining ? 1 : 0 }); }
function trainEnd(r) { const T0 = game.trainStat; if (!T0 || T0.told || (r === 'left' && T0.gone)) return; if (r === 'left') T0.gone = 1; else T0.told = 1; const L = game.level, x = game.player && L ? game.player.x / (L.room * T) : 0; Stats.send('train', { r, p: Math.max(0, Math.min(90, Math.floor(x * 10) * 10)), t: Math.round((game.t - T0.t) / 60) }); }
function startStory(scenes, done) { game.story = { scenes, i: 0, done, t0: game.t }; setState('story'); Audio.play(SONGS.story); }
function storyChars(sc) { return sc.lines.join('').length; }
function updateStory() {
  const S = game.story, sc = S.scenes[S.i], shown = Math.floor(game.stateT * 0.9);
  if (game.shake > 0) game.shake--;
  if (sc.draw === STORY_INTRO[1].draw) { const t = game.stateT; if (t === 40) { Audio.sfx('thunder'); rumble(0.25, 0.35, 900); } if (t === 70) { Audio.sfx('crack'); rumble(0.4, 0.2, 120); } if (t === 96) { Audio.sfx('boom'); Audio.sfx('laser'); rumble(0.9, 0.5, 300); } if (t === 118) { Audio.sfx('boom'); rumble(0.6, 0.6, 200); } if (t > 140 && t % 46 === 0) Audio.sfx('laser'); }
  if (pressed.start) { introEnd('skipped'); S.done(); return; } // skip
  if (pressed.jump || pressed.shoot || game.stateT > storyChars(sc) / 0.9 + 260) {
    if (shown < storyChars(sc) && game.stateT <= storyChars(sc) / 0.9 + 260) { game.stateT = Math.ceil(storyChars(sc) / 0.9) + 1; return; }
    Audio.sfx('select');
    if (S.i + 1 >= S.scenes.length) { introEnd('watched'); S.done(); return; }
    S.i++; game.stateT = 0;
  }
}
function renderStory() {
  const S = game.story; if (!S) return; const sc = S.scenes[S.i], t = game.stateT;
  drawBg(sc.bg, false);
  ctx.fillStyle = 'rgba(11,7,22,' + sc.dim + ')'; ctx.fillRect(0, 0, W, H);
  if (sc.tint) { ctx.fillStyle = sc.tint; ctx.fillRect(0, 0, W, H); }
  const fade = Math.min(1, t / 20); ctx.globalAlpha = fade; sc.draw(t); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(11,7,22,0.88)'; ctx.fillRect(24, 184, W - 48, 72);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(24, 184, W - 48, 2); ctx.fillRect(24, 254, W - 48, 2);
  let left = Math.floor(t * 0.9);
  sc.lines.forEach((ln, k) => { const s = ln.slice(0, Math.max(0, left)); left -= ln.length; if (s) txt(s, W / 2, 196 + k * 18, '#f2eefc', window.I18N && I18N.big ? 10 : 8, 'center'); });
  if (left >= 0 && game.t % 50 < 30) txt('\u25bc', W - 40, 242, '#ffd23f', 7, 'center');
  txt(pad.connected ? PB('A') + ': NEXT' : (matchMedia('(pointer: coarse)').matches ? 'TAP: NEXT' : 'SPACE: NEXT'), W - 28, 261, '#a89cc8', 6, 'right');
  for (let k = 0; k < S.scenes.length; k++) { ctx.fillStyle = k === S.i ? '#ffd23f' : '#3a2a66'; ctx.fillRect(30 + k * 10, 10, 6, 6); }
}

const REWARD_AT = 240; // frames into the ending before the comic reward appears
function renderEnding() {
  drawBg('citadel', false);
  const t = game.stateT, rw = t > REWARD_AT;
  ctx.fillStyle = 'rgba(11,7,22,' + Math.min(0.6, t / 200) + ')'; ctx.fillRect(0, 0, W, H);
  txt('THE CITADEL IS FREE', W / 2, 20, '#ffd23f', 12, 'center');
  if (game.run && game.run.done && !game.run.pw && !game.run.mixed) txt('FINAL TIME  ' + fmtTime(runTotal()), W / 2, 33, '#f2eefc', 7, 'center');
  const credits = ['DOGE SAVED THE NIFTYVERSE', 'THE CITADEL KEY IS HOME', '', 'STARRING', 'DOGE  #2808', '', 'BOSSES', ...BOSSES.map(b => b.name + '  #' + b.id), 'LORD BRAKK  #795', '', 'PLUS ' + new Set(STAGE_MINIONS.flat()).size + ' VILLAIN DEGENS', '', 'ALL DEGENS OWNED BY', 'DSCHEEZY3', '0x743d673cd899b84fa295dd96180414cb5455f226', '',
    'AN INDEPENDENT GAME BY', 'DANIEL SCHAARSCHMIDT', '(DSCHEEZY)', '', 'ORIGINAL GAME CONTRIBUTIONS', '(C) DANIEL SCHAARSCHMIDT', '', 'DEGEN CHARACTER ARTWORK', 'AND DESIGNATED SHARED', 'ARTWORK (C) NIFTY LEAGUE', 'INC., USED UNDER THEIR', 'RESPECTIVE LICENSES', '', 'INDEPENDENT COMMUNITY', 'PROJECT. NOT AFFILIATED', 'WITH OR ENDORSED BY', 'NIFTY LEAGUE INC.', '',
    'INSPIRED BY CLASSIC', '8-BIT PLATFORMERS.', 'MEGA MAN IS A TRADEMARK', 'OF CAPCOM. NOT AFFILIATED', 'WITH CAPCOM.', '', 'FREE TO PLAY.', '',
    'GAME, STORY AND MUSIC', 'BY DSCHEEZY', 'FONT: PRESS START 2P (OFL)', '', 'FULL CREDITS + DEGEN LINKS:', 'SEE CREDITS & DISCLAIMERS', '', 'THE END... FOR NOW'];
  const scroll = (Math.max(0, t - 120) * 0.35) % (credits.length * 14 + 230);
  const cx = rw ? W / 2 - 40 : W / 2 + 10;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 40, rw ? W - 130 : W, H - 70); ctx.clip();
  credits.forEach((line, i) => { const y = 230 + i * 14 - scroll; if (line.length > 40) { txt(line.slice(0, 44), cx, y, '#a89cc8', 5, 'center'); } else txt(line, cx, y, i === 0 || line.startsWith('THE END') || line === 'AN INDEPENDENT GAME BY' ? '#ffd23f' : '#f2eefc', 7, 'center'); });
  ctx.restore();
  drawDegen(HERO, FR.WIN[Math.floor(game.t / 14) % 2], 70, 250, false, 1.4);
  if (rw) { // reward: Doge Adventures Issue #0 comic
    const k = Math.min(1, (t - REWARD_AT) / 30), x = W - 118, y = 36 + (1 - k) * 20;
    ctx.globalAlpha = k;
    txt('REWARD UNLOCKED', x + 52, y + 8, '#ffd23f', 7, 'center');
    const im = IMG.comic;
    if (im && im.complete && im.naturalWidth) {
      const cw = 64, chh = 96, ix = x + 52 - cw / 2, iy = y + 18;
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(ix - 2, iy - 2, cw + 4, chh + 4);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(im, ix, iy, cw, chh); ctx.imageSmoothingEnabled = false;
      txt('DOGE ADVENTURES', x + 52, iy + chh + 10, '#f2eefc', 6, 'center');
      txt('ISSUE #0', x + 52, iy + chh + 20, '#c86bff', 6, 'center');
    }
    ctx.globalAlpha = 1;
  }
  if (t > 300 && game.t % 60 < 40) txt('PRESS START', W / 2 - 60, H - 16, '#f2eefc', 7, 'center');
}
const rewardEl = document.getElementById('reward');
const legalEl = document.getElementById('legal');
// ---- comic reward: in-game reader + save that also work in the iPhone home-screen app (no browser back button there)
const COMIC_URL = 'assets/Doge-Adventures-Issue-0.pdf', COMIC_NAME = 'Doge-Adventures-Issue-0.pdf';
let comicBlob = null, comicFetching = null;
function prefetchComic() { if (!comicFetching) comicFetching = fetch(COMIC_URL).then(r => r.blob()).then(b => (comicBlob = b)).catch(() => null); return comicFetching; }
function saveComic(btn) {
  const phone = matchMedia('(pointer: coarse)').matches;
  if (phone && !comicBlob) { // the share sheet must open straight from a tap, so wait for the background download first
    const lbls = [btn, document.getElementById('rdSave'), document.getElementById('rewardDl')].filter(Boolean), old = lbls.map(l => l.textContent);
    lbls.forEach(l => (l.textContent = 'LOADING PDF...'));
    prefetchComic().then(() => lbls.forEach((l, i) => (l.textContent = comicBlob ? 'TAP TO SAVE PDF' : old[i]))); return;
  }
  const file = comicBlob && typeof File === 'function' ? new File([comicBlob], COMIC_NAME, { type: 'application/pdf' }) : null;
  if (phone && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Doge Adventures - Issue 0' }).catch(() => {}); return; // share sheet: Save to Files, Books, AirDrop...
  }
  if (phone) { window.open(COMIC_URL, '_blank', 'noopener'); return; } // older phones: open in a separate viewer (has its own Done button)
  const a = document.createElement('a'); a.href = comicBlob ? URL.createObjectURL(comicBlob) : COMIC_URL; a.download = COMIC_NAME; document.body.appendChild(a); a.click(); a.remove();
}
(() => {
  const rd = document.getElementById('reader'), read = document.getElementById('rewardRead'), dl = document.getElementById('rewardDl'); if (!rd) return;
  const open = e => { if (e) e.preventDefault(); releaseTouch(); prefetchComic(); rd.scrollTop = 0; rd.classList.add('show'); };
  const close = () => rd.classList.remove('show');
  if (read) read.addEventListener('click', open);
  if (dl) dl.addEventListener('click', e => { e.preventDefault(); prefetchComic(); saveComic(dl); });
  document.getElementById('rdBack').addEventListener('click', close); document.getElementById('rdBack2').addEventListener('click', close);
  document.getElementById('rdSave').addEventListener('click', e => { prefetchComic(); saveComic(e.currentTarget); });
  addEventListener('keydown', e => { if (rd.classList.contains('show') && (e.key === 'Escape' || e.key === 'Backspace')) close(); });
  window.__comicReader = { open, close };
})();
const fsTipEl = document.getElementById('fstip');
function syncFsTip() { const on = !!window.__fsTip && (game.state === 'boot' || (game.state === 'title' && Audio.suspended)) && matchMedia('(orientation: landscape)').matches && innerHeight < screen.width - 30; if (fsTipEl && fsTipEl.classList.contains('show') !== on) fsTipEl.classList.toggle('show', on); }
function syncLegal() { syncFsTip(); syncUi(); const on = game.state === 'boot' || game.state === 'title' || (game.state === 'ending' && game.stateT > REWARD_AT + 20); if (legalEl && legalEl.classList.contains('show') !== on) legalEl.classList.toggle('show', on); }
function syncReward() { syncLegal(); const on = game.state === 'ending' && game.stateT > REWARD_AT + 20; if (on) prefetchComic(); if (rewardEl && rewardEl.classList.contains('show') !== on) rewardEl.classList.toggle('show', on); }

// ---------------------------------------------------------------- main loop
let last = performance.now(), acc = 0;
const STEP = 1000 / 60;
// Browsers report frame times a little unevenly (16 ms, then 17). Left alone, that made some frames stand still and the next one jump twice as far.
function evenTime(d) {
  for (const [u, tol] of [[STEP, 2.5], [STEP / 2, 1.1]]) { const n = Math.round(d / u); if (n > 0 && Math.abs(d - n * u) < tol) return n * u; }
  return d;
}
function frame(now) {
  acc += evenTime(Math.min(100, Math.max(0, now - last))); last = now;
  requestAnimationFrame(frame);
  try {
    while (acc >= STEP - 0.01) { update(); acc = Math.max(0, acc - STEP); }
    render(); syncReward();
  } catch (err) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; acc = 0; window.__lastErr = String(err && err.stack || err); console.error(err); }
}
requestAnimationFrame(frame);

// debug/test hooks
window.__game = game;
window.__startStage = (i) => { Audio.unlock(); startStage(i); };
