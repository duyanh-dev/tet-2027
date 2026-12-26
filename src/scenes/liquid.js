import * as THREE from 'three';
import gsap from 'gsap';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { glass } from './materials.js';
import { createPhotoStage } from './photoStage.js';

const FLASH = '#fff6e8';   // màu chớp sáng phẳng, như đèn máy ảnh ở preloader
const INK = 0x0b0907;      // nền đen ấm phẳng, chỉ dùng khi preloader không có ảnh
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
 * 1) Letterbox trượt vào. Các chữ "Hello, Spring" lần lượt rơi xuống bức ảnh như những giọt nước (kéo dài khi rơi, bẹp xuống khi chạm, nảy lại),
 *    mỗi lần chạm toả một gợn sóng lên ảnh và làm camera rung nhẹ;
 *    mỗi chữ là một ô cửa kính lỏng nhìn xuyên vào thế giới Tết 3D phía sau; camera trôi nên thế giới trong chữ lệch theo (thị sai).
 *    Ảnh nền nhoè dần như đổi tiêu cự, nước gợn trên ảnh, một vệt sáng quét qua chữ.
 *    Tương tác: di chuột (hoặc kéo ngón tay) để nghiêng đầu nhìn qua ô cửa chữ và thả gợn nước lên ảnh; máy quay rung tay rất nhẹ.
 * 2) Camera lao vào bụng chữ "o" (như lao vào số 6 ở preloader): chữ phóng to, ảnh nền lùi lại chậm hơn,
 *    đến khi lỗ chữ phủ kín màn hình và chỉ còn thế giới Tết. Giọt kính phồng lên rồi vỡ ra, máy tính phóng to vào chỗ.
 */
export function playOpening({ scene, camera, computer, world, liquid, renderer }) {
  const stage = createPhotoStage(camera, 'Hello, Spring', CAPTION);
  if (!stage) return fallbackOpening({ camera, computer, world, liquid });   // preloader không có ảnh: mở màn đơn giản
  scene.add(stage.mesh);
  const u = stage.uniforms;

  const base = camera.position.clone();
  const target = new THREE.Vector3(0, 2.3, 0);       // tâm cảnh mà camera luôn nhìn vào khi lượn
  const orbitR = base.distanceTo(target), up = new THREE.Vector3(0, 1, 0), rel = new THREE.Vector3();
  const cam = { ox: 0, oy: 0, oz: 0, az: 0 };          // az: góc lượn quanh tâm cảnh (rad)               // camera trôi nhẹ để thế giới trong chữ lệch theo
  const shake = { gain: 1 };                          // độ rung tay máy (về 0 khi lao vào)
  const baseQ = camera.quaternion.clone();           // hướng nhìn gốc; khi lao vào camera nghiêng nhẹ quanh trục nhìn rồi trả về
  let kick = 0, lastTick = performance.now();        // rung nhẹ mỗi lần một chữ chạm ảnh, tắt dần
  stage.onLand = () => { kick = Math.min(kick + 0.8, 1.2); };
  /* tự giảm chất lượng khi máy yếu: bậc 1 tắt tách sắc và bớt mẫu mờ xuyên tâm, bậc 2-3 hạ độ phân giải render (cần truyền renderer vào playOpening) */
  const basePR = renderer ? renderer.getPixelRatio() : 1;
  const perf = { ema: 16, last: performance.now(), start: performance.now(), level: 0, lastStep: 0 };
  const degrade = () => {
    perf.level++;
    if (perf.level === 1) stage.setQuality(0);
    else if (renderer) renderer.setPixelRatio(Math.max(1, Math.min(basePR, perf.level === 2 ? 1.25 : 1)));
  };
  const tick = () => {
    const t = performance.now() / 1000;
    u.uTime.value = t;
    stage.update();
    const nf = performance.now();                     // đo thời gian mỗi khung (trung bình trượt) để biết máy có đang giật không
    const ft = nf - perf.last;
    perf.last = nf;
    if (ft < 250) perf.ema += (ft - perf.ema) * 0.06;
    if (nf - perf.start > 1200 && nf - perf.lastStep > 1200 && perf.ema > 24 && perf.level < 3) { perf.lastStep = nf; degrade(); }
    const hx = Math.sin(t * 1.7) * 0.012 + Math.sin(t * 3.1 + 1) * 0.006;   // rung tay máy rất nhẹ
    const hy = Math.sin(t * 1.3 + 2) * 0.01 + Math.sin(t * 2.9) * 0.005;
    const nowMs = performance.now();
    kick *= Math.exp(-((nowMs - lastTick) / 1000) * 7);
    lastTick = nowMs;
    const kx = Math.sin(t * 61) * 0.03 * kick, ky = Math.sin(t * 47 + 1) * 0.05 * kick;
    const ox = cam.ox + hx * shake.gain + kx;
    const oy = cam.oy + hy * shake.gain + ky;
    rel.copy(base).sub(target).applyAxisAngle(up, cam.az);                    // camera lượn vòng quanh tâm cảnh, vẫn nhìn vào tâm
    camera.position.set(target.x + rel.x + ox, target.y + rel.y + oy, target.z + rel.z + cam.oz);
    camera.lookAt(target);
    camera.rotateZ(stage.roll);                          // nghiêng nhẹ khi lao vào, cùng chiều với chữ và ảnh nền
    u.uShift.value.set((ox + cam.az * orbitR) * 0.008, oy * 0.015);   // ảnh nền ở xa nên lệch ít hơn thế giới trong chữ
  };
  gsap.ticker.add(tick);

  computer.group.visible = world.group.visible = true;    // thế giới Tết đã ở phía sau, chỉ nhìn thấy qua các ô chữ
  computer.group.scale.setScalar(0.82);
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
      camera.quaternion.copy(baseQ);
      renderer?.setPixelRatio(basePR);                // trả độ phân giải về như cũ
      computer.group.scale.setScalar(1);
      bars.remove();
      gsap.killTweensOf([shake, stage.intro, stage.beat]);
      stage.onLand = null;
      liquid.mesh.visible = false;
      skip.hidden = true;
      resolve();
    };
    const DIVE = 4.7;       // lúc bắt đầu lao vào bụng chữ "o"
    const DIVE_D = 3.4;     // thời gian lao vào
    const tl = gsap.timeline({ onComplete: done, delay: 0.5 })   // chờ lớp ảnh của preloader tan bớt
      // — camera trôi ngang suốt đoạn chữ, rồi trả về chỗ cũ êm ái trong lúc lao vào —
      .fromTo(cam, { ox: -0.15, oy: 0.1, oz: 0, az: -0.125 }, { ox: 0.15, oy: -0.1, oz: -0.9, az: 0.125, duration: DIVE, ease: 'sine.inOut' }, 0)   // lượn quanh khoảng 14 độ kèm một cú dolly tiến
      .to(cam, { ox: 0, oy: 0, oz: 0, az: 0, duration: DIVE_D, ease: 'power2.inOut' }, DIVE)
      // — 1) các chữ lần lượt rơi xuống bức ảnh như giọt nước, mỗi chữ chạm là một gợn sóng —
      .fromTo(u.uReveal, { value: 0 }, { value: 1, duration: 0.8, ease: 'power2.out' }, 0.1)   // mặt nạ chảy từ giữa nay chỉ mở nhanh; từng chữ tự rơi theo nhịp riêng
      .to(stage.intro, { t: stage.introTotal, duration: stage.introTotal, ease: 'none' }, 0.3)
      .fromTo(u.uBlur, { value: 0.55 }, { value: 0.08, duration: 2.4, ease: 'expo.out' }, 0.3)
      .fromTo(u.uWarp, { value: 2.4 }, { value: 0.45, duration: 2.6, ease: 'power2.out' }, 0.3)
      // — nền ảnh đổi tiêu cự (nhoè dần, tối nhẹ) để thế giới trong chữ nổi lên, vệt sáng quét qua chữ —
      .to(u.uBg, { value: 2.0, duration: 2.6, ease: 'sine.inOut' }, 1)
      .to(u.uDim, { value: 0.78, duration: 2.6, ease: 'sine.inOut' }, 1)
      .fromTo(u.uSweep, { value: -0.6 }, { value: 1.6, duration: 1.5, ease: 'power1.inOut' }, 3)
      // — 2) lao vào bụng chữ "o": letterbox mở ra, chữ phóng to, ảnh nền lùi lại chậm hơn —
      .call(() => bars.close(), null, DIVE - 0.1)
      .to(shake, { gain: 0, duration: DIVE_D, ease: 'power2.inOut' }, DIVE)   // rung tay máy lắng dần khi lao vào
      // — nhịp chờ trước cú lao: bụng chữ "o" sáng lên và gợn một vòng sóng, cả dòng chữ co lại một nhịp rồi bật ra —
      .call(() => stage.ripple(stage.holeUV, 1.3, 1.8), null, DIVE - 0.7)
      .to(u.uHot, { value: 1, duration: 0.5, ease: 'power2.out' }, DIVE - 0.7)
      .to(stage.beat, { k: 1, duration: 0.5, ease: 'power2.out' }, DIVE - 0.7)
      .to(stage.beat, { k: 0, duration: 0.55, ease: 'power3.out' }, DIVE)
      .to(u.uHot, { value: 0, duration: 0.6, ease: 'power2.in' }, DIVE + 0.1)
      // — thế giới "được rửa màu": đang phủ màu phim cũ, bung ra đủ màu trong lúc lao vào —
      .to(u.uTint, { value: 0, duration: DIVE_D * 0.85, ease: 'power2.inOut' }, DIVE)
      .to(stage.dive, { lz: stage.lzMax, duration: DIVE_D, ease: 'power3.in' }, DIVE)
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 3, ease: 'expo.out' }, DIVE + 1)
      // giọt kính phồng lên khi lỗ chữ sắp phủ kín màn hình
      .call(() => { place(liquid, camera); liquid.state.spread = 0; liquid.mesh.scale.setScalar(0.1); }, null, DIVE + 1.6)
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.8, ease: 'power3.in' }, DIVE + 1.6)
      // lỗ chữ đã phủ kín màn hình: chỉ còn thế giới Tết; giọt kính vỡ ra rồi tan
      .call(() => { stage.mesh.visible = false; }, null, DIVE + DIVE_D)
      .to(liquid.state, { spread: 1.25, duration: 1.4, ease: 'power3.out' }, DIVE + DIVE_D)
      .to(liquid.mesh.scale, { x: 12, y: 12, z: 12, duration: 1.4, ease: 'power2.out' }, DIVE + DIVE_D)
      .to(liquid.mesh.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 1.2, ease: 'power3.inOut' }, DIVE + DIVE_D + 1.2);
    skip.onclick = () => tl.progress(1);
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