import * as THREE from 'three';

const { clamp } = THREE.MathUtils;

/** Xoay quanh bàn, hoạt động cùng rig camera của main.js. keep = computer.group */
export function setupOrbit(canvas, camera, renderer, keep) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  keep.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  canvas.style.touchAction = 'none';

  const goal = { yaw: 0, pitch: 0, dist: 1 }, now = { ...goal };
  const ray = new THREE.Raycaster(), p = new THREE.Vector2();
  const offset = new THREE.Vector3(), s = new THREE.Spherical();
  let last = null;
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    p.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(p, camera);
    // chạm vào máy tính thì để máy xử lý, chạm ra ngoài mới xoay
    last = ray.intersectObject(keep, true).length ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    if (!last || e.pointerId !== last.id) return;
    goal.yaw = clamp(goal.yaw - (e.clientX - last.x) * 0.005, -1.05, 1.05);
    goal.pitch = clamp(goal.pitch - (e.clientY - last.y) * 0.003, -0.35, 0.3);
    last.x = e.clientX;
    last.y = e.clientY;
  });
  const end = () => (last = null);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => (goal.dist = clamp(goal.dist + e.deltaY * 0.001, 0.65, 1.35)), { passive: true });

  return {
    /** Gọi sau khi rig đã đặt camera; zoom = 1 thì trả về góc chính diện */
    apply(look, zoom, dt) {
      const k = 1 - Math.exp(-dt * 8), w = 1 - zoom;
      for (const key in goal) now[key] += (goal[key] - now[key]) * k;
      s.setFromVector3(offset.copy(camera.position).sub(look));
      s.theta += now.yaw * w;
      s.phi = clamp(s.phi + now.pitch * w, 0.7, 1.6);
      s.radius *= 1 + (now.dist - 1) * w;
      camera.position.setFromSpherical(s).add(look);
      camera.lookAt(look);
      keep.rotation.set(0, 0, 0); // máy nằm yên trên bàn
    },
    reset() { Object.assign(goal, { yaw: 0, pitch: 0, dist: 1 }); },
  };
}