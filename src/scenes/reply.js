import { layout } from './handwriting.js';

export const SENDER = 'Duy Anh';   // tên người nhận thư hồi âm
const ENDPOINT = '';               // có máy chủ nhận thư thì điền URL vào đây (nhận POST JSON)
let draft = '';
let signature = []; // chữ ký, theo toạ độ trên tờ giấy

const PEN = '<svg viewBox="0 0 120 120" width="120" height="120"><g transform="translate(0 120) rotate(-45)"><path d="M0 0L22 -7V7Z" fill="#d6ad5c"/><path d="M3 0H18" stroke="#3a2a10" stroke-width="1"/><rect x="22" y="-8" width="16" height="16" fill="#2a0b10"/><rect x="38" y="-10" width="104" height="20" rx="9" fill="#4a121a"/><rect x="38" y="-10" width="5" height="20" fill="#d6ad5c"/><rect x="48" y="-7" width="86" height="4" rx="2" fill="#ffffff40"/></g></svg>';

const CSS = `.rp{position:fixed;left:0;right:0;top:0;z-index:60;display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px 0;box-sizing:border-box;background:#0e0906f2;animation:rpin .6s both}
@keyframes rpin{from{opacity:0}} @keyframes rpup{from{transform:translateY(60vh) rotate(-5deg)}}
.rp-view{flex:1;min-height:0;width:min(92vw,520px);overflow:hidden}
.rp-sheet{position:relative;transition:transform .5s ease;animation:rpup .9s cubic-bezier(.2,.8,.2,1) both}
.rp-sheet canvas{display:block;width:100%;box-shadow:0 24px 60px #000}
.rp-pen{position:absolute;left:0;top:0;will-change:transform;width:120px;height:120px;margin-top:-120px;pointer-events:none;filter:drop-shadow(8px 10px 5px #0006)}
.rp textarea{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;font-size:16px;resize:none;border:0;padding:0}
.rp-acts{display:flex;gap:30px}
.rp-pad{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#0e0906ee;animation:rpin .35s both}
.rp-pad canvas{width:min(92vw,560px);aspect-ratio:2/1;background:#efe3c6;border-radius:4px;touch-action:none;cursor:crosshair;box-shadow:0 20px 50px #000}`;

export function openReply(onClose) {
  if (document.querySelector('.rp')) return;
  const el = (tag, cls, parent, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const style = el('style', '', document.head, CSS);
  const root = el('div', 'rp', document.body), view = el('div', 'rp-view', root), sheet = el('div', 'rp-sheet', view);
  const canvas = el('canvas', '', sheet); canvas.width = 1024; canvas.height = 1352;
  const pen = el('div', 'rp-pen', sheet); pen.innerHTML = PEN;
  const input = el('textarea', '', sheet); input.value = draft; input.setAttribute('aria-label', `Thư gửi ${SENDER}`);
  const acts = el('div', 'rp-acts', root);
  const c = canvas.getContext('2d');

  let u = 3.7; // cỡ chữ hiện tại, tự nhỏ dần khi thư dài
  const lineHeight = () => (84 * u) / 3.7;
  const compose = (text, size) => {
    const lh = (84 * size) / 3.7;
    return layout(text, { u: size, lineHeight: lh, lines: Math.floor(790 / lh) + 1 });
  };
  // cỡ lớn nhất mà cả thư vẫn nằm gọn một trang (null = hết chỗ thật sự)
  const fitSize = (text) => {
    for (let size = 3.7; size >= 1.8; size -= 0.2) if (compose(text, size).length === 1) return size;
    return null;
  };
  const paper = () => {
    c.fillStyle = '#efe3c6'; c.fillRect(0, 0, 1024, 1352);
    c.strokeStyle = '#8a5a3a55'; c.lineWidth = 2; c.strokeRect(54, 54, 916, 1244);
    for (let y = 250 + 12 * (u / 3.7); y < 1200; y += lineHeight()) { c.beginPath(); c.moveTo(100, y); c.lineTo(924, y); c.strokeStyle = '#8a5a3a22'; c.stroke(); }
    c.fillStyle = '#6a3f2a'; c.font = "italic 500 40px Georgia, serif"; c.fillText(`Gửi ${SENDER},`, 112, 150);
    if (signature.length) { c.font = 'italic 400 28px Georgia, serif'; c.fillText('Ký tên', 640, 1096); }
  };
  const segment = (a, b) => {
    c.strokeStyle = '#2b1a10'; c.lineCap = 'round'; c.lineWidth = 3.2 * Math.sqrt(u / 3.7);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  };
  const key = (s) => s.map((p) => p.map(Math.round)).join();
  const inked = new Map(); // khoá -> nét đã viết xong
  let queue = [], cur = null, tip = [112, 250], lift = 0, rate = 1, accepted = draft;
  const ease = (k) => k * k * (3 - 2 * k);
  const measure = (pts) => pts.reduce((l, p, i) => (l.push(i ? l[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), l), []);
  // vẽ đúng đoạn từ độ dài d0 đến d1 của một nét, trả về vị trí ngòi
  function trace(pts, lens, d0, d1) {
    let end = pts[0];
    for (let i = 1; i < pts.length && lens[i - 1] <= d1; i++) {
      const span = lens[i] - lens[i - 1] || 1;
      const at = (d) => { const k = Math.min(1, Math.max(0, (d - lens[i - 1]) / span)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
      end = at(d1);
      if (lens[i] >= d0) segment(at(d0), end);
    }
    return end;
  }

  // chỉ vẽ lại cả trang khi có nét cũ bị đổi chỗ (xoá, xuống dòng); gõ thêm thì không đụng tới
  function refresh() {
    const size = fitSize(input.value);
    if (size === null) { input.value = accepted; return; }
    let resized = false;
    if (size !== u) { // đổi cỡ: phần đã viết hiện ngay ở cỡ mới, chỉ chữ mới được bút viết
      u = size; resized = true; cur = null; inked.clear();
      [...compose(accepted, u)[0], ...signature].forEach((s) => inked.set(key(s), s));
    }
    const pages = compose(input.value, u);
    accepted = draft = input.value;
    const next = new Map([...pages[0], ...signature].map((s) => [key(s), s]));
    const curKey = cur && key(cur.pts);
    let dirty = resized || (!!cur && cur.d > 0 && !next.has(curKey));
    inked.forEach((s, k) => { if (!next.has(k)) { inked.delete(k); dirty = true; } });
    if (cur && !next.has(curKey)) cur = null;
    queue = [...next].filter(([k]) => !inked.has(k) && !(cur && k === curKey)).map(([, s]) => s);
    if (dirty) {
      paper();
      inked.forEach((s) => trace(s, measure(s), 0, Infinity));
      if (cur) trace(cur.pts, cur.lens, 0, cur.d);
    }
  }

  // bút đi liên tục: bay cong tới đầu nét, rồi viết với nhịp nhanh chậm mềm mại
  function advance(dt) {
    const want = Math.min(6, 1 + Math.max(0, queue.length - 2) * 0.22);
    rate += (want - rate) * 0.12; // gõ nhanh thì tăng tốc từ từ, không giật
    let time = dt * rate;
    while (time > 0) {
      if (!cur) {
        const pts = queue.shift();
        if (!pts) break;
        const lens = measure(pts), len = lens.at(-1), gap = Math.hypot(pts[0][0] - tip[0], pts[0][1] - tip[1]);
        cur = { pts, lens, len, d: 0, t: 0, from: tip, air: Math.min(0.15, 0.04 + gap / 1100), gap, dur: Math.min(0.28, Math.max(0.07, len / 420)) };
      }
      const used = Math.min(time, cur.air + cur.dur - cur.t);
      cur.t += used; time -= used;
      if (cur.t < cur.air) {
        const k = ease(cur.t / cur.air);
        tip = [0, 1].map((j) => cur.from[j] + (cur.pts[0][j] - cur.from[j]) * k);
        lift = Math.sin(k * Math.PI) * Math.min(26, 6 + cur.gap * 0.2);
      } else {
        const k = Math.min(1, (cur.t - cur.air) / cur.dur), d = cur.len * (k + ease(k)) / 2;
        tip = trace(cur.pts, cur.lens, cur.d, d); cur.d = d; lift = 0;
        if (k >= 1 - 1e-6) { inked.set(key(cur.pts), cur.pts); cur = null; }
      }
    }
  }

  let ac, noise;
  const scratch = (on) => { if (noise) noise.gain.setTargetAtTime(on ? 0.035 + Math.random() * 0.03 : 0, ac.currentTime, 0.02); };
  const startSound = () => {
    if (ac) return;
    ac = new AudioContext();
    const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), band = ac.createBiquadFilter();
    noise = ac.createGain(); noise.gain.value = 0;
    src.buffer = buf; src.loop = true; band.type = 'bandpass'; band.frequency.value = 3600;
    src.connect(band).connect(noise).connect(ac.destination); src.start();
  };

  let before = performance.now(), alive = true, W = 0, H = 0, V = 0, scrolled = -1;
  const size = () => { W = sheet.offsetWidth; H = sheet.offsetHeight; V = view.offsetHeight; scrolled = -1; };
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.033, Math.max(0, (now - before) / 1000)); before = now;
    advance(dt);
    const writing = !!cur;
    scratch(writing && !lift);
    const rest = writing ? 0 : 14 + Math.sin(now / 500) * 4;
    pen.style.transform = `translate3d(${((tip[0] + rest) / 1024) * W}px, ${((tip[1] - rest - lift) / 1352) * H}px, 0)`;
    const scroll = Math.round(-Math.max(0, Math.min(H - V, (Math.floor((tip[1] - 180) / lineHeight()) * lineHeight() + 250) / 1352 * H - V * 0.6)));
    if (scroll !== scrolled) sheet.style.transform = `translateY(${(scrolled = scroll)}px)`; // chỉ cuộn khi sang dòng
    requestAnimationFrame(frame);
  }

  // ô ký tên: ký thoải mái, chữ ký được thu vừa góc phải rồi bút ký lại lên thư
  function openPad() {
    input.blur(); // cất bàn phím điện thoại
    const box = el('div', 'rp-pad', root), pad = el('canvas', '', box), bar = el('div', 'rp-acts', box);
    pad.width = 1000; pad.height = 500;
    const g = pad.getContext('2d');
    let strokes = [], live = null;
    const clear = () => {
      strokes = []; live = null; g.clearRect(0, 0, 1000, 500);
      g.strokeStyle = '#8a5a3a66'; g.lineWidth = 2; g.beginPath(); g.moveTo(90, 370); g.lineTo(910, 370); g.stroke();
      g.strokeStyle = '#2b1a10'; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round';
    };
    const at = (e) => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * 500]; };
    const draw = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    pad.onpointerdown = (e) => {
      e.preventDefault(); pad.setPointerCapture(e.pointerId);
      const p = at(e); live = [p, [p[0] + 0.5, p[1] + 0.5]]; strokes.push(live); draw(...live);
    };
    pad.onpointermove = (e) => {
      if (!live) return;
      const p = at(e), last = live[live.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return; // lọc rung tay
      const soft = [(last[0] + p[0] * 2) / 3, (last[1] + p[1] * 2) / 3];
      draw(last, soft); live.push(soft);
    };
    pad.onpointerup = pad.onpointercancel = () => (live = null);
    el('button', 'fx-act', bar, 'Đóng').onclick = () => box.remove();
    el('button', 'fx-act', bar, 'Ký lại').onclick = clear;
    el('button', 'fx-act', bar, 'Xong').onclick = () => {
      if (strokes.length) {
        const all = strokes.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
        const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
        const k = Math.min(0.6, 300 / (w || 1), 150 / (h || 1));
        signature = strokes.map((st) => st.map(([x, y]) => [900 - w * k + (x - x0) * k, 1110 + (150 - h * k) / 2 + (y - y0) * k]));
        startSound(); refresh();
        if (cur === null) { paper(); inked.forEach((st) => trace(st, measure(st), 0, Infinity)); }
      }
      box.remove();
    };
    clear();
  }

  const vv = window.visualViewport;
  const fit = () => { root.style.height = `${vv ? vv.height : window.innerHeight}px`; root.style.top = `${vv ? vv.offsetTop : 0}px`; size(); };
  const close = () => { alive = false; onClose?.(); vv?.removeEventListener('resize', fit); ac?.close(); root.remove(); style.remove(); };

  async function send() {
    if (!draft.trim() && !signature.length) return input.focus();
    rate = 6; advance(60); // viết nốt trước khi gửi
    if (ENDPOINT) {
      const ok = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: SENDER, text: draft, signature }) }).then((r) => r.ok, () => false);
      if (ok) return close();
    }
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
    const file = new File([blob], 'thu-gui-duy-anh.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  el('button', 'fx-act', acts, 'Để sau').onclick = close;
  el('button', 'fx-act', acts, 'Ký tên').onclick = openPad;
  el('button', 'fx-act', acts, `Gửi cho ${SENDER}`).onclick = send;
  input.oninput = () => { startSound(); refresh(); };
  vv?.addEventListener('resize', fit);
  paper(); // giấy phải hiện ngay khi vừa mở
  fit(); refresh(); requestAnimationFrame(frame);
  input.focus(); // gọi ngay trong lượt bấm để điện thoại chịu mở bàn phím
}