import gsap from 'gsap';
import { W, H, font, rr, lines } from './kit.js';
import { drawIcon } from './icons.js';

const IDLE = 30;      // giây không thao tác thì bật bảo vệ màn hình
const TB_Y = H - 22;
const UIB = "Tahoma, 'Be Vietnam Pro', sans-serif";

/** Trạng thái máy: tắt → khởi động → welcome → bật; bảo vệ màn hình; bóng thông báo */
export function createSystem({ audio }) {
  const sys = { mode: 'off', boot: 0, welcome: 0, fade: 1, ss: 0 };
    let last = 0, now = 0, prev = 0, tl = null, level = 0, note = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const myst = [0, 1].map(() => Array.from({ length: 4 }, () => ({
    x: rnd(0, W), y: rnd(0, H), vx: rnd(22, 45), vy: rnd(18, 36),
  })));

  /** Mọi thao tác đều reset bộ đếm rảnh */
  function poke() { last = now; }
  // Bắt thao tác ở bất kỳ đâu trên trang, không chỉ trên màn hình máy tính
  ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((type) =>
    addEventListener(type, poke, { capture: true, passive: true }));

  /** Vị trí nảy qua lại trong [0, max], tính thẳng theo thời gian nên luôn mượt */
  const bounce = (v, max) => { const p = v % (2 * max); return p > max ? 2 * max - p : p; };

  function balloon(title, text) { note = { title, text, t0: now }; }

  function boot() {
    if (tl) return;
    Object.assign(sys, { mode: 'boot', boot: 0, welcome: 0, fade: 1 });
    tl = gsap.timeline({ onComplete: () => { sys.mode = 'on'; tl = null; last = now; } })
      .to(sys, { boot: 1, duration: 2.8, ease: 'none' })
      .call(() => (sys.mode = 'welcome'))
      .to(sys, { welcome: 1, duration: 1.8, ease: 'none' })
      .call(() => audio.boot())
      .to(sys, { fade: 0, duration: 0.5 })
      .call(() => balloon('Chào mừng đến Tết OS!', 'Hãy trả lời câu hỏi trong cửa sổ "Chào Xuân" để nhận lá thư Tết nhé.'));
  }

  function drawBoot(c, t) {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    drawIcon(c, 'flag', W / 2 - 84, H / 2 - 56, 38);
    c.textAlign = 'left'; c.fillStyle = '#fff';
    c.font = `italic bold 30px ${UIB}`;
    const tw = c.measureText('Tết ').width;
    c.fillText('Tết', W / 2 - 38, H / 2 - 38);
    c.fillStyle = '#f58a2b'; c.font = `italic bold 16px ${UIB}`;
    c.fillText('OS', W / 2 - 38 + tw, H / 2 - 48);
    c.fillStyle = '#fff'; c.font = font(11);
    c.fillText('Xuân Đinh Mùi 2027', W / 2 - 38, H / 2 - 14);
    const x = W / 2 - 62, y = H / 2 + 36;
    c.strokeStyle = '#aaa'; c.lineWidth = 1.5; rr(c, x, y, 124, 12, 4); c.stroke();
    c.save(); rr(c, x + 2, y + 2, 120, 8, 2); c.clip();
    for (let k = 0; k < 3; k++) {
      const bx = x + ((t * 70) % 160) - 36 + k * 12;
      const g = c.createLinearGradient(0, y + 2, 0, y + 10); g.addColorStop(0, '#8fb2ff'); g.addColorStop(1, '#2a58d6');
      c.fillStyle = g; c.fillRect(bx, y + 2, 9, 8);
    }
    c.restore();
    c.fillStyle = '#bbb'; c.font = font(10); c.textAlign = 'left'; c.fillText('Duy Anh © 2027', 12, H - 12);
    c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = `italic bold 13px ${UIB}`; c.fillText('Tết OS', W - 12, H - 12);
  }

  function drawWelcome(c) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#00309c'); g.addColorStop(0.13, '#5a7edc'); g.addColorStop(0.87, '#3a62c9'); g.addColorStop(1, '#00309c');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#f5a83a'; c.fillRect(0, 36, W, 2); c.fillRect(0, H - 38, W, 2);
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `italic bold 40px ${UIB}`;
    const tw = c.measureText('Tết ').width;
    c.fillText('Tết', 30, 118);
    c.fillStyle = '#f58a2b'; c.font = `italic bold 20px ${UIB}`; c.fillText('OS', 30 + tw, 104);
    c.fillStyle = '#fff'; c.font = font(12); c.fillText('Bấm vào tên của bạn', 30, 150);
    const lg = c.createLinearGradient(0, 60, 0, H - 60);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.6)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = lg; c.fillRect(W / 2, 60, 1, H - 120);
        const rx = W / 2 + 12, bw = W - rx - 10;
    if (sys.welcome > 0.3) { c.fillStyle = 'rgba(20,50,150,0.5)'; rr(c, rx, 100, bw, 54, 6); c.fill(); }
    drawIcon(c, 'user', rx + 8, 108, 38);
    c.fillStyle = '#fff'; c.font = font(12, true); c.fillText('Khách mời Tết 2027', rx + 54, 122, bw - 60);
    c.font = font(10); c.fillText(sys.welcome > 0.5 ? 'Đang tải cài đặt...' : 'Bấm để đăng nhập', rx + 54, 140, bw - 60);
    drawIcon(c, 'power', 12, H - 32, 20);
    c.font = font(11); c.fillText('Tắt máy', 38, H - 22);
  }

    function drawSaver(c, t) {
    c.save();
    c.globalAlpha = sys.ss; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.lineWidth = 1.2; c.lineJoin = 'round';
    myst.forEach((pts, k) => {
      c.strokeStyle = k ? '#ff9ab8' : '#ffd36b';
      for (let i = 8; i >= 0; i--) { // 9 vệt, mỗi vệt trễ 0,12 giây
        const time = t - i * 0.12;
        c.globalAlpha = sys.ss * (1 - i / 9) * 0.8;
        c.beginPath();
        pts.forEach((p, j) => c[j ? 'lineTo' : 'moveTo'](bounce(p.x + p.vx * time + 2 * W, W), bounce(p.y + p.vy * time + 2 * H, H)));
        c.closePath(); c.stroke();
      }
    });
    c.globalAlpha = sys.ss; c.fillStyle = '#ffe9b0'; c.font = font(16, true); c.textAlign = 'center';
    c.fillText('Chúc Mừng Năm Mới 2027', W / 2, H / 2);
    c.restore();
  }

  /** Bóng thông báo kiểu XP ở góc phải */
  function drawNote(c) {
    if (!note || sys.mode !== 'on') return;
    const age = now - note.t0;
    if (age > 7) { note = null; return; }
    c.save();
    c.globalAlpha = Math.min(1, age * 4, (7 - age) * 3);
    c.font = font(10);
    const ls = lines(c, note.text, 168), w = 190, h = 26 + ls.length * 12, x = W - w - 8, y = TB_Y - h - 12;
    c.fillStyle = '#ffffe1'; c.strokeStyle = '#000'; c.lineWidth = 1;
    rr(c, x, y, w, h, 6); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(W - 40, y + h); c.lineTo(W - 32, y + h + 9); c.lineTo(W - 26, y + h); c.closePath(); c.fill(); c.stroke();
    c.fillRect(W - 39, y + h - 1, 12, 2);
    drawIcon(c, 'msg', x + 6, y + 5, 14);
    c.textAlign = 'left'; c.fillStyle = '#000'; c.font = font(11, true); c.fillText(note.title, x + 24, y + 12);
    c.font = font(10); ls.forEach((l, i) => c.fillText(l, x + 8, y + 28 + i * 12));
    c.restore();
  }

  return {
    boot, balloon,
    skip() { if (tl) tl.progress(1); },
    /** Máy chưa sẵn sàng hoặc đang bảo vệ màn hình: bỏ qua thao tác */
    block: () => sys.mode !== 'on' || sys.ss > 0.05,
    /** Mọi thao tác đều gọi để reset bộ đếm rảnh và đánh thức màn hình */
    poke,
    /** Độ sáng màn hình 0..1 để điều khiển đèn hắt */
    glow: () => (sys.mode === 'off' ? 0.05 : sys.mode === 'boot' ? 0.5 : sys.mode === 'welcome' ? 0.8 : 1 - 0.5 * sys.ss),
    draw(c, t) {
      const dt = Math.min(0.05, Math.max(0, t - prev));
      prev = now = t;
      // Một giá trị duy nhất chạy về đích, nên không thể có hai hiệu ứng đá nhau
      const idle = sys.mode === 'on' && t - last > IDLE;
      level = Math.min(1, Math.max(0, level + (idle ? dt / 1.5 : -dt / 0.35)));
      sys.ss = level * level * (3 - 2 * level); // mờ vào, mờ ra êm      if (sys.mode === 'off') { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; }
      if (sys.mode !== 'on') { c.save(); c.globalAlpha = sys.fade; (sys.mode === 'boot' ? drawBoot(c, t) : drawWelcome(c)); c.restore(); }
      if (sys.ss > 0.01) drawSaver(c, t);
            drawNote(c);
    },
  };
}