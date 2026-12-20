import * as THREE from 'three';
import gsap from 'gsap';

/* ───────────────────────── Cấu hình ─────────────────────────
 * PHOTOS : ảnh nền. ẢNH ĐẦU TIÊN LÀ ẢNH CHÍNH: lao xuyên qua lỗ số 6 là thấy nó, bấm máy chớp một cái, và nó cũng là ảnh đầu tiên của cuộn phim chạy sau đó.
 *          Hiện là ảnh free của picsum.photos để chạy thử. Có ảnh thật thì bỏ vào public/photos rồi đổi thành
 *          ['/photos/main.jpg', '/photos/2.jpg', ...] (3 – 9 ảnh, ảnh ngang càng tốt).
 * END_YEAR / YEARS_BACK : năm chạy từ (END_YEAR - YEARS_BACK) tới END_YEAR. Muốn chạy tới năm mới thì +1.
 * SPEED  : 1 = ~18s. Lớn hơn thì nhanh hơn.
 * SOUND  : bật/tắt tiếng máy chiếu; VOLUME: 0 – 1.
 */
const PHOTOS = Array.from({ length: 6 }, (_, i) => `https://picsum.photos/seed/film-${i + 1}/1280/800`);
const END_YEAR = new Date().getFullYear();
const YEARS_BACK = 14;
const SPEED = 1;
const SOUND = true;
const VOLUME = 0.7;

/** Ảnh phim dùng chung: preloader nạp xong thì chia sẻ cho chữ "Hello, Spring" (chữ sẽ tự giải phóng sau khi mở màn) */
export const filmAtlas = { texture: null, cols: 3, rows: 2, count: 1 };

/** smoothstep phía JS (dùng cho cột số quay) */
const smooth = (a, b, x) => { const k = Math.min(Math.max((x - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); };

/* ───────────────────────── Âm thanh: máy chiếu phim xưa (tổng hợp bằng Web Audio, không cần file) ───────────────────────── */
/** Tạo bộ âm thanh máy chiếu; trả về các hàm start / setRate / shutter / thunk / whoosh / stop (null nếu trình duyệt không hỗ trợ) */
function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch { return null; }
  const sr = ctx.sampleRate;
  const out = ctx.createGain();
  out.gain.value = VOLUME;
  out.connect(ctx.destination);

  /** buffer nhiễu trắng dài `sec` giây */
  const noise = (sec) => {
    const b = ctx.createBuffer(1, Math.floor(sr * sec), sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };

  // vòng 1 giây: 24 khung/giây, mỗi khung có tiếng cựa của móc kéo phim, tiếng thịch trầm và tiếng cánh quạt chắn sáng
  const loop = ctx.createBuffer(1, sr, sr);
  const d = loop.getChannelData(0);
  /** cộng một xung âm (hàm fn theo thời gian x) vào vòng lặp tại thời điểm t */
  const add = (t, len, fn) => {
    const s = Math.floor(t * sr);
    for (let i = 0; i < len * sr; i++) d[(s + i) % d.length] += fn(i / sr);
  };
  const FPS = 24;
  for (let f = 0; f < FPS; f++) {
    const t = f / FPS, amp = 0.7 + 0.3 * Math.random();
    add(t, 0.014, (x) => (Math.random() * 2 - 1) * 0.5 * amp * Math.exp(-x / 0.003));
    add(t, 0.05, (x) => Math.sin(6.2832 * 80 * x) * 0.33 * amp * Math.exp(-x / 0.014));
    add(t + 0.5 / FPS, 0.01, (x) => (Math.random() * 2 - 1) * 0.2 * Math.exp(-x / 0.0025));
  }
  for (let i = 0; i < d.length; i++) d[i] += (Math.random() * 2 - 1) * 0.03;   // hạt phim rì rì

  const proj = ctx.createGain();
  proj.gain.value = 0;
  proj.connect(out);
  const src = ctx.createBufferSource();
  src.buffer = loop; src.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4500;
  src.connect(hp).connect(lp).connect(proj);

  // tiếng mô-tơ ù nhẹ, hơi chao
  const motor = ctx.createOscillator(); motor.type = 'sawtooth'; motor.frequency.value = 46;
  const motorLp = ctx.createBiquadFilter(); motorLp.type = 'lowpass'; motorLp.frequency.value = 140;
  const motorGain = ctx.createGain(); motorGain.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 1.2;
  lfo.connect(lfoGain).connect(motor.frequency);
  motor.connect(motorLp).connect(motorGain).connect(proj);

  let started = false;
  /** mở khoá AudioContext (trình duyệt chỉ cho phát tiếng sau lần chạm/bấm đầu tiên) */
  const unlock = () => { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); };
  const events = ['pointerdown', 'keydown', 'touchstart'];
  events.forEach((e) => addEventListener(e, unlock));
  unlock();

  return {
    /** bắt đầu tiếng máy chiếu chạy liên tục (cảnh hai) */
    start() {
      if (started) return;
      started = true;
      unlock();   // thử mở AudioContext ngay lúc cuộn phim chạy, phòng khi vẫn đang suspended
      src.start(); motor.start(); lfo.start();
      proj.gain.setTargetAtTime(1, ctx.currentTime, 0.35);
    },
    /** máy chiếu quay nhanh khi các năm chạy vụt qua, chậm lại khi số dừng */
    setRate(r) {
      if (!started) return;
      src.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.12);
      motor.frequency.setTargetAtTime(46 * r, ctx.currentTime, 0.12);
    },
    /** tiếng bấm máy ảnh: cạch – cạch */
    shutter() {
      const b = ctx.createBuffer(1, Math.floor(sr * 0.3), sr);
      const x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) {
        const t = i / sr, t2 = t - 0.075;
        x[i] = (Math.random() * 2 - 1) * 0.9 * Math.exp(-t / 0.004) + Math.sin(6.2832 * 150 * t) * 0.5 * Math.exp(-t / 0.02)
          + (t2 > 0 ? (Math.random() * 2 - 1) * 0.6 * Math.exp(-t2 / 0.005) + Math.sin(6.2832 * 110 * t2) * 0.3 * Math.exp(-t2 / 0.025) : 0);
      }
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 180;
      s.connect(f).connect(out); s.start();
    },
    /** tiếng thịch trầm khi màn chập lại */
    thunk() {
      const b = ctx.createBuffer(1, Math.floor(sr * 0.35), sr);
      const x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) {
        const t = i / sr;
        x[i] = Math.sin(6.2832 * 65 * t) * 0.9 * Math.exp(-t / 0.09) + (Math.random() * 2 - 1) * 0.25 * Math.exp(-t / 0.01);
      }
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      s.connect(f).connect(out); s.start();
    },
    /** tiếng gió vút khi lao xuyên qua số */
    whoosh(dur) {
      const s = ctx.createBufferSource(); s.buffer = noise(dur + 0.6);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(4200, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
      s.connect(f).connect(g).connect(out); s.start();
    },
    /** tắt tiếng máy chiếu và dọn dẹp */
    stop() {
      proj.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      events.forEach((e) => removeEventListener(e, unlock));
      setTimeout(() => ctx.close().catch(() => {}), 1500);
    },
  };
}

/* ───────────────────────── Màn ENTER ───────────────────────── */
/**
 * Màn "ENTER" tối giản, đơn sắc: nền đen, một vòng tròn nét mảnh và chữ "Enter" giãn chữ. Không màu, không trang trí.
 * Vòng tròn đồng thời là thanh tiến độ tải ảnh (nét trắng chạy quanh vòng).
 * Bấm vào: chữ mờ đi, vòng tròn co thành một điểm rồi giãn ra thành một đường ngang mảnh (cùng ngôn ngữ với khung mở ở cảnh hai), màn đen tan.
 * Trả về { progress(f), clicked, closed }: clicked = đã bấm (đúng lúc để mở khoá âm thanh), closed = màn đã tan hẳn.
 */
function createGate() {
  const style = document.createElement('style');
  style.textContent = `
  #enter-gate{position:fixed;inset:0;z-index:2147483000;background:#000;display:grid;place-items:center;overflow:hidden;color:#fff;font-family:'Be Vietnam Pro',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-tap-highlight-color:transparent;user-select:none;touch-action:manipulation}
  #enter-gate .btn{position:relative;width:128px;height:128px;border:0;padding:0;background:none;border-radius:50%;cursor:pointer;color:#fff;display:grid;place-items:center;outline:none}
  #enter-gate .ringbox{position:absolute;inset:0;pointer-events:none}
  #enter-gate .ring{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
  #enter-gate .ring circle{fill:none;stroke-width:1}
  #enter-gate .ring .bg{stroke:rgba(255,255,255,.2);transition:stroke .7s}
  #enter-gate .ring .prog{stroke:#fff}
  #enter-gate .btn:hover .ring .bg,#enter-gate .btn:focus-visible .ring .bg{stroke:rgba(255,255,255,.65)}
  #enter-gate .label{position:relative;font-size:11px;font-weight:400;letter-spacing:.42em;text-indent:.42em;text-transform:uppercase;color:rgba(255,255,255,.85);transition:letter-spacing .8s cubic-bezier(.2,.8,.2,1),text-indent .8s cubic-bezier(.2,.8,.2,1),color .5s}
  #enter-gate .btn:hover .label,#enter-gate .btn:focus-visible .label{letter-spacing:.58em;text-indent:.58em;color:#fff}
  #enter-gate .line{position:absolute;left:0;right:0;top:50%;height:1px;background:#fff;opacity:0;transform:scaleX(0);pointer-events:none}`;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'enter-gate';
  root.innerHTML = `
    <button class="btn" type="button" aria-label="Enter">
      <div class="ringbox"><svg class="ring" viewBox="0 0 128 128" aria-hidden="true"><circle class="bg" cx="64" cy="64" r="63"/><circle class="prog" cx="64" cy="64" r="63"/></svg></div>
      <span class="label">Enter</span>
    </button>
    <div class="line"></div>`;
  document.body.appendChild(root);

  const $ = (sel) => root.querySelector(sel);
  const btn = $('.btn'), ringbox = $('.ringbox'), label = $('.label'), prog = $('.prog'), line = $('.line');
  const CIRC = 2 * Math.PI * 63;
  prog.style.strokeDasharray = CIRC;
  prog.style.strokeDashoffset = CIRC;

  // vào cảnh: vòng tròn và chữ hiện chậm, không hiệu ứng thừa
  gsap.fromTo(ringbox, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 2, ease: 'expo.out', delay: 0.3 });
  gsap.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 2, ease: 'power2.out', delay: 0.6 });
  btn.addEventListener('pointerenter', () => gsap.to(ringbox, { scale: 1.08, duration: 0.9, ease: 'expo.out', overwrite: 'auto' }));
  btn.addEventListener('pointerleave', () => gsap.to(ringbox, { scale: 1, duration: 0.9, ease: 'expo.out', overwrite: 'auto' }));
  btn.addEventListener('pointerdown', () => gsap.to(ringbox, { scale: 0.96, duration: 0.25, ease: 'power2.out', overwrite: 'auto' }));

  let resolveClicked, resolveClosed, used = false;
  const clicked = new Promise((r) => { resolveClicked = r; });
  const closed = new Promise((r) => { resolveClosed = r; });

  /** bấm ENTER: mở khoá âm thanh ngay, chữ mờ đi, vòng co thành điểm, giãn thành đường ngang mảnh rồi màn đen tan */
  const enter = () => {
    if (used) return;
    used = true;
    removeEventListener('keydown', onKey);
    resolveClicked();
    gsap.timeline({ onComplete: () => { root.remove(); style.remove(); resolveClosed(); } })
      .to(label, { opacity: 0, duration: 0.45, ease: 'power2.out' }, 0)
      .to(ringbox, { scale: 0, duration: 0.9, ease: 'expo.inOut', overwrite: 'auto' }, 0.05)
      .fromTo(line, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'expo.inOut' }, 0.6)
      .to(line, { opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 1.4)
      .to(root, { opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 1.5);
  };
  const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } };
  addEventListener('keydown', onKey);
  btn.addEventListener('click', enter);

  return {
    /** nét trắng chạy quanh vòng theo số ảnh đã tải xong (f từ 0 tới 1) */
    progress(f) { gsap.to(prog, { strokeDashoffset: CIRC * (1 - f), duration: 0.8, ease: 'power2.out', overwrite: 'auto' }); },
    clicked,
    closed,
  };
}

/* ───────────────────────── Chuyển vào web thật ───────────────────────── */
/** Ẩn trước các phần tử có data-reveal để chúng không lộ ra trong lúc preloader chạy */
function hideReveal() {
  const els = document.querySelectorAll('[data-reveal]');
  if (els.length) gsap.set(els, { autoAlpha: 0 });
}

/** "Rửa ảnh": các phần tử data-reveal hiện dần từ tối, nhoè, ngả nâu về bình thường, lần lượt từng cái */
function developIn() {
  const els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  gsap.fromTo(els,
    { autoAlpha: 0, y: 18, filter: 'blur(14px) brightness(0.35) sepia(1)' },
    { autoAlpha: 1, y: 0, filter: 'blur(0px) brightness(1) sepia(0)', duration: 2, ease: 'power3.out', stagger: 0.18, delay: 0.4, clearProps: 'filter' });
}

/* ───────────────────────── Ảnh → atlas ───────────────────────── */
/** Tải một ảnh; lỗi hoặc quá 7 giây thì trả null */
const loadImage = (url) => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const timer = setTimeout(() => resolve(null), 7000);
  img.onload = () => { clearTimeout(timer); resolve(img); };
  img.onerror = () => { clearTimeout(timer); resolve(null); };
  img.src = url;
});

/** Ghép tất cả ảnh vào một tấm, mỗi ảnh một ô 768×480 (cắt kiểu cover). Ảnh lỗi → ô màu phim giả */
async function buildAtlas(urls, onProgress) {
  const cols = 3, rows = Math.ceil(urls.length / cols), cw = 768, ch = 480;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw; canvas.height = rows * ch;
  const x = canvas.getContext('2d');
  let loaded = 0;
  const images = await Promise.all(urls.map((u) => loadImage(u).then((img) => { loaded++; onProgress?.(loaded / urls.length); return img; })));
  images.forEach((img, i) => {
    const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch;
    if (img) {
      const k = Math.max(cw / img.width, ch / img.height);
      const w = img.width * k, h = img.height * k;
      x.drawImage(img, ox + (cw - w) / 2, oy + (ch - h) / 2, w, h);
    } else {
      const g = x.createLinearGradient(ox, oy, ox + cw, oy + ch);
      g.addColorStop(0, `hsl(${20 + i * 24}, 55%, 38%)`); g.addColorStop(1, `hsl(${200 + i * 14}, 40%, 18%)`);
      x.fillStyle = g; x.fillRect(ox, oy, cw, ch);
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { texture, cols, rows, count: urls.length };
}

/* ───────────────────────── Tìm "lỗ" của chữ số cuối để lao vào ─────────────────────────
 * Vẽ thử chữ số, tô loang từ ngoài vào; phần trống còn lại bên trong nét chữ chính là lỗ (vd. bụng số 6).
 * Trả về tâm lỗ và đường kính, tính theo đơn vị em, gốc là điểm giữa-chân chữ. */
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
  if (n < 30) return { x: 0, y: -0.36, d: 0.3 };   // chữ số không có lỗ: lao vào giữa nét chữ
  return { x: (sx / n - ox) / S, y: (sy / n - oy) / S, d: (2 * Math.sqrt(n / Math.PI)) / S };
}

/* ───────────────────────── Shader toàn màn hình ───────────────────────── */
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
  uniform sampler2D uAtlas, uNum;
  uniform vec2 uGrid, uFocus, uTexel;
  uniform float uN, uAspect, uTime, uU, uK, uShift, uSpeed, uZoom, uAppr, uSc, uZP, uOut, uBars, uBlack,
                uFlash, uShot, uAlpha, uSweep, uPulse, uScene, uWinX, uWinY, uT2, uHold, uSettle, uRetro, uPush;
  varying vec2 vUv;

  float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  /* smoothstep đảo chiều (edge0 > edge1): GLSL coi là undefined, một số GPU mobile cho kết quả sai (đen/nháy).
     sstepR(a, b, x) cho kết quả giống smoothstep(a, b, x) kiểu cũ nhưng an toàn */
  float sstepR(float a, float b, float x){ return 1.0 - smoothstep(b, a, x); }

  /* một ô ảnh trong atlas, cắt cover theo tỉ lệ màn hình + Ken Burns */
  vec3 cell(float idx, vec2 uv, float bias){
    float id = mod(idx, uN);
    float cx = mod(id, uGrid.x);
    float cy = floor(id / uGrid.x);
    float ca = 1.6;
    vec2 s = uAspect > ca ? vec2(1.0, ca / uAspect) : vec2(uAspect / ca, 1.0);
    vec2 l = 0.5 + (uv - 0.5) * s;
    float kb = 1.1 + 0.05 * sin(uTime * 0.2 + id * 5.0);
    vec2 pan = (vec2(hash(id * 3.1 + 1.0), hash(id * 7.7 + 2.0)) - 0.5) * 0.05 * sin(uTime * 0.13 + id);
    l = clamp(0.5 + (l - 0.5) / kb + pan, 0.03, 0.97);
    vec2 a = vec2((cx + l.x) / uGrid.x, 1.0 - (cy + 1.0 - l.y) / uGrid.y);
    return texture2D(uAtlas, a, bias).rgb;
  }

  /* màu phim cũ: bạc màu, ấm, bóng tối ngả xanh ngọc */
  vec3 grade(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.6);
    c *= vec3(1.12, 0.98, 0.78);
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.5);
    c += (1.0 - l) * vec3(0.0, 0.03, 0.04);
    return clamp(c * 0.94 + 0.03, 0.0, 1.0);
  }

  /* nhẹ: chỉ trộn ảnh hiện tại và ảnh trước (dùng cho phần nhìn xuyên kính) */
  vec3 lite(vec2 uv, float bias){
    float s = uU / uK + 0.2;
    float i = floor(s) + uShift;
    float w = smoothstep(0.0, 0.2, fract(s));
    vec3 a = cell(i, uv, bias);
    if (w < 0.999) a = mix(cell(i - 1.0, uv, bias), a, w);
    return grade(a);
  }

  /* đầy đủ: tách sắc, chồng ảnh thứ ba kiểu phơi sáng kép */
  vec3 full(vec2 uv, float bias){
    float s = uU / uK + 0.2;
    float i = floor(s) + uShift;
    float f = fract(s);
    float w = smoothstep(0.0, 0.2, f);
    vec2 d = uv - 0.5;
    float ca = 0.006 * dot(d, d) + 0.0012;
    vec3 a = vec3(cell(i, uv + d * ca, bias).r, cell(i, uv, bias).g, cell(i, uv - d * ca, bias).b);
    if (w < 0.999) a = mix(cell(i - 1.0, uv, bias), a, w);
    vec3 gh = cell(i + 2.0, vec2(1.0 - uv.x, uv.y) * 0.9 + 0.05, bias + 1.0);
    a = 1.0 - (1.0 - a) * (1.0 - gh * 0.28);
    return grade(a);
  }


  /* màu retro cũ hơn nữa cho tấm ảnh đứng yên sau cú bấm máy: phai màu mạnh, ngả nâu vàng, mờ tương phản */
  vec3 retro(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.3);
    c *= vec3(1.18, 0.95, 0.68);
    c = c * 0.82 + 0.07;
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.25);
    return clamp(c, 0.0, 1.0);
  }

  /* cảnh hai: cuộn phim chạy liên tục như qua máy chiếu xưa: giật khung, nhấp nháy, rò sáng, vết cuộn dọc */
  vec3 montage(vec2 uv){
    float t = uT2;
    float fr = floor(t * 24.0);
    float slip = step(0.93, hash(floor(t * 3.0)));
    uv += vec2(0.0015 * (hash(fr) - 0.5), 0.006 * (hash(fr + 7.0) - 0.5)) * (1.0 + slip * 3.0);   // khung phim nảy trong cửa chiếu
    uv = 0.5 + (uv - 0.5) / (1.0 + 0.22 * uPush);                 // cuối phim: ảnh đẩy dần vào, tan vào web thật
    float pb = uPush * uPush * 2.0;                               // đẩy vào thì nhoè nhẹ
    float s = t / uHold;
    float i = floor(s);
    float f = fract(s);
    float w = smoothstep(0.78, 1.0, f);
    vec2 a = 0.5 + (uv - 0.5) / (1.04 + 0.06 * f);              // mỗi ảnh xích lại dần
    vec2 b = 0.5 + (uv - 0.5) / 1.04;
    vec3 c = grade(mix(cell(i, a, pb), cell(i + 1.0, b, pb), w));
    vec3 gh = cell(i + 3.0, vec2(1.0 - uv.x, uv.y) * 0.9 + 0.05, 1.0 + pb);
    c = 1.0 - (1.0 - c) * (1.0 - gh * 0.18);                      // phơi sáng kép
    float vg = sstepR(1.2, 0.15, length((uv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.1)));
    c *= mix(0.3, 1.15, vg);                                      // đèn máy chiếu sáng giữa, tối ra mép
    c *= 0.88 + 0.24 * hash(fr * 1.7);                            // nhấp nháy 24 khung/giây
    c += vec3(1.0, 0.5, 0.18) * sin(3.14159 * w) * sstepR(0.9, 0.0, uv.x + 0.3 * sin(t)) * 0.18;   // rò sáng ở mỗi lần đổi ảnh
    float roll = fract(t * 0.23);
    c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.025, abs(uv.y - roll))) * step(0.6, hash(floor(t * 0.23)));  // vệt đen cuộn dọc
    return c;
  }

  void main(){
    vec2 uv = vUv + 0.0012 * vec2(sin(uTime * 13.0), sin(uTime * 9.0 + 1.3));   // máy chiếu rung nhẹ
    float zp = pow(uZoom, 0.3) * (0.7 + 0.3 * uAppr);   // ảnh bên trong số zoom chậm hơn chữ → có chiều sâu
    vec2 puv = uFocus + (uv - uFocus) / zp;
    float bias = uSpeed * 2.6 + uZP * uZP * 2.2 * (1.0 - uSettle);        // chạy nhanh hoặc lao vào thì nhoè chuyển động

    vec3 col = vec3(0.0);
    if (uScene < 0.5) {
    /* chữ số kính lỏng: đọc từ canvas, bevel từ gradient của alpha đã làm mờ.
       Số còn nhỏ ở xa thì giảm độ mờ để nét chữ không bị nuốt mất */
    float k = clamp(uSc, 0.12, 1.0);
    float lb = log2(k);
    float bM = max(3.0 + lb, 0.0), bW = max(5.5 + lb, 1.0);
    float aS = texture2D(uNum, uv).a;
    float aM = texture2D(uNum, uv, bM).a;
    float aW = texture2D(uNum, uv, bW).a;
    vec2 e = uTexel * 5.0 * k;
    vec2 g = vec2(
      texture2D(uNum, uv + vec2(e.x, 0.0), bM).a - texture2D(uNum, uv - vec2(e.x, 0.0), bM).a,
      texture2D(uNum, uv + vec2(0.0, e.y), bM).a - texture2D(uNum, uv - vec2(0.0, e.y), bM).a);
    float m = smoothstep(0.38, 0.62, aS);
    float edge = pow(clamp(1.0 - abs(aM - 0.5) * 2.0, 0.0, 1.0), 2.0);
    vec2 gd = g / (length(g) + 1e-4);
    float lit = 0.5 + 0.5 * dot(gd, vec2(0.6, -0.8));

    vec2 rf = puv - g * 0.07 - (puv - uFocus) * 0.04;   // thấu kính: bẻ ảnh theo mép, phóng nhẹ
    vec3 gl = vec3(lite(rf + g * 0.012, 0.5).r, lite(rf, 0.5).g, lite(rf - g * 0.012, 0.5).b);
    gl = gl * 1.16 + 0.025;
    gl *= vec3(1.0, 0.97, 0.9);
    gl *= mix(0.78, 1.0, smoothstep(0.35, 0.95, aW));     // rìa dày → tối hơn một chút
    float sw = sstepR(0.07, 0.0, abs(uv.x * 0.8 + uv.y * 0.55 - uSweep));
    gl += vec3(1.0, 0.88, 0.65) * (edge * lit * 1.1 + edge * 0.18 + sw * 0.35 * smoothstep(0.2, 0.8, aM));
    gl += 0.06 * edge * vec3(sin(uv.x * 9.0 + uTime), sin(uv.x * 9.0 + 2.0 + uTime), sin(uv.x * 9.0 + 4.0 + uTime));

    float vig = sstepR(1.05, 0.2, length((uv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.15)));

    /* quanh chữ là nền đen. Chỉ khi lao tới gần cuối, uOut mới cho ảnh tràn vào xuyên qua lỗ số cuối */
    vec3 bg = vec3(0.0);
    if (uOut > 0.001) {
      bg = full(puv, bias) * uOut * mix(0.4, 1.0, vig);
      bg *= 1.0 - 0.5 * aW * (1.0 - m);
    }
    bg += gl * aW * (1.0 - m) * 0.32 * (1.0 - uOut);       // ánh sáng máy chiếu loang ra quanh chữ
    bg += vec3(1.0, 0.7, 0.4) * edge * (1.0 - m) * 0.12;
    col = mix(bg, gl, m) * mix(0.6, 1.0, vig);
    /* (đã bỏ bokeh cam: cảnh đầu giữ nền đen thuần) */

    } else {
      /* cảnh hai: ảnh chính đứng yên, đã đổi sang màu retro cũ. Cửa sổ rạp mở từ giữa bung ra từ từ,
         bên trong là cuộn ảnh chạy nhanh; bên ngoài vẫn là ảnh chính đứng yên (không chập lại, không đen) */
      /* đúng khung ảnh vừa dừng ở cảnh một (cùng puv, cùng vignette), rồi chuyển dần sang màu retro */
      float vigS = sstepR(1.05, 0.2, length((uv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.15)));
      vec3 base1 = full(puv, bias);
      vec3 still = mix(base1, retro(base1), uRetro) * mix(0.4, 1.0, vigS) * mix(0.6, 1.0, vigS);
      vec2 qq = abs(vUv - 0.5) * 2.0;
      float dd = max(qq.x - uWinX, qq.y - uWinY);
      float opn = smoothstep(0.0, 0.9, uWinY);                                  // mức mở theo chiều dọc
      float feather = mix(0.012, 0.2, 1.0 - opn);                               // mép mờ mịn lúc mới mở, sắc dần khi mở rộng
      float winIn = 1.0 - smoothstep(0.0, feather, dd);
      vec2 muv = 0.5 + (uv - 0.5) / (1.0 + 0.3 * (1.0 - opn));                  // ảnh bên trong lúc đầu phóng to, từ từ lùi ra như đang trôi
      col = mix(still, montage(muv) * mix(0.55, 1.0, opn), winIn);
    }

    /* rò sáng theo nhịp đổi ảnh */
    float f0 = fract(uU / uK + 0.2);
    float bump = sin(3.14159 * clamp(f0 / 0.2, 0.0, 1.0));
    col += vec3(1.0, 0.42, 0.12) * sstepR(0.75, 0.0, vUv.x + 0.15 * sin(uTime * 0.9)) * uPulse * bump * 0.3 * step(0.001, uU);

    /* hạt phim, bụi, vết xước dọc, nhấp nháy sáng */
    float fr = floor(uTime * 24.0);
    col += (hash2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.1;
    col += step(0.9992, hash2(floor(gl_FragCoord.xy / 2.0) + floor(uTime * 12.0) * 3.1)) * 0.45;
    float sx = hash(floor(uTime * 8.0));
    col += step(0.72, hash(floor(uTime * 8.0) + 4.0)) * (1.0 - smoothstep(0.0, 0.0008, abs(vUv.x - sx))) * 0.16;
    col *= 1.0 + (hash(fr) - 0.5) * 0.06;

    col *= step(uBars, vUv.y) * step(vUv.y, 1.0 - uBars);   // letterbox
    col *= 1.0 - uBlack;
    col = mix(col, vec3(1.0, 0.98, 0.94), uShot);            // chớp đèn máy ảnh
    col = mix(col, vec3(1.0, 0.86, 0.6), uFlash);            // loé vàng cuối phim
    gl_FragColor = vec4(col, uAlpha);
  }`;

/* ───────────────────────── Preloader ───────────────────────── */
/**
 * Cảnh 1: nền đen, năm nhỏ ở giữa (letterbox thu vào), bay từ xa lại gần trong lúc các năm chạy vụt, dừng ở năm cuối,
 *         rồi bay xuyên qua lỗ số cuối. Chữ trong suốt, ảnh retro chạy bên trong nét chữ.
 * Cảnh 2: xuyên qua lỗ ra tấm ảnh chính, đứng yên → tiếng chụp + chớp đèn, ảnh đổi sang màu retro cũ →
 *         cửa sổ mở từ từ từ giữa màn hình, bên trong cuộn ảnh chạy nhanh cùng tiếng máy chiếu xưa → loé vàng và tan vào cảnh.
 * Trước cảnh 1 có màn ENTER (bấm mới chạy, cũng là lúc trình duyệt cho phát tiếng).
 * Cuối cảnh 2 ảnh chính đứng yên, đẩy dần vào rồi tan để lộ web thật; phát sự kiện 'preloader:reveal'
 * và cho các phần tử có thuộc tính data-reveal "rửa ảnh" hiện ra.
 * Chỉ dùng camera để lấy tỉ lệ màn hình.
 */
export async function runPreloader(scene, camera) {
  const gate = createGate();                                    // màn ENTER phủ kín ngay từ đầu
  hideReveal();                                                 // giấu các phần tử data-reveal của web cho tới khi "rửa ảnh"
  const atlasPromise = buildAtlas(PHOTOS, gate.progress);       // tải ảnh ngầm trong lúc người dùng còn ở màn ENTER
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // giảm chớp: đổi ảnh thưa hơn, không nháy sáng
  try { await document.fonts.load("600 100px 'Be Vietnam Pro'"); } catch { /* dùng font dự phòng */ }

  /* canvas chữ số theo hệ toạ độ màn hình */
  const aspect = camera.aspect;
  const long = 1024;
  const W = aspect >= 1 ? long : Math.round(long * aspect);
  const H = aspect >= 1 ? Math.round(long / aspect) : long;
  const numCanvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = numCanvas.getContext('2d');
  const numTex = new THREE.CanvasTexture(numCanvas);
  numTex.generateMipmaps = true;
  numTex.minFilter = THREE.LinearMipmapLinearFilter;
  numTex.magFilter = THREE.LinearFilter;

  ctx.font = "600 100px 'Be Vietnam Pro'";
  const cw100 = Math.max(...'0123456789'.split('').map((d) => ctx.measureText(d).width));
  const fs = Math.min((W * (aspect < 0.8 ? 0.9 : 0.62)) / ((4 * cw100 * 1.04) / 100), H * 0.6);
  const colW = (cw100 / 100) * fs * 1.04;
  const colX = [0, 1, 2, 3].map((k) => W / 2 + (1.5 - k) * colW);   // k = 0 là hàng đơn vị, nằm ngoài cùng bên phải
  const base = H / 2 + fs * 0.36;
  const rowStep = fs * 0.95;
  const C = { x: W / 2, y: H / 2 };                                 // tâm cả dãy số

  const hole = probeHole(String(END_YEAR).slice(-1));
  const F = { x: colX[0] + hole.x * fs, y: base + hole.y * fs };           // điểm máy quay lao vào
  const zEnd = Math.min(Math.max((1.15 * Math.hypot(W, H)) / (hole.d * fs), 6), 60);
  const lzMax = Math.log(zEnd);

  /* quad phủ toàn màn hình, vẽ sau cùng; trong lúc tải ảnh thì đen kịt để che cảnh phía sau */
  const START = END_YEAR - YEARS_BACK;
  const K = calm ? 3 : 1;
  const blank = new THREE.Texture();
  const uniforms = {
    uAtlas: { value: blank }, uNum: { value: numTex },
    uGrid: { value: new THREE.Vector2(3, 2) }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) },
    uN: { value: 1 }, uAspect: { value: aspect }, uTime: { value: 0 }, uU: { value: 0 }, uK: { value: K }, uShift: { value: 0 },
    uSpeed: { value: 0 }, uZoom: { value: 1 }, uAppr: { value: 0.16 }, uSc: { value: 0.16 }, uZP: { value: 0 }, uOut: { value: 0 },
    uBars: { value: 0 }, uBlack: { value: 1 }, uFlash: { value: 0 }, uShot: { value: 0 }, uAlpha: { value: 1 }, uSweep: { value: -0.6 },
    uPulse: { value: calm ? 0 : 1 }, uScene: { value: 0 }, uWinX: { value: 1 }, uWinY: { value: 1 }, uT2: { value: 0 }, uHold: { value: calm ? 0.7 : 0.22 }, uSettle: { value: 0 }, uRetro: { value: 0 }, uPush: { value: 0 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }),
  );
  quad.frustumCulled = false;
  quad.renderOrder = 9999;
  scene.add(quad);

  await gate.clicked;                                  // đã bấm ENTER: lúc này trình duyệt mới cho phát tiếng
  const audio = SOUND ? createAudio() : null;
  audio?.thunk();                                      // tiếng thịch trầm khi bật máy chiếu
  const atlas = await atlasPromise;
  await gate.closed;                                   // chờ màn ENTER tan hẳn rồi mới bắt đầu cảnh một
  uniforms.uAtlas.value = atlas.texture;
  uniforms.uGrid.value.set(atlas.cols, atlas.rows);
  uniforms.uN.value = atlas.count;
  Object.assign(filmAtlas, atlas);   // chia sẻ ảnh phim cho chữ lỏng ở bước mở màn
  // chọn độ lệch để khung ảnh ở năm cuối đúng là ảnh chính (ô số 0)
  const iEnd = Math.floor(YEARS_BACK / K + 0.2);
  uniforms.uShift.value = (((-iEnd) % atlas.count) + atlas.count) % atlas.count;

  /* trạng thái do gsap điều khiển */
  const st = { Y: START, a: 0.16, lz: 0, settle: 0, retro: 0, push: 0, scene: 0, winX: 1, winY: 1, t2: 0, rate: 1, black: 1, bars: 0, flash: 0, shot: 0, alpha: 1, sweep: -0.6 };
  const BAR = aspect < 0.8 ? 0.07 : 0.115;
  const t0 = performance.now();
  let last = 0, prevY = START, spd = 0;
  const prevPos = [0, 0, 0, 0];

  /** Vẽ 4 cột chữ số như đồng hồ cơ: cột nào đang quay thì vẽ nhiều lớp mờ dần để thành vệt chuyển động */
  const drawNumerals = (sc, Sx, Sy) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(sc, 0, 0, sc, Sx - sc * F.x, Sy - sc * F.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `600 ${fs}px 'Be Vietnam Pro'`;
    for (let k = 0; k < 4; k++) {
      const c = st.Y / 10 ** k;
      const pos = k === 0 ? st.Y % 10 : Math.floor(c) % 10 + smooth(0.9, 1, c - Math.floor(c));
      let dp = pos - prevPos[k];
      if (dp < -5) dp += 10; else if (dp > 5) dp -= 10;
      prevPos[k] = pos;
      const S = Math.min(10, Math.max(1, Math.ceil(Math.abs(dp) * 8)));
      for (let s = 0; s < S; s++) {
        const ps = pos - dp * (s / S);
        for (let j = Math.floor(ps) - 1; j <= Math.floor(ps) + 2; j++) {
          const dy = (j - ps) * rowStep;
          const fade = 1 - smooth(0.38, 0.8, Math.abs(dy) / rowStep);
          if (fade <= 0.001) continue;
          ctx.globalAlpha = fade / S;
          ctx.fillText(String(((j % 10) + 10) % 10), colX[k], base + dy);
        }
      }
    }
    ctx.globalAlpha = 1;
    numTex.needsUpdate = true;
  };

  /** Mỗi khung hình: cập nhật vị trí số, đẩy toàn bộ trạng thái gsap vào uniform của shader */
  const update = () => {
    const now = (performance.now() - t0) / 1000;
    const dt = Math.max(now - last, 0.001);
    last = now;
    spd += (Math.min(Math.abs(st.Y - prevY) / dt / 12, 1) - spd) * 0.25;
    prevY = st.Y;
    const z = Math.exp(st.lz), pr = st.lz / lzMax, p = smooth(0, 0.85, pr);
    // a: số bay từ xa lại gần (quanh tâm dãy số); z: lao vào lỗ số cuối, kéo lỗ dần về giữa màn hình
    const q = (1 - p) * st.a;
    const Sx = C.x + q * (F.x - C.x), Sy = C.y + q * (F.y - C.y), sc = st.a * z;
    drawNumerals(sc, Sx, Sy);
    uniforms.uTime.value = now;
    uniforms.uU.value = st.Y - START;
    uniforms.uSpeed.value = spd;
    uniforms.uZoom.value = z;
    uniforms.uAppr.value = st.a;
    uniforms.uSc.value = sc;
    uniforms.uZP.value = pr;
    uniforms.uOut.value = smooth(0.6, 0.95, pr);
    uniforms.uFocus.value.set(Sx / W, 1 - Sy / H);
    uniforms.uBars.value = st.bars;
    uniforms.uBlack.value = st.black;
    uniforms.uFlash.value = st.flash;
    uniforms.uShot.value = st.shot;
    uniforms.uAlpha.value = st.alpha;
    uniforms.uSweep.value = st.sweep;
    uniforms.uScene.value = st.scene;
    uniforms.uWinX.value = st.winX;
    uniforms.uWinY.value = st.winY;
    uniforms.uT2.value = st.t2;
    uniforms.uSettle.value = st.settle;
    uniforms.uRetro.value = st.retro;
    uniforms.uPush.value = st.push;
    audio?.setRate(st.rate + spd * 0.9);
  };
  gsap.ticker.add(update);

  const ZS = 6.2;                 // bắt đầu lao vào số cuối
  const HOLD = ZS + 3.6;          // lao xong: hiện ra tấm ảnh chính và đứng yên
  const SHOT = HOLD + 1.1;        // bấm máy: chớp đèn, ảnh đổi sang màu retro cũ
  const T2 = SHOT + 1.6;          // ảnh retro nằm yên một lúc rồi cửa sổ mới bắt đầu mở từ giữa, máy chiếu chạy
  const HOLD_PHOTO = uniforms.uHold.value;                                        // mỗi ảnh trong cuộn phim hiện bao lâu
  const CYCLES = Math.max(1, Math.round(10 / (HOLD_PHOTO * atlas.count)));         // số vòng cuộn phim chạy
  const DUR2 = HOLD_PHOTO * atlas.count * CYCLES;                                 // cuộn phim dừng đúng ở ảnh chính (ô số 0)
  /** easing: chạy đều rồi chậm dần như máy chiếu sắp dừng, tới ảnh chính thì đứng yên */
  const windDown = (p) => {
    const a = 0.78, v = 1 / (a + (1 - a) / 2);
    return p < a ? v * p : v * (a + (p - a) - ((p - a) ** 2) / (2 * (1 - a)));
  };
  const tl = gsap.timeline({ defaults: { overwrite: false } }).timeScale(SPEED);
  tl // — Cảnh 1: nền đen, năm nhỏ ở giữa, letterbox thu vào, năm bay từ xa lại gần trong lúc các năm chạy vụt rồi chậm dần —
    .to(st, { black: 0, duration: 1.2, ease: 'power2.out' }, 0)
    .to(st, { bars: BAR, duration: 1.6, ease: 'expo.out' }, 0.1)
    .to(st, { a: 1, duration: 5, ease: 'power2.out' }, 0.3)
    .to(st, { Y: END_YEAR, duration: 5, ease: 'power3.out' }, 0.3)
    .to(st, { sweep: 1.6, duration: 1.4, ease: 'power1.inOut' }, 5.4)         // vệt sáng lướt qua khi số dừng lại
    // — Bay xuyên qua lỗ số cuối, mở ra tấm ảnh chính rồi đứng yên —
    .call(() => audio?.whoosh(3.6), null, ZS)
    .to(st, { lz: lzMax, duration: 3.6, ease: 'power3.in' }, ZS)
    .to(st, { settle: 1, duration: 0.9, ease: 'power2.out' }, ZS + 3.2)       // ảnh hết nhoè chuyển động, đứng yên
    .to(st, { bars: 0, duration: 1.4, ease: 'power2.inOut' }, ZS + 1.8)
    // — Cảnh 2: tiếng chụp ảnh, chớp một cái, ảnh đổi sang màu retro cũ (không chập lại) —
    .call(() => audio?.shutter(), null, SHOT)
    .to(st, { shot: 1, duration: 0.06, ease: 'power1.out' }, SHOT)
    .call(() => { st.scene = 1; st.winX = -0.3; st.winY = 0; st.t2 = 0; st.rate = 0.8; }, null, SHOT + 0.05)
    .to(st, { shot: 0, duration: 0.6, ease: 'power2.out' }, SHOT + 0.06)
    .to(st, { retro: 1, duration: 1.2, ease: 'power2.inOut' }, SHOT + 0.06)   // cùng tấm ảnh, màu đổi dần sang retro cũ
    // — Bung ra từ giữa màn hình, mở từ từ: bên trong cuộn ảnh chạy nhanh, máy chiếu kêu —
    .call(() => { audio?.start(); audio?.thunk(); }, null, T2)
    .to(st, { rate: 1.25, duration: 4, ease: 'power2.out' }, T2)
    .to(st, { winX: 1, duration: 5, ease: 'sine.inOut' }, T2)               // vệt ngang giãn ra thật chậm
    .to(st, { winY: 1, duration: 6.5, ease: 'sine.inOut' }, T2 + 1.6)         // rồi mở dọc, cuộn ảnh chạy bên trong phần đã mở
    .to(st, { t2: DUR2, duration: DUR2, ease: windDown }, T2)
    .to(st, { rate: 0.3, duration: DUR2 * 0.22, ease: 'power2.in' }, T2 + DUR2 * 0.78)   // máy chiếu chậm dần
    .call(() => { audio?.stop(); audio?.thunk(); }, null, T2 + DUR2 + 0.1)               // tắt máy: tiếng thịch cuối
    .to(st, { push: 0.02, duration: 0.9, ease: 'none' }, T2 + DUR2);                     // giữ ảnh chính đứng yên một nhịp

  const skip = document.querySelector('#skip');
  if (skip) { skip.hidden = false; skip.onclick = () => tl.timeScale(25); }

  await tl;
  if (skip) { skip.hidden = true; skip.onclick = null; }

  // ảnh chính đứng yên: chuyển vào web thật. Ảnh đẩy dần vào rồi tan để lộ web phía sau,
  // phát sự kiện cho web và cho các phần tử data-reveal "rửa ảnh" hiện ra. Trả điều khiển cho playOpening ngay.
  window.dispatchEvent(new CustomEvent('preloader:reveal'));
  developIn();
  gsap.to(st, { push: 1, duration: 2.4, ease: 'power2.in' });
  gsap.to(st, {
    alpha: 0, duration: 1.4, delay: 0.2, ease: 'power2.inOut',
    onComplete: () => {
      gsap.ticker.remove(update);
      scene.remove(quad);
      quad.geometry.dispose(); quad.material.dispose();
      numTex.dispose(); blank.dispose();
    },
  });
}