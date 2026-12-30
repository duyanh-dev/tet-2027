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
 * Tiêu đề 3D "Hello, Spring" cho cú máy lượn quanh chữ.
 * - Chữ là vật thể thật trong cảnh, đặt ở ZT sau lưng vị trí camera cuối; camera lượn quanh trọn 360 độ được, thấy cả độ dày và mặt sau của chữ.
 *   Độ dày làm bằng nhiều lớp mặt phẳng xếp sát nhau (lớp sau tối hơn, lớp trước có bevel kính lỏng và vệt sáng quét qua).
 *   Mặt nạ chữ vẽ ở 2048×512 nên nét chữ sắc.
 * - Chữ được tạo thành từ các hạt nước: hàng nghìn hạt tròn bóng như giọt nước bay xoáy từ xa về đúng các điểm của nét chữ
 *   (uForm), rồi hoà vào chữ kính lỏng (uBlur, uAppear, uMerge). Một số hạt không vào chữ mà trôi lơ lửng cố định trong không gian như hạt nước trong không khí (không quay theo chữ, để camera lượn qua thấy chúng lướt ngang).
 * - Có điểm tâm của bụng chữ "o" (O) và bán kính lỗ (holeR) để camera bay xuyên qua.
 * Trả về { group, T, O, holeR, Rc, uniforms, update(renderer), setQuality(level), dispose() }.
 */
export function createTitle3D(camera, text = 'Hello, Spring', caption = '') {
  const portrait = camera.aspect < 0.8;
  const Wt = portrait ? 6.5 : 9;                        // bề ngang chữ trong cảnh
  const ZT = 17;                                        // chữ nằm sau lưng vị trí camera cuối, camera bay xuyên chữ để tới đó
  const T = new THREE.Vector3(0, 3.0, ZT);
  const CW = 2048, CH = 512, PX = Wt / CW;              // PX: đơn vị cảnh trên mỗi pixel của mặt nạ
  const thick = 0.2;                                    // độ dày chữ
  const L = portrait ? 8 : 12;                          // số lớp tạo độ dày
  const NP = portrait ? 7000 : 13000;                   // số hạt nước
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const Rc = Wt / ((portrait ? 0.9 : 0.72) * 2 * Math.tan(vfov / 2) * camera.aspect);   // khoảng cách camera để chữ chiếm 72% (90% màn dọc) bề ngang

  /* mặt nạ chữ: giãn nhẹ như tiêu đề phim, căn giữa; dòng phụ nhỏ, giãn rộng ở dưới */
  const canvas = Object.assign(document.createElement('canvas'), { width: CW, height: CH });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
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
  maskTex.anisotropy = 8;

  /* tâm và bán kính lỗ của chữ "o" đầu tiên, tính theo đơn vị cảnh */
  const oi = Math.max(chars.findIndex((ch) => ch === 'o' || ch === 'O'), 0);
  const hole = probeHole(chars[oi] === 'o' || chars[oi] === 'O' ? chars[oi] : 'o');
  const hx = xs[oi] + ws[oi] / 2 + hole.x * fs, hy = base + hole.y * fs;
  const O = new THREE.Vector3(T.x + (hx - CW / 2) * PX, T.y + (CH / 2 - hy) * PX, ZT);
  const holeR = (hole.d * fs * PX) / 2;

  /* lấy mẫu các điểm của nét chữ (cả điểm ở mép) làm đích của các hạt nước */
  const d = ctx.getImageData(0, 0, CW, CH).data;
  const ink = [], edge = [];
  for (let y = 1; y < CH - 1; y++) {
    for (let x = 1; x < CW - 1; x++) {
      const i = y * CW + x;
      if (d[i * 4 + 3] <= 150) continue;
      ink.push(i);
      if (d[(i - 1) * 4 + 3] < 100 || d[(i + 1) * 4 + 3] < 100 || d[(i - CW) * 4 + 3] < 100 || d[(i + CW) * 4 + 3] < 100) edge.push(i);
    }
  }

  const uniforms = {
    uMap: { value: maskTex },
    uBlur: { value: 1 },       // 1 = chữ còn là các giọt dính nhau, 0 = rõ nét
    uAppear: { value: 0 },     // độ hiện của chữ kính
    uSweep: { value: -0.6 },   // vệt sáng quét qua chữ (-0.6 = chưa tới, 1.6 = đã qua)
    uPhi: { value: 0 },        // góc lượn của camera: để ánh sáng trên chữ trượt theo khi camera đi vòng
    uTime: { value: 0 },
    uForm: { value: 0 },       // 0 → 1: các hạt nước bay về đúng nét chữ
    uMerge: { value: 0 },      // 0 → 1: các hạt hoà vào chữ kính (mờ đi)
    uOpacity: { value: 0 },    // độ hiện chung của các hạt
    uScale: { value: 1000 },   // hệ số đổi kích thước hạt sang pixel
    uCenter: { value: T.clone() },
  };

  /* các lớp tạo độ dày: lớp sau tối và đơn giản, lớp trước cùng là chữ kính lỏng có bevel */
  const geo = new THREE.PlaneGeometry(Wt, (Wt * CH) / CW);
  const group = new THREE.Group();
  const layers = [];
  const layerFrag = `
    #define CREAM vec3(0.94, 0.9, 0.83)
    uniform sampler2D uMap;
    uniform float uBlur, uAppear, uSweep, uPhi, uK, uFront;
    varying vec2 vUv;
    void main(){
      float th = mix(0.5, 0.22, uBlur);
      if (uFront < 0.5) {
        float a = texture2D(uMap, vUv, uBlur * 4.0).a;
        float alpha = smoothstep(th - 0.05, th + 0.05, a) * uAppear;
        if (alpha < 0.01) discard;
        float shade = gl_FrontFacing ? mix(0.28, 0.78, uK) : mix(0.78, 0.28, uK);   // tối dần theo độ sâu, kể cả khi nhìn từ phía sau
        gl_FragColor = vec4(CREAM * shade, alpha);   // mặt bên: nhìn nghiêng thấy rõ độ dày
        return;
      }
      float r = mix(0.0008, 0.012, uBlur);
      float f = 0.0, w = 0.0;
      vec2 g = vec2(0.0);
      for (int i = -2; i <= 2; i++) {
        for (int j = -2; j <= 2; j++) {
          vec2 o = vec2(float(i), float(j));
          float k = exp(-dot(o, o) * 0.3);
          float a = texture2D(uMap, vUv + o * r * vec2(1.0, 4.0)).a;
          f += a * k; w += k; g += o * a * k;
        }
      }
      f /= w; g /= w;
      float alpha = smoothstep(th - 0.06, th + 0.06, f) * uAppear;
      if (alpha < 0.01) discard;
      vec3 n = normalize(vec3(-g * 2.4, 0.55));
      vec3 L = normalize(vec3(-0.5 + sin(uPhi) * 0.9, 0.6, 0.7));   // ánh sáng trượt trên chữ khi camera lượn vòng
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      float spec = pow(max(dot(n, H), 0.0), 50.0);
      float rim = pow(1.0 - n.z, 2.0);
      vec3 col = CREAM * (0.9 + 0.1 * clamp(dot(n, L), 0.0, 1.0));
      col += vec3(1.0) * spec * 0.9;
      col = mix(col, vec3(1.0), rim * 0.55);
      float sw = 1.0 - smoothstep(0.0, 0.06, abs(vUv.x * 0.8 + vUv.y * 0.55 - uSweep));
      col += vec3(1.0) * sw * 0.5 * smoothstep(0.2, 0.8, f);
      gl_FragColor = vec4(col, alpha);
    }`;
  for (let k = 0; k < L; k++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: uniforms.uMap, uBlur: uniforms.uBlur, uAppear: uniforms.uAppear, uSweep: uniforms.uSweep, uPhi: uniforms.uPhi, uK: { value: k / (L - 1) }, uFront: { value: k === L - 1 ? 1 : 0 } },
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

  /* các hạt nước: bóng như giọt tròn, một phần bay về nét chữ, một phần trôi lơ lửng trong không gian */
  const aStart = new Float32Array(NP * 3), aTarget = new Float32Array(NP * 3), aRnd = new Float32Array(NP * 4), aAmb = new Float32Array(NP);
  for (let i = 0; i < NP; i++) {
    const amb = Math.random() < 0.18;
    aAmb[i] = amb ? 1 : 0;
    if (!amb) {
      const src = edge.length && Math.random() < 0.4 ? edge : ink;
      const idx = src[(Math.random() * src.length) | 0];
      const px = (idx % CW) + Math.random() - 0.5, py = ((idx / CW) | 0) + Math.random() - 0.5;
      aTarget.set([T.x + (px - CW / 2) * PX, T.y + (CH / 2 - py) * PX, ZT + (Math.random() - 0.5) * thick * 0.9], i * 3);
      const a = Math.random() * 6.2832, b = Math.acos(2 * Math.random() - 1), r = 3 + Math.random() * 9;   // điểm xuất phát: mây hạt quanh chữ
      aStart.set([T.x + Math.sin(b) * Math.cos(a) * r * 1.3, T.y + Math.cos(b) * r * 0.7, ZT + Math.sin(b) * Math.sin(a) * r], i * 3);
    }
    aRnd.set([Math.random(), Math.random(), 0.7 + Math.random() * 0.9, Math.random()], i * 4);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(aTarget, 3));
  pg.setAttribute('aStart', new THREE.BufferAttribute(aStart, 3));
  pg.setAttribute('aTarget', new THREE.BufferAttribute(aTarget, 3));
  pg.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 4));
  pg.setAttribute('aAmb', new THREE.BufferAttribute(aAmb, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: { uForm: uniforms.uForm, uMerge: uniforms.uMerge, uOpacity: uniforms.uOpacity, uTime: uniforms.uTime, uScale: uniforms.uScale, uCenter: uniforms.uCenter },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aStart, aTarget;
      attribute vec4 aRnd;
      attribute float aAmb;
      uniform float uForm, uMerge, uTime, uScale;
      uniform vec3 uCenter;
      varying float vFade;
      void main(){
        vec3 p;
        if (aAmb > 0.5) {                                                   // hạt trôi lơ lửng cố định trong không gian, KHÔNG quay theo chữ: camera lượn qua sẽ thấy chúng lướt ngang
          vec3 off = vec3((aRnd.x - 0.5) * 18.0, (aRnd.y - 0.5) * 7.0, (aRnd.w - 0.5) * 16.0);
          p = uCenter + off + vec3(sin(uTime * 0.15 + aRnd.w * 6.283) * 0.4, sin(uTime * 0.2 + aRnd.x * 6.283) * 0.3, cos(uTime * 0.12 + aRnd.y * 6.283) * 0.4);
          vFade = smoothstep(0.1, 0.5, uForm);
        } else {                                                            // hạt bay xoáy về đúng điểm của nét chữ
          float k = clamp((uForm - aRnd.x * 0.62) / (0.38 + aRnd.y * 0.2), 0.0, 1.0);
          float e = 1.0 - pow(1.0 - k, 3.0);
          vec3 dir = aTarget - aStart;
          vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.0)) + vec3(1e-4));
          p = mix(aStart, aTarget, e) + side * sin(e * 3.14159) * (aRnd.w - 0.5) * 3.0;
          vFade = 1.0 - uMerge;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aRnd.z * 0.034 * uScale / -mv.z, 1.5, 48.0);   // hạt bay sát ống kính chỉ to vừa phải
      }`,
    fragmentShader: `
      uniform float uOpacity;
      varying float vFade;
      void main(){
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        vec3 n = vec3(c.x, -c.y, sqrt(1.0 - r2));                           // pháp tuyến của quả cầu nhỏ
        vec3 L = normalize(vec3(-0.5, 0.6, 0.7));
        float diff = max(dot(n, L), 0.0);
        float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 38.0);
        float fres = pow(1.0 - n.z, 2.2);
        vec3 col = vec3(0.95, 0.93, 0.88) * (0.35 + 0.65 * diff) + vec3(1.0) * spec * 1.2;
        gl_FragColor = vec4(col, clamp(0.45 + 0.55 * fres + spec, 0.0, 1.0) * uOpacity * vFade);   // giọt nước: mép đặc hơn, giữa trong hơn
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 1100;
  group.add(points);

  return {
    group,
    T,
    O,
    holeR,
    Rc,
    uniforms,
    /** mỗi khung: cập nhật hệ số đổi kích thước hạt theo độ phân giải thật của màn hình */
    update(renderer) {
      const hpx = renderer ? renderer.domElement.height : innerHeight * Math.min(devicePixelRatio, 1.75);
      uniforms.uScale.value = hpx / 2 / Math.tan(vfov / 2);
    },
    /** máy yếu: level 0 bớt một nửa số lớp tạo độ dày (giữ lớp đầu và cuối) và bớt gần một nửa số hạt */
    setQuality(level) {
      layers.forEach((m, i) => { m.visible = level > 0 || i === 0 || i === layers.length - 1 || i % 2 === 0; });
      pg.setDrawRange(0, level > 0 ? NP : Math.floor(NP * 0.55));
    },
    /** giải phóng bộ nhớ */
    dispose() {
      geo.dispose();
      layers.forEach((m) => m.material.dispose());
      pg.dispose();
      points.material.dispose();
      maskTex.dispose();
    },
  };
}