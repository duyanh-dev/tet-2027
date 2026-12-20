import * as THREE from 'three';
import gsap from 'gsap';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { glass } from './materials.js';
import { createLiquidText } from './liquidText.js';
import { createPhotoStage } from './photoStage.js';

const FLASH = '#fff6e8';   // màu chớp sáng phẳng, như đèn máy ảnh ở preloader
const INK = 0x0b0907;      // nền đen ấm phẳng, chỉ dùng khi preloader không có ảnh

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

/** Đặt khối nước ngay giữa khung nhìn */
function place(liquid, camera) {
  liquid.mesh.position.set(0, 2.5, 1.5);
  liquid.mesh.quaternion.copy(camera.quaternion);
  liquid.mesh.scale.setScalar(4);
  liquid.mesh.visible = true;
}

/**
 * Mở màn, nối liền với preloader. Nền là chính tấm ảnh chính mà preloader vừa dừng lại (cùng độ zoom, cùng màu),
 * nên khi lớp ảnh của preloader tan đi, bên dưới là cùng một bức ảnh: không có điểm cắt.
 * 1) Letterbox trượt vào, ảnh vẫn zoom chậm. Một đường kẻ mảnh giãn ra từ giữa rồi co thành một điểm.
 * 2) Từ điểm đó một giọt kính TRONG SUỐT lớn lên và bẻ cong bức ảnh, rồi tách thành nhiều giọt văng ra.
 * 3) Ảnh nền nhoè dần như đổi tiêu cự; chữ "Hello, Spring" bằng kính mờ chảy ra từ giữa, camera trôi nhẹ tạo chiều sâu.
 * 4) Giữ nguyên logic liquid cũ: giọt tụ lại hút chữ vào giữa → phồng lên → vỡ ra.
 *    Chớp sáng như đèn máy ảnh, cảnh Tết hiện ra ngay phía sau.
 */
export function playOpening({ scene, camera, computer, world, liquid }) {
  const stage = createPhotoStage(camera);            // nền ảnh (null nếu preloader không có ảnh)
  if (stage) scene.add(stage.mesh);
  const title = createLiquidText('Hello, Spring', camera.aspect < 0.8 ? 5.4 : 7.4, stage?.uniforms ?? null);
  title.mesh.position.set(0, 2.5, -0.5);
  title.mesh.quaternion.copy(camera.quaternion);
  scene.add(title.mesh);
  const u = title.uniforms;
  u.uAppear.value = 0;
  u.uReveal.value = 0;

  const prevBg = scene.background;
  if (!stage) scene.background = new THREE.Color(INK);
  const base = camera.position.clone();
  const cam = { ox: 0, oy: 0, oz: 0 };               // camera trôi nhẹ để các lớp lệch nhau, có chiều sâu
  const tick = () => {
    u.uTime.value = performance.now() / 1000;
    stage?.update();
    camera.position.set(base.x + cam.ox, base.y + cam.oy, base.z + cam.oz);
  };
  gsap.ticker.add(tick);

  place(liquid, camera);
  liquid.state.spread = 0;
  liquid.mesh.scale.setScalar(0.1);                  // giọt bắt đầu từ một điểm
  const line = hairline();
  const bars = letterbox(camera);
  const white = flash();
  const skip = document.querySelector('#skip');
  skip.hidden = false;
  bars.open();
  if (stage) {                                        // ảnh nền zoom cùng nhịp với phần đẩy vào cuối của preloader, rồi tiếp tục chậm
    gsap.to(stage.uniforms.uZoom, { value: 1.15, duration: 1.6, ease: 'power2.in' });
    gsap.to(stage.uniforms.uZoom, { value: 1.22, duration: 10, ease: 'none', delay: 1.6 });
  }
  return new Promise((resolve) => {
    const done = () => {
      gsap.ticker.remove(tick);
      gsap.killTweensOf(cam);
      if (stage) { gsap.killTweensOf(stage.uniforms.uZoom); scene.remove(stage.mesh); stage.dispose(); }
      camera.position.copy(base);
      scene.remove(title.mesh);
      title.mesh.geometry.dispose();
      title.mesh.material.dispose();
      scene.background = prevBg;
      line.remove();
      bars.remove();
      white.remove();
      liquid.mesh.visible = false;
      skip.hidden = true;
      resolve();
    };
    const PULL = 4.6;   // lúc giọt bắt đầu tụ lại hút chữ vào
    const tl = gsap.timeline({ onComplete: done, delay: 0.5 })   // chờ lớp ảnh của preloader tan bớt
      // — camera trôi ngang và tiến nhẹ suốt đoạn chữ; hết đoạn này sẽ trả về chỗ cũ khi chớp sáng —
      .fromTo(cam, { ox: -0.45, oy: 0.05, oz: 0 }, { ox: 0.45, oy: -0.05, oz: -0.8, duration: 7.8, ease: 'sine.inOut' }, 0)
      // — 1) đường kẻ mảnh giãn ra từ giữa rồi co thành một điểm —
      .fromTo(line, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.9, ease: 'expo.out' }, 0)
      .to(line, { scaleX: 0, duration: 0.5, ease: 'power3.in' }, 0.7)
      // — 2) giọt kính trong suốt lớn lên từ điểm đó, rồi tách thành nhiều giọt văng ra —
      .to(liquid.mesh.scale, { x: 4, y: 4, z: 4, duration: 1.5, ease: 'expo.out' }, 1)
      .to(liquid.state, { spread: 1, duration: 1.7, ease: 'expo.out' }, 1.9)
      // — 3) nền ảnh đổi tiêu cự (nhoè dần, tối nhẹ), chữ kính chảy ra từ giữa, vệt sáng quét qua —
      .to(stage ? stage.uniforms.uBg : {}, { value: 2.2, duration: 2.6, ease: 'sine.inOut' }, 1.6)
      .to(stage ? stage.uniforms.uDim : {}, { value: 0.8, duration: 2.6, ease: 'sine.inOut' }, 1.6)
      .fromTo(u.uAppear, { value: 0 }, { value: 1, duration: 0.6, ease: 'power2.out' }, 2)
      .fromTo(u.uReveal, { value: 0 }, { value: 1, duration: 2.4, ease: 'power3.out' }, 2)
      .fromTo(u.uBlur, { value: 1 }, { value: 0.08, duration: 2.2, ease: 'expo.out' }, 2)
      .fromTo(u.uWarp, { value: 2.4 }, { value: 0.45, duration: 2.4, ease: 'power2.out' }, 2)
      .fromTo(title.mesh.scale, { x: 1.12, y: 1.12, z: 1.12 }, { x: 1, y: 1, z: 1, duration: 3.6, ease: 'expo.out' }, 2)
      .fromTo(u.uSweep, { value: -0.6 }, { value: 1.6, duration: 1.4, ease: 'power1.inOut' }, 3.4)
      // — 4) giọt tụ lại: chữ bị hút vào giữa, nhoè ra và tan (giữ nguyên logic cũ) —
      .to(liquid.state, { spread: 0, duration: 2, ease: 'power2.inOut' }, PULL - 0.3)
      .to(u.uPull, { value: 1, duration: 1.4, ease: 'power3.in' }, PULL)
      .to(u.uBlur, { value: 0.85, duration: 1.4, ease: 'power2.in' }, PULL)
      .to(u.uAppear, { value: 0, duration: 0.5, ease: 'power2.in' }, PULL + 0.9)
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.3, ease: 'power3.in' }, '+=0.3')
      // chớp sáng như đèn máy ảnh, che đúng lúc đổi cảnh
      .to(white, { opacity: 1, duration: 0.45, ease: 'power2.in' }, '-=0.5')
      .call(() => {
        gsap.killTweensOf(cam);
        cam.ox = cam.oy = cam.oz = 0;
        if (stage) stage.mesh.visible = false;
        scene.background = prevBg;
        title.mesh.visible = false;
        bars.remove();
        computer.group.visible = world.group.visible = true;
      })
      .to(liquid.state, { spread: 1.25, duration: 1.4, ease: 'power3.out' })
      .to(liquid.mesh.scale, { x: 12, y: 12, z: 12, duration: 1.4, ease: 'power2.out' }, '<')
      .to(white, { opacity: 0, duration: 1.6, ease: 'sine.inOut' }, '<')
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 2, ease: 'expo.out' }, '<');
    skip.onclick = () => tl.progress(1);
  });
}

/** Kết: giọt nước ôm lấy máy tính rồi tan, nhường chỗ cho lá thư. Dùng cùng lớp chớp sáng phẳng. */
export async function playOutro({ camera, computer, liquid }) {
  place(liquid, camera);
  const white = flash();
  await gsap.timeline()
    .fromTo(liquid.state, { spread: 1.25 }, { spread: 0, duration: 1.8, ease: 'power2.inOut' })
    .to(computer.group.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 1, ease: 'power3.in' }, '-=0.8')
    .to(liquid.mesh.scale, { x: 8, y: 8, z: 8, duration: 1, ease: 'power3.in' })
    .to(white, { opacity: 1, duration: 0.6, ease: 'power2.in' }, '<0.3')
    .call(() => (computer.group.visible = false))
    .to(liquid.state, { spread: 1.3, duration: 1.2, ease: 'power3.out' })
    .to(white, { opacity: 0, duration: 1.2, ease: 'sine.inOut' }, '<');
  liquid.mesh.visible = false;
  white.remove();
}