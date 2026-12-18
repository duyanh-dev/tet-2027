import * as THREE from 'three';
import gsap from 'gsap';
import { canvasTexture } from './materials.js';

/** Chữ 3D từng ký tự: rơi vào đàn hồi rồi nhấp nhô như sóng. split = số ký tự của từ đầu */
export function createGreeting(text = 'Hello Spring', { size = 1.2, split = 5 } = {}) {
  const group = new THREE.Group();
  const font = "600 200px 'Be Vietnam Pro'";
  const probe = canvasTexture(8, 8).ctx;
  probe.font = font;
  const k = size / 200;
  const letters = [];
  let x = 0;
  [...text].forEach((ch, i) => {
    const w = probe.measureText(ch).width;
    if (ch !== ' ') {
      const cw = Math.ceil(w) + 80;
      const { texture } = canvasTexture(cw, 320, (c) => {
        c.font = font;
        c.shadowColor = 'rgba(255,170,60,0.55)';
        c.shadowBlur = 36;
        c.fillStyle = i < split ? '#2c1f18' : '#c98a3a';
        c.fillText(ch, cw / 2, 170);
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw * k, 320 * k), new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      mesh.position.x = x + (w * k) / 2;
      mesh.scale.setScalar(0.3);
      group.add(mesh);
      letters.push({ mesh, drop: 1.6, a: 0 });
    }
    x += w * k;
  });
  letters.forEach(({ mesh }) => (mesh.position.x -= x / 2));

  /** Chữ rơi vào lần lượt */
  function play() {
    letters.forEach((L, n) => {
      const delay = n * 0.07;
      L.mesh.rotation.set(-1.1, (n % 2 ? 1 : -1) * 0.8, 0);
      gsap.to(L, { drop: 0, duration: 1.4, ease: 'elastic.out(1, 0.45)', delay });
      gsap.to(L, { a: 1, duration: 0.4, delay });
      gsap.to(L.mesh.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'back.out(2)', delay });
      gsap.to(L.mesh.rotation, { x: 0, y: 0, duration: 1.2, ease: 'power3.out', delay });
    });
  }
  /** Chữ bay lên và tan */
  function out() {
    letters.forEach((L, n) => gsap.to(L, { drop: 1.2, a: 0, duration: 0.8, ease: 'power2.in', delay: n * 0.04 }));
  }
  /** Gọi mỗi khung hình */
  function update(t) {
    letters.forEach((L, i) => {
      L.mesh.position.y = Math.sin(t * 2 + i * 0.55) * 0.05 + L.drop;
      L.mesh.rotation.z = Math.sin(t + i) * 0.04;
      L.mesh.material.opacity = L.a;
    });
  }
  return { group, play, out, update };
}