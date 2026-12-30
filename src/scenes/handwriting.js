// Nét viết tay: mỗi điểm là 2 ký tự "xy" (hệ 36). Dấu cách = nhấc bút, dấu phẩy = gấp góc.
// Đường chân chữ y=6, đỉnh chữ thường y=12, đỉnh chữ hoa y=18.
const G = {
  a: '5b3c1a183658 5c58566678', b: '1i16,193b5a583616', c: '5b3c1a18365668', d: '5b3c1a183658 5i585668', e: '19495b3c1a18365668', f: '5h4i2g26 0c4c',
  g: '5b3c1a183658 5c53402012', h: '1i16,193b4c5a575668', i: '2c282657 2e2f', j: '3c33201113 3e3f', k: '1i16 4c2a19,2a475668', l: '2i29273648',
  m: '1c16,193b4c4a46,496b7c8a878698', n: '1c16,193b4c5a575668', o: '4c2b1a18263648595b4c', p: '1c10,193b5a583616', q: '5b3c1a183658 5c5061', r: '1c16,193b4c5b',
  s: '4b3c1b1a29495857461617', t: '2g28364658 0c4c', u: '1c183658 5c585668', v: '1c,36,5c', w: '1c,26,4b,66,7c', x: '1c56 5c16', y: '1c193857 5c53402012', z: '1c,5c,16,56',
  A: '16,4i,76 2a6a', B: '1i16 1i4i5g4d1c 1c4c6b695746 16', C: '7g5i3i1e1a365678', D: '1i16 1i4i6g7c694616', E: '6i,1i,16,66 1c4c', F: '6i,1i,16 1c4c',
  G: '7g5i3i1e1a3656787b 4b7b', H: '1i16 6i66 1c6c', I: '3i36 1i5i 1656', J: '5i59462618', K: '1i16 6i1b 3d66', L: '1i,16,66', M: '16,2i,49,6i,76', N: '16,1i,66,6i',
  O: '4i2h1e1a2846687a7e6h4i', P: '16,1i 1i4i6g6e4c1c', Q: '4i2h1e1a2846687a7e6h4i 4975', R: '16,1i 1i4i6g6e4c1c 3c66', S: '6h4i2h1f2d5b69573617',
  T: '0i8i 4i46', U: '1i1a28466678 7i76', V: '1i,46,7i', W: '0i,26,4e,66,8i', X: '1i76 7i16', Y: '1i4c7i 4c46', Z: '1i,7i,16,76',
  0: '3i1f1936595f3i', 1: '1f3i,36', 2: '1g3i5g5e3b16,56', 3: '1h3i5f3c 3c5a583617', 4: '4i,1a,6a 4e46', 5: '5i,1i,1c,3d5b583617', 6: '5h3i1e183658593b19', 7: '1i,5i,26', 8: '3c1e3i5e3c1a183658593c', 9: '5e3c1e3i5f5a46',
  ',': '2715', '.': '2627', '!': '2i2a 2627', '?': '1g3i5g3c39 3637', ':': '2b2a 2627', ';': '2b2a 2715', '-': '1a4a', "'": '2i2f', '"': '1i1f 3i3f', '(': '3i1e19 35', ')': '1i3e39 15', '/': '165i', '[': '3i,1i,15,35', ']': '1i,3i,35,15', '&': '663e2h3i4g181636566a', '·': '2a2b',
};
const MARKS = {
  '\u0302': [[-2, 1], [0, 3], [2, 1]], '\u0306': [[-2, 3], [-1, 1.4], [1, 1.4], [2, 3]], '\u0301': [[-0.5, 1.2], [1.6, 3.6]], '\u0300': [[-1.6, 3.6], [0.5, 1.2]],
  '\u0303': [[-2.2, 1.4], [-1, 2.8], [1, 1.6], [2.2, 3]], '\u0309': [[-1, 3.4], [0.4, 4], [1.1, 3], [0, 2.1], [0, 1.1]],
};
const pt = (s, i) => [parseInt(s[i], 36), parseInt(s[i + 1], 36)];

/** Làm mượt một đoạn bằng Catmull-Rom */
function smooth(p) {
  if (p.length < 3) return p;
  const out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  return out;
}

/** Một từ -> danh sách nét (đơn vị chữ). Viết xong thân chữ rồi mới thêm dấu, như người thật. */
function word(text) {
  const body = [], marks = [];
  let x = 0;
  for (const ch of text) {
    const parts = [...ch.normalize('NFD')], tones = parts.slice(1);
    let base = parts[0];
    const bar = base === 'đ' || base === 'Đ';
    if (bar) base = base === 'đ' ? 'd' : 'D';
    const data = G[base] || G['-'];
    let strokes = data.split(' ').map((stroke) => {
      const all = [];
      stroke.split(',').forEach((seg) => {
        const p = all.length ? [all[all.length - 1]] : [];
        for (let i = 0; i < seg.length; i += 2) p.push(pt(seg, i));
        all.push(...smooth(p).slice(all.length ? 1 : 0));
      });
      return all;
    });
    const width = Math.max(...strokes.flat().map((p) => p[0]));
    if (base === 'i' && tones.some((m) => MARKS[m])) strokes = strokes.slice(0, 1);
    body.push(...strokes.map((s) => s.map(([px, py]) => [x + px, py])));
    const cx = x + (base === 'i' ? 2 : base === 'a' ? 3.5 : width / 2);
    const top = base === base.toUpperCase() && /[A-Z]/.test(base) ? 18 : 12;
    let lift = 0;
    if (bar) marks.push(base === 'd' ? [[x + 3, 16], [x + 7, 16]] : [[x, 12], [x + 4, 12]]);
    for (const m of tones.sort((a) => (a === '\u0302' || a === '\u0306' ? -1 : 1))) {
      if (m === '\u031b') marks.push(smooth([[x + width - 0.6, 11.2], [x + width + 1.1, 12.4], [x + width + 0.5, 14]]));
      else if (m === '\u0323') marks.push([[cx, 3.8], [cx + 0.3, 3.4]]);
      else if (MARKS[m]) { marks.push(smooth(MARKS[m].map(([dx, dy]) => [cx + dx, top + dy + lift]))); lift += 2.6; }
    }
    x += width + (/[a-zđ]/i.test(base) ? 1.5 : 2.2);
  }
  return { strokes: [...body, ...marks], width: x };
}

/** Dàn chữ thành các trang; mỗi trang là danh sách nét theo toạ độ pixel */
export function layout(text, { u = 3.7, left = 112, top = 250, maxWidth = 800, lineHeight = 88, lines = 12 } = {}) {
  const rows = [];
  for (const para of text.split('\n').filter(Boolean)) {
    let row = [], w = 0;
    for (const token of para.split(/\s+/).filter(Boolean)) {
      const item = word(token), size = item.width * u;
      if (row.length && w + size > maxWidth) { rows.push(row); row = []; w = 0; }
      row.push({ ...item, x: w }); w += size + 5 * u;
    }
    rows.push(row, []);
  }
  while (rows.length && !rows[rows.length - 1].length) rows.pop();
  const pages = [];
  for (let p = 0; p < Math.max(1, Math.ceil(rows.length / lines)); p++) {
    const strokes = [];
    rows.slice(p * lines, (p + 1) * lines).forEach((row, r) => {
      const base = top + r * lineHeight;
      row.forEach((item, n) => {
        const wobble = Math.sin((r + 1) * 7 + n * 3) * 1.5; // nhấp nhô nhẹ như viết tay
        item.strokes.forEach((s) => strokes.push(s.map(([x, y]) => [left + item.x + (x + (y - 6) * 0.2) * u, base - (y - 6) * u + wobble])));
      });
    });
    pages.push(strokes);
  }
  return pages;
}

/** Trình viết: mỗi lần step() vẽ thêm một đoạn lên canvas, trả về vị trí ngòi */
export function writer(canvas, strokes) {
  const c = canvas.getContext('2d');
  const total = strokes.reduce((sum, s) => sum + s.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0), 0);
  const speed = Math.min(1100, Math.max(380, total / 20)); // px mỗi giây, một trang tối đa khoảng 20 giây
  let s = 0, i = 0, pause = 0, tip = strokes[0]?.[0] || [0, 0];
  const line = (a, b) => {
    const slope = (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    c.strokeStyle = '#2b1a10'; c.lineCap = 'round'; c.lineWidth = 2.7 + Math.max(0, slope) * 1.8; // nét xuống đậm hơn
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  };
  const api = {
    done: !strokes.length,
    step(dt) {
      let budget = speed * dt;
      if (pause > 0) {
        pause -= dt;
        const next = strokes[s][0], k = Math.min(1, dt / Math.max(dt, pause));
        tip = [tip[0] + (next[0] - tip[0]) * k, tip[1] + (next[1] - tip[1]) * k];
        if (pause <= 0) tip = next;
        return { tip, up: true };
      }
      while (budget > 0 && !api.done) {
        const st = strokes[s], a = tip, b = st[i + 1];
        if (!b) {
          s++; i = 0;
          if (s >= strokes.length) api.done = true;
          else { pause = 0.045; return { tip, up: true }; }
          break;
        }
        const from = a, d = Math.hypot(b[0] - from[0], b[1] - from[1]);
        if (d <= budget) { line(from, b); tip = b; budget -= d; i++; }
        else { const k = budget / d; const m = [from[0] + (b[0] - from[0]) * k, from[1] + (b[1] - from[1]) * k]; line(from, m); tip = m; budget = 0; }
      }
      return { tip, up: false };
    },
    finish() {
      if (api.done) return;
      let from = pause > 0 ? strokes[s][0] : tip;
      for (; s < strokes.length; s++, i = 0, from = strokes[s]?.[0]) strokes[s].slice(i + 1).forEach((p) => { line(from, p); from = p; });
      tip = strokes[strokes.length - 1].at(-1); pause = 0; api.done = true;
    },
  };
  return api;
}