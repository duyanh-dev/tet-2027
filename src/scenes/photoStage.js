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
  uniform vec2 uGrid, uShift, uFocus, uPan;
  uniform float uN, uAspect, uTime, uZoom, uBg, uDive, uKb;
  float ph_hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  vec3 ph_grade(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.6);
    c *= vec3(1.12, 0.98, 0.78);
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.5);
    c += (1.0 - l) * vec3(0.0, 0.03, 0.04);
    return clamp(c * 0.94 + 0.03, 0.0, 1.0);
  }
  /* màu thô của ảnh (chưa chỉnh màu phim) để có thể lấy nhiều mẫu rồi chỉnh màu một lần; uKb, uPan do JS tính sẵn mỗi khung */
  vec3 photoRaw(vec2 s, float lod){
    s += uShift;
    vec2 uv = 0.5 + (s - 0.5) / uZoom;
    uv = uFocus + (uv - uFocus) / uDive;
    float ca = 1.6;
    vec2 k = uAspect > ca ? vec2(1.0, ca / uAspect) : vec2(uAspect / ca, 1.0);
    vec2 l = 0.5 + (uv - 0.5) * k;
    l = clamp(0.5 + (l - 0.5) / uKb + uPan, 0.03, 0.97);
    vec2 a = vec2(l.x / uGrid.x, 1.0 - (1.0 - l.y) / uGrid.y);
    return textureLod(uAtlas, a, max(lod, 0.0)).rgb;
  }
  vec3 photo(vec2 s, float bias){ return ph_grade(photoRaw(s, bias)); }`;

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
 * - Mỗi chữ là một giọt nước rơi xuống bức ảnh: rơi từ trên xuống và bị kéo dài, bẹp xuống khi chạm rồi nảy lại như chất lỏng;
 *   mỗi lần chạm toả một gợn sóng lên ảnh (tối đa 8 gợn cùng lúc) và gọi onLand(i). Lúc đầu các giọt dính nhau (uBlur) rồi rõ nét dần,
 *   sau đó các chữ khẽ nhấp nhô như nổi trên mặt nước.
 * - Mép chữ là kính lỏng: ảnh phồng lên quanh chữ như thấu kính, tách sắc nhẹ, viền sáng ấm, vệt sáng quét qua (uSweep).
 * - dive.lz điều khiển cú lao vào lỗ chữ "o": chữ phóng to, ảnh nền zoom chậm hơn tạo chiều sâu, tới khi lỗ phủ kín màn hình.
 * - ripple() thả gợn sóng nước lên bức ảnh.
 * Vẽ trước cùng lớp ảnh preloader (renderOrder 1000 < 9999) và sau mọi vật của cảnh.
 * Trả về null nếu preloader không có ảnh.
 */
export function createPhotoStage(camera, text = 'Hello, Spring', caption = '') {
  if (!filmAtlas.texture) return null;
  const aspect = camera.aspect;
  const long = matchMedia('(pointer: coarse)').matches ? 768 : 1024;   // thiết bị cảm ứng dùng mặt nạ nhỏ hơn cho nhẹ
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

  /* nhịp rơi của từng chữ (giây): chữ i bắt đầu rơi lúc i*STEP, rơi trong FALL, rồi nảy lại trong SETTLE */
  const STEP = 0.1, FALL = 0.55, SETTLE = 0.5;
  const introTotal = (chars.length - 1) * STEP + FALL + SETTLE + 0.2;
  const intro = { t: 0 };                            // gsap điều khiển: 0 → introTotal
  const landed = chars.map(() => false);
  const beat = { k: 0 };                             // gsap điều khiển: 0 → 1 là nhịp co lại của cả dòng chữ ngay trước cú lao
  const drops = [];                                  // giọt nhỏ bắn tung ra mỗi khi một chữ chạm ảnh: { x, y, vx, vy, r, age, life } (toạ độ canvas)

  /* điểm lao vào: bụng chữ "o" đầu tiên */
  const C = { x: W / 2, y: H / 2 };
  const oi = chars.findIndex((ch) => ch === 'o' || ch === 'O');
  const hole = probeHole(oi >= 0 ? chars[oi] : 'o');
  const F = { x: (oi >= 0 ? xs[oi] + ws[oi] / 2 : W / 2) + hole.x * fs, y: base + hole.y * fs };
  const zEnd = Math.min(Math.max((1.15 * Math.hypot(W, H)) / (hole.d * fs), 6), 60);
  const lzMax = Math.log(zEnd);

  /** vẽ lại mặt nạ chữ theo hệ số phóng sc và vị trí điểm lao vào trên màn hình (Sx, Sy); mỗi chữ có trạng thái rơi riêng */
  const draw = (sc, Sx, Sy, bobK = 1, roll = 0, pre = 1) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(C.x, C.y);                                           // camera nghiêng khi lao vào: xoay cả mặt nạ quanh tâm màn hình
    ctx.rotate(roll);
    ctx.translate(-C.x, -C.y);
    ctx.translate(C.x, C.y);                                           // nhịp co lại trước cú lao: thu nhỏ cả dòng chữ quanh tâm màn hình
    ctx.scale(pre, pre);
    ctx.translate(-C.x, -C.y);
    ctx.transform(sc, 0, 0, sc, Sx - sc * F.x, Sy - sc * F.y);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = `600 ${fs}px 'Be Vietnam Pro'`;
    chars.forEach((ch, i) => {
      const p = intro.t - i * STEP;
      if (p <= 0) return;                                              // chưa tới lượt rơi
      let yOff = 0, sy = 1;
      if (p < FALL) {                                                  // đang rơi: nhanh dần, bị kéo dài theo chiều rơi
        const k = p / FALL;
        yOff = -fs * 1.5 * (1 - k * k);
        sy = 1 + 0.4 * k;
      } else {                                                         // chạm ảnh: bẹp xuống rồi nảy lại như giọt nước, tắt dần
        const q = Math.min((p - FALL) / SETTLE, 1.5);
        const c = Math.cos(q * 13);
        sy = 1 + (c > 0 ? 0.4 : 0.75) * Math.exp(-4.5 * q) * c;
      }
      const sx = 1 / Math.sqrt(sy);                                    // giữ thể tích: cao ra thì hẹp lại
      const settled = smooth(FALL + SETTLE * 0.6, FALL + SETTLE * 1.4, p);
      const bob = Math.sin(uniforms.uTime.value * 1.5 + i * 0.7) * fs * 0.012 * settled * bobK;   // nhấp nhô nhẹ như nổi trên nước
      ctx.save();
      ctx.translate(xs[i] + ws[i] / 2, base + yOff + bob);
      ctx.scale(sx, sy);
      ctx.fillText(ch, -ws[i] / 2, 0);
      ctx.restore();
    });
    ctx.fillStyle = '#fff';
    for (const d of drops) {                                           // giọt bắn ra cũng là những ô cửa nhỏ nhìn vào thế giới, nhỏ dần khi bay
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (1 - 0.5 * (d.age / d.life)), 0, Math.PI * 2);
      ctx.fill();
    }
    if (capChars.length) {                                             // dòng phụ hiện dần, nổi lên sau khi các chữ đã chạm
      const capA = smooth(introTotal - 1.1, introTotal - 0.2, intro.t);
      if (capA > 0.001) {
        ctx.globalAlpha = capA;
        ctx.font = `600 ${cs}px 'Be Vietnam Pro'`;
        capChars.forEach((ch, i) => ctx.fillText(ch, cxs[i], capBase + (1 - capA) * cs));
        ctx.globalAlpha = 1;
      }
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
    uRip2C: { value: new THREE.Vector2(0.5, 0.5) }, // gợn sóng thứ hai (theo con trỏ)
    uRip2R: { value: 0 },
    uRip2A: { value: 0 },
    uTint: { value: 0.6 },                          // phủ màu phim cũ lên thế giới nhìn qua chữ (0 = màu đầy đủ)
    uHot: { value: 0 },                             // độ sáng lên của chữ "o" ngay trước cú lao
    uHotC: { value: new THREE.Vector2(F.x / W, 1 - F.y / H) },   // tâm chữ "o" trên màn hình
    uHotR: { value: (0.34 * fs) / H },              // bán kính vùng sáng quanh chữ "o"
    uRoll: { value: 0 },                            // góc nghiêng của ảnh nền khi lao vào (rad)
    uKb: { value: 1.1 },                            // hệ số Ken Burns của ảnh, JS tính sẵn mỗi khung
    uPan: { value: new THREE.Vector2() },           // độ trôi nhẹ của ảnh, JS tính sẵn mỗi khung
    uQ: { value: 1 },                               // chất lượng: 1 = đầy đủ, 0 = giảm (tắt tách sắc, bớt mẫu mờ xuyên tâm)
    uRipCnt: { value: 0 },                          // số gợn sóng đang lan trong uRipN
    uRipN: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },   // gợn sóng mỗi lần một chữ chạm ảnh: (x, y, bán kính 0..1, độ mạnh)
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
      uniform vec2 uTexel, uRipC, uRip2C, uHotC;
      uniform vec4 uRipN[8];
      uniform float uRoll, uTint, uHot, uHotR, uDim, uDiveP, uReveal, uBlur, uWarp, uSweep, uRipR, uRipA, uRip2R, uRip2A, uQ, uRipCnt;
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
        float bM = max(3.0, lvl), bW = max(5.5, lvl + 1.0);
        float aW = textureLod(uMask, wuv, bW).a * rev;
        float aS = 0.0, aM = 0.0;
        vec2 g = vec2(0.0);
        if (aW > 0.002) {                                               // chỉ những điểm ở gần chữ mới cần các lần lấy mẫu còn lại (phần lớn màn hình bỏ qua)
          vec2 e = uTexel * 5.0;
          aS = textureLod(uMask, wuv, lvl).a * rev;
          aM = textureLod(uMask, wuv, bM).a * rev;
          g = vec2(
            textureLod(uMask, wuv + vec2(e.x, 0.0), bM).a - textureLod(uMask, wuv - vec2(e.x, 0.0), bM).a,
            textureLod(uMask, wuv + vec2(0.0, e.y), bM).a - textureLod(uMask, wuv - vec2(0.0, e.y), bM).a) * rev;
        }
        float m = smoothstep(th - 0.06, th + 0.06, aS);                 // 1 = bên trong chữ (ô cửa nhìn vào thế giới)
        float edge = pow(clamp(1.0 - abs(aM - 0.5) * 2.0, 0.0, 1.0), 2.0);
        vec2 gd = g / (length(g) + 1e-4);
        float lit = 0.5 + 0.5 * dot(gd, vec2(0.6, -0.8));

        /* ảnh nền: gợn sóng nước (theo kịch bản, theo con trỏ và mỗi lần một chữ chạm ảnh), phồng lên quanh chữ như thấu kính,
           tách sắc nhẹ theo mép kính, mờ xuyên tâm khi lao vào, tối mép như đèn máy chiếu, hạt phim */
        vec2 disp = vec2(0.0);
        float hl = 0.0;
        if (uRipA > 0.001) {
          vec2 rd = vUv - uRipC;
          float band = length(rd * vec2(uAspect, 1.0)) - uRipR * 1.4;
          float wave = sin(band * 48.0) * exp(-band * band * 70.0) * uRipA;
          disp += rd / (length(rd) + 1e-4) * wave * 0.02;
          hl += wave;
        }
        if (uRip2A > 0.001) {
          vec2 rd2 = vUv - uRip2C;
          float band2 = length(rd2 * vec2(uAspect, 1.0)) - uRip2R * 0.7;
          float wave2 = sin(band2 * 60.0) * exp(-band2 * band2 * 120.0) * uRip2A;
          disp += rd2 / (length(rd2) + 1e-4) * wave2 * 0.015;
          hl += wave2;
        }
        for (int i = 0; i < 8; i++) {                                   // chỉ duyệt các gợn đang lan
          if (float(i) >= uRipCnt) break;
          vec4 r = uRipN[i];
          vec2 rn = vUv - r.xy;
          float bn = length(rn * vec2(uAspect, 1.0)) - r.z * 0.85;
          float wn = sin(bn * 55.0) * exp(-bn * bn * 80.0) * r.w;
          disp += rn / (length(rn) + 1e-4) * wn * 0.016;
          hl += wn;
        }
        vec2 ps = vUv + disp + g * (0.05 * smoothstep(0.0, 0.5, aW));
        vec2 pc = (ps - 0.5) * vec2(uAspect, 1.0);                      // xoay ảnh nền theo camera nghiêng
        float cr = cos(uRoll), sr = sin(uRoll);
        ps = vec2(cr * pc.x - sr * pc.y, sr * pc.x + cr * pc.y) / vec2(uAspect, 1.0) + 0.5;
        float bias = uBg + uDiveP * uDiveP * 2.0;
        vec3 raw;
        if (uDiveP > 0.01) {                                           // lao vào: mờ xuyên tâm như đang bay với tốc độ cao (máy yếu thì ít mẫu hơn)
          int taps = uQ > 0.5 ? 7 : 4;
          vec3 acc = vec3(0.0);
          for (int k = 0; k < 7; k++) {
            if (k >= taps) break;
            acc += photoRaw(ps + (ps - uFocus) * (float(k) / float(taps - 1)) * 0.07 * uDiveP, bias);
          }
          raw = acc / float(taps);
        } else if (uQ > 0.5 && aW > 0.02) {                            // gần chữ: tách sắc nhẹ theo mép kính
          vec2 ca = g * 0.004;
          raw = vec3(photoRaw(ps + ca, bias).r, photoRaw(ps, bias).g, photoRaw(ps - ca, bias).b);
        } else {
          raw = photoRaw(ps, bias);
        }
        vec3 c = ph_grade(raw);
        c *= 1.0 + hl * 0.4;
        float vg = 1.0 - smoothstep(0.15, 1.2, length((vUv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.1)));
        c *= mix(0.3, 1.15, vg);
        c *= uDim * (0.95 + 0.1 * ph_hash(fr * 1.7));
        c += (st_hash2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.07;

        /* viền sáng ấm của kính và vệt sáng quét qua chữ */
        vec3 warm = vec3(1.0, 0.88, 0.65);
        float sw = 1.0 - smoothstep(0.0, 0.07, abs(vUv.x * 0.8 + vUv.y * 0.55 - uSweep));
        float hot = uHot * (1.0 - smoothstep(0.0, uHotR, length((vUv - uHotC) * vec2(uAspect, 1.0))));   // chữ "o" sáng lên ngay trước cú lao
        vec3 outCol = c + warm * (edge * (1.0 + hot * 2.5) * lit * 1.1 + edge * 0.18) * (1.0 - m) + warm * sw * 0.35 * smoothstep(0.2, 0.8, aM);

        /* bên trong chữ: gần như trong suốt để thấy thế giới phía sau; giữ một viền kính sáng ôm nét chữ, một vệt phản chiếu mờ lướt qua,
           và một lớp màu phim cũ (uTint) phủ lên thế giới, bung ra đủ màu khi lao vào; chữ "o" lên màu trước */
        float rimA = clamp(edge * (1.0 + hot * 1.5) * (0.5 + lit) * 1.1, 0.0, 1.0);
        float bp = fract(vUv.x * 0.6 + vUv.y * 0.45 - uTime * 0.05);
        float refl = (1.0 - smoothstep(0.0, 0.07, abs(bp - 0.5))) * 0.16 * uReveal;   // phản chiếu mờ lướt chậm qua mặt kính của chữ
        float glassA = max(rimA, refl);
        float aIn = max(glassA, uTint * (1.0 - hot));
        float alpha = 1.0 - m * (1.0 - aIn);
        vec3 inCol = vec3(1.0, 0.92, 0.75) * (0.55 + 0.45 * lit);
        vec3 tintCol = vec3(0.42, 0.33, 0.24);
        vec3 cIn = mix(tintCol, inCol, clamp(glassA / max(aIn, 1e-3), 0.0, 1.0));
        gl_FragColor = vec4(mix(outCol, cIn, m), alpha);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  const dive = { lz: 0 };                            // gsap điều khiển: 0 → lzMax là cú lao vào lỗ chữ
  const ripN = [];                                   // gợn sóng của các lần chạm: { x, y, age, dur, amp }
  let lastNow = performance.now();
  let lastDraw = 0;                                  // lần cuối vẽ lại mặt nạ chữ
  const hf = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };   // giống ph_hash bên shader
  const api = {
    mesh,
    uniforms,
    dive,
    intro,
    introTotal,
    onLand: null,                                    // gọi mỗi khi một chữ chạm ảnh: onLand(i)
    beat,                                            // beat.k: 0 → 1 là nhịp co lại của cả dòng chữ trước cú lao
    holeUV: [F.x / W, 1 - F.y / H],                  // tâm bụng chữ "o" trên màn hình (0..1), để thả gợn sóng
    roll: 0,                                         // góc nghiêng camera hiện tại (rad), để liquid.js xoay camera cùng chiều
    /** 1 = đầy đủ, 0 = giảm chất lượng cho máy yếu: tắt tách sắc, bớt mẫu mờ xuyên tâm, vẽ mặt nạ thưa hơn */
    setQuality(q) { uniforms.uQ.value = q; },
    lzMax,
    /** mỗi khung: gợn sóng lan dần, các chữ rơi/nảy và toả gợn khi chạm ảnh; khi lao vào thì phóng to chữ và dịch điểm lao vào về giữa màn hình */
    update() {
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;
      uniforms.uAspect.value = camera.aspect;
      const t = uniforms.uTime.value;                  // các hằng số chỉ phụ thuộc thời gian: tính một lần mỗi khung thay vì mỗi điểm ảnh
      uniforms.uKb.value = 1.1 + 0.05 * Math.sin(t * 0.2);
      const pk = 0.05 * Math.sin(t * 0.13);
      uniforms.uPan.value.set((hf(1) - 0.5) * pk, (hf(2) - 0.5) * pk);
      for (let i = ripN.length - 1; i >= 0; i--) { ripN[i].age += dt; if (ripN[i].age >= ripN[i].dur) ripN.splice(i, 1); }
      for (let i = 0; i < 8; i++) {                  // gợn mới nhất xếp trước
        const r = ripN[ripN.length - 1 - i];
        if (!r) { uniforms.uRipN.value[i].set(0, 0, 0, 0); continue; }
        const k = r.age / r.dur;
        uniforms.uRipN.value[i].set(r.x, r.y, 1 - (1 - k) * (1 - k), r.amp * (1 - k) * (1 - k));
      }
      uniforms.uRipCnt.value = ripN.length;
      if (intro.t <= 0 && dive.lz <= 0) return;
      for (let k = drops.length - 1; k >= 0; k--) {   // giọt bắn bay theo quỹ đạo, chịu trọng lực
        const d = drops[k];
        d.age += dt; d.vy += fs * 6 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.age >= d.life) drops.splice(k, 1);
      }
      chars.forEach((ch, i) => {                      // chữ nào vừa chạm ảnh thì toả gợn sóng
        if (landed[i] || intro.t - i * STEP < FALL) return;
        landed[i] = true;
        if (ch.trim()) {
          api.splash([(xs[i] + ws[i] / 2) / W, 1 - (base - fs * 0.3) / H], 0.9, 1.8);
          for (let k = 0; k < 7; k++) {               // chạm ảnh: giọt nhỏ bắn tung lên
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = fs * (1 + Math.random() * 1.6);
            drops.push({ x: xs[i] + ws[i] * (0.2 + Math.random() * 0.6), y: base, vx: Math.cos(ang) * sp * 0.6, vy: Math.sin(ang) * sp, r: fs * (0.014 + Math.random() * 0.03), age: 0, life: 0.7 + Math.random() * 0.5 });
          }
          api.onLand?.(i);
        }
      });
      let sc = 1, Sx = F.x, Sy = F.y, bobK = 1, roll = 0;
      const pre = 1 - 0.04 * beat.k;                 // nhịp co lại của cả dòng chữ trước cú lao
      if (dive.lz > 0) {
        const pr = dive.lz / lzMax;
        sc = Math.exp(dive.lz);
        const q = 1 - smooth(0, 0.85, pr);
        Sx = C.x + q * (F.x - C.x); Sy = C.y + q * (F.y - C.y);
        bobK = 1 - smooth(0, 0.3, pr);               // bớt nhấp nhô khi lao vào để lỗ chữ "o" vào đúng tâm
        roll = 0.16 * Math.sin(Math.PI * pr);        // nghiêng tối đa khoảng 9 độ giữa cú lao vào, về 0 khi lỗ phủ kín màn hình
        const dx = (Sx - C.x) * pre, dy = (Sy - C.y) * pre;          // điểm lao vào sau khi xoay quanh tâm màn hình
        const Rx = C.x + dx * Math.cos(roll) - dy * Math.sin(roll), Ry = C.y + dx * Math.sin(roll) + dy * Math.cos(roll);
        uniforms.uFocus.value.set(Rx / W, 1 - Ry / H);
        uniforms.uDive.value = Math.pow(sc, 0.3);    // ảnh nền zoom chậm hơn chữ: có chiều sâu
        uniforms.uDiveP.value = pr;
      }
      uniforms.uRoll.value = roll;
      api.roll = roll;
      const lowQ = uniforms.uQ.value < 0.5;
      const busy = dive.lz > 0 || drops.length > 0 || intro.t < introTotal;   // đang rơi, bắn hoặc lao vào: vẽ mượt; chỉ nhấp nhô thì vẽ thưa hơn
      if (now - lastDraw >= (busy ? (lowQ ? 33 : 0) : (lowQ ? 66 : 50))) { draw(sc, Sx, Sy, bobK, roll, pre); lastDraw = now; }
    },
    /** gợn sóng nhỏ mỗi lần một chữ chạm ảnh (khe riêng, tối đa 8 cái cùng lúc, không đè lên ripple/ripple2) */
    splash(at, amp = 0.9, dur = 1.8) {
      ripN.push({ x: at[0], y: at[1], age: 0, dur, amp });
      if (ripN.length > 8) ripN.shift();
    },
    /** thả một gợn sóng nước từ điểm `at` (toạ độ màn hình 0..1) với độ mạnh amp, lan trong dur giây */
    ripple(at = [0.5, 0.5], amp = 1, dur = 2.4) {
      uniforms.uRipC.value.set(at[0], at[1]);
      gsap.killTweensOf([uniforms.uRipR, uniforms.uRipA]);
      gsap.fromTo(uniforms.uRipR, { value: 0 }, { value: 1, duration: dur, ease: 'power2.out' });
      gsap.fromTo(uniforms.uRipA, { value: amp }, { value: 0, duration: dur, ease: 'power1.in' });
    },
    /** gợn nước nhỏ theo con trỏ (nhẹ hơn ripple, có khe riêng nên không đè lên các gợn sóng theo kịch bản) */
    ripple2(at, amp = 0.4, dur = 1.6) {
      uniforms.uRip2C.value.set(at[0], at[1]);
      gsap.killTweensOf([uniforms.uRip2R, uniforms.uRip2A]);
      gsap.fromTo(uniforms.uRip2R, { value: 0 }, { value: 1, duration: dur, ease: 'power2.out' });
      gsap.fromTo(uniforms.uRip2A, { value: amp }, { value: 0, duration: dur, ease: 'power1.in' });
    },
    /** giải phóng mọi thứ, kể cả ảnh phim của preloader */
    dispose() {
      gsap.killTweensOf([uniforms.uRipR, uniforms.uRipA, uniforms.uRip2R, uniforms.uRip2A]);
      mesh.geometry.dispose();
      mesh.material.dispose();
      maskTex.dispose();
      filmAtlas.texture?.dispose();
      filmAtlas.texture = null;
    },
  };
  return api;
}