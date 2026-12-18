import * as THREE from 'three';
import gsap from 'gsap';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { glass } from './materials.js';
import { createLiquidText } from './liquidText.js';

/** Khối nước kính: 9 giọt tự hoà vào nhau (metaball) */
export function createLiquid(resolution) {
  const mesh = new MarchingCubes(resolution, glass(0xffffff, { thickness: 2.2, ior: 1.3, iridescence: 0.7 }), false, false, 40000);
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

/** Lớp kính mờ phủ màn hình */
function veil() {
  const element = Object.assign(document.createElement('div'), { className: 'veil' });
  document.body.append(element);
  return element;
}

/** Đặt khối nước ngay giữa khung nhìn */
function place(liquid, camera) {
  liquid.mesh.position.set(0, 2.5, 1.5);
  liquid.mesh.quaternion.copy(camera.quaternion);
  liquid.mesh.scale.setScalar(4);
  liquid.mesh.visible = true;
}

/**
 * Mở màn, nối tiếp preloader: ảnh phim đang đẩy vào và tan đi thì chữ lỏng lộ ra qua một khe sáng mở từ giữa,
 * được "rửa ảnh" từ màu phim cũ sang màu kính lỏng, chữ còn trôi nhẹ như phần đẩy vào của preloader đang lắng xuống.
 * Sau đó: chữ nhỏ ra từ giọt → giọt tụ lại hút chữ vào giữa → phồng lên → vỡ ra, cảnh Tết hiện dần (giữ nguyên logic cũ).
 */
export function playOpening({ scene, camera, computer, world, liquid }) {
  const title = createLiquidText('Hello, Spring', camera.aspect < 0.8 ? 5.4 : 7.4);
  title.mesh.position.set(0, 2.5, -0.5);
  title.mesh.quaternion.copy(camera.quaternion);
  scene.add(title.mesh);
  const u = title.uniforms;
  const tick = () => (u.uTime.value = performance.now() / 1000);
  gsap.ticker.add(tick);

  place(liquid, camera);
  const mist = veil();
  const skip = document.querySelector('#skip');
  skip.hidden = false;
  return new Promise((resolve) => {
    const done = () => {
      gsap.ticker.remove(tick);
      scene.remove(title.mesh);
      title.mesh.geometry.dispose();
      title.mesh.material.dispose();
      mist.remove();
      liquid.mesh.visible = false;
      skip.hidden = true;
      resolve();
    };
    const tl = gsap.timeline({ onComplete: done })
      .set(mist, { opacity: 0 })
      // nối tiếp preloader: khe sáng mở từ giữa, chữ được rửa từ màu phim cũ sang màu kính lỏng, chữ lùi nhẹ về vị trí
      .fromTo(u.uSlit, { value: 0 }, { value: 1, duration: 1.9, ease: 'sine.inOut' }, 0)
      .fromTo(u.uDev, { value: 0 }, { value: 1, duration: 2.2, ease: 'power2.inOut' }, 0.2)
      .fromTo(title.mesh.scale, { x: 1.14, y: 1.14, z: 1.14 }, { x: 1, y: 1, z: 1, duration: 3.2, ease: 'expo.out' }, 0)
      // chữ nhỏ ra từ các giọt: dính nhau → rõ nét, mép còn lượn sóng
      .fromTo(u.uAppear, { value: 0 }, { value: 1, duration: 1.2, ease: 'power2.out' }, 0)
      .fromTo(u.uBlur, { value: 1 }, { value: 0.08, duration: 2, ease: 'expo.out' }, 0)
      .fromTo(u.uWarp, { value: 2.4 }, { value: 0.45, duration: 2.2, ease: 'power2.out' }, 0)
      .fromTo(liquid.state, { spread: 1 }, { spread: 0, duration: 3.2, ease: 'power2.inOut' }, 0)
      // giọt tụ lại: chữ bị hút vào giữa, nhoè ra và tan
      .to(u.uPull, { value: 1, duration: 1.4, ease: 'power3.in' }, 1.9)
      .to(u.uBlur, { value: 0.85, duration: 1.4, ease: 'power2.in' }, 1.9)
      .to(u.uAppear, { value: 0, duration: 0.5, ease: 'power2.in' }, 2.8)
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.3, ease: 'power3.in' }, '+=0.3')
      .to(mist, { opacity: 1, duration: 0.6 }, '-=0.6')
      .call(() => { title.mesh.visible = false; computer.group.visible = world.group.visible = true; })
      .to(liquid.state, { spread: 1.25, duration: 1.4, ease: 'power3.out' })
      .to(liquid.mesh.scale, { x: 12, y: 12, z: 12, duration: 1.4, ease: 'power2.out' }, '<')
      .to(mist, { opacity: 0, duration: 1.8, ease: 'sine.inOut' }, '<')
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 2, ease: 'expo.out' }, '<');
    skip.onclick = () => tl.progress(1);
  });
}

/** Kết: giọt nước ôm lấy máy tính rồi tan, nhường chỗ cho lá thư */
export async function playOutro({ camera, computer, liquid }) {
  place(liquid, camera);
  const mist = veil();
  await gsap.timeline()
    .set(mist, { opacity: 0 })
    .fromTo(liquid.state, { spread: 1.25 }, { spread: 0, duration: 1.8, ease: 'power2.inOut' })
    .to(computer.group.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 1, ease: 'power3.in' }, '-=0.8')
    .to(liquid.mesh.scale, { x: 8, y: 8, z: 8, duration: 1, ease: 'power3.in' })
    .to(mist, { opacity: 1, duration: 0.7 }, '<0.3')
    .call(() => (computer.group.visible = false))
    .to(liquid.state, { spread: 1.3, duration: 1.2, ease: 'power3.out' })
    .to(mist, { opacity: 0, duration: 1.2 }, '<');
  liquid.mesh.visible = false;
  mist.remove();
}