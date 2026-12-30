import * as THREE from 'three';
import gsap from 'gsap';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { glass } from './materials.js';
import { createPhotoStage } from './photoStage.js';
import { createTitle3D } from './title3d.js';

const FLASH = '#fff6e8';   // màu chớp sáng phẳng, như đèn máy ảnh ở preloader
const INK = 0x0b0907;      // nền đen ấm phẳng, chỉ dùng khi preloader không có ảnh
const CAPTION = 'TẾT 2027';// dòng phụ dưới tiêu đề; để '' nếu không muốn

/** smoothstep phía JS */
const smooth = (a, b, x) => { const k = Math.min(Math.max((x - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); };

/** easing cho vòng quay 360 độ quanh chữ: chậm lúc chữ đang thành hình, nhanh dần ngay khi chữ xong, rồi chậm lại êm vào chính diện (tích phân của một đường tốc độ) */
const orbitEase = (() => {
  const N = 240, tab = new Float32Array(N + 1);
  const speed = (p) => (0.3 + 1.4 * Math.exp(-(((p - 0.8) / 0.17) ** 2))) * (1 - smooth(0.9, 1.0, p));
  let acc = 0;
  for (let i = 1; i <= N; i++) { acc += speed((i - 0.5) / N); tab[i] = acc; }
  for (let i = 1; i <= N; i++) tab[i] /= acc;
  return (p) => { const x = Math.min(Math.max(p, 0), 1) * N, i = Math.min(N - 1, Math.floor(x)); return tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
})();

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
 * Mở màn: cú máy cinema lượn quanh chữ rồi bay xuyên vào chữ. Nối liền với preloader.
 * Phông là chính tấm ảnh chính mà preloader vừa dừng lại (không có điểm cắt). Chữ "Hello, Spring" là vật thể 3D thật có độ dày.
 * 1) Các hạt nước bay xoáy từ xa về đúng nét chữ, hoà thành chữ kính lỏng; một số hạt quay quanh chữ. Letterbox trượt vào.
 *    Suốt lúc đó camera làm một cú lượn trọn 360 độ quanh chữ, xuất phát và kết thúc ở chính diện: lượn vào sát rồi lượn ra xa, rồi lại vào,
 *    lúc nâng cao như cần cẩu lúc hạ thấp nhìn lên, nghiêng nhẹ kiểu cinema; chậm khi chữ còn đang thành hình, nhanh dần ngay khi chữ xong,
 *    rồi chậm lại êm vào chính diện. Ảnh phông lệch nhẹ theo.
 *    Qua bụng chữ "o" thấy thế giới Tết 3D phía sau, phủ màu phim cũ.
 * 2) Cú dolly bay vào bụng chữ "o": camera bay qua đúng tâm lỗ, xuyên qua chữ rồi về đúng vị trí gốc nhìn thế giới Tết.
 *    Lúc xuyên qua, màu phim cũ bung ra đủ màu; giọt kính phồng lên rồi vỡ ra, máy tính phóng to vào chỗ.
 */
export function playOpening({ scene, camera, computer, world, liquid, renderer }) {
  const stage = createPhotoStage(camera);
  if (!stage) return fallbackOpening({ camera, computer, world, liquid });   // preloader không có ảnh: mở màn đơn giản
  const title = createTitle3D(camera, 'Hello, Spring', CAPTION);
  scene.add(stage.mesh, title.group);
  const su = stage.uniforms, tu = title.uniforms;
  const { T, O, holeR, Rc } = title;

  const base = camera.position.clone();
  const baseQ = camera.quaternion.clone();
  const target0 = new THREE.Vector3(0, 2.3, 0);       // tâm cảnh mà camera nhìn vào ở vị trí cuối
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const front = new THREE.Vector3(T.x, T.y + 0.9, T.z + Rc);                                  // vị trí camera cuối vòng quay (chính diện), cũng là điểm bắt đầu cú dolly
  const ctrl = O.clone().multiplyScalar(2).sub(front.clone().add(base).multiplyScalar(0.5));   // điểm điều khiển Bezier: đường đi qua đúng tâm lỗ chữ "o" ở giữa cú dolly
  const aim1 = O.clone().add(new THREE.Vector3(0, 0, -8));                                     // lúc bay vào, camera nhìn xuyên qua lỗ
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), ndc = new THREE.Vector3(), fwd = new THREE.Vector3();
  const cam = { phi: -2 * Math.PI, el: 2.0, rad: 1.35, u: 0, bank: 0 };   // phi: góc lượn quanh chữ (rad, bắt đầu ở chính diện, đi trọn một vòng); el: độ cao; rad: hệ số khoảng cách; bank: độ nghiêng cinema; u: tiến độ cú dolly 0..1
  const shake = { gain: 1 };                          // độ rung tay máy (về 0 khi bay vào)
  /* tự giảm chất lượng khi máy yếu: bậc 1 bớt lớp tạo độ dày và bớt hạt, bậc 2-3 hạ độ phân giải render (cần truyền renderer vào playOpening) */
  const basePR = renderer ? renderer.getPixelRatio() : 1;
  const perf = { ema: 16, last: performance.now(), start: performance.now(), level: 0, lastStep: 0 };
  const degrade = () => {
    perf.level++;
    if (perf.level === 1) title.setQuality(0);
    else if (renderer) renderer.setPixelRatio(Math.max(1, Math.min(basePR, perf.level === 2 ? 1.25 : 1)));
  };
  const tick = () => {
    const t = performance.now() / 1000;
    su.uTime.value = t; tu.uTime.value = t;
    stage.update();
    title.update(renderer);
    const nf = performance.now();                     // đo thời gian mỗi khung (trung bình trượt) để biết máy có đang giật không
    const ft = nf - perf.last;
    perf.last = nf;
    if (ft < 250) perf.ema += (ft - perf.ema) * 0.06;
    if (nf - perf.start > 1200 && nf - perf.lastStep > 1200 && perf.ema > 24 && perf.level < 3) { perf.lastStep = nf; degrade(); }
    const hx = Math.sin(t * 1.7) * 0.012 + Math.sin(t * 3.1 + 1) * 0.006;   // rung tay máy rất nhẹ
    const hy = Math.sin(t * 1.3 + 2) * 0.01 + Math.sin(t * 2.9) * 0.005;
    if (cam.u <= 0) {                                 // vòng quay: camera ở trên một đường tròn quanh tâm chữ, luôn nhìn vào chữ
      const R = Rc * cam.rad;
      pos.set(T.x + R * Math.sin(cam.phi), T.y + cam.el, T.z + R * Math.cos(cam.phi));
      look.copy(T);
    } else {                                          // cú dolly: đường cong Bezier đi qua tâm lỗ rồi về đúng vị trí gốc
      const u = cam.u, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      pos.set(front.x * a + ctrl.x * b + base.x * c, front.y * a + ctrl.y * b + base.y * c, front.z * a + ctrl.z * b + base.z * c);
      look.copy(T).lerp(aim1, smooth(0, 0.3, u)).lerp(target0, smooth(0.45, 1, u));
    }
    pos.x += hx * shake.gain; pos.y += hy * shake.gain;
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.rotateZ(cam.bank + 0.12 * Math.sin(Math.PI * cam.u));   // nghiêng cinema khi lượn, nghiêng nhẹ giữa cú dolly, cuối cùng về 0
    camera.updateMatrixWorld(true);
    camera.getWorldDirection(fwd);                    // hướng nhìn thật của camera: phông panorama trượt theo đúng hướng này
    su.uYaw.value = Math.atan2(fwd.x, fwd.z);
    su.uPitch.value = Math.asin(fwd.y);
    su.uBank.value = cam.bank + 0.12 * Math.sin(Math.PI * cam.u);
    tu.uPhi.value = cam.phi;
    /* lỗ trên ảnh phông đặt đúng chỗ bụng chữ "o" theo phối cảnh thật: càng gần càng to, qua khỏi mặt chữ thì phủ kín màn hình */
    ndc.copy(O).project(camera);
    const d = camera.position.distanceTo(O);
    const passed = cam.u > 0.3 && camera.position.z < T.z - 0.06;
    const frontOn = smooth(0, 0.35, Math.cos(cam.phi));          // lỗ chỉ có khi nhìn từ phía trước chữ; ra sau lưng chữ thì tắt
    const r = passed ? 3 : Math.min((holeR * 1.06) / (2 * d * tanHalf), 3) * frontOn;
    stage.setHole([ndc.x * 0.5 + 0.5, ndc.y * 0.5 + 0.5], r, Math.max(Math.abs(Math.cos(cam.phi)), 0.25));
    if (cam.u > 0.88) stage.mesh.visible = false;     // lỗ đã phủ kín màn hình và màu đã bung đủ: bỏ ảnh phông
  };
  gsap.ticker.add(tick);

  computer.group.visible = world.group.visible = true;    // thế giới Tết đã ở phía sau ảnh phông, chỉ nhìn thấy qua lỗ ở chữ "o"
  computer.group.scale.setScalar(0.82);
  const bars = letterbox(camera);
  const skip = document.querySelector('#skip');
  skip.hidden = false;
  bars.open();
  return new Promise((resolve) => {
    const done = () => {
      gsap.ticker.remove(tick);
      gsap.killTweensOf([cam, shake, su.uBg, su.uDim, su.uTint, tu.uOpacity, tu.uForm, tu.uBlur, tu.uAppear, tu.uMerge, tu.uSweep]);
      scene.remove(stage.mesh, title.group);
      stage.dispose();
      title.dispose();
      camera.position.copy(base);
      camera.quaternion.copy(baseQ);
      renderer?.setPixelRatio(basePR);                // trả độ phân giải về như cũ
      computer.group.scale.setScalar(1);
      bars.remove();
      liquid.mesh.visible = false;
      skip.hidden = true;
      resolve();
    };
    const ORBIT = 9;        // thời gian cú lượn 360 độ quanh chữ
    const DIVE = ORBIT;     // cú dolly bắt đầu ngay khi vòng quay đến chính diện
    const DIVE_D = 3.6;     // thời gian bay vào
    const tl = gsap.timeline({ onComplete: done, delay: 0.5 })   // chờ lớp ảnh của preloader tan bớt
      // — cú máy lượn trọn 360 độ quanh chữ, tốc độ chậm → nhanh → êm —
      .fromTo(cam, { phi: -2 * Math.PI }, { phi: 0, duration: ORBIT, ease: orbitEase }, 0)
      // lượn vào sát chữ, lượn ra xa, lại vào, rồi về đúng khoảng cách chính diện
      .fromTo(cam, { rad: 1.35 }, { rad: 0.62, duration: ORBIT * 0.3, ease: 'sine.inOut' }, 0)
      .to(cam, { rad: 1.32, duration: ORBIT * 0.3, ease: 'sine.inOut' }, ORBIT * 0.3)
      .to(cam, { rad: 0.78, duration: ORBIT * 0.22, ease: 'sine.inOut' }, ORBIT * 0.6)
      .to(cam, { rad: 1, duration: ORBIT * 0.18, ease: 'sine.inOut' }, ORBIT * 0.82)
      // cần cẩu: bay cao nhìn xuống, hạ thấp ngang mặt đất nhìn lên, vút lên lại, rồi hạ về chính diện
      .fromTo(cam, { el: 2.0 }, { el: -0.3, duration: ORBIT * 0.34, ease: 'sine.inOut' }, 0)
      .to(cam, { el: 2.2, duration: ORBIT * 0.36, ease: 'sine.inOut' }, ORBIT * 0.34)
      .to(cam, { el: 0.9, duration: ORBIT * 0.3, ease: 'sine.inOut' }, ORBIT * 0.7)
      // nghiêng kiểu cinema (dutch angle) đổi chiều theo nhịp lượn, về 0 khi tới chính diện
      .fromTo(cam, { bank: 0 }, { bank: 0.14, duration: ORBIT * 0.25, ease: 'sine.inOut' }, 0)
      .to(cam, { bank: -0.12, duration: ORBIT * 0.3, ease: 'sine.inOut' }, ORBIT * 0.25)
      .to(cam, { bank: 0.08, duration: ORBIT * 0.25, ease: 'sine.inOut' }, ORBIT * 0.55)
      .to(cam, { bank: 0, duration: ORBIT * 0.2, ease: 'sine.inOut' }, ORBIT * 0.8)
      // — chữ được tạo thành từ các hạt nước: hạt bay xoáy về nét chữ, hoà thành chữ kính lỏng, vệt sáng quét qua —
      .to(tu.uOpacity, { value: 1, duration: 0.8, ease: 'power1.out' }, 0.2)
      .to(tu.uForm, { value: 1, duration: 3, ease: 'power1.inOut' }, 0.3)
      .fromTo(tu.uBlur, { value: 1 }, { value: 0.08, duration: 1.8, ease: 'expo.out' }, 2.1)
      .fromTo(tu.uAppear, { value: 0 }, { value: 1, duration: 1.2, ease: 'power2.out' }, 2.1)
      .to(tu.uMerge, { value: 1, duration: 1, ease: 'power1.inOut' }, 2.7)
      .fromTo(tu.uSweep, { value: -0.6 }, { value: 1.6, duration: 1.5, ease: 'power1.inOut' }, ORBIT - 1.9)   // vệt sáng quét qua đúng lúc chữ xoay về chính diện
      // — ảnh phông nhoè dần và tối nhẹ như đổi tiêu cự để chữ nổi lên —
      .to(su.uBg, { value: 2.0, duration: 2.6, ease: 'sine.inOut' }, 1)
      .to(su.uDim, { value: 0.78, duration: 2.6, ease: 'sine.inOut' }, 1)
      // — cú dolly bay vào bụng chữ "o": letterbox mở ra, camera bay qua tâm lỗ, các hạt mờ đi, màu phim cũ bung ra đủ màu khi xuyên qua —
      .call(() => bars.close(), null, DIVE - 0.1)
      .to(shake, { gain: 0, duration: DIVE_D, ease: 'power2.inOut' }, DIVE)
      .to(cam, { u: 1, duration: DIVE_D, ease: 'power3.inOut' }, DIVE)
      .to(tu.uOpacity, { value: 0, duration: DIVE_D * 0.35, ease: 'power1.in' }, DIVE)
      .to(su.uTint, { value: 0, duration: DIVE_D * 0.3, ease: 'power2.inOut' }, DIVE + DIVE_D * 0.34)
      .fromTo(computer.group.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 3, ease: 'expo.out' }, DIVE + DIVE_D * 0.4)
      // giọt kính phồng lên khi camera đã xuyên qua chữ, rồi vỡ ra và tan
      .call(() => { place(liquid, camera); liquid.state.spread = 0; liquid.mesh.scale.setScalar(0.1); }, null, DIVE + DIVE_D * 0.55)
      .to(liquid.mesh.scale, { x: 7, y: 7, z: 7, duration: 1.6, ease: 'power3.in' }, DIVE + DIVE_D * 0.55)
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