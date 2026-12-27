import { rr } from './kit.js';

const BASE = import.meta.env?.BASE_URL ?? '/';
const cache = {};
/** Tên file icon: computer docs folder trash trash-full ie txt notepad paint mine lixi clock drive msg flag power user */
function image(name) {
  if (!(name in cache)) {
    cache[name] = null;
    const img = new Image();
    img.onload = () => (cache[name] = img);
    img.src = `${BASE}icons/${name}.png`;
  }
  return cache[name];
}
const lg = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const poly = (c, fill, pts) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };

/** Icon vẽ bằng code trong ô 32×32, dùng khi chưa có ảnh PNG */
const DRAW = {
  folder(c) {
    c.fillStyle = '#d9a52a'; rr(c, 2, 6, 12, 6, 2); c.fill();
    c.fillStyle = lg(c, 9, 28, '#ffe58a', '#e0a82a'); rr(c, 2, 9, 28, 19, 2.5); c.fill();
    c.strokeStyle = '#a97a14'; c.lineWidth = 1; rr(c, 2.5, 9.5, 27, 18, 2.5); c.stroke();
  },
  docs(c) {
    c.fillStyle = '#fff'; c.strokeStyle = '#8a8a8a'; c.lineWidth = 1; rr(c, 8, 3, 16, 16, 1); c.fill(); c.stroke();
    c.strokeStyle = '#8fb0e8';
    [7, 10, 13].forEach((y) => { c.beginPath(); c.moveTo(10, y); c.lineTo(22, y); c.stroke(); });
    DRAW.folder(c);
  },
  computer(c) {
    c.fillStyle = lg(c, 3, 22, '#f4f1e6', '#c9c5b5'); rr(c, 3, 3, 26, 19, 2.5); c.fill();
    c.strokeStyle = '#7d796a'; c.lineWidth = 1; rr(c, 3.5, 3.5, 25, 18, 2.5); c.stroke();
    c.fillStyle = lg(c, 6, 19, '#5aa0ff', '#1d4fc8'); rr(c, 6, 6, 20, 13, 1.5); c.fill();
    poly(c, 'rgba(255,255,255,0.35)', [[6, 6], [20, 6], [6, 16]]);
    c.fillStyle = '#c9c5b5'; c.fillRect(13, 22, 6, 3);
    c.fillStyle = lg(c, 25, 29, '#e8e4d4', '#b0ac9c'); rr(c, 8, 25, 16, 4, 2); c.fill();
  },
  trash(c) {
    poly(c, lg(c, 9, 29, '#f7f7f7', '#9aa3ab'), [[7, 9], [25, 9], [23, 28], [9, 28]]);
    c.strokeStyle = '#6b747c'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(7, 9); c.lineTo(9, 28); c.lineTo(23, 28); c.lineTo(25, 9); c.stroke();
    c.strokeStyle = '#8a939b';
    [12, 16, 20].forEach((x) => { c.beginPath(); c.moveTo(x, 12); c.lineTo(x, 25); c.stroke(); });
    c.fillStyle = '#dfe4e8'; rr(c, 5, 5, 22, 4, 2); c.fill();
    c.strokeStyle = '#6b747c'; rr(c, 5.5, 5.5, 21, 3, 2); c.stroke();
    c.fillStyle = '#b8c0c7'; rr(c, 13, 2.5, 6, 3, 1); c.fill();
  },
  'trash-full'(c) {
    DRAW.trash(c);
    poly(c, '#fff', [[9, 6], [15, 0.5], [21, 4], [14, 8]]);
    poly(c, '#e8eefc', [[15, 6], [22, 2], [26, 7], [20, 9]]);
  },
  ie(c) {
    c.strokeStyle = '#f2c230'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(16, 16, 15, 6, -0.5, 0, Math.PI * 2); c.stroke();
    c.fillStyle = lg(c, 5, 27, '#6fb4ff', '#1a58c8'); c.beginPath(); c.arc(16, 16, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('e', 16, 17);
    c.strokeStyle = '#f2c230'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(16, 16, 15, 6, -0.5, 0.2, 2.9); c.stroke();
  },
  notepad(c) {
    c.fillStyle = '#fff'; c.strokeStyle = '#6b6b6b'; c.lineWidth = 1; rr(c, 5, 5, 22, 24, 2); c.fill(); c.stroke();
    c.fillStyle = '#3a6fd8'; rr(c, 5, 5, 22, 6, 2); c.fill();
    c.strokeStyle = '#9aa7c4'; [15, 19, 23].forEach((y) => { c.beginPath(); c.moveTo(9, y); c.lineTo(23, y); c.stroke(); });
    c.fillStyle = '#444'; [9, 14, 19, 24].forEach((x) => c.fillRect(x, 3, 2, 5));
  },
  txt(c) {
    poly(c, '#fff', [[7, 3], [20, 3], [26, 9], [26, 29], [7, 29]]);
    c.strokeStyle = '#7a7a7a'; c.lineWidth = 1;
    c.beginPath(); [[7, 3], [20, 3], [26, 9], [26, 29], [7, 29]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.stroke();
    poly(c, '#d6d6d6', [[20, 3], [20, 9], [26, 9]]);
    c.strokeStyle = '#7a8fb8'; [14, 18, 22, 26].forEach((y) => { c.beginPath(); c.moveTo(10, y); c.lineTo(23, y); c.stroke(); });
  },
  paint(c) {
    c.fillStyle = '#e8d8b0'; c.strokeStyle = '#a08850'; c.lineWidth = 1;
    c.beginPath(); c.ellipse(15, 18, 13, 10, -0.2, 0, Math.PI * 2); c.fill(); c.stroke();
    [[9, 15, '#e53935'], [14, 11, '#fbc02d'], [20, 12, '#43a047'], [24, 17, '#1e88e5'], [13, 22, '#8e24aa']].forEach(([x, y, col]) => {
      c.fillStyle = col; c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill();
    });
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(17, 25); c.lineTo(28, 4); c.stroke();
    c.fillStyle = '#e53935'; c.beginPath(); c.arc(28, 4, 2.4, 0, Math.PI * 2); c.fill();
  },
  mine(c) {
    c.fillStyle = '#c0c0c0'; rr(c, 2, 2, 28, 28, 2); c.fill();
    c.strokeStyle = '#808080'; c.lineWidth = 1; rr(c, 2.5, 2.5, 27, 27, 2); c.stroke();
    c.strokeStyle = '#000'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(16 - Math.cos(a) * 10, 16 - Math.sin(a) * 10); c.lineTo(16 + Math.cos(a) * 10, 16 + Math.sin(a) * 10); c.stroke(); }
    c.fillStyle = '#000'; c.beginPath(); c.arc(16, 16, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.fillRect(13, 13, 3, 3);
  },
  lixi(c) {
    c.fillStyle = '#d9534f'; rr(c, 5, 5, 22, 24, 2); c.fill();
    poly(c, '#e6726d', [[5, 5], [27, 5], [16, 17]]);
    c.strokeStyle = '#f6d98a'; c.lineWidth = 1; rr(c, 7.5, 7.5, 17, 19, 1); c.stroke();
    c.fillStyle = '#f6d98a'; c.beginPath(); c.arc(16, 17, 4, 0, Math.PI * 2); c.fill();
  },
  clock(c) {
    c.fillStyle = lg(c, 3, 29, '#fff', '#dfe6f5'); c.beginPath(); c.arc(16, 16, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2a58d6'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = '#000'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(16, 16); c.lineTo(16, 8); c.moveTo(16, 16); c.lineTo(22, 19); c.stroke();
  },
  drive(c) {
    c.fillStyle = lg(c, 10, 24, '#e8e8e8', '#9a9a9a'); rr(c, 3, 10, 26, 14, 3); c.fill();
    c.strokeStyle = '#6a6a6a'; c.lineWidth = 1; rr(c, 3.5, 10.5, 25, 13, 3); c.stroke();
    c.fillStyle = '#4c4'; c.fillRect(23, 18, 3, 2);
    c.strokeStyle = '#777'; c.beginPath(); c.moveTo(6, 17); c.lineTo(18, 17); c.stroke();
  },
  msg(c) {
    c.fillStyle = lg(c, 3, 29, '#6fb4ff', '#1a58c8'); c.beginPath(); c.arc(16, 16, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('i', 16, 17);
  },
  flag(c) {
    poly(c, '#e8452c', [[3, 6], [14, 4], [14, 15], [3, 16]]);
    poly(c, '#6bbf3d', [[16, 4], [28, 2], [28, 14], [16, 15]]);
    poly(c, '#2b78d4', [[3, 18], [14, 17], [14, 28], [3, 30]]);
    poly(c, '#f9c01f', [[16, 17], [28, 16], [28, 27], [16, 29]]);
  },
  power(c) {
    c.fillStyle = lg(c, 3, 29, '#f08060', '#c83a1c'); rr(c, 3, 3, 26, 26, 5); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.arc(16, 17, 7, -0.305 * Math.PI, 1.305 * Math.PI); c.stroke();
    c.beginPath(); c.moveTo(16, 9); c.lineTo(16, 16); c.stroke();
  },
  user(c) {
    c.fillStyle = lg(c, 1, 31, '#f5e6c0', '#e0c48a'); rr(c, 1, 1, 30, 30, 4); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; rr(c, 1.5, 1.5, 29, 29, 4); c.stroke();
    c.fillStyle = '#ffcf33';
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; c.beginPath(); c.arc(16 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, 5.5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e08a1c'; c.beginPath(); c.arc(16, 16, 3.5, 0, Math.PI * 2); c.fill();
  },
    player(c) {
    c.fillStyle = lg(c, 3, 29, '#4a4a58', '#14141c'); c.beginPath(); c.arc(16, 16, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f58a2b'; c.lineWidth = 2.5; c.stroke();
    poly(c, '#fff', [[12, 9], [23, 16], [12, 23]]);
  },
  chat(c) {
    c.fillStyle = lg(c, 4, 20, '#8fd36a', '#3f9a2a'); rr(c, 3, 4, 20, 15, 5); c.fill();
    poly(c, '#3f9a2a', [[8, 18], [8, 25], [14, 18]]);
    c.fillStyle = lg(c, 12, 28, '#7fb4ff', '#2a58d6'); rr(c, 12, 12, 17, 13, 4); c.fill();
    poly(c, '#2a58d6', [[24, 24], [26, 30], [20, 24]]);
    c.fillStyle = '#fff';
    [[9, 11], [13, 11], [17, 11]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 1.3, 0, Math.PI * 2); c.fill(); });
  },
    mascot(c) {
    c.fillStyle = '#f6e6b8';
    poly(c, '#f6e6b8', [[9, 11], [12, 2], [15, 11]]);
    poly(c, '#f6e6b8', [[17, 11], [20, 2], [23, 11]]);
    c.fillStyle = '#d9534f'; rr(c, 7, 22, 18, 9, 4); c.fill();
    c.fillStyle = lg(c, 8, 28, '#e4f87a', '#b5dc34'); c.beginPath(); c.ellipse(16, 17, 12, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#cdf24a'; c.beginPath(); c.ellipse(3.5, 16, 4, 2, 0.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(28.5, 16, 4, 2, -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d2410';
    [11.5, 20.5].forEach((x) => { c.beginPath(); c.ellipse(x, 16, 1.9, 2.6, 0, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = '#fff'; [11, 20].forEach((x) => c.fillRect(x, 14.5, 1, 1));
    c.fillStyle = 'rgba(255,110,140,0.55)';
    [7, 25].forEach((x) => { c.beginPath(); c.ellipse(x, 20, 2.4, 1.5, 0, 0, Math.PI * 2); c.fill(); });
  },
};

/** Vẽ icon: ưu tiên ảnh PNG trong public/icons, không có thì dùng bản vẽ code */
export function drawIcon(c, name, x, y, size = 32) {
  const img = image(name);
  if (img) { c.drawImage(img, x, y, size, size); return; }
  c.save();
  c.translate(x, y);
  c.scale(size / 32, size / 32);
  (DRAW[name] ?? DRAW.txt)(c);
  c.restore();
}