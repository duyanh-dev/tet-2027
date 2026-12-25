import * as THREE from 'three';
import gsap from 'gsap';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { glass } from './materials.js';
import { createPhotoStage } from './photoStage.js';

const FLASH = '#fff6e8';   // màu chớp sáng phẳng, như đèn máy ảnh ở preloader
const INK = 0x0b0907;      // nền đen ấm phẳng, chỉ dùng khi preloader không có ảnh
const SOUND = true;        // bật/tắt âm thanh của phần mở màn (giọt nước, chớp máy ảnh...)
const CAPTION = 'TẾT 2027';// dòng phụ dưới tiêu đề; để '' nếu không muốn

/** Khối nước kính: 9 giọt tự hoà vào nhau (metaball). Giọt trong suốt, không màu */
export function createLiquid(resolution) {
  const mesh = new MarchingCubes(resolution, glass(0xffffff, { thickness: 2.2, ior: 1.3, iridescence: 0 }), false, false, 40000);
  const mat = mesh.material;                                       // kính trong suốt hoàn toàn, không ánh màu
  if ('iridescence' in mat) mat.iridescence = 0;
  mat.color?.set(0xffffff);
  mat.attenuationColor?.set(0xffffff);
  if ('attenuationDistance' in mat) mat.attenuationDistance = Infinity;
  mesh.scale.setScalar(4);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const state = { spread: 1 };
  /** Vẽ lại các giọt theo độ tản spread và thời gian */
  function update(t) {
    if (!mesh.visible) return;
    mesh.reset();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + t * 0.9;
      const d = state.spread * (0.26 + (i % 3) * 0.06) + 0.035;
      mesh.addBall(0.5 + Math.cos(a) * d, 0.5 + Math.sin(a * 1.2) * d, 0.5 + Math.sin(a + i) * d * 0.4, 0.42, 12);
    }
    mesh.update();
  }
  return { mesh, state, update };
}

/** Lớp chớp sáng phẳng phủ màn hình (opacity 0 → 1 → 0), thay cho lớp kính mờ cũ */
function flash() {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;inset:0;background:${FLASH};opacity:0;pointer-events:none;z-index:9;`;
  document.body.append(el);
  return el;
}

/** Hai dải đen letterbox phẳng, trượt vào như cảnh một của preloader; open() vào, close() ra, remove() dọn dẹp */
function letterbox(camera) {
  const bar = camera.aspect < 0.8 ? 7 : 11.5;   // % chiều cao màn hình, cùng tỉ lệ với preloader
  /** tạo một dải cố định ở mép trên hoặc dưới */
  const make = (edge) => {
    const el = document.createElement('div');
    el.style.cssText = `position:fixed;left:0;right:0;${edge}:0;height:0;background:#000;pointer-events:none;z-index:7;`;
    document.body.append(el);
    return el;
  };
  const top = make('top'), bottom = make('bottom');
  return {
    open() { gsap.to([top, bottom], { height: bar + '%', duration: 2, ease: 'expo.out' }); },
    close() { gsap.to([top, bottom], { height: 0, duration: 1.4, ease: 'power3.inOut' }); },
    remove() { gsap.killTweensOf([top, bottom]); top.remove(); bottom.remove(); },
  };
}

/** Đường kẻ mảnh 1px ở giữa màn hình, không viền sáng; mở đầu cùng ngôn ngữ với màn Enter */
function hairline() {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;left:0;right:0;top:50%;height:1px;background:${FLASH};pointer-events:none;z-index:8;`;
  document.body.append(el);
  gsap.set(el, { scaleX: 0, opacity: 0 });
  return el;
}

/**
 * Âm thanh phần mở màn, tổng hợp bằng Web Audio (không cần file): giọt nước, nước bắn, lấp lánh, tiếng chuông kính,
 * tiếng hút, chớp máy ảnh. Trả về null nếu tắt hoặc trình duyệt không hỗ trợ. mute() để tắt ngay (khi bấm bỏ qua).
 */
function createSfx() {
  if (!SOUND) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch { return null; }
  ctx.resume?.().catch(() => {});
  const out = ctx.createGain();
  out.gain.value = 0.55;
  out.connect(ctx.destination);
  const sr = ctx.sampleRate;

  /** buffer nhiễu trắng dài sec giây */
  const noise = (sec) => {
    const b = ctx.createBuffer(1, Math.floor(sr * sec), sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  /** tiếng "tách" của giọt nước: sin trượt từ f0 xuống f1, tắt nhanh */
  const plop = (f0, f1, dur, vol, at = 0) => {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  };
  /** nhiễu lọc dải, quét tần số từ f0 tới f1 và to dần rồi nhỏ dần */
  const sweep = (f0, f1, dur, vol, q = 3) => {
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noise(dur + 0.2);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t);
  };
  return {
    /** giọt kính lớn lên: một nhịp trầm phồng lên rồi "tách" */
    drop() {
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 58;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g).connect(out); o.start(t); o.stop(t + 1.6);
      plop(1000, 220, 0.25, 0.45, 0.85);
    },
    /** giọt tách ra: nhiều tiếng nước bắn ngẫu nhiên */
    splash() { for (let i = 0; i < 6; i++) plop(700 + Math.random() * 900, 160 + Math.random() * 120, 0.12 + Math.random() * 0.1, 0.16 + Math.random() * 0.14, i * 0.07 + Math.random() * 0.04); },
    /** chữ chảy ra: tiếng lấp lánh nhẹ quét lên cao */
    shimmer() { sweep(900, 6000, 1.8, 0.12, 4); },
    /** vệt sáng quét qua chữ: tiếng chuông kính */
    chime() {
      const t = ctx.currentTime;
      [[1568, 0.07], [2349, 0.04]].forEach(([f, v]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(g).connect(out); o.start(t); o.stop(t + 1.9);
      });
    },
    /** giọt tụ lại hút chữ: tiếng gió ngược, từ cao xuống thấp */
    suck() { sweep(4200, 260, 1.5, 0.3, 1.5); },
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
    /** tiếng thịch trầm khi giọt vỡ */
    thunk() {
      const b = ctx.createBuffer(1, Math.floor(sr * 0.4), sr);
      const x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) {
        const t = i / sr;
        x[i] = Math.sin(6.2832 * 60 * t) * 0.9 * Math.exp(-t / 0.1) + (Math.random() * 2 - 1) * 0.25 * Math.exp(-t / 0.01);
      }
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      s.connect(f).connect(out); s.start();
    },
    /** tắt tiếng ngay (khi bấm bỏ qua) */
    mute() { out.gain.value = 0; },
    /** đóng bộ âm thanh sau khi các tiếng cuối tắt hẳn */
    close() { setTimeout(() => ctx.close().catch(() => {}), 4000); },
  };
}

/** Đặt khối nước ngay giữa khung nhìn */
function place(liquid, camera) {
  liquid.mesh.position.set(0, 2.5, 1.5);
  liquid.mesh.quaternion.copy(camera.quaternion);
  liquid.mesh.scale.setScalar(4);
  liquid.mesh.visible = true;
}

/**
 * Mở màn "xuyên qua chữ", nối liền với preloader.
 * Nền là chính tấm ảnh chính mà preloader vừa dừng lại (cùng độ zoom, cùng màu) nên không có điểm cắt.
 * 1) Letterbox trượt vào. Một đường kẻ mảnh giãn ra từ giữa; từ đường kẻ đó các chữ "Hello, Spring" chảy ra như nước,
 *    mỗi chữ là một ô cửa kính lỏng nhìn xuyên vào thế giới Tết 3D phía sau; camera trôi nên thế giới trong chữ lệch theo (thị sai).
 *    Ảnh nền nhoè dần như đổi tiêu cự, nước gợn trên ảnh, một vệt sáng quét qua chữ.
 * 2) Camera lao vào bụng chữ "o" (như lao vào số 6 ở preloader): chữ phóng to, ảnh nền lùi lại chậm hơn,
 *    đến khi lỗ chữ phủ kín màn hình và chỉ còn thế giới Tết. Giọt kính phồng lên rồi vỡ ra, máy tính phóng to vào chỗ.
 * Có âm thanh tổng hợp cho từng nhịp.
 */
export function playOpening({ scene, camera, computer, world, liquid }) {
  const stage = createPhotoStage(camera, 'Hello, Spring', CAPTION);
  if (!stage) return fallbackOpening({ camera, computer, world, liquid });   // preloader không có ảnh: mở màn đơn giản
  scene.add(stage.mesh);
  const sfx = createSfx();
  const u = stage.uniforms;

  const base = camera.position.clone();
  const cam = { ox: 0, oy: 0, oz: 0 };               // camera trôi nhẹ để thế giới trong chữ lệch theo
  const tick = () => {
    u.uTime.value = performance.now() / 1000;
    stage.update();
    camera.position.set(base.x + cam.ox, base.y + cam.oy, base.z + cam.oz);
    u.uShift.value.set(cam.ox * 0.015, cam.oy * 0.015);   // ảnh nền ở xa nên lệch ít hơn thế giới trong chữ
  };
  gsap.ticker.add(tick);

  computer.group.visible = world.group.visible = true;    // thế giới Tết đã ở phía sau, chỉ nhìn thấy qua các ô chữ
  computer.group.scale.setScalar(0.82);
  const line = hairline();
  const bars = letterbox(camera);
  const skip = document.querySelector('#skip');
  skip.hidden = false;
  bars.open();
  gsap.to(u.uZoom, { value: 1.15, duration: 1.6, ease: 'power2.in' });          // ảnh nền zoom cùng nhịp phần đẩy vào cuối của preloader
  gsap.to(u.uZoom, { value: 1.22, duration: 10, ease: 'none', delay: 1.6 });
  return new Promise((resolve) => {
    const done = () => {
      gsap.ticker.remove(tick);
      gsap.killTweensOf([cam, u.uZoom]);
      scene.remove(stage.mesh);
      stage.dispose();
      camera.position.copy(base);
      computer.group.scale.setScalar(1);
      line.remove();
      bars.remove();
      sfx?.close();
      liquid.mesh.visible = false;
      skip.hidden = true;
      resolve();
    };
    const DIVE = 4.4;       // lúc bắt đầu lao vào bụng chữ "o"
    const DIVE_D = 3.4;     // thời gian lao vào
    const tl = gsap.timeline({ onComplete: done, delay: 0.5 })   // chờ lớp ảnh của preloader tan bớt
      // — camera trôi ngang suốt đoạn chữ, rồi trả về chỗ cũ êm ái trong lúc lao vào —
      .fromTo(cam, { ox: -0.6, oy: 0.1, oz: 0 }, { ox: 0.6, oy: -0.1, oz: -0.6, duration: DIVE, ease: 'sine.inOut' }, 0)
      .to(cam, { ox: 0, oy: 0, oz: 0, duration: DIVE_D, ease: 'power2.inOut' }, DIVE)
      // — 1) đường kẻ mảnh giãn ra từ giữa, chữ chảy ra từ đường kẻ đó —
      .fromTo(line, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.9, ease: 'expo.out' }, 0)
      .to(line, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.9)
      .call(() => { sfx?.drop(); stage.ripple([0.5, 0.5], 1.0, 2.6); }, null, 0.8)
      .call(() => { sfx?.splash(); stage.ripple([0.5, 0.5], 0.7, 2.4); }, null, 1.9)
      .call(() => sfx?.shimmer(), null, 0.7)
      .fromTo(u.uReveal, { value: 0 }, { value: 1, duration: 2.6, ease: 'power3.out' }, 0.7)
      .fromTo(u.uBlur, { value: 1 }, { value: 0.08, duration: 2.4, ease: 'expo.out' }, 0.7)
      .fromTo(u.uWarp, { value: 2.4 }, { value: 0.45, duration: 2.6, ease: 'power2.out' }, 0.7)
      // — nền ảnh đổi tiêu cự (nhoè dần, tối nhẹ) để thế giới trong chữ nổi lên, vệt sáng quét qua chữ —
      .to(u.uBg, { value: 2.0, duration: 2.6, ease: 'sine.inOut' }, 1)
      .to(u.uDim, { value: 0.78, duration: 2.6, ease: 'sine.inOut' }, 1)
      .call(() => sfx?.chime(), null, 3)
      .fromTo(u.uSweep, { value: -0.6 }, { value: 1.6, duration: 1.5, ease: 'power1.inOut' }, 3)
      // — 2) lao vào bụng chữ "o": letterbox mở ra, chữ phóng to, ảnh nền lùi lại chậm hơn —
      .call(() => { sfx?.suck(); bars.close(); }, null, DIVE - 0.1)
      .to(stage.dive, { lz: stage.lzMax, duration: DIVE_D, ease: 'power3.in' }, DIVE)
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 3, ease: 'expo.out' }, DIVE + 1)
      // giọt kính phồng lên khi lỗ chữ sắp phủ kín màn hình
      .call(() => { place(liquid, camera); liquid.state.spread = 0; liquid.mesh.scale.setScalar(0.1); }, null, DIVE + 1.6)
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.8, ease: 'power3.in' }, DIVE + 1.6)
      // lỗ chữ đã phủ kín màn hình: chỉ còn thế giới Tết; giọt kính vỡ ra rồi tan
      .call(() => { sfx?.splash(); sfx?.thunk(); stage.mesh.visible = false; }, null, DIVE + DIVE_D)
      .to(liquid.state, { spread: 1.25, duration: 1.4, ease: 'power3.out' }, DIVE + DIVE_D)
      .to(liquid.mesh.scale, { x: 12, y: 12, z: 12, duration: 1.4, ease: 'power2.out' }, DIVE + DIVE_D)
      .to(liquid.mesh.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 1.2, ease: 'power3.inOut' }, DIVE + DIVE_D + 1.2);
    skip.onclick = () => { sfx?.mute(); tl.progress(1); };
  });
}

/** Mở màn đơn giản khi preloader không có ảnh: thế giới hiện ra, giọt kính phồng lên rồi vỡ ra sau một cú chớp sáng */
function fallbackOpening({ camera, computer, world, liquid }) {
  const white = flash();
  place(liquid, camera);
  liquid.state.spread = 0;
  liquid.mesh.scale.setScalar(0.1);
  return new Promise((resolve) => {
    gsap.timeline({ onComplete: () => { white.remove(); liquid.mesh.visible = false; resolve(); } })
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.3, ease: 'power3.in' })
      .to(white, { opacity: 1, duration: 0.4, ease: 'power2.in' }, '-=0.4')
      .call(() => { computer.group.visible = world.group.visible = true; })
      .to(liquid.state, { spread: 1.25, duration: 1.4, ease: 'power3.out' })
      .to(liquid.mesh.scale, { x: 12, y: 12, z: 12, duration: 1.4, ease: 'power2.out' }, '<')
      .to(white, { opacity: 0, duration: 1.4, ease: 'sine.inOut' }, '<')
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 2, ease: 'expo.out' }, '<');
  });
}

/** Kết: giọt nước ôm lấy máy tính rồi tan, nhường chỗ cho lá thư. Dùng cùng lớp chớp sáng phẳng.
 *  onCover (tuỳ chọn) được gọi đúng lúc lớp chớp sáng che kín màn hình, để code bên ngoài đổi cảnh/mount theme. */
export async function playOutro({ camera, computer, liquid, onCover }) {
  place(liquid, camera);
  const white = flash();
  await gsap.timeline()
    .fromTo(liquid.state, { spread: 1.25 }, { spread: 0, duration: 1.8, ease: 'power2.inOut' })
    .to(computer.group.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 1, ease: 'power3.in' }, '-=0.8')
    .to(liquid.mesh.scale, { x: 8, y: 8, z: 8, duration: 1, ease: 'power3.in' })
    .to(white, { opacity: 1, duration: 0.6, ease: 'power2.in' }, '<0.3')
    .call(() => { computer.group.visible = false; onCover?.(); })   // màn chớp sáng đã che kín: báo cho code bên ngoài đổi cảnh
    .to(liquid.state, { spread: 1.3, duration: 1.2, ease: 'power3.out' })
    .to(white, { opacity: 0, duration: 1.2, ease: 'sine.inOut' }, '<');
  liquid.mesh.visible = false;
  white.remove();
}