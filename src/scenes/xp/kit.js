/** Màn hình logic 384×288, canvas thật gấp S lần cho nét */
export const W = 384, H = 288, S = 3; // hạ S xuống 2 nếu máy yếu bị giật
export const UI = "Tahoma, 'Be Vietnam Pro', sans-serif";
export const font = (px, bold = false) => `${bold ? 'bold ' : ''}${px}px ${UI}`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Đường bo góc; r có thể là mảng [tl, tr, br, bl] */
export function rr(c, x, y, w, h, r = 3) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

/** Tách chữ thành các dòng vừa chiều rộng */
export function lines(c, text, maxW) {
  const out = [];
  text.split('\n').forEach((para) => {
    if (!para) return out.push('');
    let line = '';
    para.split(' ').forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (line && c.measureText(test).width > maxW) { out.push(line); line = word; } else line = test;
    });
    out.push(line);
  });
  return out;
}

/** Nút bấm chuẩn Windows XP */
export function xpButton(c, r, label, { hover = false, down = false, def = false, disabled = false } = {}) {
  const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, down ? '#cfc9b6' : '#e3dfce');
  c.fillStyle = g;
  rr(c, r.x, r.y, r.w, r.h, 3); c.fill();
  c.lineWidth = 1;
  c.strokeStyle = disabled ? '#c9c7ba' : '#003c74';
  rr(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3); c.stroke();
  if (!disabled && (def || hover)) {
    c.strokeStyle = hover ? '#f8b330' : '#7aa3f0';
    c.lineWidth = 2;
    rr(c, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 2); c.stroke();
  }
  c.fillStyle = disabled ? '#aca899' : '#000';
  c.font = font(11);
  c.textAlign = 'center';
  c.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + (down ? 1.5 : 0.5), r.w - 6);
}

/** Ô nổi / lõm kiểu cổ điển (Dò mìn, khung) */
export function bevel(c, x, y, w, h, raised = true) {
  c.fillStyle = '#c0c0c0';
  c.fillRect(x, y, w, h);
  const [a, b] = raised ? ['#fff', '#808080'] : ['#808080', '#fff'];
  c.fillStyle = a; c.fillRect(x, y, w, 2); c.fillRect(x, y, 2, h);
  c.fillStyle = b; c.fillRect(x, y + h - 2, w, 2); c.fillRect(x + w - 2, y, 2, h);
}