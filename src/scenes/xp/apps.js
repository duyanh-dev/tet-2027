import gsap from 'gsap';
import { FILES, LIXI, TET_DATE, TET_LABEL, HOME_URL } from '../../data/desktop.js';
import { font, inRect, clamp, rr, lines, xpButton, bevel } from './kit.js';
import { drawIcon } from './icons.js';

export const askBtn = (cw, ch) => ({ x: cw - 86, y: ch - 32, w: 78, h: 23 });
const ASK_FIELD = { x: 56, y: 54, w: 228, h: 22 };
const file = (w) => FILES.find((f) => f.id === w.arg) ?? FILES[0];
const pad2 = (n) => String(n).padStart(2, '0');

const WISHES = [
  'Chúc bạn năm mới thật nhiều sức khoẻ và niềm vui!',
  'Chúc bạn mọi dự định trong năm mới đều thành hiện thực!',
  'Chúc bạn và gia đình một cái Tết ấm áp, đủ đầy!',
  'Chúc bạn năm Mùi bình an, hanh thông, gặp nhiều may mắn!',
];
const FACTS = [
  'Bánh chưng vuông tượng trưng cho đất, bánh giầy tròn tượng trưng cho trời. Truyền thuyết kể hoàng tử Lang Liêu đã dâng hai loại bánh này cho vua Hùng.',
  'Đầu năm, người Việt có tục xông đất: người đầu tiên bước vào nhà sau giao thừa được tin là mang may mắn cho cả năm.',
  'Hoa mai vàng nở rộ dịp Tết ở miền Nam, còn hoa đào hồng là biểu tượng Tết của miền Bắc.',
  'Năm Đinh Mùi 2027 là năm con Dê. Mình là Dê Mùi đây nè!',
  'Tiền lì xì đầu năm còn gọi là tiền mừng tuổi, được gói trong bao đỏ để chúc người nhận may mắn.',
  'Mâm ngũ quả là mâm năm loại trái cây bày ngày Tết, mỗi vùng miền chọn những loại trái khác nhau.',
];
const CHIPS = ['Chúc Tết mình đi', 'Kể chuyện về Tết', 'Lì xì cho mình nhé', 'Tạm biệt'];



/** Cây thư mục giả cho Explorer */
const FS = {
  computer: { title: 'Máy tính của tôi', icon: 'computer', items: [
    { name: 'Tết Đinh Mùi (C:)', icon: 'drive', go: 'c', kind: 'Ổ đĩa cục bộ' },
    { name: 'Kỷ niệm (D:)', icon: 'drive', go: 'd', kind: 'Ổ đĩa cục bộ' },
    { name: 'Tài liệu của tôi', icon: 'docs', go: 'docs', kind: 'Thư mục' },
    { name: 'Thùng rác', icon: 'trash', app: 'bin', kind: 'Thùng rác' },
  ] },
  docs: { title: 'Tài liệu của tôi', icon: 'docs', items: [
    ...FILES.map((f) => ({ name: f.name, icon: 'txt', app: 'notepad', arg: f.id, kind: 'Tài liệu văn bản' })),
    { name: 'Lì xì', icon: 'lixi', app: 'lixi', kind: 'Ứng dụng' },
  ] },
  c: { title: 'Tết Đinh Mùi (C:)', icon: 'drive', items: [
    { name: 'Dò mìn', icon: 'mine', app: 'mine', kind: 'Ứng dụng' },
    { name: 'Paint', icon: 'paint', app: 'paint', kind: 'Ứng dụng' },
    { name: 'Internet Explorer', icon: 'ie', app: 'ie', kind: 'Ứng dụng' },
    { name: 'Ngày và giờ', icon: 'clock', app: 'clock', kind: 'Ứng dụng' },
  ] },
  d: { title: 'Kỷ niệm (D:)', icon: 'drive', items: [{ name: 'Ảnh xuân', icon: 'folder', go: 'photos', kind: 'Thư mục' }] },
  photos: { title: 'Ảnh xuân', icon: 'folder', items: [], empty: 'Thư mục này đang chờ những kỷ niệm năm mới.' },
};
const EX = { back: { x: 4, y: 3, w: 70, h: 19 } };

// Dò mìn
const N = 9, MINES = 10, CELL = 15, GX = 8, GY = 40;
const NUM = [null, '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000', '#808080'];
const neighbors = (i) => {
  const x = i % N, y = Math.floor(i / N), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if ((dx || dy) && nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx);
  }
  return out;
};
function resetMine(s) {
  Object.assign(s, { cells: Array.from({ length: N * N }, () => ({ mine: false, open: false, flag: false, n: 0 })), started: false, over: false, won: false, flags: 0, time: 0, start: 0 });
}
function placeMines(s, safe) {
  const sx = safe % N, sy = Math.floor(safe / N);
  for (let left = MINES; left;) {
    const i = Math.floor(Math.random() * N * N), x = i % N, y = Math.floor(i / N);
    if (s.cells[i].mine || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue;
    s.cells[i].mine = true;
    left--;
  }
  s.cells.forEach((cell, i) => (cell.n = neighbors(i).filter((j) => s.cells[j].mine).length));
}
function flood(s, i) {
  const stack = [i];
  while (stack.length) {
    const k = stack.pop(), cell = s.cells[k];
    if (cell.open || cell.flag) continue;
    cell.open = true;
    if (!cell.n) neighbors(k).forEach((j) => stack.push(j));
  }
}
const led = (c, x, y, v) => {
  c.fillStyle = '#000'; c.fillRect(x, y, 38, 22);
  c.fillStyle = '#f00'; c.font = "bold 17px 'Courier New', monospace"; c.textAlign = 'center';
  c.fillText(String(clamp(v, 0, 999)).padStart(3, '0'), x + 19, y + 12);
};

// Paint
const PAD = { x: 62, y: 4, w: 244, h: 150 };
const TOOLS = ['pencil', 'brush', 'eraser', 'stamp'];
const toolRect = (i) => ({ x: 4 + (i % 2) * 26, y: 4 + Math.floor(i / 2) * 26, w: 24, h: 24 });
const COLORS = ['#000000', '#808080', '#800000', '#ff0000', '#ff8000', '#ffff00', '#00ff00', '#008000', '#00ffff', '#0000ff', '#800080', '#ff00ff', '#8b5a2b', '#ffffff'];
const colorRect = (i) => ({ x: PAD.x + i * 17, y: PAD.y + PAD.h + 8, w: 15, h: 15 });
function flower(p, x, y, r, col) {
  p.fillStyle = col;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.beginPath(); p.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.45, 0, 7); p.fill(); }
  p.fillStyle = '#e08a1c'; p.beginPath(); p.arc(x, y, r * 0.28, 0, 7); p.fill();
}
function stroke(s, a, b, first) {
  const p = s.p;
  p.lineCap = p.lineJoin = 'round';
  if (s.tool === 'stamp') {
    if (first || Math.hypot(b.x - s.stampAt.x, b.y - s.stampAt.y) > 18) { flower(p, b.x, b.y, 10, s.color); s.stampAt = b; }
    return;
  }
  p.strokeStyle = s.tool === 'eraser' ? '#fff' : s.color;
  p.lineWidth = s.tool === 'pencil' ? 1.4 : s.tool === 'brush' ? 5 : 10;
  p.beginPath(); p.moveTo(a.x, a.y); p.lineTo(b.x + (first ? 0.01 : 0), b.y); p.stroke();
}
function toolIcon(c, tool, r) {
  c.save(); c.translate(r.x + 12, r.y + 12);
  if (tool === 'pencil') { c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, 6); c.lineTo(5, -5); c.stroke(); c.fillStyle = '#e8b04a'; c.fillRect(4, -7, 3, 3); }
  if (tool === 'brush') { c.strokeStyle = '#8b5a2b'; c.lineWidth = 2; c.beginPath(); c.moveTo(-1, 3); c.lineTo(6, -6); c.stroke(); c.fillStyle = '#333'; c.beginPath(); c.arc(-3, 5, 3.4, 0, 7); c.fill(); }
  if (tool === 'eraser') { c.fillStyle = '#f08aa0'; c.save(); c.rotate(-0.5); c.fillRect(-7, -4, 14, 8); c.fillStyle = '#fff'; c.fillRect(-7, -4, 5, 8); c.restore(); }
  if (tool === 'stamp') flower(c, 0, 0, 10, '#ffcf33');
  c.restore();
}

/** Tất cả ứng dụng; env: { hooks, askUi, state, now, open, close, confetti } */
export function createApps(env) {
  const apps = {};

  apps.ask = {
    title: 'Chào Xuân Đinh Mùi 2027', icon: 'msg', w: 300, h: 176, fixed: true, pinned: true,
    draw(c, w, t, cw, ch, m) {
      const a = env.hooks.ask(), B = askBtn(cw, ch);
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      drawIcon(c, 'msg', 12, 14, 32);
      c.save(); c.globalAlpha = a.q; c.translate(0, (1 - a.q) * 8); c.textAlign = 'left';
      c.fillStyle = '#6b6b6b'; c.font = font(10); c.fillText(`Bước ${a.step} / 3`, 56, 12);
      c.fillStyle = '#000'; c.font = font(13, true);
      lines(c, a.question, 230).forEach((l, i) => c.fillText(l, 56, 30 + i * 16));
      c.restore();
      const F = ASK_FIELD;
      c.fillStyle = '#fff'; c.fillRect(F.x, F.y, F.w, F.h);
      c.strokeStyle = '#7f9db9'; c.lineWidth = 1; c.strokeRect(F.x + 0.5, F.y + 0.5, F.w - 1, F.h - 1);
      const shown = (a.value || a.placeholder).slice(-28);
      c.font = font(12); c.textAlign = 'left'; c.fillStyle = a.value ? '#000' : '#9a9a9a';
      c.fillText(shown, F.x + 5, F.y + F.h / 2 + 1, F.w - 10);
      if (Math.floor(t * 2) % 2 === 0) {
        c.fillStyle = '#000';
        c.fillRect(F.x + 5 + (a.value ? Math.min(c.measureText(shown).width, F.w - 10) + 1 : 0), F.y + 4, 1, 14);
      }
      c.fillStyle = '#6b6b6b'; c.font = font(10);
      c.fillText('Nhấn Enter hoặc bấm nút để tiếp tục', F.x, F.y + 36);
      const px = 56, py = ch - 28; // thanh tiến độ XP
      c.fillStyle = '#fff'; rr(c, px, py, 150, 12, 3); c.fill();
      c.strokeStyle = '#686868'; rr(c, px + 0.5, py + 0.5, 149, 11, 3); c.stroke();
      c.fillStyle = '#37c837';
      for (let i = 0, n = Math.round(16 * a.prog); i < n; i++) c.fillRect(px + 3 + i * 9, py + 3, 7, 6);
      xpButton(c, B, 'Tiếp tục', { def: true, hover: m && inRect(m.x, m.y, B), down: env.askUi.press > 0.3 });
    },
    click(x, y, w) {
      if (inRect(x, y, askBtn(w.cw, w.ch))) env.hooks.submit?.();
      else if (inRect(x, y, ASK_FIELD)) env.hooks.focus?.();
    },
  };

  apps.about = {
    title: 'Giới thiệu', icon: 'msg', w: 250, h: 130, fixed: true,
    draw(c, w, t, cw, ch, m) {
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      drawIcon(c, 'msg', 12, 14, 32);
      c.textAlign = 'left'; c.fillStyle = '#000'; c.font = font(11, true); c.fillText('Tết OS 2027', 56, 22);
      c.font = font(11);
      lines(c, 'Một món quà nhỏ của Duy Anh. Chúc bạn năm mới an khang, vạn sự như ý!', 180).forEach((l, i) => c.fillText(l, 56, 42 + i * 14));
      const B = { x: cw - 74, y: ch - 30, w: 66, h: 22 };
      xpButton(c, B, 'OK', { def: true, hover: m && inRect(m.x, m.y, B) });
    },
    click(x, y, w) { if (inRect(x, y, { x: w.cw - 74, y: w.ch - 30, w: 66, h: 22 })) env.close(w); },
  };

  apps.notepad = {
    icon: 'txt', w: 300, h: 214,
    title: (w) => `${file(w).name} - Notepad`,
    menus: [
      { label: 'Tệp', items: [['Thoát', (w) => env.close(w)]] },
      { label: 'Chỉnh sửa', items: [['Chọn tất cả', (w) => (w.s.all = !w.s.all)]] },
      { label: 'Trợ giúp', items: [['Giới thiệu', () => env.open('about')]] },
    ],
    draw(c, w, t, cw, ch) {
      c.fillStyle = '#fff'; c.fillRect(0, 0, cw, ch);
      let size = 13, list = [];
      for (; size >= 9; size--) {
        c.font = `${size}px 'Lucida Console', 'Courier New', 'Be Vietnam Pro', monospace`;
        list = lines(c, file(w).text, cw - 28);
        if (list.length * (size + 3) <= ch - 8) break;
      }
      c.textAlign = 'left';
      list.forEach((l, i) => {
        const y = 8 + i * (size + 3) + size / 2;
        if (w.s.all && l) { c.fillStyle = '#316ac5'; c.fillRect(6, y - size / 2 - 1, c.measureText(l).width + 2, size + 2); c.fillStyle = '#fff'; }
        else c.fillStyle = '#000';
        c.fillText(l, 7, y);
      });
      c.fillStyle = '#ece9d8'; c.fillRect(cw - 14, 0, 14, ch); // thanh cuộn trang trí
      c.fillStyle = '#c8d4f2'; rr(c, cw - 13, 14, 12, ch - 28, 2); c.fill();
    },
  };

  apps.explorer = {
    icon: 'folder', w: 400, h: 252,
    title: (w) => FS[w.s.stack.at(-1)].title,
    init(w) { w.s.stack = [w.arg ?? 'computer']; w.s.sel = -1; w.s.last = { i: -1, t: -9 }; },
    menus: [
      { label: 'Tệp', items: [['Đóng', (w) => env.close(w)]] },
      { label: 'Xem', items: [['Quay lại', (w) => w.s.stack.length > 1 && w.s.stack.pop()]] },
    ],
    draw(c, w, t, cw, ch, m) {
      const s = w.s, f = FS[s.stack.at(-1)];
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      xpButton(c, EX.back, '◀ Quay lại', { disabled: s.stack.length < 2, hover: m && inRect(m.x, m.y, EX.back) });
      c.textAlign = 'left'; c.fillStyle = '#6b6b6b'; c.font = font(10); c.fillText('Địa chỉ', 82, 13);
      c.fillStyle = '#fff'; c.fillRect(120, 3, cw - 126, 19);
      c.strokeStyle = '#7f9db9'; c.strokeRect(120.5, 3.5, cw - 127, 18);
      drawIcon(c, f.icon, 123, 5, 15);
      c.fillStyle = '#000'; c.font = font(11); c.fillText(f.title, 142, 13);
      const pg = c.createLinearGradient(0, 26, 0, ch);
      pg.addColorStop(0, '#7ba2e7'); pg.addColorStop(1, '#6375d6');
      c.fillStyle = pg; c.fillRect(0, 26, 104, ch - 26);
      const it = f.items[s.sel];
      const card = (y, h, title, body) => {
        c.fillStyle = '#fff'; rr(c, 6, y, 92, 16, [4, 4, 0, 0]); c.fill();
        c.fillStyle = '#215dc6'; c.font = font(10, true); c.textAlign = 'left'; c.fillText(title, 11, y + 8);
        c.fillStyle = '#d6dff7'; c.fillRect(6, y + 16, 92, h - 16);
        body();
      };
      card(32, 56, 'Tác vụ', () => {
        c.font = font(10);
        c.fillStyle = it ? '#215dc6' : '#8a9ac0'; c.fillText('› Mở mục đã chọn', 11, 58);
        c.fillStyle = s.stack.length > 1 ? '#215dc6' : '#8a9ac0'; c.fillText('› Quay lại', 11, 74);
      });
      card(96, 70, 'Chi tiết', () => {
        c.fillStyle = '#000'; c.font = font(10, true);
        lines(c, it ? it.name : f.title, 80).slice(0, 2).forEach((l, i) => c.fillText(l, 11, 122 + i * 12));
        c.font = font(10); c.fillStyle = '#444'; c.fillText(it ? it.kind : 'Thư mục', 11, 150);
      });
      c.fillStyle = '#fff'; c.fillRect(104, 26, cw - 104, ch - 26);
      if (!f.items.length) { c.fillStyle = '#6b6b6b'; c.font = font(11); c.textAlign = 'center'; c.fillText(f.empty ?? 'Thư mục trống', 104 + (cw - 104) / 2, 70, cw - 120); return; }
      const cols = Math.max(1, Math.floor((cw - 112) / 64));
      f.items.forEach((item, i) => {
        const x = 108 + (i % cols) * 64, y = 32 + Math.floor(i / cols) * 58;
        drawIcon(c, item.icon, x + 16, y, 32);
        const ls = lines(c, item.name, 60).slice(0, 2);
        c.font = font(10); c.textAlign = 'center';
        ls.forEach((l, k) => {
          const ty = y + 42 + k * 11;
          if (i === s.sel) { c.fillStyle = '#316ac5'; c.fillRect(x + 32 - c.measureText(l).width / 2 - 2, ty - 6, c.measureText(l).width + 4, 12); c.fillStyle = '#fff'; }
          else c.fillStyle = '#000';
          c.fillText(l, x + 32, ty);
        });
      });
    },
    click(x, y, w, opts) {
      const s = w.s, f = FS[s.stack.at(-1)];
      const back = () => s.stack.length > 1 && (s.stack.pop(), (s.sel = -1));
      if (inRect(x, y, EX.back)) return back();
      if (x < 104) {
        if (y > 52 && y < 66) return f.items[s.sel] && openItem(w, f.items[s.sel]);
        if (y > 68 && y < 82) return back();
        return;
      }
      const cols = Math.max(1, Math.floor((w.cw - 112) / 64));
      const col = Math.floor((x - 108) / 64), row = Math.floor((y - 32) / 58);
      const i = row * cols + col;
      if (col < 0 || col >= cols || row < 0 || i >= f.items.length) return void (s.sel = -1);
      const double = s.last.i === i && env.now() - s.last.t < 0.7;
      s.last = { i, t: env.now() };
      if (opts.touch || double) openItem(w, f.items[i]); else s.sel = i;
    },
  };
  function openItem(w, it) {
    if (it.go) { w.s.stack.push(it.go); w.s.sel = -1; } else env.open(it.app, it.arg);
  }

  apps.bin = {
    title: 'Thùng rác', icon: 'trash', w: 320, h: 214,
    draw(c, w, t, cw, ch, m) {
      const items = env.state.bin, B = { x: 8, y: 6, w: 130, h: 22 };
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      xpButton(c, B, 'Dọn thùng rác', { disabled: !items.length, hover: m && inRect(m.x, m.y, B) });
      c.fillStyle = '#fff'; c.fillRect(0, 34, cw, ch - 34);
      c.textAlign = 'center';
      if (!items.length) {
        c.fillStyle = '#316ac5'; c.font = font(12, true); c.fillText('Thùng rác trống rồi!', cw / 2, 92);
        c.fillStyle = '#555'; c.font = font(11); c.fillText('Nhẹ nhõm đón Tết thôi 🎉', cw / 2, 112);
        return;
      }
      items.forEach((name, i) => {
        const x = 10 + (i % 4) * 76, y = 42 + Math.floor(i / 4) * 62;
        drawIcon(c, 'txt', x + 22, y, 32);
        c.fillStyle = '#000'; c.font = font(10);
        lines(c, name, 70).slice(0, 2).forEach((l, k) => c.fillText(l, x + 38, y + 42 + k * 11));
      });
    },
    click(x, y, w) {
      if (inRect(x, y, { x: 8, y: 6, w: 130, h: 22 }) && env.state.bin.length) {
        env.state.bin.length = 0;
        env.confetti(w.x + w.w / 2, w.y + 60, 70);
      }
    },
  };

  apps.mine = {
    title: 'Dò mìn', icon: 'mine', w: 170, h: 262, fixed: true,
    menus: [{ label: 'Trò chơi', items: [['Mới', (w) => resetMine(w.s)], ['Thoát', (w) => env.close(w)]] }],
    init(w) { resetMine(w.s); w.s.flagMode = false; },
    draw(c, w, t, cw, ch, m) {
      const s = w.s;
      if (s.started && !s.over && !s.won) s.time = Math.floor(t - s.start);
      c.fillStyle = '#c0c0c0'; c.fillRect(0, 0, cw, ch);
      bevel(c, 6, 6, cw - 12, 28, false);
      led(c, 10, 9, MINES - s.flags);
      led(c, cw - 48, 9, s.time);
      const face = { x: cw / 2 - 11, y: 9, w: 22, h: 22 };
      bevel(c, face.x, face.y, face.w, face.h, true);
      c.font = "13px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; c.textAlign = 'center'; c.fillStyle = '#000';
      c.fillText(s.over ? '😵' : s.won ? '😎' : '🙂', face.x + 11, face.y + 12);
      bevel(c, GX - 2, GY - 2, N * CELL + 4, N * CELL + 4, false);
      s.cells.forEach((cell, i) => {
        const x = GX + (i % N) * CELL, y = GY + Math.floor(i / N) * CELL;
        if (!cell.open && !(s.over && cell.mine)) {
          bevel(c, x, y, CELL, CELL, true);
          if (cell.flag) {
            c.fillStyle = '#000'; c.fillRect(x + 7, y + 3, 1.5, 9); c.fillRect(x + 4, y + 11, 8, 2);
            c.fillStyle = '#f00'; c.beginPath(); c.moveTo(x + 7.5, y + 3); c.lineTo(x + 3, y + 5.5); c.lineTo(x + 7.5, y + 8); c.fill();
          }
          return;
        }
        c.fillStyle = cell.hit ? '#f00' : '#bdbdbd'; c.fillRect(x, y, CELL, CELL);
        c.strokeStyle = '#7b7b7b'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        if (cell.mine) {
          c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 1.5;
          for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; c.beginPath(); c.moveTo(x + 7.5 - Math.cos(a) * 5.5, y + 7.5 - Math.sin(a) * 5.5); c.lineTo(x + 7.5 + Math.cos(a) * 5.5, y + 7.5 + Math.sin(a) * 5.5); c.stroke(); }
          c.beginPath(); c.arc(x + 7.5, y + 7.5, 3.4, 0, 7); c.fill();
        } else if (cell.n) {
          c.fillStyle = NUM[cell.n]; c.font = font(11, true); c.textAlign = 'center'; c.fillText(cell.n, x + CELL / 2, y + CELL / 2 + 1);
        }
      });
      const FB = { x: 8, y: GY + N * CELL + 8, w: cw - 16, h: 18 };
      xpButton(c, FB, s.flagMode ? '🚩 Cắm cờ: BẬT' : '🚩 Cắm cờ: tắt', { hover: m && inRect(m.x, m.y, FB), down: s.flagMode });
    },
    click(x, y, w, opts) {
      const s = w.s, cw = w.cw;
      if (inRect(x, y, { x: cw / 2 - 11, y: 9, w: 22, h: 22 })) return resetMine(s);
      if (inRect(x, y, { x: 8, y: GY + N * CELL + 8, w: cw - 16, h: 18 })) return void (s.flagMode = !s.flagMode);
      if (s.over || s.won) return;
      const gx = Math.floor((x - GX) / CELL), gy = Math.floor((y - GY) / CELL);
      if (gx < 0 || gy < 0 || gx >= N || gy >= N) return;
      const i = gy * N + gx, cell = s.cells[i];
      if (opts.right || s.flagMode) { if (!cell.open) { cell.flag = !cell.flag; s.flags += cell.flag ? 1 : -1; } return; }
      if (cell.flag || cell.open) return;
      if (!s.started) { placeMines(s, i); s.started = true; s.start = env.now(); }
      if (cell.mine) { s.over = true; cell.hit = true; return; }
      flood(s, i);
      if (s.cells.every((k) => k.mine || k.open)) { s.won = true; env.confetti(w.x + w.w / 2, w.y + 80, 60); }
    },
  };

  apps.paint = {
    title: 'untitled - Paint', icon: 'paint', w: 320, h: 228, fixed: true,
    menus: [{ label: 'Tệp', items: [['Mới', (w) => clearPad(w.s)], ['Thoát', (w) => env.close(w)]] }],
    init(w) {
      const pad = Object.assign(document.createElement('canvas'), { width: PAD.w * 2, height: PAD.h * 2 });
      const p = pad.getContext('2d');
      p.scale(2, 2);
      Object.assign(w.s, { pad, p, tool: 'pencil', color: '#e53935', last: null, stampAt: { x: -99, y: -99 } });
      clearPad(w.s);
    },
    draw(c, w, t) {
      const s = w.s;
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, w.cw, w.ch);
      TOOLS.forEach((tool, i) => { const r = toolRect(i); bevel(c, r.x, r.y, r.w, r.h, s.tool !== tool); toolIcon(c, tool, r); });
      bevel(c, 4, 60, 24, 24, false);
      c.fillStyle = s.color; c.fillRect(8, 64, 16, 16);
      bevel(c, PAD.x - 2, PAD.y - 2, PAD.w + 4, PAD.h + 4, false);
      c.drawImage(s.pad, PAD.x, PAD.y, PAD.w, PAD.h);
      COLORS.forEach((col, i) => {
        const r = colorRect(i);
        c.fillStyle = col; c.fillRect(r.x, r.y, r.w, r.h);
        c.strokeStyle = s.color === col ? '#316ac5' : '#7b7b7b'; c.lineWidth = s.color === col ? 2 : 1; c.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      });
    },
    down(x, y, w) {
      if (!inRect(x, y, PAD)) return false;
      w.s.last = { x: x - PAD.x, y: y - PAD.y };
      stroke(w.s, w.s.last, w.s.last, true);
      return true;
    },
    move(x, y, w) {
      const s = w.s;
      if (!s.last) return;
      const p = { x: clamp(x - PAD.x, 0, PAD.w), y: clamp(y - PAD.y, 0, PAD.h) };
      stroke(s, s.last, p, false);
      s.last = p;
    },
    up(w) { w.s.last = null; },
    click(x, y, w) {
      TOOLS.forEach((tool, i) => { if (inRect(x, y, toolRect(i))) w.s.tool = tool; });
      COLORS.forEach((col, i) => { if (inRect(x, y, colorRect(i))) w.s.color = col; });
    },
  };
  function clearPad(s) { s.p.fillStyle = '#fff'; s.p.fillRect(0, 0, PAD.w, PAD.h); }

  const lixiBtn = (cw, ch) => ({ x: cw / 2 - 40, y: ch - 30, w: 80, h: 22 });
  apps.lixi = {
    title: 'Lì xì', icon: 'lixi', w: 220, h: 200, fixed: true,
    init(w) { w.s.open = 0; w.s.text = ''; },
    draw(c, w, t, cw, ch, m) {
      const s = w.s, o = s.open, cx = cw / 2, x0 = cx - 56, x1 = cx + 56, B = lixiBtn(cw, ch);
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      c.textAlign = 'center'; c.fillStyle = '#6b6b6b'; c.font = font(10);
      c.fillText('Bấm nút để bốc một bao lì xì may mắn', cx, 14);
      const body = () => {
        c.fillStyle = '#d9534f'; rr(c, x0, 66, 112, 70, 6); c.fill();
        c.strokeStyle = '#f6d98a'; c.lineWidth = 1.5; rr(c, x0 + 4, 70, 104, 62, 4); c.stroke();
      };
      const flap = () => { c.fillStyle = '#e6726d'; c.beginPath(); c.moveTo(x0, 66); c.lineTo(x1, 66); c.lineTo(cx, 106 - 70 * o); c.closePath(); c.fill(); };
      const card = () => {
        const y = 80 - 56 * o;
        c.fillStyle = '#fff8ea'; rr(c, cx - 44, y, 88, 54, 5); c.fill();
        c.strokeStyle = '#f6d98a'; c.lineWidth = 1; rr(c, cx - 41, y + 3, 82, 48, 3); c.stroke();
        c.fillStyle = '#c4443f'; c.font = font(11, true); c.textAlign = 'center';
        const ls = lines(c, s.text, 76);
        ls.forEach((l, i) => c.fillText(l, cx, y + 27 + (i - (ls.length - 1) / 2) * 13));
      };
      if (o > 0.57) { flap(); card(); body(); } else { card(); body(); flap(); }
      xpButton(c, B, o > 0.5 ? 'Bốc lại' : 'Bốc lì xì', { def: true, hover: m && inRect(m.x, m.y, B) });
    },
    click(x, y, w) {
      if (!inRect(x, y, lixiBtn(w.cw, w.ch))) return;
      const s = w.s;
      gsap.killTweensOf(s);
      const next = () => { s.text = LIXI[Math.floor(Math.random() * LIXI.length)]; gsap.to(s, { open: 1, duration: 0.7, ease: 'back.out(1.6)' }); };
      if (s.open > 0.5) gsap.to(s, { open: 0, duration: 0.3, onComplete: next }); else next();
    },
  };

  apps.clock = {
    title: 'Thuộc tính Ngày và Giờ', icon: 'clock', w: 300, h: 206, fixed: true,
    draw(c, w, t, cw, ch) {
      const d = new Date(), y = d.getFullYear(), mo = d.getMonth();
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#fff'; c.fillRect(8, 22, 148, 112); c.strokeStyle = '#7f9db9'; c.strokeRect(8.5, 22.5, 147, 111);
      c.textAlign = 'left'; c.fillStyle = '#000'; c.font = font(11, true); c.fillText(`Tháng ${mo + 1} / ${y}`, 8, 12);
      c.textAlign = 'center'; c.font = font(10);
      ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].forEach((h, i) => { c.fillStyle = '#6b6b6b'; c.fillText(h, 8 + i * 21 + 10.5, 30); });
      const first = (new Date(y, mo, 1).getDay() + 6) % 7, dim = new Date(y, mo + 1, 0).getDate();
      for (let day = 1; day <= dim; day++) {
        const idx = first + day - 1, cx = 8 + (idx % 7) * 21 + 10.5, cy = 46 + Math.floor(idx / 7) * 15;
        if (day === d.getDate()) { c.fillStyle = '#316ac5'; rr(c, cx - 9, cy - 7, 18, 14, 2); c.fill(); c.fillStyle = '#fff'; }
        else c.fillStyle = idx % 7 === 6 ? '#c4443f' : '#000';
        c.fillText(day, cx, cy);
      }
      const ox = 226, oy = 74, r = 46; // đồng hồ kim
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ox, oy, r, 0, 7); c.fill();
      c.strokeStyle = '#7f9db9'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = '#333'; c.lineWidth = 1;
      for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, l = i % 5 ? 2 : 5; c.beginPath(); c.moveTo(ox + Math.sin(a) * (r - 3), oy - Math.cos(a) * (r - 3)); c.lineTo(ox + Math.sin(a) * (r - 3 - l), oy - Math.cos(a) * (r - 3 - l)); c.stroke(); }
      const sec = d.getSeconds() + d.getMilliseconds() / 1000, min = d.getMinutes() + sec / 60, hr = (d.getHours() % 12) + min / 60;
      const hand = (frac, len, wd, col) => { const a = frac * Math.PI * 2; c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + Math.sin(a) * len, oy - Math.cos(a) * len); c.stroke(); };
      hand(hr / 12, 24, 3, '#000'); hand(min / 60, 35, 2, '#000'); hand(sec / 60, 38, 1, '#d33');
      c.fillStyle = '#000'; c.font = font(11, true); c.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`, ox, oy + r + 14);
      const days = Math.ceil((new Date(...TET_DATE).setHours(0, 0, 0, 0) - Date.now()) / 864e5);
      c.fillStyle = '#c4443f'; c.font = font(11, true);
      c.fillText(days > 0 ? `Còn ${days} ngày nữa đến Tết Đinh Mùi!` : days === 0 ? 'Hôm nay là mùng 1 Tết!' : 'Chúc mừng năm mới!', cw / 2, 152);
      c.fillStyle = '#6b6b6b'; c.font = font(10); c.fillText(TET_LABEL, cw / 2, 168);
    },
  };

  apps.ie = {
    title: () => 'Duy Anh · Xuân Đinh Mùi - Microsoft Internet Explorer', icon: 'ie', w: 380, h: 240,
    menus: [{ label: 'Tệp', items: [['Đóng', (w) => env.close(w)]] }, { label: 'Trợ giúp', items: [['Giới thiệu', () => env.open('about')]] }],
    init(w) { w.s.load = 0; gsap.to(w.s, { load: 1, duration: 1.4, ease: 'power1.inOut' }); },
    draw(c, w, t, cw, ch, m) {
      const s = w.s, go = { x: cw - 44, y: 26, w: 38, h: 18 }, big = { x: cw / 2 - 70, y: 166 - 16, w: 140, h: 26 };
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      ['◀', '▶', '⟳'].forEach((g, i) => xpButton(c, { x: 4 + i * 26, y: 2, w: 24, h: 20 }, g, { disabled: i < 2 }));
      c.textAlign = 'left'; c.fillStyle = '#6b6b6b'; c.font = font(10); c.fillText('Địa chỉ', 4, 35);
      c.fillStyle = '#fff'; c.fillRect(44, 26, cw - 94, 18); c.strokeStyle = '#7f9db9'; c.strokeRect(44.5, 26.5, cw - 95, 17);
      c.fillStyle = '#000'; c.font = font(11); c.fillText(HOME_URL, 48, 35.5, cw - 104);
      xpButton(c, go, 'Đi', { hover: m && inRect(m.x, m.y, go) });
      const top = 50, bottom = ch - 18;
      c.fillStyle = '#fff'; c.fillRect(0, top, cw, bottom - top);
      c.textAlign = 'center';
      if (s.load < 0.75) { c.fillStyle = '#6b6b6b'; c.font = font(11); c.fillText('Đang tải trang...', cw / 2, 120); }
      else {
        c.fillStyle = '#c4443f'; c.fillRect(0, top, cw, 36);
        c.fillStyle = '#fff'; c.font = font(14, true); c.fillText('Duy Anh · Xuân Đinh Mùi 2027', cw / 2, top + 18);
        c.fillStyle = '#333'; c.font = font(11);
        lines(c, 'Cảm ơn bạn đã ghé thăm. Bấm nút bên dưới để sang trang thật của mình nhé!', cw - 60).forEach((l, i) => c.fillText(l, cw / 2, top + 60 + i * 15));
        xpButton(c, big, 'Mở trang thật ↗', { def: true, hover: m && inRect(m.x, m.y, big) });
      }
      c.fillStyle = '#ece9d8'; c.fillRect(0, bottom, cw, 18);
      c.strokeStyle = '#aca899'; c.beginPath(); c.moveTo(0, bottom + 0.5); c.lineTo(cw, bottom + 0.5); c.stroke();
      c.textAlign = 'left'; c.fillStyle = '#000'; c.font = font(10); c.fillText(s.load < 1 ? 'Đang mở trang...' : 'Hoàn tất', 6, bottom + 9);
      c.fillStyle = '#fff'; c.fillRect(cw - 110, bottom + 4, 100, 10); c.strokeStyle = '#686868'; c.strokeRect(cw - 109.5, bottom + 4.5, 99, 9);
      c.fillStyle = '#37c837'; for (let i = 0, n = Math.round(s.load * 11); i < n; i++) c.fillRect(cw - 107 + i * 9, bottom + 6, 7, 6);
    },
    click(x, y, w) {
      const cw = w.cw;
      if (inRect(x, y, { x: cw - 44, y: 26, w: 38, h: 18 }) || (w.s.load >= 0.75 && inRect(x, y, { x: cw / 2 - 70, y: 150, w: 140, h: 26 }))) window.open(HOME_URL, '_blank', 'noopener');
    },
  };

    // Media Player: hộp nhạc xuân phát bằng WebAudio, thanh tần số nhảy theo nhạc
  const play = (cw) => ({
    play: { x: cw / 2 - 34, y: 196, w: 28, h: 28 },
    stop: { x: cw / 2 + 2, y: 200, w: 20, h: 20 },
    mute: { x: cw - 34, y: 200, w: 20, h: 20 },
  });
  const glossy = (c, r, label, on) => {
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, on ? '#9bc2ff' : '#6fa8ff'); g.addColorStop(1, '#1a4fc8');
    c.fillStyle = g; c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#cfe0ff'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#fff'; c.font = font(r.w > 24 ? 13 : 10, true); c.textAlign = 'center';
    c.fillText(label, r.x + r.w / 2 + (label === '▶' ? 1 : 0), r.y + r.h / 2 + 1);
  };
  apps.player = {
    title: 'Nhạc Xuân - Media Player', icon: 'player', w: 330, h: 255, fixed: true,
    draw(c, w, t, cw, ch, m) {
      const a = env.audio, playing = a.state.playing, B = play(cw);
      c.fillStyle = '#0b1530'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#16264f'; c.fillRect(0, 0, cw, 22);
      c.textAlign = 'left'; c.fillStyle = '#9fb4e8'; c.font = font(10); c.fillText(playing ? 'Đang phát' : 'Đã dừng', 8, 11);
      const vx = 10, vy = 28, vw = cw - 20, vh = 110, n = 24, bars = a.bars(n);
      c.fillStyle = '#000'; c.fillRect(vx, vy, vw, vh);
      bars.forEach((v, i) => {
        const bw = vw / n, h = Math.max(3, (playing ? v : 0.05 + 0.03 * Math.sin(t * 2 + i * 0.5)) * vh);
        const g = c.createLinearGradient(0, vy + vh - h, 0, vy + vh);
        g.addColorStop(0, '#ffd36b'); g.addColorStop(1, '#ff6a8a');
        c.fillStyle = g; rr(c, vx + i * bw + 1, vy + vh - h, bw - 2, h, 2); c.fill();
      });
      c.fillStyle = '#fff'; c.font = font(12, true); c.fillText('Xuân về (hộp nhạc)', 10, 154);
      c.fillStyle = '#9fb4e8'; c.font = font(10); c.fillText('Nhạc tạo trực tiếp trong trình duyệt · ngũ cung · lặp lại', 10, 169);
      c.fillStyle = '#1d2c58'; rr(c, 10, 180, cw - 20, 6, 3); c.fill();
      c.fillStyle = '#ffd36b'; rr(c, 10, 180, Math.max(6, (cw - 20) * a.progress()), 6, 3); c.fill();
      glossy(c, B.play, playing ? '❚❚' : '▶', m && inRect(m.x, m.y, B.play));
      glossy(c, B.stop, '■', m && inRect(m.x, m.y, B.stop));
      glossy(c, B.mute, a.state.muted ? '✕' : '♪', m && inRect(m.x, m.y, B.mute));
    },
    click(x, y, w) {
      const a = env.audio, B = play(w.cw);
      if (inRect(x, y, B.play)) { a.toggle(); if (a.state.playing) env.system.balloon('Đang phát', 'Xuân về (hộp nhạc) - chú dê đang nhảy theo đó!'); }
      else if (inRect(x, y, B.stop)) a.stop();
      else if (inRect(x, y, B.mute)) a.setMuted(!a.state.muted);
    },
  };

  // Dê Mùi Chat: trò chuyện kiểu MSN bằng các gợi ý trả lời
  function say(w, text, chips = CHIPS) {
    const s = w.s;
    s.typing = true; s.chips = [];
    gsap.delayedCall(0.9, () => {
      s.typing = false; s.msgs.push({ from: 'bot', text }); s.chips = chips;
      env.audio.ding(); env.hooks.react?.('wave');
    });
  }
  function reply(w, label) {
    const s = w.s;
    if (s.typing) return;
    s.msgs.push({ from: 'me', text: label });
    if (label === 'Chúc Tết mình đi') say(w, WISHES[Math.floor(Math.random() * WISHES.length)]);
    else if (label === 'Kể chuyện về Tết') say(w, FACTS[s.fact++ % FACTS.length]);
    else if (label === 'Lì xì cho mình nhé') {
      say(w, `🧧 Lì xì lời chúc: "${LIXI[Math.floor(Math.random() * LIXI.length)]}"`);
      gsap.delayedCall(0.9, () => { env.confetti(w.x + w.w / 2, w.y + 90, 40); env.hooks.react?.('happy'); });
    } else if (label === 'Tạm biệt') say(w, 'Hẹn gặp lại bạn năm sau nhé! 👋', ['Chào lại từ đầu']);
    else say(w, 'Mình vẫn ở đây nè. Bạn muốn nghe gì nào?');
  }
  apps.chat = {
    title: 'Dê Mùi - Trò chuyện', icon: 'chat', w: 300, h: 252, fixed: true,
    init(w) {
      Object.assign(w.s, { msgs: [], typing: false, chips: [], fact: 0, chipRects: [] });
      say(w, 'Chào bạn! Mình là Dê Mùi, linh vật Tết 2027 của Duy Anh. Bạn muốn nghe gì nào?');
    },
    draw(c, w, t, cw, ch, m) {
      const s = w.s;
      c.fillStyle = '#ece9d8'; c.fillRect(0, 0, cw, ch);
      drawIcon(c, 'user', 6, 4, 22);
      c.textAlign = 'left'; c.fillStyle = '#000'; c.font = font(11, true); c.fillText('Dê Mùi', 34, 11);
      c.fillStyle = '#2c7a2c'; c.font = font(10); c.fillText('(Trực tuyến)', 34, 23);
      // xếp các gợi ý trả lời từ dưới lên
      c.font = font(10);
      const place = []; let cx = 6, row = 0;
      s.chips.forEach((label) => {
        const tw = c.measureText(label).width + 16;
        if (cx + tw > cw - 6) { cx = 6; row++; }
        place.push({ label, row, x: cx, w: tw }); cx += tw + 4;
      });
      const rows = s.chips.length ? row + 1 : 0, top = ch - rows * 24 - 4;
      s.chipRects = place.map((p) => ({ label: p.label, r: { x: p.x, y: top + p.row * 24, w: p.w, h: 20 } }));
      const area = { x: 6, y: 32, w: cw - 12, h: top - 38 };
      c.fillStyle = '#fff'; c.fillRect(area.x, area.y, area.w, area.h);
      c.strokeStyle = '#7f9db9'; c.strokeRect(area.x + 0.5, area.y + 0.5, area.w - 1, area.h - 1);
      c.save(); c.beginPath(); c.rect(area.x, area.y, area.w, area.h); c.clip();
      const items = [...s.msgs]; if (s.typing) items.push({ from: 'bot', typing: true });
      let y = area.y + area.h - 6;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        let ls = [], bw = 36, bh = 18;
        if (!it.typing) { c.font = font(11); ls = lines(c, it.text, 170); bw = Math.max(...ls.map((l) => c.measureText(l).width)) + 16; bh = ls.length * 14 + 10; }
        y -= bh;
        if (y + bh < area.y) break;
        const x = it.from === 'bot' ? area.x + 6 : area.x + area.w - 6 - bw;
        c.fillStyle = it.from === 'bot' ? '#f1ecd6' : '#cfe2ff'; rr(c, x, y, bw, bh, 6); c.fill();
        c.strokeStyle = it.from === 'bot' ? '#d8cfa8' : '#9fbfee'; c.lineWidth = 1; rr(c, x + 0.5, y + 0.5, bw - 1, bh - 1, 6); c.stroke();
        if (it.typing) { c.fillStyle = '#777'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + 11 + k * 7, y + 9 + Math.sin(t * 8 + k) * 2, 1.8, 0, 7); c.fill(); } }
        else { c.fillStyle = '#000'; c.font = font(11); ls.forEach((l, k) => c.fillText(l, x + 8, y + 11 + k * 14)); }
        y -= 6;
      }
      c.restore();
      s.chipRects.forEach(({ label, r }) => xpButton(c, r, label, { hover: m && inRect(m.x, m.y, r) }));
    },
    click(x, y, w) {
      const hit = w.s.chipRects.find(({ r }) => inRect(x, y, r));
      if (hit) reply(w, hit.label);
    },
  };

  return apps;
}