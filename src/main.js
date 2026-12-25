import * as THREE from 'three';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './styles/main.css';
import { createComputer } from './scenes/computer.js';
import { createWorld } from './scenes/world.js';
import { createLiquid, playOpening, playOutro } from './scenes/liquid.js';
import { setupTyping } from './core/typing.js';
import { runFlow } from './core/flow.js';
import { findPerson } from './core/matchName.js';
import { saveAnswers } from './core/saveAnswers.js';
import { runPreloader } from './scenes/preloader.js';
import { playFinale } from './scenes/finale.js';
let finale = null;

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

/** Co giãn theo màn hình, kể cả khi bàn phím điện thoại bật lên */
const view = { zoom: 0 };                              // 0 = toàn cảnh, 1 = zoom vào màn hình
const SCREEN_AT = new THREE.Vector3(0, 2.98, -0.895); // tâm màn hình
const T20 = Math.tan(THREE.MathUtils.degToRad(20));

/** Đặt camera giữa toàn cảnh và cận cảnh màn hình theo view.zoom */
function applyCamera() {
  if (locked) return;
  const distance = Math.max(14, 3.8 / (T20 * camera.aspect));
  const wide = new THREE.Vector3(0, 2.2 + distance * 0.3, distance * 0.95);
  const fit = Math.max((5.7 / 2 * 1.03) / (T20 * camera.aspect), (3.2 / 2 * 1.03) / T20);
  const near = new THREE.Vector3(0, SCREEN_AT.y, SCREEN_AT.z + fit);
  camera.position.lerpVectors(wide, near, view.zoom);
  camera.lookAt(new THREE.Vector3(0, 2.3, 0).lerp(SCREEN_AT, view.zoom));
}

/** Co giãn theo màn hình, kể cả khi bàn phím điện thoại bật lên */
function resize() {
  const w = window.visualViewport?.width ?? innerWidth;
  const h = window.visualViewport?.height ?? innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  world.layout(camera.aspect);
    if (finale) return finale.resize();
  applyCamera();
}
/** Trình tự: giọt nước → máy tính → câu hỏi → lá thư */
async function start() {
  await Promise.allSettled(['300', '400', '600'].map((w) => document.fonts.load(`${w} 40px 'Be Vietnam Pro'`, 'Hello Spring Bạn là ai')));
  const computer = createComputer();
    const back = Object.assign(document.createElement('button'), { id: 'zoom-back', textContent: '⤺ Thu ra', hidden: true });
  document.body.append(back);
  const zoomer = {
    enabled: () => camera.aspect < 0.8, // chỉ zoom trên màn dọc (điện thoại)
    isZoomed: () => view.zoom > 0.5,
    zoomIn() {
      if (!zoomer.enabled() || locked) return;
      back.hidden = false;
      gsap.to(computer.group.rotation, { y: 0, duration: 0.5 });
      gsap.to(view, { zoom: 1, duration: 0.8, ease: 'power3.inOut', onUpdate: applyCamera });
    },
    zoomOut() {
      back.hidden = true;
      gsap.to(view, { zoom: 0, duration: 0.8, ease: 'power3.inOut', onUpdate: applyCamera });
    },
    reset() { gsap.killTweensOf(view); view.zoom = 0; back.hidden = true; },
  };
  back.onclick = zoomer.zoomOut;
  const liquid = createLiquid(innerWidth < 600 ? 44 : 60);
  computer.group.visible = world.group.visible = false;
  scene.add(computer.group, world.group, liquid.mesh);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    world.update(t);
    computer.update(t); // aurora màn hình, linh vật, đèn bàn phím
    liquid.update(t);
    renderer.render(scene, camera);
  });


   locked = true;
  await runPreloader(scene, camera, new THREE.Vector3(0, 2.6, 0));
  await playOpening({ scene, camera, computer, world, liquid });
  computer.boot(); 
  locked = false;
  resize();
  $('#hint').hidden = false;

    const ask = setupTyping({ canvas, camera, computer, zoomer });
  const answers = await runFlow(computer, ask);
  ask.destroy();
  const person = findPerson(answers.name);
  saveAnswers(answers, person);
  const theme = await (themes[`./themes/${person.theme}.js`] ?? themes['./themes/default.js'])();
  $('#hint').hidden = true;
  zoomer.reset();
  await gsap.delayedCall(0.6, () => {}); // chờ bàn phím điện thoại đóng
  locked = true;
  finale = await playFinale({ scene, camera, canvas, computer, world, liquid, person, answers, theme });

}

addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
resize();
start();