import * as THREE from 'three';
import gsap from 'gsap';
import { canvasTexture } from './materials.js';

/** Lấy toạ độ các điểm tạo thành chữ 2027 */
function textPoints() {
  const { ctx } = canvasTexture(600, 220, (c) => {
    c.font = "300 200px 'Be Vietnam Pro'";
    c.fillText('2027', 300, 115);
  });
  const { data } = ctx.getImageData(0, 0, 600, 220);
  const points = [];
  for (let y = 0; y < 220; y += 3)
    for (let x = 0; x < 600; x += 3) if (data[(y * 600 + x) * 4 + 3] > 128) points.push([(x - 300) / 95, (110 - y) / 95 + 2.8, -1.8]);
  return points;
}

/** Bụi vàng từ vòng cổng xoáy vào thành 2027 rồi tan */
export function createIntro(scene) {
  const targets = textPoints();
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(targets.length * 3), 3);
  geometry.setAttribute('position', position);
  const material = new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.045, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  const state = { p: 0 };

  /** Mỗi hạt đi theo đường xoáy từ vòng tròn vào vị trí chữ */
  function update(t) {
    if (!points.parent) return;
    targets.forEach(([x, y, z], i) => {
      const m = THREE.MathUtils.smootherstep(state.p * 1.5 - (i % 50) / 100, 0, 1);
      const a = (i / targets.length) * Math.PI * 2 + (1 - m) * 3;
      position.setXYZ(i,
        THREE.MathUtils.lerp(Math.cos(a) * 3.9, x, m),
        THREE.MathUtils.lerp(Math.sin(a) * 3.9 + 2.8, y, m) + Math.sin(t * 2 + i) * 0.008,
        z);
    });
    position.needsUpdate = true;
  }

  /** Chạy timeline, trả Promise khi xong hoặc bị bỏ qua */
  function play() {
    const skip = document.querySelector('#skip');
    skip.hidden = false;
    return new Promise((resolve) => {
      const done = () => {
        tl.kill();
        scene.remove(points);
        geometry.dispose();
        gsap.set('#title', { opacity: 0 });
        skip.hidden = true;
        resolve();
      };
      const tl = gsap.timeline({ onComplete: done })
        .to(material, { opacity: 1, duration: 0.5 })
        .to(state, { p: 1, duration: 2.8, ease: 'power1.inOut' }, 0)
        .fromTo('#title', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1.2 }, '-=0.6')
        .to([material, '#title'], { opacity: 0, duration: 0.9 }, '+=1.5');
      skip.onclick = done;
    });
  }
  return { play, update };
}
