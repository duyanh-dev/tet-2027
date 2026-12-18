import * as THREE from 'three';
import { gold } from './materials.js';

/** Cổng trăng: 180 thanh vàng bay từ không gian về ghép thành vòng tròn (dùng làm preloader) */
export function createGate(radius = 3.9) {
  const group = new THREE.Group();
  const count = 180;
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.34, 0.12), gold, count);
  bars.frustumCulled = false;
  const from = Array.from({ length: count }, () => new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random() * 8));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.3, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0 }));
  const dummy = new THREE.Object3D();
  const to = new THREE.Vector3();
  group.add(bars, halo);
  group.position.set(0, 2.8, -2);

  /** p từ 0 đến 1: lần lượt kéo từng thanh vào vị trí */
  function assemble(p) {
    for (let i = 0; i < count; i++) {
      const local = THREE.MathUtils.smootherstep(p * 1.8 - (i / count) * 0.8, 0, 1);
      const angle = Math.PI / 2 - (i / count) * Math.PI * 2;
      to.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      dummy.position.lerpVectors(from[i], to, local);
      dummy.rotation.set((1 - local) * 6, (1 - local) * 4, angle - Math.PI / 2);
      dummy.scale.setScalar(0.2 + local * 0.8);
      dummy.updateMatrix();
      bars.setMatrixAt(i, dummy.matrix);
    }
    bars.instanceMatrix.needsUpdate = true;
    halo.material.opacity = THREE.MathUtils.smoothstep(p, 0.85, 1);
  }
  assemble(0);
  return { group, assemble };
}

/** Vài cánh hoa đào rơi thưa */
export function createPetals(count = 40) {
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.05, 8), new THREE.MeshBasicMaterial({ color: 0xd9929c, side: THREE.DoubleSide }), count);
  const seeds = Array.from({ length: count }, () => [Math.random() * 16 - 8, Math.random() * 12, Math.random() * 7 - 4, 0.2 + Math.random() * 0.4]);
  const dummy = new THREE.Object3D();
  /** Rơi, xoay và lượn */
  const update = (t) => {
    seeds.forEach(([x, y, z, s], i) => {
      dummy.position.set(x + Math.sin(t * s + i) * 0.6, ((((y - t * s) % 12) + 12) % 12) - 3, z);
      dummy.rotation.set(t * s + i, t * s, i);
      dummy.scale.set(1, 0.65, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}
