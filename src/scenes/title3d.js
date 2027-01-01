import * as THREE from 'three';

/**
 * Tìm "lỗ" của một ký tự (vd. bụng chữ o) để bay xuyên qua: vẽ thử, tô loang từ ngoài vào, phần trống còn lại bên trong là lỗ.
 * Trả về tâm lỗ và đường kính theo đơn vị em, gốc là điểm giữa-chân chữ.
 */
function probeHole(ch) {
  const S = 100, w = 140, h = 150, ox = 70, oy = 110;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.font = `600 ${S}px 'Be Vietnam Pro'`; x.textAlign = 'center'; x.fillStyle = '#fff';
  x.fillText(ch, ox, oy);
  const d = x.getImageData(0, 0, w, h).data;
  const solid = (i) => d[i * 4 + 3] > 127;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => { if (!seen[i] && !solid(i)) { seen[i] = 1; stack.push(i); } };
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
  for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
  while (stack.length) {
    const i = stack.pop(), px = i % w, py = (i / w) | 0;
    if (px > 0) push(i - 1);
    if (px < w - 1) push(i + 1);
    if (py > 0) push(i - w);
    if (py < h - 1) push(i + w);
  }
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < w * h; i++) if (!seen[i] && !solid(i)) { n++; sx += i % w; sy += (i / w) | 0; }
  if (n < 30) return { x: 0, y: -0.36, d: 0.3 };
  return { x: (sx / n - ox) / S, y: (sy / n - oy) / S, d: (2 * Math.sqrt(n / Math.PI)) / S };
}

/**
 * Tiêu đề 3D "Hello, Spring" (bản nhẹ, không dùng hạt).
 * - Chữ đặt ở ZT sau lưng vị trí camera cuối; độ dày làm bằng vài lớp mặt phẳng xếp sát nhau.
 *   Camera lượn trọn 360 độ nên các lớp vẽ cả hai mặt.
 * - Chữ hiện dần từ trái sang phải theo một vạch sáng (uReveal), sau đó có vệt sáng quét qua (uSweep).
 * - Có tâm bụng chữ "o" (O) và bán kính lỗ (holeR) để camera bay xuyên qua.
 * Trả về { group, T, O, holeR, Rc, uniforms, setQuality(level), dispose() }.
 */
export function createTitle3D(camera, text = 'Hello, Spring', caption = '') {
  const portrait = camera.aspect < 0.8;
  const Wt = portrait ? 6.5 : 9;                        // bề ngang chữ trong cảnh
  const ZT = 17;                                        // chữ nằm sau lưng vị trí camera cuối, camera bay xuyên chữ để tới đó
  const T = new THREE.Vector3(0, 3.0, ZT);
  const CW = 2048, CH = 512, PX = Wt / CW;              // PX: đơn vị cảnh trên mỗi pixel của mặt nạ
  const thick = 0.2;                                    // độ dày chữ
  const L = portrait ? 4 : 6;                           // số lớp tạo độ dày
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const Rc = Wt / ((portrait ? 0.9 : 0.72) * 2 * Math.tan(vfov / 2) * camera.aspect);   // khoảng cách camera để chữ chiếm 72% (90% màn dọc) bề ngang

  /* mặt nạ chữ: giãn nhẹ như tiêu đề phim, căn giữa; dòng phụ nhỏ, giãn rộng ở dưới */
  const canvas = Object.assign(document.createElement('canvas'), { width: CW, height: CH });
  const ctx = canvas.getContext('2d');
  const TRACK = 0.04;
  const chars = [...text];
  ctx.font = "600 100px 'Be Vietnam Pro'";
  const w100 = chars.map((ch) => ctx.measureText(ch).width);
  const total100 = w100.reduce((a, b) => a + b, 0) + 100 * TRACK * (chars.length - 1);
  const fs = Math.min((CW * 0.92) / (total100 / 100), CH * 0.5);
  const gap = fs * TRACK;
  const ws = w100.map((w) => (w * fs) / 100);
  let cx = CW / 2 - (ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
  const xs = ws.map((w) => { const x = cx; cx += w + gap; return x; });
  const base = CH * (caption ? 0.56 : 0.62);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.font = `600 ${fs}px 'Be Vietnam Pro'`;
  chars.forEach((ch, i) => ctx.fillText(ch, xs[i], base));
  if (caption) {
    const cs = fs * 0.15, cgap = cs * 0.6, cc = [...caption];
    ctx.font = `600 ${cs}px 'Be Vietnam Pro'`;
    const cws = cc.map((ch) => ctx.measureText(ch).width);
    let ccx = CW / 2 - (cws.reduce((a, b) => a + b, 0) + cgap * (cc.length - 1)) / 2;
    cc.forEach((ch, i) => { ctx.fillText(ch, ccx, base + fs * 0.52); ccx += cws[i] + cgap; });
  }
  const maskTex = new THREE.CanvasTexture(canvas);
  maskTex.generateMipmaps = true;
  maskTex.minFilter = THREE.LinearMipmapLinearFilter;
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.anisotropy = 4;

  /* tâm và bán kính lỗ của chữ "o" đầu tiên, tính theo đơn vị cảnh */
  const oi = Math.max(chars.findIndex((ch) => ch === 'o' || ch === 'O'), 0);
  const hole = probeHole(chars[oi] === 'o' || chars[oi] === 'O' ? chars[oi] : 'o');
  const hx = xs[oi] + ws[oi] / 2 + hole.x * fs, hy = base + hole.y * fs;
  const O = new THREE.Vector3(T.x + (hx - CW / 2) * PX, T.y + (CH / 2 - hy) * PX, ZT);
  const holeR = (hole.d * fs * PX) / 2;

  const uniforms = {
    uMap: { value: maskTex },
    uReveal: { value: 0 },     // 0 → 1: chữ hiện dần từ trái sang phải
    uSweep: { value: -0.6 },   // vệt sáng quét qua chữ (-0.6 = chưa tới, 1.6 = đã qua)
    uPhi: { value: 0 },        // góc lượn của camera: để ánh sáng trên chữ trượt theo
  };

  /* các lớp tạo độ dày: lớp sau tối và đơn giản, lớp trước cùng có bevel (chỉ 5 lần đọc ảnh mỗi điểm) */
  const geo = new THREE.PlaneGeometry(Wt, (Wt * CH) / CW);
  const group = new THREE.Group();
  const layers = [];
  const layerFrag = `
    #define CREAM vec3(0.94, 0.9, 0.83)
    uniform sampler2D uMap;
    uniform float uReveal, uSweep, uPhi, uK, uFront;
    varying vec2 vUv;
    void main(){
      float x = vUv.x + (vUv.y - 0.5) * 0.08;                  // vạch hiện chữ hơi xiên
      float edge = uReveal * 1.2 - 0.1;
      float shown = 1.0 - smoothstep(edge - 0.015, edge + 0.015, x);
      float a = texture2D(uMap, vUv).a;
      float alpha = smoothstep(0.4, 0.6, a) * shown;
      if (alpha < 0.01) discard;
      float glow = 1.0 - smoothstep(0.0, 0.06, edge - x);      // đầu vạch sáng rực
      if (uFront < 0.5) {
        vec3 side = CREAM * (gl_FrontFacing ? mix(0.28, 0.78, uK) : mix(0.78, 0.28, uK));   // tối dần theo độ sâu, kể cả khi nhìn từ phía sau
        gl_FragColor = vec4(mix(side, vec3(1.0, 0.85, 0.55), glow), alpha);
        return;
      }
      vec2 r = vec2(0.003, 0.012);
      vec2 g = vec2(
        texture2D(uMap, vUv + vec2(r.x, 0.0)).a - texture2D(uMap, vUv - vec2(r.x, 0.0)).a,
        texture2D(uMap, vUv + vec2(0.0, r.y)).a - texture2D(uMap, vUv - vec2(0.0, r.y)).a
      ) * 0.35;
      vec3 n = normalize(vec3(-g * 2.4, 0.55));
      vec3 L = normalize(vec3(-0.5 + sin(uPhi) * 0.9, 0.6, 0.7));
      float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 50.0);
      vec3 col = CREAM * (0.9 + 0.1 * clamp(dot(n, L), 0.0, 1.0)) + vec3(spec * 0.9);
      col = mix(col, vec3(1.0), pow(1.0 - n.z, 2.0) * 0.55);
      float sw = 1.0 - smoothstep(0.0, 0.06, abs(vUv.x * 0.8 + vUv.y * 0.55 - uSweep));
      col += vec3(sw * 0.5);
      gl_FragColor = vec4(mix(col, vec3(1.0, 0.95, 0.75), glow), alpha);
    }`;
  for (let k = 0; k < L; k++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: uniforms.uMap, uReveal: uniforms.uReveal, uSweep: uniforms.uSweep, uPhi: uniforms.uPhi, uK: { value: k / (L - 1) }, uFront: { value: k === L - 1 ? 1 : 0 } },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,                            // camera lượn 360 độ nên cũng phải thấy mặt sau của chữ
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: layerFrag,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(T.x, T.y, ZT + (k / (L - 1) - 0.5) * thick);
    m.renderOrder = 1000;
    group.add(m);
    layers.push(m);
  }

  return {
    group,
    T,
    O,
    holeR,
    Rc,
    uniforms,
    /** máy yếu: level 0 bỏ bớt lớp tạo độ dày (giữ lớp đầu và cuối) */
    setQuality(level) {
      layers.forEach((m, i) => { m.visible = level > 0 || i === 0 || i === layers.length - 1 || i % 2 === 0; });
    },
    /** giải phóng bộ nhớ */
    dispose() {
      geo.dispose();
      layers.forEach((m) => m.material.dispose());
      maskTex.dispose();
    },
  };
}