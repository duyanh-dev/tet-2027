import * as THREE from 'three';
import gsap from 'gsap';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { canvasTexture } from './materials.js';

/** Một đám bụi vàng duy nhất biến hình liên tục giữa các khối */
export function createDust(count) {
  const geometry = new THREE.BufferGeometry();
  const attribute = (size) => new THREE.BufferAttribute(new Float32Array(count * size), size);
  geometry.setAttribute('position', attribute(3));
  geometry.setAttribute('aTo', attribute(3));
  geometry.setAttribute('aSeed', attribute(1));
  geometry.attributes.aSeed.array.forEach((_, i, a) => (a[i] = Math.random()));
  const uniforms = { uMix: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aTo; attribute float aSeed; uniform float uMix, uTime;
      void main(){
        float m = smoothstep(0.0, 1.0, clamp(uMix * 1.5 - aSeed * 0.5, 0.0, 1.0));
        vec3 p = mix(position, aTo, m);
        float w = sin(m * 3.14159);
        p += vec3(sin(p.y * 1.3 + uTime + aSeed * 6.0), cos(p.x * 1.1 + uTime), sin(p.x + p.y + uTime)) * w * 0.9;
        p.x += sin(uTime * 1.5 + aSeed * 40.0) * 0.012;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.6 + aSeed * 1.8) * 30.0 / -mv.z;
      }`,
    fragmentShader: `
      uniform float uOpacity;
      void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.72, 0.4, smoothstep(0.5, 0.05, d) * uOpacity * 0.7); }`,
  }));
  points.frustumCulled = false;

  /** Đặt đích mới; đích cũ trở thành điểm xuất phát */
  function swap(shape) {
    const { position, aTo } = geometry.attributes;
    position.array.set(aTo.array);
    shape(aTo.array);
    position.needsUpdate = aTo.needsUpdate = true;
    uniforms.uMix.value = 0;
  }

  /** Thêm vào timeline một lần biến hình */
  const morph = (tl, shape, duration, at) => tl.call(swap, [shape], at).fromTo(uniforms.uMix, { value: 0 }, { value: 1, duration, ease: 'power1.inOut', immediateRender: false }, '>');

  return { points, uniforms, swap, morph };
}

/** Điền mảng toạ độ bằng một hàm tạo điểm */
const fill = (make) => (array) => { for (let i = 0; i < array.length / 3; i++) make(i).toArray(array, i * 3); };
const v = new THREE.Vector3();

/** Vòng xoáy rộng */
export const swirl = fill(() => {
  const a = Math.random() * Math.PI * 2;
  const r = 2.6 + Math.pow(Math.random(), 3) * 4;
  return v.set(Math.cos(a) * r, Math.sin(a) * r + 2.6, (Math.random() - 0.5) * 1.5);
});

/** Chữ số 2027 */
export function year() {
  const { ctx } = canvasTexture(600, 220, (c) => {
    c.font = "300 200px 'Be Vietnam Pro'";
    c.fillText('2027', 300, 115);
  });
  const { data } = ctx.getImageData(0, 0, 600, 220);
  const inside = [];
  for (let y = 0; y < 220; y += 2) for (let x = 0; x < 600; x += 2) if (data[(y * 600 + x) * 4 + 3] > 128) inside.push([x, y]);
  return fill((i) => {
    const [x, y] = inside[(i * 7919) % inside.length];
    return v.set((x - 300) / 80, (110 - y) / 80 + 2.8, (Math.random() - 0.5) * 0.25);
  });
}

/** Điểm rải trên bề mặt máy tính, khối càng lớn càng nhiều điểm */
export function surface(group) {
  group.updateMatrixWorld(true);
  const parts = [];
  let total = 0;
  group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const s = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    total += s.x * s.y + s.y * s.z + s.x * s.z;
    parts.push({ mesh, sampler: new MeshSurfaceSampler(mesh).build(), end: total });
  });
  return fill(() => {
    const pick = Math.random() * total;
    const part = parts.find((p) => p.end >= pick);
    part.sampler.sample(v);
    return v.applyMatrix4(part.mesh.matrixWorld);
  });
}

/** Khung chữ nhật đúng chỗ lá thư sẽ hiện, quay mặt về camera */
export function sheet(camera) {
  const distance = 8;
  const unit = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight;
  const w = Math.min(innerWidth * 0.86, 420) * unit;
  const h = Math.min(innerHeight * 0.65, 480) * unit;
  return fill((i) => {
    let x = Math.random() - 0.5;
    let y = Math.random() - 0.5;
    if (i % 3) i % 2 ? (x = Math.sign(x) / 2) : (y = Math.sign(y) / 2); // dồn hạt ra viền
    return v.set(x * w, y * h, -distance).applyQuaternion(camera.quaternion).add(camera.position);
  });
}

/** Tween độ mờ của đám bụi */
export const fade = (dust, value, duration = 1) => gsap.to(dust.uniforms.uOpacity, { value, duration });