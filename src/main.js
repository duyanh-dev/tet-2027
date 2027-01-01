import * as THREE from 'three';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './styles/main.css';
import { createComputer } from './scenes/computer.js';
import { createWorld } from './scenes/world.js';
import { createLiquid, playOpening } from './scenes/liquid.js';
import { runPreloader } from './scenes/preloader.js';
import { playFinale } from './scenes/finale.js';
import { setupTyping } from './core/typing.js';
import { runFlow } from './core/flow.js';
import { findPerson } from './core/matchName.js';
import { saveAnswers } from './core/saveAnswers.js';
import { setupOrbit } from './scenes/orbit.js';


/** Lấy phần tử theo selector; thiếu thì cảnh báo và trả về đối tượng giả để luồng không bị sập */
const $ = (sel) => document.querySelector(sel) ?? (console.warn(`Thiếu ${sel} trong index.html`), { hidden: false, style: {}, focus() {}, blur() {} });

const themes = import.meta.glob('./themes/*.js');
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.85;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.45; // cần three r163 trở lên; bản cũ thì bỏ dòng này
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
const sun = new THREE.DirectionalLight(0xffd2a8, 1.0);
sun.position.set(-4, 7, 5);
scene.add(sun);
const world = createWorld();
scene.background = world.background;

let locked = false; // true khi đang chạy chuyển cảnh
let finale = null;
let computer = null;

let orbit = null;
let loupePlace = null; // đặt vị trí bong bóng chữ; gán trong start()
const view = { zoom: 0 }; // 0 = toàn cảnh, 1 = zoom vào màn hình
const T20 = Math.tan(THREE.MathUtils.degToRad(20));

// "Hẹp" tính theo cỡ trang thật (không co lại khi bàn phím điện thoại bật lên)
const layoutAspect = () => innerWidth / innerHeight;
const isNarrow = () => layoutAspect() < 0.8;

// Camera trượt mượt: applyCamera chỉ tính ĐÍCH, vòng lặp render trượt dần tới đó
const rig = { p: new THREE.Vector3(), l: new THREE.Vector3(), tp: new THREE.Vector3(), tl: new THREE.Vector3(), ready: false };
const metricsNow = () => computer?.metrics ?? { at: new THREE.Vector3(0, 3.52, -0.9), w: 5.7, h: 4.275 };

function applyCamera() {
  if (locked) return;
  const narrow = isNarrow();
  const lookY = narrow ? 2.9 : 3.0;
  const distance = Math.max(narrow ? 14 : 15.5, 3.8 / (T20 * camera.aspect));
  rig.tp.set(0, lookY - 0.1 + distance * 0.3, distance * 0.95);
  rig.tl.set(0, lookY, 0);
  const m = metricsNow();
  const fit = Math.max(((m.w / 2) * 1.03) / (T20 * camera.aspect), ((m.h / 2) * 1.03) / T20);
  rig.tp.lerp(new THREE.Vector3(0, m.at.y, m.at.z + fit), view.zoom);
  rig.tl.lerp(m.at, view.zoom);
  if (!rig.ready) {
    rig.p.copy(rig.tp); rig.l.copy(rig.tl); rig.ready = true;
    camera.position.copy(rig.p); camera.lookAt(rig.l);
  }
}
function stepCamera(dt) {
  if (locked) return;
  const k = 1 - Math.exp(-dt * 9);
  rig.p.lerp(rig.tp, k);
  rig.l.lerp(rig.tl, k);
    camera.position.copy(rig.p);
  camera.lookAt(rig.l);
  orbit?.apply(rig.l, view.zoom, dt);
}

/** Co giãn theo màn hình, kể cả khi bàn phím điện thoại bật lên */
let lastNarrow = null;
function resize(force = false) {
  const vv = window.visualViewport;
  const w = vv?.width ?? innerWidth, h = vv?.height ?? innerHeight;
  renderer.setSize(w, h);
  canvas.style.transform = vv ? `translate(${vv.offsetLeft}px, ${vv.offsetTop}px)` : ''; // bám theo vùng nhìn thấy khi trang bị đẩy
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const narrow = isNarrow();
  if (force || narrow !== lastNarrow) { world.layout(layoutAspect()); computer?.layout(narrow); lastNarrow = narrow; }
  if (finale) return finale.resize();
  applyCamera();
}

/** Trình tự: preloader → giọt nước → máy tính → câu hỏi → cảnh băng cassette + lá thư */
async function start() {
  await Promise.allSettled(['300', '400', '600', '700'].map((w) => document.fonts.load(`${w} 40px 'Be Vietnam Pro'`, 'Hello Spring Bạn là ai')));
  computer = createComputer();
  computer.layout(isNarrow());
    orbit = setupOrbit(canvas, camera, renderer, computer.group);
  lastNarrow = isNarrow();
  const liquid = createLiquid(innerWidth < 600 ? 44 : 60);
  computer.group.visible = world.group.visible = false;
  scene.add(computer.group, world.group, liquid.mesh);
  const clock = new THREE.Clock();
  let lastT = 0, loopFailed = false;
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - lastT);
    lastT = t;
    try {
      world.update(t);
      computer.update(t);
      liquid.update(t);
      stepCamera(dt);
      loupePlace?.();
    } catch (e) {
      if (!loopFailed) { loopFailed = true; console.error('Vòng lặp lỗi (cảnh vẫn được vẽ):', e); }
    }
    renderer.render(scene, camera); // luôn vẽ, để preloader vẫn thấy
  });

  locked = true;
  await runPreloader(scene, camera, new THREE.Vector3(0, 2.6, 0)); // preloader hai cổng vàng của bạn
  await playOpening({ scene, camera, computer, world, liquid });
    sun.visible = false; // world đã có nắng riêng, để thêm đèn này sẽ làm nhạt bóng
  scene.environmentIntensity = 0.25;
  computer.boot(); // bật máy: khởi động → welcome → desktop
  locked = false;
  rig.ready = false;
  resize(true);
  $('#hint').hidden = false;

  // Nút "Thu ra" và kính lúp (DOM)
  const back = Object.assign(document.createElement('button'), { id: 'zoom-back', textContent: '⤺ Thu ra', hidden: true });
  const loupeEl = Object.assign(document.createElement('div'), { id: 'loupe', hidden: true, innerHTML: '<div class="bub"><span class="txt"></span></div><i class="tail"></i>' });
  const loupeTxt = loupeEl.querySelector('.txt');
  let loupeShown = false;
  const anchor = new THREE.Vector3();
  /** Chiếu ô nhập trên màn hình 3D ra toạ độ trang rồi đặt bong bóng ngay phía trên, đầu nhọn chỉ vào ô */
  loupePlace = () => {
    if (!loupeShown) return;
    computer.fieldAnchor(anchor).project(camera);
    const vv = window.visualViewport;
    const vw = vv?.width ?? innerWidth, vh = vv?.height ?? innerHeight;
    const px = (anchor.x * 0.5 + 0.5) * vw, py = (-anchor.y * 0.5 + 0.5) * vh;
    const w = loupeEl.offsetWidth;
    const cx = THREE.MathUtils.clamp(px, 10 + w / 2, vw - 10 - w / 2);
    loupeEl.style.left = `${cx + (vv?.offsetLeft ?? 0)}px`;
    loupeEl.style.top = `${py + (vv?.offsetTop ?? 0) - 12}px`;
    loupeEl.style.setProperty('--tail', `${w / 2 + (px - cx)}px`); // đầu nhọn vẫn trúng ô dù bong bóng bị kẹp lề
  };
    document.body.append(back, loupeEl);
  const zoomer = {
    enabled: isNarrow, // chỉ zoom trên màn dọc (điện thoại)
    isZoomed: () => view.zoom > 0.5,
    zoomIn() {
      if (!zoomer.enabled() || locked) return;
      zoomer.loupe(false);
      back.hidden = false;
      gsap.to(computer.group.rotation, { y: 0, duration: 0.5 });
      gsap.to(view, { zoom: 1, duration: 0.9, ease: 'power3.inOut', onUpdate: applyCamera });
    },
    zoomOut() {
      back.hidden = true;
      gsap.to(view, { zoom: 0, duration: 0.9, ease: 'power3.inOut', onUpdate: applyCamera });
    },
    /** Kính lúp phóng to ô nhập, chỉ hiện trên điện thoại lúc đang gõ */
        /** Bong bóng chữ kính lỏng, chỉ hiện trên điện thoại lúc đang gõ */
    loupe(on) {
      gsap.killTweensOf(loupeEl);
      if (on && zoomer.enabled()) {
        loupeEl.hidden = false;
        loupeShown = true;
        loupePlace();
        gsap.fromTo(loupeEl, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.45, delay: 0.3, ease: 'back.out(1.8)' });
      } else if (loupeShown) {
        gsap.to(loupeEl, { opacity: 0, scale: 0.92, duration: 0.2, onComplete: () => { loupeEl.hidden = true; loupeShown = false; } });
      }
    },
    loupeText(value, hint) {
      loupeTxt.classList.toggle('ph', !value);
      loupeTxt.textContent = (value || hint).slice(-24);
    },
    reset() { gsap.killTweensOf(view); view.zoom = 0; back.hidden = true; zoomer.loupe(false); applyCamera(); },
  };
  back.onclick = zoomer.zoomOut;

  const ask = setupTyping({ canvas, camera, computer, zoomer });
  const answers = await runFlow(computer, ask, zoomer);
  ask.destroy();
  const person = findPerson(answers.name);
  saveAnswers(answers, person);
  const theme = await (themes[`./themes/${person.theme}.js`] ?? themes['./themes/default.js'])();
  $('#hint').hidden = true;
    orbit.reset(); // đưa camera về chính diện
  zoomer.reset();
  await gsap.delayedCall(0.6, () => {}); // chờ bàn phím điện thoại đóng
  locked = true;
  finale = await playFinale({ scene, camera, canvas, computer, world, liquid, person, answers, theme });
}

addEventListener('resize', () => resize(true));
window.visualViewport?.addEventListener('resize', () => resize());
window.visualViewport?.addEventListener('scroll', () => resize());
resize(true);
start();