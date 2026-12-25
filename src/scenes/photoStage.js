import * as THREE from 'three';
import gsap from 'gsap';
import { filmAtlas } from './preloader.js';

/** smoothstep phía JS */
const smooth = (a, b, x) => { const k = Math.min(Math.max((x - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); };

/**
 * GLSL lấy ảnh chính (ô số 0 của atlas preloader) theo toạ độ màn hình 0..1: cắt kiểu cover, Ken Burns, zoom,
 * lệch nhẹ theo camera (uShift, tạo chiều sâu), zoom lao vào quanh uFocus (uDive) và cùng màu phim cũ như cuộn phim của preloader.
 * bias = độ nhoè (mip).
 */
export const PHOTO_GLSL = `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid, uShift, uFocus;
  uniform float uN, uAspect, uTime, uZoom, uBg, uDive;
  float ph_hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  vec3 ph_grade(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.6);
    c *= vec3(1.12, 0.98, 0.78);
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.5);
    c += (1.0 - l) * vec3(0.0, 0.03, 0.04);
    return clamp(c * 0.94 + 0.03, 0.0, 1.0);
  }
  vec3 photo(vec2 s, float bias){
    s += uShift;
    vec2 uv = 0.5 + (s - 0.5) / uZoom;
    uv = uFocus + (uv - uFocus) / uDive;
    float ca = 1.6;
    vec2 k = uAspect > ca ? vec2(1.0, ca / uAspect) : vec2(uAspect / ca, 1.0);
    vec2 l = 0.5 + (uv - 0.5) * k;
    float kb = 1.1 + 0.05 * sin(uTime * 0.2);
    vec2 pan = (vec2(ph_hash(1.0), ph_hash(2.0)) - 0.5) * 0.05 * sin(uTime * 0.13);
    l = clamp(0.5 + (l - 0.5) / kb + pan, 0.03, 0.97);
    vec2 a = vec2(l.x / uGrid.x, 1.0 - (1.0 - l.y) / uGrid.y);
    return ph_grade(texture2D(uAtlas, a, bias).rgb);
  }`;

/**
 * Tìm "lỗ" của một ký tự (vd. bụng chữ o) để lao vào: vẽ thử, tô loang từ ngoài vào, phần trống còn lại bên trong là lỗ.
 * Trả về tâm lỗ và đường kính theo đơn vị em, gốc là điểm giữa-chân chữ (giống hàm cùng tên trong preloader).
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
 * Màn "xuyên qua chữ": tấm ảnh chính của preloader phủ kín màn hình, các chữ của tiêu đề là những ô cửa kính lỏng
 * nhìn xuyên vào thế giới Tết 3D phía sau (có thị sai khi camera trôi). Cùng kỹ thuật với con số năm của preloader nhưng đảo ngược:
 * ở preloader ảnh nằm trong chữ, ở đây thế giới nằm trong chữ.
 * - Chữ chảy ra từ giữa sang hai bên như nước (uReveal), lúc đầu các giọt dính nhau (uBlur) rồi rõ nét dần;
 *   mép chữ là kính lỏng: ảnh phồng lên quanh chữ như thấu kính, viền sáng ấm, vệt sáng quét qua (uSweep).
 * - dive.lz điều khiển cú lao vào lỗ chữ "o": chữ phóng to, ảnh nền zoom chậm hơn tạo chiều sâu, tới khi lỗ phủ kín màn hình.
 * - ripple() thả gợn sóng nước lên bức ảnh.
 * Vẽ trước cùng lớp ảnh preloader (renderOrder 1000 < 9999) và sau mọi vật của cảnh.
 * Trả về null nếu preloader không có ảnh.
 */
export function createPhotoStage(camera, text = 'Hello, Spring', caption = '') {
  if (!filmAtlas.texture) return null;
  const aspect = camera.aspect;
  const long = 1024;
  const W = aspect >= 1 ? long : Math.round(long * aspect);
  const H = aspect >= 1 ? Math.round(long / aspect) : long;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const maskTex = new THREE.CanvasTexture(canvas);
  maskTex.generateMipmaps = true;
  maskTex.minFilter = THREE.LinearMipmapLinearFilter;
  maskTex.magFilter = THREE.LinearFilter;

  /* bố cục chữ: giãn nhẹ như tiêu đề phim, căn giữa; dòng phụ nhỏ, giãn rộng ở dưới */
  const TRACK = 0.04;
  const chars = [...text];
  ctx.font = "600 100px 'Be Vietnam Pro'";
  const w100 = chars.map((ch) => ctx.measureText(ch).width);
  const total100 = w100.reduce((a, b) => a + b, 0) + 100 * TRACK * (chars.length - 1);
  const fs = Math.min((W * (aspect < 0.8 ? 0.92 : 0.74)) / (total100 / 100), H * 0.36);
  const gap = fs * TRACK;
  const ws = w100.map((w) => (w * fs) / 100);
  let cx = W / 2 - (ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
  const xs = ws.map((w) => { const x = cx; cx += w + gap; return x; });
  const base = H / 2 + fs * 0.36 - (caption ? fs * 0.2 : 0);
  const capChars = caption ? [...caption] : [];
  const cs = fs * 0.16, cgap = cs * 0.6;
  ctx.font = `600 ${cs}px 'Be Vietnam Pro'`;
  const cws = capChars.map((ch) => ctx.measureText(ch).width);
  let ccx = W / 2 - (cws.reduce((a, b) => a + b, 0) + cgap * (capChars.length - 1)) / 2;
  const cxs = cws.map((w) => { const x = ccx; ccx += w + cgap; return x; });
  const capBase = base + fs * 0.62;

  /* điểm lao vào: bụng chữ "o" đầu tiên */
  const C = { x: W / 2, y: H / 2 };
  const oi = chars.findIndex((ch) => ch === 'o' || ch === 'O');
  const hole = probeHole(oi >= 0 ? chars[oi] : 'o');
  const F = { x: (oi >= 0 ? xs[oi] + ws[oi] / 2 : W / 2) + hole.x * fs, y: base + hole.y * fs };
  const zEnd = Math.min(Math.max((1.15 * Math.hypot(W, H)) / (hole.d * fs), 6), 60);
  const lzMax = Math.log(zEnd);

  /** vẽ lại mặt nạ chữ theo hệ số phóng sc và vị trí điểm lao vào trên màn hình (Sx, Sy) */
  const draw = (sc, Sx, Sy) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(sc, 0, 0, sc, Sx - sc * F.x, Sy - sc * F.y);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = `600 ${fs}px 'Be Vietnam Pro'`;
    chars.forEach((ch, i) => ctx.fillText(ch, xs[i], base));
    if (capChars.length) {
      ctx.font = `600 ${cs}px 'Be Vietnam Pro'`;
      capChars.forEach((ch, i) => ctx.fillText(ch, cxs[i], capBase));
    }
    maskTex.needsUpdate = true;
  };
  draw(1, F.x, F.y);

  const uniforms = {
    uAtlas: { value: filmAtlas.texture },
    uGrid: { value: new THREE.Vector2(filmAtlas.cols, filmAtlas.rows) },
    uN: { value: filmAtlas.count },
    uAspect: { value: aspect },
    uTime: { value: 0 },
    uZoom: { value: 1.06 },                         // khớp độ zoom của ảnh cuối trong preloader
    uBg: { value: 0 },                              // độ nhoè của nền (lấy nét)
    uDim: { value: 1 },                             // độ sáng của nền
    uShift: { value: new THREE.Vector2() },         // lệch nền theo camera: nền ở xa nên lệch ít hơn thế giới trong chữ
    uFocus: { value: new THREE.Vector2(0.5, 0.5) }, // điểm lao vào trên màn hình
    uDive: { value: 1 },                            // hệ số zoom của ảnh nền khi lao vào
    uDiveP: { value: 0 },                           // tiến độ lao vào 0..1
    uMask: { value: maskTex },
    uTexel: { value: new THREE.Vector2(1 / W, 1 / H) },
    uReveal: { value: 0 },                          // 0 = chưa có chữ, 1 = chữ đã chảy ra hết (từ giữa sang hai bên)
    uBlur: { value: 1 },                            // 1 = các giọt dính nhau, 0 = chữ rõ nét
    uWarp: { value: 1 },                            // độ lượn sóng của mép chữ
    uSweep: { value: -0.6 },                        // vệt sáng quét qua chữ (-0.6 = chưa tới, 1.6 = đã qua)
    uRipC: { value: new THREE.Vector2(0.5, 0.5) },  // tâm gợn sóng (toạ độ màn hình 0..1)
    uRipR: { value: 0 },                            // bán kính gợn sóng 0 → 1
    uRipA: { value: 0 },                            // độ mạnh gợn sóng
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      ${PHOTO_GLSL}
      uniform sampler2D uMask;
      uniform vec2 uTexel, uRipC;
      uniform float uDim, uDiveP, uReveal, uBlur, uWarp, uSweep, uRipR, uRipA;
      varying vec2 vUv;
      float st_hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float fr = floor(uTime * 24.0);

        /* chữ chảy ra từ giữa sang hai bên, mép sóng lượn; lúc đầu các giọt dính nhau (mip nhoè), rõ nét dần */
        vec2 wuv = vUv + uWarp * 0.006 * vec2(sin(vUv.y * 16.0 + uTime * 1.6) + sin(vUv.x * 9.0 - uTime), cos(vUv.x * 13.0 + uTime * 1.3));
        float wob = 0.03 * sin(vUv.y * 13.0 + uTime * 2.2) + 0.018 * sin(vUv.y * 29.0 - uTime * 3.1);
        float hw = mix(0.0, 0.75, uReveal);
        float rev = 1.0 - smoothstep(hw - 0.08, hw, abs(vUv.x - 0.5) + wob);
        float lvl = mix(0.0, 4.5, uBlur);
        float th = mix(0.5, 0.22, uBlur);
        float aS = texture2D(uMask, wuv, lvl).a * rev;
        float m = smoothstep(th - 0.06, th + 0.06, aS);                 // 1 = bên trong chữ (ô cửa nhìn vào thế giới)

        /* kính lỏng: độ dốc của chữ đã làm mờ cho viền sáng và thấu kính */
        float bM = max(3.0, lvl), bW = max(5.5, lvl + 1.0);
        float aM = texture2D(uMask, wuv, bM).a * rev;
        float aW = texture2D(uMask, wuv, bW).a * rev;
        vec2 e = uTexel * 5.0;
        vec2 g = vec2(
          texture2D(uMask, wuv + vec2(e.x, 0.0), bM).a - texture2D(uMask, wuv - vec2(e.x, 0.0), bM).a,
          texture2D(uMask, wuv + vec2(0.0, e.y), bM).a - texture2D(uMask, wuv - vec2(0.0, e.y), bM).a) * rev;
        float edge = pow(clamp(1.0 - abs(aM - 0.5) * 2.0, 0.0, 1.0), 2.0);
        vec2 gd = g / (length(g) + 1e-4);
        float lit = 0.5 + 0.5 * dot(gd, vec2(0.6, -0.8));

        /* ảnh nền: gợn sóng nước, phồng lên quanh chữ như thấu kính, tối mép như đèn máy chiếu, hạt phim */
        vec2 rd = vUv - uRipC;
        float band = length(rd * vec2(uAspect, 1.0)) - uRipR * 1.4;
        float wave = sin(band * 48.0) * exp(-band * band * 70.0) * uRipA;
        vec2 ps = vUv + rd / (length(rd) + 1e-4) * wave * 0.02 + g * (0.05 * smoothstep(0.0, 0.5, aW));
        vec3 c = photo(ps, uBg + uDiveP * uDiveP * 2.0);
        c *= 1.0 + wave * 0.4;
        float vg = 1.0 - smoothstep(0.15, 1.2, length((vUv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.1)));
        c *= mix(0.3, 1.15, vg);
        c *= uDim * (0.95 + 0.1 * ph_hash(fr * 1.7));
        c += (st_hash2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.07;

        /* viền sáng ấm của kính và vệt sáng quét qua chữ */
        vec3 warm = vec3(1.0, 0.88, 0.65);
        float sw = 1.0 - smoothstep(0.0, 0.07, abs(vUv.x * 0.8 + vUv.y * 0.55 - uSweep));
        vec3 outCol = c + warm * (edge * lit * 1.1 + edge * 0.18) * (1.0 - m) + warm * sw * 0.35 * smoothstep(0.2, 0.8, aM);

        /* bên trong chữ: trong suốt để thấy thế giới phía sau, chỉ giữ lại một viền kính sáng ôm theo nét chữ */
        float rimA = clamp(edge * (0.5 + lit) * 1.1, 0.0, 1.0);
        float alpha = 1.0 - m * (1.0 - rimA);
        vec3 inCol = vec3(1.0, 0.92, 0.75) * (0.55 + 0.45 * lit);
        gl_FragColor = vec4(mix(outCol, inCol, m), alpha);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  const dive = { lz: 0 };                            // gsap điều khiển: 0 → lzMax là cú lao vào lỗ chữ
  return {
    mesh,
    uniforms,
    dive,
    lzMax,
    /** mỗi khung: cập nhật tỉ lệ màn hình; khi đang lao vào thì vẽ lại chữ phóng to và dịch điểm lao vào về giữa màn hình */
    update() {
      uniforms.uAspect.value = camera.aspect;
      if (dive.lz <= 0) return;
      const z = Math.exp(dive.lz), pr = dive.lz / lzMax, q = 1 - smooth(0, 0.85, pr);
      const Sx = C.x + q * (F.x - C.x), Sy = C.y + q * (F.y - C.y);
      draw(z, Sx, Sy);
      uniforms.uFocus.value.set(Sx / W, 1 - Sy / H);
      uniforms.uDive.value = Math.pow(z, 0.3);       // ảnh nền zoom chậm hơn chữ: có chiều sâu
      uniforms.uDiveP.value = pr;
    },
    /** thả một gợn sóng nước từ điểm `at` (toạ độ màn hình 0..1) với độ mạnh amp, lan trong dur giây */
    ripple(at = [0.5, 0.5], amp = 1, dur = 2.4) {
      uniforms.uRipC.value.set(at[0], at[1]);
      gsap.killTweensOf([uniforms.uRipR, uniforms.uRipA]);
      gsap.fromTo(uniforms.uRipR, { value: 0 }, { value: 1, duration: dur, ease: 'power2.out' });
      gsap.fromTo(uniforms.uRipA, { value: amp }, { value: 0, duration: dur, ease: 'power1.in' });
    },
    /** giải phóng mọi thứ, kể cả ảnh phim của preloader */
    dispose() {
      gsap.killTweensOf([uniforms.uRipR, uniforms.uRipA]);
      mesh.geometry.dispose();
      mesh.material.dispose();
      maskTex.dispose();
      filmAtlas.texture?.dispose();
      filmAtlas.texture = null;
    },
  };
}