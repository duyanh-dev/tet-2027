import gsap from 'gsap';
import { W, H, S, font, clamp, inRect, rr, lines } from './kit.js';
import { drawIcon } from './icons.js';
import { createApps, askBtn, askField } from './apps.js';
import { FILES } from '../../data/desktop.js';
import { createAudio } from './audio.js';
import { createSystem } from './system.js';

export { W, H, S };

const BASE = import.meta.env?.BASE_URL ?? '/';
const TITLE_H = 22, MENU_H = 16, TB_H = 22, TB_Y = H - TB_H;
const START = { x: 0, y: TB_Y, w: 56, h: TB_H };
const TRAY = { x: W - 66, y: TB_Y, w: 66, h: TB_H };
const SPK = { x: W - 66 + 4, y: TB_Y, w: 20, h: TB_H };
const SM = { x: 0, y: TB_Y - 250, w: 224, h: 250 };
const COLORS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffffff'];

/** Hình nền dự phòng (đồi cỏ + trời xanh); thay bằng public/wallpaper.jpg */
function paintWall() {
  const cv = Object.assign(document.createElement('canvas'), { width: W * S, height: H * S });
  const c = cv.getContext('2d');
  c.scale(S, S);
  const sky = c.createLinearGradient(0, 0, 0, H * 0.65);
  sky.addColorStop(0, '#2467d4'); sky.addColorStop(1, '#a9d3f7');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  [[90, 60, 40], [230, 40, 55], [380, 78, 45], [450, 38, 30]].forEach(([x, y, r]) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  });
  const hill = (y0, y1, y2, a, b) => {
    c.beginPath(); c.moveTo(0, y0); c.bezierCurveTo(W * 0.3, y1, W * 0.6, y2, W, y0 - 20); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    const g = c.createLinearGradient(0, y1, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fill();
  };
  hill(170, 130, 200, '#7ccf45', '#2e7d1a');
  hill(215, 190, 235, '#5dba2f', '#256b14');
  return cv;
}

function drawSpeaker(c, x, y, muted) {
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(x, y + 5); c.lineTo(x + 4, y + 5); c.lineTo(x + 8, y + 1); c.lineTo(x + 8, y + 13); c.lineTo(x + 4, y + 9); c.lineTo(x, y + 9); c.closePath(); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 1.3;
  if (muted) { c.beginPath(); c.moveTo(x + 10, y + 4); c.lineTo(x + 15, y + 10); c.moveTo(x + 15, y + 4); c.lineTo(x + 10, y + 10); c.stroke(); }
  else { c.beginPath(); c.arc(x + 8, y + 7, 4, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(x + 8, y + 7, 7, -0.9, 0.9); c.stroke(); }
}

/** Hệ điều hành XP trên canvas: hình nền, icon, cửa sổ, taskbar, menu Start, con trỏ.
 *  hooks.ask() trả về trạng thái câu hỏi; hooks.submit / hooks.focus do typing.js gắn vào */
export function createDesktop({ hooks }) {
  const wins = [], ripples = [], bits = [];
  const cur = { x: 0, y: 0, until: -1 };
  const askUi = { mix: 0, press: 0 };
  const off = { a: 0 };
  const state = { bin: ['Muộn phiền năm cũ.doc', 'Deadline chưa xong.xls', 'Lo âu.tmp', 'Áp lực.tmp'] };
  let drag = null, drop = null, startOpen = false, sel = -1, lastIcon = { i: -1, t: -9 };
  let now = 0, prevT = 0, tasks = [], wallImg = null;
  const wall = paintWall();
  const wimg = new Image();
  wimg.onload = () => (wallImg = wimg);
  wimg.src = `${BASE}wallpaper.jpg`;

  const audio = createAudio();
  const system = createSystem({ audio });
  const env = { hooks, askUi, state, now: () => now, open, close, confetti: burst, audio, system };
  const apps = createApps(env);

  // Icon trên desktop và menu Start
  const DESK = [
    { label: 'Máy tính của tôi', icon: 'computer', open: ['explorer', 'computer'] },
    { label: 'Tài liệu của tôi', icon: 'docs', open: ['explorer', 'docs'] },
    { label: 'Thùng rác', icon: () => (state.bin.length ? 'trash-full' : 'trash'), open: ['bin'] },
    { label: 'Internet Explorer', icon: 'ie', open: ['ie'] },
    { label: 'Dò mìn', icon: 'mine', open: ['mine'] },
    { label: 'Paint', icon: 'paint', open: ['paint'] },
    { label: 'Lì xì', icon: 'lixi', open: ['lixi'] },
           { label: 'Dê Mùi 3D', icon: 'mascot', open: ['viewer'] },
    ...FILES.map((f) => ({ label: f.name, icon: 'txt', open: ['notepad', f.id] })),
  ];
  const deskRect = (i) => ({ x: 6 + Math.floor(i / 5) * 58, y: 8 + (i % 5) * 48, w: 56, h: 48 });
  const iconName = (d) => (typeof d.icon === 'function' ? d.icon() : d.icon);
  const startLeft = [
    { label: 'Internet Explorer', icon: 'ie', run: () => open('ie') },
    { label: 'Gửi gắm (Notepad)', icon: 'txt', run: () => open('notepad', FILES.at(-1).id) },
    { label: 'Paint', icon: 'paint', run: () => open('paint') },
    { label: 'Dò mìn', icon: 'mine', run: () => open('mine') },
        { label: 'Media Player', icon: 'player', run: () => open('player') },
    { label: 'Dê Mùi Chat', icon: 'chat', run: () => open('chat') },
    { label: 'Lì xì', icon: 'lixi', run: () => open('lixi') },
    { label: 'Dê Mùi 3D', icon: 'mascot', run: () => open('viewer') },
  ];
  const startRight = [
    { label: 'Tài liệu của tôi', icon: 'docs', run: () => open('explorer', 'docs') },
    { label: 'Máy tính của tôi', icon: 'computer', run: () => open('explorer', 'computer') },
    { label: 'Thùng rác', icon: 'trash', run: () => open('bin') },
    { label: 'Hỏi thăm', icon: 'msg', run: () => open('ask') },
  ];
  const startItems = [
    ...startLeft.map((it, i) => ({ ...it, r: { x: 2, y: SM.y + 32 + i * 24, w: 108, h: 24 } })),
    ...startRight.map((it, i) => ({ ...it, r: { x: 114, y: SM.y + 32 + i * 24, w: 108, h: 24 } })),
    { label: 'Đăng xuất', icon: 'user', run: logoff, r: { x: 56, y: SM.y + SM.h - 24, w: 76, h: 24 }, foot: true },
    { label: 'Tắt máy', icon: 'power', run: turnOff, r: { x: 134, y: SM.y + SM.h - 24, w: 78, h: 24 }, foot: true },
  ];

  // Cửa sổ
  wins.push(makeWin('ask', undefined, { x: W - 260 - 4, y: 22 }));
    wins[0].k = 1;
  function makeWin(key, arg, at) {
    const app = apps[key], n = wins.length;
    const w = { id: arg ? `${key}:${arg}` : key, key, arg, app, k: 0, min: false, max: false, s: {}, pinned: app.pinned, w: app.w, h: app.h,
      x: at?.x ?? clamp(40 + (n % 6) * 22, 0, W - app.w - 4), y: at?.y ?? clamp(14 + (n % 6) * 18, 0, TB_Y - app.h - 2) };
    app.init?.(w);
    return w;
  }
  const titleOf = (w) => (typeof w.app.title === 'function' ? w.app.title(w) : w.app.title);
  const top = () => [...wins].reverse().find((w) => !w.min);
  const front = (w) => { const i = wins.indexOf(w); if (i >= 0 && i !== wins.length - 1) { wins.splice(i, 1); wins.push(w); } };
  function open(key, arg) {
    startOpen = false;
    const id = arg ? `${key}:${arg}` : key;
    let w = wins.find((v) => v.id === id);
    if (w) { if (w.min) restore(w); return front(w); }
    w = makeWin(key, arg);
    wins.push(w);
    gsap.to(w, { k: 1, duration: 0.3, ease: 'back.out(2)' });
  }
  function close(w) {
    gsap.to(w, { k: 0, duration: 0.2, onComplete: () => { w.app.dispose?.(w); const i = wins.indexOf(w); if (i >= 0) wins.splice(i, 1); } });  }
  function minimize(w) { gsap.to(w, { k: 0, duration: 0.18, onComplete: () => { w.min = true; w.k = 1; } }); }
  function restore(w) { w.min = false; w.k = 0.6; gsap.to(w, { k: 1, duration: 0.25, ease: 'back.out(2)' }); front(w); }
  function toggleMax(w) {
    if (w.app.fixed) return;
    if (w.max) { gsap.to(w, { ...w.prev, duration: 0.25, ease: 'power2.out' }); w.max = false; return; }
    w.prev = { x: w.x, y: w.y, w: w.w, h: w.h };
    gsap.to(w, { x: 0, y: 0, w: W, h: TB_Y, duration: 0.25, ease: 'power2.out' });
    w.max = true;
  }
  function logoff() { startOpen = false; [...wins].filter((w) => !w.pinned).forEach(close); }
  function turnOff() {
    startOpen = false;
    gsap.timeline().to(off, { a: 1, duration: 0.6 }).call(logoff).to(off, { a: 0, duration: 0.9 }, '+=1.6');
  }
  function burst(x = W / 2, y = H / 2, n = 60) {
    audio.tada();
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160, col: COLORS[i % COLORS.length], life: 0, max: 1.4 + Math.random() * 0.8 });
  }

  const ctlRect = (w, k) => ({ x: w.w - [59, 40, 21][['min', 'max', 'close'].indexOf(k)], y: 3, w: 17, h: 17 });
  const ctlAt = (w, lx, ly) => ['close', 'max', 'min'].find((k) => inRect(lx, ly, ctlRect(w, k)));

  /** Cái gì nằm dưới điểm (x, y) */
  function hit(x, y) {
    if (drop) {
      const it = drop.items.find((v) => inRect(x, y, v.r));
      if (it) return { t: 'dropItem', it };
      if (inRect(x, y, drop.r)) return { t: 'dropBg' };
    }
    if (startOpen) {
      const it = startItems.find((v) => inRect(x, y, v.r));
      if (it) return { t: 'startItem', it };
      if (inRect(x, y, SM)) return { t: 'startBg' };
    }
    if (inRect(x, y, START)) return { t: 'start' };
        if (inRect(x, y, SPK)) return { t: 'mute' };
    if (inRect(x, y, TRAY)) return { t: 'tray' };
    const tk = tasks.find((v) => inRect(x, y, v.r));
    if (tk) return { t: 'task', w: tk.w };
    if (y >= TB_Y) return { t: 'bar' };
    for (let i = wins.length - 1; i >= 0; i--) {
      const w = wins[i];
      if (w.min || !inRect(x, y, w)) continue;
      const lx = x - w.x, ly = y - w.y;
      if (ly < TITLE_H) { const k = ctlAt(w, lx, ly); return k ? { t: 'ctl', w, k } : { t: 'title', w }; }
      const mh = w.app.menus ? MENU_H : 0;
      if (mh && ly < TITLE_H + MENU_H) {
        const m = (w.menuRects ?? []).findIndex((r) => inRect(lx, ly, r));
        return m >= 0 ? { t: 'menu', w, i: m } : { t: 'body', w };
      }
      return { t: 'client', w, lx: lx - 3, ly: ly - TITLE_H - mh };
    }
    const d = DESK.findIndex((_, i) => inRect(x, y, deskRect(i)));
    return d >= 0 ? { t: 'icon', i: d } : { t: 'desktop' };
  }

  // Vẽ
  function drawCtl(c, w, k, active, hover) {
    const r = ctlRect(w, k), dis = k === 'close' && w.pinned;
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (k === 'close') { g.addColorStop(0, hover ? '#f4a08a' : '#e9876a'); g.addColorStop(1, '#c4401f'); }
    else { g.addColorStop(0, hover ? '#8fb2ff' : '#5b8cf3'); g.addColorStop(1, '#2a58d6'); }
    c.globalAlpha *= active ? 1 : 0.7;
    c.fillStyle = g; rr(c, r.x, r.y, r.w, r.h, 3); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1; rr(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3); c.stroke();
    c.strokeStyle = c.fillStyle = dis ? 'rgba(255,255,255,0.45)' : '#fff'; c.lineWidth = 2;
    if (k === 'min') c.fillRect(r.x + 4, r.y + 11, 7, 3);
    else if (k === 'max') {
      if (w.max) { c.strokeRect(r.x + 6, r.y + 3.5, 6, 6); c.strokeRect(r.x + 3.5, r.y + 7, 6, 6); }
      else { c.strokeRect(r.x + 4, r.y + 4, 9, 9); c.fillRect(r.x + 4, r.y + 4, 9, 3); }
    } else { c.beginPath(); c.moveTo(r.x + 5, r.y + 5); c.lineTo(r.x + 12, r.y + 12); c.moveTo(r.x + 12, r.y + 5); c.lineTo(r.x + 5, r.y + 12); c.stroke(); }
    c.globalAlpha = Math.min(1, w.k * 1.4);
  }

  function drawWindow(c, w, t, active, over) {
    const app = w.app, sc = 0.92 + 0.08 * w.k;
    c.save();
    c.globalAlpha = Math.min(1, w.k * 1.4);
    c.translate(w.x + w.w / 2, w.y + w.h / 2); c.scale(sc, sc); c.translate(-w.w / 2, -w.h / 2);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 12; c.shadowOffsetY = 3;
    c.fillStyle = active ? '#0831d9' : '#6d8bdc';
    rr(c, 0, 0, w.w, w.h, [8, 8, 0, 0]); c.fill();
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, TITLE_H);
    if (active) { g.addColorStop(0, '#3a8cff'); g.addColorStop(0.15, '#0a5fe8'); g.addColorStop(0.7, '#0553e0'); g.addColorStop(1, '#0a47c8'); }
    else { g.addColorStop(0, '#9db6ee'); g.addColorStop(1, '#7993dc'); }
    c.fillStyle = g; rr(c, 0, 0, w.w, TITLE_H, [8, 8, 0, 0]); c.fill();
    drawIcon(c, app.icon, 4, 3, 16);
    c.save();
    c.textAlign = 'left'; c.font = font(11, true); c.fillStyle = '#fff';
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowOffsetX = 1; c.shadowOffsetY = 1;
    c.fillText(titleOf(w), 24, 11.5, w.w - 90);
    c.restore();
    ['min', 'max', 'close'].forEach((k) => drawCtl(c, w, k, active, over?.t === 'ctl' && over.w === w && over.k === k));
    c.fillStyle = '#ece9d8'; c.fillRect(3, TITLE_H, w.w - 6, w.h - TITLE_H - 3);
    let topY = TITLE_H;
    if (app.menus) {
      w.menuRects = [];
      let mx = 3;
      c.font = font(11); c.textAlign = 'left';
      app.menus.forEach((m, i) => {
        const r = { x: mx, y: TITLE_H, w: c.measureText(m.label).width + 14, h: MENU_H };
        w.menuRects.push(r);
        const lit = (drop && drop.w === w && drop.i === i) || (over?.t === 'menu' && over.w === w && over.i === i);
        if (lit) { c.fillStyle = '#316ac5'; c.fillRect(r.x, r.y, r.w, r.h); }
        c.fillStyle = lit ? '#fff' : '#000';
        c.fillText(m.label, r.x + 7, r.y + MENU_H / 2 + 0.5);
        mx += r.w;
      });
      c.strokeStyle = '#aca899'; c.beginPath(); c.moveTo(3, TITLE_H + MENU_H - 0.5); c.lineTo(w.w - 3, TITLE_H + MENU_H - 0.5); c.stroke();
      topY += MENU_H;
    }
    const cw = w.w - 6, ch = w.h - topY - 3;
    w.cw = cw; w.ch = ch;
    c.save();
    c.translate(3, topY); c.beginPath(); c.rect(0, 0, cw, ch); c.clip();
    c.textBaseline = 'middle'; c.textAlign = 'left';
    app.draw(c, w, t, cw, ch, over?.t === 'client' && over.w === w ? { x: over.lx, y: over.ly } : null);
    c.restore();
    c.restore();
  }

  function drawTaskbar(c, t, over) {
    const g = c.createLinearGradient(0, TB_Y, 0, H);
    g.addColorStop(0, '#2a64d8'); g.addColorStop(0.08, '#3f8cf3'); g.addColorStop(0.5, '#2461d8'); g.addColorStop(1, '#1a47a8');
    c.fillStyle = g; c.fillRect(0, TB_Y, W, TB_H);
    const sg = c.createLinearGradient(0, TB_Y, 0, H);
    sg.addColorStop(0, '#6fcf5a'); sg.addColorStop(0.5, '#3d9a2e'); sg.addColorStop(1, '#2f7d24');
    c.fillStyle = startOpen || over?.t === 'start' ? '#2f8a26' : sg;
    rr(c, 0, TB_Y, START.w, TB_H, [0, 10, 10, 0]); c.fill();
    drawIcon(c, 'flag', 5, TB_Y + 3, 16);
    c.save();
    c.textAlign = 'left'; c.font = `italic bold 13px Tahoma, 'Be Vietnam Pro', sans-serif`; c.fillStyle = '#fff';
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowOffsetX = 1; c.shadowOffsetY = 1;
    c.fillText('start', 24, TB_Y + TB_H / 2 + 0.5);
    c.restore();
    const n = wins.length, bw = clamp((TRAY.x - START.w - 10) / Math.max(n, 1) - 3, 30, 96), act = top();
    tasks = wins.map((w, i) => ({ w, r: { x: START.w + 6 + i * (bw + 3), y: TB_Y + 2, w: bw, h: TB_H - 4 } }));
    tasks.forEach(({ w, r }) => {
      const on = w === act;
      c.fillStyle = on ? '#1e52b7' : over?.t === 'task' && over.w === w ? '#4d94f5' : '#3c81f3';
      rr(c, r.x, r.y, r.w, r.h, 3); c.fill();
      c.strokeStyle = on ? '#143a8a' : '#6aa5f7'; c.lineWidth = 1; rr(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3); c.stroke();
      drawIcon(c, w.app.icon, r.x + 3, r.y + 2, 14);
      c.fillStyle = '#fff'; c.font = font(10); c.textAlign = 'left';
      c.fillText(titleOf(w), r.x + 20, r.y + r.h / 2 + 0.5, r.w - 24);
    });
    const tg = c.createLinearGradient(0, TB_Y, 0, H);
    tg.addColorStop(0, '#1290e8'); tg.addColorStop(1, '#0b6fd0');
    c.fillStyle = tg; c.fillRect(TRAY.x, TB_Y, TRAY.w, TB_H);
    c.fillStyle = '#0a4fa8'; c.fillRect(TRAY.x, TB_Y, 1, TB_H);
       drawSpeaker(c, TRAY.x + 6, TB_Y + 4, audio.state.muted);
    const d = new Date();
    c.textAlign = 'right'; c.font = font(10); c.fillStyle = '#fff';
    c.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, W - 6, TB_Y + TB_H / 2 + 0.5);
  }

  function drawStart(c, over) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 10;
    c.fillStyle = '#fff'; rr(c, SM.x, SM.y, SM.w, SM.h, [8, 8, 0, 0]); c.fill();
    c.restore();
    const hg = c.createLinearGradient(0, SM.y, 0, SM.y + 30);
    hg.addColorStop(0, '#3a7be8'); hg.addColorStop(1, '#1c4fc0');
    c.fillStyle = hg; rr(c, SM.x, SM.y, SM.w, 30, [8, 8, 0, 0]); c.fill();
    drawIcon(c, 'user', 6, SM.y + 3, 24);
    c.save();
    c.textAlign = 'left'; c.font = font(13, true); c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowOffsetX = 1; c.shadowOffsetY = 1;
    c.fillText('Khách mời Tết 2027', 36, SM.y + 15);
    c.restore();
    c.fillStyle = '#d3e5fa'; c.fillRect(112, SM.y + 30, 112, SM.h - 54);
    c.fillStyle = '#95bdee'; c.fillRect(111, SM.y + 30, 1, SM.h - 54);
    const fg = c.createLinearGradient(0, SM.y + SM.h - 24, 0, SM.y + SM.h);
    fg.addColorStop(0, '#3a7be8'); fg.addColorStop(1, '#1c4fc0');
    c.fillStyle = fg; c.fillRect(0, SM.y + SM.h - 24, SM.w, 24);
    startItems.forEach((it) => {
      const hov = over?.t === 'startItem' && over.it === it;
      if (hov) { c.fillStyle = '#316ac5'; c.fillRect(it.r.x, it.r.y, it.r.w, it.r.h); }
      drawIcon(c, it.icon, it.r.x + 4, it.r.y + (it.foot ? 4 : 4), 16);
      c.fillStyle = hov || it.foot ? '#fff' : '#000'; c.font = font(11, !it.foot && it.r.x > 100); c.textAlign = 'left';
      c.fillText(it.label, it.r.x + 24, it.r.y + it.r.h / 2 + 0.5, it.r.w - 26);
    });
  }

  function drawDrop(c, over) {
    if (!drop) return;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 6;
    c.fillStyle = '#fff'; c.fillRect(drop.r.x, drop.r.y, drop.r.w, drop.r.h);
    c.restore();
    c.strokeStyle = '#7f9db9'; c.strokeRect(drop.r.x + 0.5, drop.r.y + 0.5, drop.r.w - 1, drop.r.h - 1);
    drop.items.forEach((it) => {
      const hov = over?.t === 'dropItem' && over.it === it;
      if (hov) { c.fillStyle = '#316ac5'; c.fillRect(it.r.x, it.r.y, it.r.w, it.r.h); }
      c.fillStyle = hov ? '#fff' : '#000'; c.font = font(11); c.textAlign = 'left';
      c.fillText(it.label, it.r.x + 18, it.r.y + it.r.h / 2 + 0.5);
    });
  }

  /** Vẽ cả màn hình mỗi khung hình */
  function draw(c, t) {
    const dt = Math.min(0.05, Math.max(0, t - prevT));
    prevT = now = t;
    c.save();
    c.setTransform(S, 0, 0, S, 0, 0);
    c.textBaseline = 'middle';
    if (wallImg) {
      const k = Math.max(W / wallImg.width, H / wallImg.height), iw = wallImg.width * k, ih = wallImg.height * k;
      c.drawImage(wallImg, (W - iw) / 2, (H - ih) / 2, iw, ih);
    } else c.drawImage(wall, 0, 0, W, H);

    const active = t < cur.until;
    const ix = W * (0.5 + 0.2 * Math.sin(t * 0.55)), iy = H * (0.45 + 0.12 * Math.cos(t * 0.8));
    const aw = wins.find((w) => w.id === 'ask'), B = askBtn(aw.w - 6, aw.h - 25);
    const bx = aw.x + 3 + B.x + B.w * 0.6, by = aw.y + TITLE_H + B.y + B.h * 0.6;
    const px = active ? cur.x : ix + (bx - ix) * askUi.mix, py = active ? cur.y : iy + (by - iy) * askUi.mix;
    const over = active ? hit(cur.x, cur.y) : null;

    DESK.forEach((d, i) => {
      const r = deskRect(i), on = sel === i;
      c.globalAlpha = on ? 0.85 : 1;
      drawIcon(c, iconName(d), r.x + r.w / 2 - 14, r.y + 2, 28);
      c.globalAlpha = 1;
      c.font = font(10); c.textAlign = 'center';
      lines(c, d.label, r.w - 2).slice(0, 2).forEach((l, k) => {
        const ty = r.y + 38 + k * 10, tw = c.measureText(l).width;
        if (on) { c.fillStyle = '#316ac5'; c.fillRect(r.x + r.w / 2 - tw / 2 - 2, ty - 5, tw + 4, 10); }
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowOffsetX = 1; c.shadowOffsetY = 1; c.fillStyle = '#fff';
        c.fillText(l, r.x + r.w / 2, ty);
        c.restore();
      });
    });

    const act = top();
    wins.forEach((w) => { if (!w.min) drawWindow(c, w, t, w === act, over); });
    drawTaskbar(c, t, over);
    if (startOpen) drawStart(c, over);
    drawDrop(c, over);

    for (let i = bits.length - 1; i >= 0; i--) { // pháo giấy
      const b = bits[i];
      b.life += dt; b.vy += 320 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life > b.max) { bits.splice(i, 1); continue; }
      c.globalAlpha = 1 - b.life / b.max; c.fillStyle = b.col; c.fillRect(b.x, b.y, 4, 3);
    }
    c.globalAlpha = 1;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const age = t - ripples[i].t;
      if (age > 0.5) { ripples.splice(i, 1); continue; }
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - age / 0.5)})`; c.lineWidth = 1.5;
      c.beginPath(); c.arc(ripples[i].x, ripples[i].y, 3 + age * 30, 0, 7); c.stroke();
    }
    c.save(); // con trỏ XP
    c.translate(px, py);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1; c.lineJoin = 'round';
    c.beginPath();
    [[0, 0], [0, 15], [3.5, 11.5], [6.5, 18], [9, 17], [6, 10.5], [11, 10.5]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.closePath(); c.fill(); c.stroke();
    c.restore();

        system.draw(c, t);

    if (off.a > 0.01) { // tắt máy
      c.fillStyle = `rgba(0,0,0,${off.a})`; c.fillRect(0, 0, W, H);
      if (off.a > 0.8) { c.fillStyle = '#fff'; c.font = font(14, true); c.textAlign = 'center'; c.fillText('Đang tắt máy... Hẹn gặp lại bạn năm sau!', W / 2, H / 2); }
    }
    c.restore();
  }

  const follow = (x, y) => { cur.x = x; cur.y = y; cur.until = now + 3; };

  return {
    draw,
    /** Bấm xuống (x, y theo toạ độ logic): true nếu bắt đầu kéo cửa sổ hoặc vẽ trong app, để máy không xoay theo */
    down(x, y) {
      follow(x, y);
            system.poke();
      if (system.block()) { system.skip(); return false; }
      if (off.a > 0.1) return false;
      const h = hit(x, y);
      if (h.w && ['title', 'client', 'body', 'menu'].includes(h.t)) front(h.w);
      if (h.t === 'title' && !h.w.max) { drag = { kind: 'win', w: h.w, dx: x - h.w.x, dy: y - h.w.y }; return true; }
      if (h.t === 'client' && h.w.app.down?.(h.lx, h.ly, h.w)) { drag = { kind: 'app', w: h.w }; return true; }
      return false;
    },
    move(x, y) {
      follow(x, y);
            system.poke();
      if (!drag) return;
      if (drag.kind === 'win') {
        drag.w.x = clamp(x - drag.dx, -drag.w.w + 60, W - 40);
        drag.w.y = clamp(y - drag.dy, 0, TB_Y - 22);
      } else {
        const w = drag.w;
        w.app.move?.(x - w.x - 3, y - w.y - TITLE_H - (w.app.menus ? MENU_H : 0), w);
      }
    },
    up() { if (drag?.kind === 'app') drag.w.app.up?.(drag.w); drag = null; },
    click(x, y, opts = {}) {
      follow(x, y);
      ripples.push({ x, y, t: now });
            system.poke();
      if (system.block()) { system.skip(); return; }
      audio.unlock(); audio.tap();
      if (off.a > 0.1) return;
      const h = hit(x, y);
      if (drop && !['dropItem', 'dropBg', 'menu'].includes(h.t)) drop = null;
      if (startOpen && !['startItem', 'startBg', 'start'].includes(h.t)) startOpen = false;
      if (h.w && h.t !== 'task') front(h.w);
      switch (h.t) {
                case 'mute': audio.setMuted(!audio.state.muted); break;
        case 'start': drop = null; startOpen = !startOpen; break;
        case 'startItem': startOpen = false; h.it.run(); break;
        case 'tray': open('clock'); break;
        case 'task': if (h.w.min) restore(h.w); else if (h.w === top()) minimize(h.w); else front(h.w); break;
        case 'ctl':
          if (h.k === 'close') { if (!h.w.pinned) close(h.w); } else if (h.k === 'min') minimize(h.w); else toggleMax(h.w);
          break;
        case 'menu': {
          if (drop && drop.w === h.w && drop.i === h.i) { drop = null; break; }
          const m = h.w.app.menus[h.i], r = h.w.menuRects[h.i];
          const dr = { x: h.w.x + r.x, y: h.w.y + TITLE_H + MENU_H, w: 112, h: m.items.length * 16 + 4 };
          drop = { w: h.w, i: h.i, r: dr, items: m.items.map(([label, fn], k) => ({ label, fn, r: { x: dr.x + 2, y: dr.y + 2 + k * 16, w: dr.w - 4, h: 16 } })) };
          break;
        }
        case 'dropItem': { const { fn } = h.it, w = drop.w; drop = null; fn(w); break; }
        case 'client': h.w.app.click?.(h.lx, h.ly, h.w, opts); break;
        case 'icon': {
          const double = lastIcon.i === h.i && now - lastIcon.t < 0.7;
          lastIcon = { i: h.i, t: now };
          sel = h.i;
          if (opts.touch || double) open(...DESK[h.i].open);
          break;
        }
        case 'desktop': sel = -1; break;
        default: break;
      }
    },
    hover(x, y) { if (x != null) system.poke(); if (x == null) cur.until = now; else follow(x, y); },    /** Phím Enter thật: con trỏ chạy tới nút Tiếp tục và bấm */
    enter() {
      gsap.timeline({ overwrite: 'auto' })
        .to(askUi, { mix: 1, duration: 0.18 })
        .to(askUi, { press: 1, duration: 0.06 })
        .to(askUi, { press: 0, duration: 0.15 })
        .to(askUi, { mix: 0, duration: 0.5 }, '+=0.1');
    },
        fieldRect() {
      const a = wins.find((v) => v.id === 'ask'), F = askField(a.w - 6);
      return { x: a.x + 3 + F.x - 4, y: a.y + TITLE_H + F.y - 6, w: F.w + 8, h: F.h + 12 };
    },
    // 4 dòng mới ở bước 10:
    audio,                         // âm thanh (tạo ở bước 2)
    boot: () => system.boot(),     // bật máy
    poke: () => system.poke(),     // báo có thao tác
    glow: () => system.glow(),   
  };
}