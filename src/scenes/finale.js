import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from './materials.js';
import { playOutro } from './liquid.js';
import { makeCassette, tapeAudio, cinema } from './finale-fx.js';

const T20 = Math.tan(THREE.MathUtils.degToRad(20));
const BG = 0x0d0a0f;
const ROOM_X = 60, STAGE_X = 120; // ba cảnh nằm cách nhau trên trục x
const TAPE_SEC = 24;              // băng dài bao nhiêu giây
const TAPES = [0xe0775a, 0xe8b04a, 0x5aa8a0, 0xf0e0c0, 0xa890d0, 0x9aa860, 0xe090a0, 0x3a4a78, 0xf09050, 0x80c8a8];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
};

/** Gán màu đỉnh cho một hình để gộp nhiều bộ phận thành một mesh */
function paint(geo, r, g, b) {
  const n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([r, g, b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Cuộn băng đơn giản (một mesh) dùng cho cả tường băng */
/** Cuộn băng đơn giản (một mesh) dùng cho cả tường băng */
function wallCassetteGeometry() {
  // RoundedBoxGeometry không có index còn Plane/Circle có, nên đưa tất cả về dạng không index mới gộp được
  const flat = (g) => (g.index ? g.toNonIndexed() : g);
  const part = (geo, x, y, z, rgb) => paint(flat(geo).translate(x, y, z), ...rgb);
  const merged = mergeGeometries([
    part(rbox(1.6, 1.0, 0.16, 0.05), 0, 0, 0, [1, 1, 1]),
    part(new THREE.PlaneGeometry(1.42, 0.5), 0, 0.2, 0.082, [1, 0.96, 0.85]),
    part(new THREE.PlaneGeometry(1.42, 0.1), 0, 0.34, 0.084, [0.9, 0.35, 0.25]),
    part(new THREE.PlaneGeometry(0.95, 0.3), 0, -0.12, 0.082, [0.07, 0.06, 0.07]),
    part(new THREE.PlaneGeometry(1.1, 0.14), 0, -0.42, 0.082, [0.1, 0.09, 0.1]),
    ...[-0.3, 0.3].map((x) => part(new THREE.CircleGeometry(0.1, 6), x, -0.12, 0.086, [0.9, 0.9, 0.88])),
  ]);
  if (!merged) throw new Error('Không gộp được hình cuộn băng: kiểm tra thuộc tính của các bộ phận');
  return merged;
}

/** Cuộn băng chi tiết có tên người nhận, hai bánh cuốn quay được */
function makeCassetteOld(name) {
  const group = new THREE.Group();
  group.add(mesh(rbox(1.6, 1.0, 0.16, 0.05), new THREE.MeshPhysicalMaterial({ color: 0xe9d6b4, roughness: 0.35, clearcoat: 0.7 })));
  const label = canvasTexture(568, 200, (c) => {
    c.textAlign = 'left';
    c.fillStyle = '#fbf1da'; c.fillRect(0, 0, 568, 200);
    c.fillStyle = '#e0775a'; c.fillRect(0, 0, 568, 34);
    c.fillStyle = '#f2c14e'; c.fillRect(0, 34, 568, 8);
    c.fillStyle = '#8a6a58'; c.font = "600 22px 'Be Vietnam Pro'"; c.fillText('DÀNH CHO', 24, 68);
    let size = 64;
    c.font = `700 ${size}px 'Be Vietnam Pro'`;
    while (size > 24 && c.measureText(name).width > 520) { size -= 4; c.font = `700 ${size}px 'Be Vietnam Pro'`; }
    c.fillStyle = '#3a2a22'; c.fillText(name, 24, 120);
    c.fillStyle = '#8a6a58'; c.font = "500 20px 'Be Vietnam Pro'"; c.fillText('Xuân Đinh Mùi 2027 · Side A', 24, 170);
    c.strokeStyle = '#e0775a'; c.lineWidth = 3; c.beginPath(); c.arc(524, 150, 24, 0, 7); c.stroke();
    c.textAlign = 'center'; c.fillStyle = '#e0775a'; c.font = "700 26px 'Be Vietnam Pro'"; c.fillText('A', 524, 151);
  }).texture;
  mesh(new THREE.PlaneGeometry(1.42, 0.5), new THREE.MeshStandardMaterial({ map: label, roughness: 0.6 }), 0, 0.2, 0.082, group);
  mesh(new THREE.PlaneGeometry(0.95, 0.3), new THREE.MeshStandardMaterial({ color: 0x151012, roughness: 0.3 }), 0, -0.12, 0.082, group);
  mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x1a1416 }), 0, -0.42, 0.082, group);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.4 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.7 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x1a1416 });
  const reels = [-0.3, 0.3].map((x) => {
    const pack = mesh(new THREE.CircleGeometry(0.2, 32), packMat, x, -0.12, 0.084, group);
    const g = new THREE.Group();
    g.position.set(x, -0.12, 0.088);
    group.add(g);
    mesh(new THREE.CircleGeometry(0.1, 6), hubMat, 0, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.055, 20), darkMat, 0, 0, 0.001, g);
    [0, 1, 2].forEach((k) => { mesh(new THREE.PlaneGeometry(0.2, 0.022), darkMat, 0, 0, 0.002, g).rotation.z = (k * Math.PI) / 3; });
    return { g, pack };
  });
  return { group, reels };
}

/** Tường băng: 7 hàng × 22 cuộn trượt ngược chiều, cuộn giữa tường là cuộn được chọn */
function buildWall() {
  const group = new THREE.Group();
  const R = 7, N = 22, SP = 1.75, L = N * SP, RH = 1.25, MID = 3, PICK = MID * N + N / 2;
  const inst = new THREE.InstancedMesh(wallCassetteGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), R * N);
  inst.frustumCulled = false;
  const col = new THREE.Color();
  for (let i = 0; i < R * N; i++) inst.setColorAt(i, col.setHex(TAPES[(Math.random() * TAPES.length) | 0]).multiplyScalar(0.75 + Math.random() * 0.25));
  group.add(inst);
  const spot = new THREE.SpotLight(0xffe0b0, 260, 0, 0.55, 1, 1.6);
  spot.position.set(0, 1, 9);
  spot.target.position.set(0, 0, 0);
  group.add(spot, spot.target);
  const spin = Array.from({ length: R }, (_, r) => (r % 2 ? 1 : -1) * (80 + r * 20));
  const prev = [...spin], d = new THREE.Object3D(), state = { hide: false };
  function update(dt) {
    for (let r = 0; r < R; r++) {
      const vel = dt ? (spin[r] - prev[r]) / dt : 0;
      prev[r] = spin[r];
      const stretch = 1 + Math.min(Math.abs(vel) * 0.012, 0.7); // nhoè theo tốc độ
      for (let i = 0; i < N; i++) {
        const x = ((((i * SP + spin[r]) % L) + L) % L) - L / 2;
        const hidden = state.hide && r * N + i === PICK;
        d.position.set(x, (r - MID) * RH, -x * x * 0.012);
        d.rotation.set(0, Math.atan(x * 0.024), 0);
        d.scale.set(hidden ? 0 : stretch, hidden ? 0 : 1, hidden ? 0 : 1);
        d.updateMatrix();
        inst.setMatrixAt(r * N + i, d.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group, spin, spot, state, update };
}

/** Máy chiếu phim cổ: khe băng trên nóc, ống kính phía trước, hai cuộn phim */
function makeProjector() {
  const group = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: 0x7c8f78, roughness: 0.45, metalness: 0.35, clearcoat: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f1f24, roughness: 0.5, metalness: 0.5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfcfd2, roughness: 0.3, metalness: 0.9 });
  mesh(rbox(2.6, 1.2, 1.7, 0.18), body, 0, 0.9, 0, group);
  mesh(rbox(1.9, 0.05, 0.36, 0.02), dark, 0, 1.51, 0.05, group); // khe băng
  mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.8, 32), dark, 0, 0.95, -1.15, group).rotation.x = Math.PI / 2;
  [-1.35, -1.5, -1.62].forEach((z, i) => mesh(new THREE.TorusGeometry(0.47 - i * 0.02, 0.035, 8, 32), metal, 0, 0.95, z, group));
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x20262e });
  mesh(new THREE.CircleGeometry(0.36, 32), lensMat, 0, 0.95, -1.56, group).rotation.y = Math.PI;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.62, 0, Math.PI * 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.17, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const hub = new THREE.Path();
  hub.absarc(0, 0, 0.07, 0, Math.PI * 2, true);
  shape.holes.push(hub);
  const reelGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 24 });
  const reels = [-0.85, 0.85].map((x) => {
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), dark, x, 1.98, 0.2, group);
    return mesh(reelGeo, metal, x, 2.45, 0.2, group);
  });
  [[-1.1, -0.65], [1.1, -0.65], [-1.1, 0.65], [1.1, 0.65]].forEach(([x, z]) => mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 12), dark, x, 0.15, z, group));
  mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 16), metal, 1.34, 0.9, 0.2, group).rotation.z = Math.PI / 2;
  return { group, lensMat, reels };
}

/** Phòng chiếu: máy chiếu trên bàn, chùm sáng có bụi, màn chiếu chạy đếm ngược */
function buildRoom() {
  const group = new THREE.Group();
  const projector = makeProjector();
  projector.group.position.set(0, 0, 6);
  group.add(projector.group);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4630, roughness: 0.7 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.6 });
  mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x1a1416, roughness: 0.85 }), 0, -1.2, 0, group).rotation.x = -Math.PI / 2;
  mesh(rbox(4.4, 0.18, 2.8, 0.05), wood, 0, -0.09, 6, group);
  [[-1.9, -1.1], [1.9, -1.1], [-1.9, 1.1], [1.9, 1.1]].forEach(([x, z]) => mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 10), wood, x, -0.65, 6 + z, group));
  const leader = canvasTexture(512, 288);
  const screenMat = new THREE.MeshBasicMaterial({ map: leader.texture, color: 0x000000, toneMapped: false });
  mesh(new THREE.PlaneGeometry(7, 3.94), screenMat, 0, 0.95, -5.94, group);
  mesh(rbox(7.3, 4.24, 0.12, 0.04), darkM, 0, 0.95, -6.03, group);
  mesh(rbox(7.6, 0.06, 0.5, 0.02), darkM, 0, -1.17, -6, group);

  // Chùm sáng hình chóp vuông đúng bằng khung màn chiếu
  const beamGeo = new THREE.ConeGeometry(4.95, 10.4, 4, 1, true);
  beamGeo.rotateY(Math.PI / 4);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.scale(1, 0.563, 1);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uOpacity, uTime; varying vec2 vUv;
      void main(){
        float a = mix(0.05, 0.3, pow(vUv.y, 1.4));
        a *= 0.88 + 0.12 * sin(uTime * 42.0) * sin(uTime * 17.0);
        gl_FragColor = vec4(1.0, 0.93, 0.78, a * uOpacity);
      }`,
  });
  mesh(beamGeo, beamMat, 0, 0.95, -0.78, group);
  const seeds = new Float32Array(260 * 3).map(() => Math.random());
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uOpacity; varying float vA;
      void main(){
        vec3 s = position;
        float along = fract(s.x + uTime * (0.012 + s.z * 0.02));
        float ang = s.z * 6.2832 + uTime * 0.15;
        float rad = sqrt(s.y);
        vec3 p = vec3(cos(ang) * rad * along * 3.4, 0.95 + sin(ang) * rad * along * 1.9 + sin(uTime * 0.7 + s.x * 20.0) * 0.05, 4.42 - along * 10.3);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.5 + s.y * 3.0) * 160.0 / -mv.z;
        vA = uOpacity * (0.25 + 0.75 * abs(sin(uTime * 2.0 + s.x * 40.0))) * smoothstep(0.0, 0.1, along);
      }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.94, 0.8, smoothstep(0.5, 0.0, d) * vA); }',
  });
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3)), dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  const key = new THREE.SpotLight(0xffe2b8, 140, 0, 0.7, 0.8, 1.6);
  key.position.set(5, 6, 11);
  key.target.position.set(0, 1, 6);
  const fill = new THREE.PointLight(0xff9a80, 8, 18, 1.5);
  fill.position.set(-4, 2, 8);
  group.add(key, key.target, fill);

  const state = { lamp: 0, t: 0 };
  /** Phim đếm ngược kiểu cũ: vòng tròn, chữ thập, kim quét, nhiễu hạt, vết xước */
  function drawLeader(t) {
    const c = leader.ctx;
    c.fillStyle = '#d8d2c0'; c.fillRect(0, 0, 512, 288);
    c.strokeStyle = '#2a2623'; c.lineWidth = 3;
    c.beginPath(); c.arc(256, 144, 110, 0, 7); c.stroke();
    c.beginPath(); c.arc(256, 144, 86, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(0, 144); c.lineTo(512, 144); c.moveTo(256, 0); c.lineTo(256, 288); c.stroke();
    c.fillStyle = 'rgba(40,36,32,0.25)';
    c.beginPath(); c.moveTo(256, 144); c.arc(256, 144, 110, -Math.PI / 2, (t % 1) * Math.PI * 2 - Math.PI / 2); c.closePath(); c.fill();
    c.fillStyle = '#2a2623'; c.font = "700 120px 'Be Vietnam Pro'"; c.textAlign = 'center';
    c.fillText(String(Math.max(1, 3 - Math.floor(t))), 256, 150);
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`; c.fillRect(Math.random() * 512, Math.random() * 288, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    c.fillStyle = 'rgba(30,26,22,0.35)'; c.fillRect(Math.random() * 512, 0, 1, 288);
    const v = c.createRadialGradient(256, 144, 80, 256, 144, 300);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = v; c.fillRect(0, 0, 512, 288);
    if (t > 3) { c.fillStyle = `rgba(255,255,255,${Math.min(1, (t - 3) * 1.5)})`; c.fillRect(0, 0, 512, 288); }
    leader.texture.needsUpdate = true;
  }
  function update(dt, t) {
    beamMat.uniforms.uOpacity.value = dustMat.uniforms.uOpacity.value = state.lamp;
    beamMat.uniforms.uTime.value = dustMat.uniforms.uTime.value = t;
    screenMat.color.setScalar(state.lamp * (0.9 + Math.random() * 0.1));
    projector.lensMat.color.setRGB(0.13 + 0.87 * state.lamp, 0.15 + 0.8 * state.lamp, 0.18 + 0.6 * state.lamp);
    if (state.lamp > 0.5) {
      state.t += dt;
      drawLeader(state.t);
      projector.reels.forEach((r) => (r.rotation.z -= dt * 7));
    }
  }
  return { group, state, update };
}

/** Sân khấu cuối: máy cassette 3D trên bàn gỗ, cuộn băng trong khay, phong bì lá thư */
function buildStage(audio, person, hooks) {
  const group = new THREE.Group();
  const interact = [];
  const S = { mode: 'stopped', pos: 0, rewinding: false, seen: false };
  const reg = (obj, btn) => { obj.traverse((o) => (o.userData.btn = btn)); interact.push(obj); };
  let seated = null, spin = 0, pulse = 0;
  const KEY_Z = 0.86;

  // Phông nền + bàn gỗ
  const bg = canvasTexture(8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#3d3358'); g.addColorStop(0.55, '#a8789a'); g.addColorStop(1, '#e9b8a0');
    c.fillStyle = g; c.fillRect(0, 0, 8, 256);
  }).texture;
  mesh(new THREE.PlaneGeometry(70, 36), new THREE.MeshBasicMaterial({ map: bg, color: 0xc8c0c8, toneMapped: false }), 0, 10, -10, group);
  const wood = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#9a6a46'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = `rgba(60,35,20,${0.08 + Math.random() * 0.18})`; c.lineWidth = 1 + Math.random() * 2;
      const y = Math.random() * 256;
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(80, y + 6, 170, y - 6, 256, y + Math.random() * 6); c.stroke();
    }
  }).texture;
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(4, 2);
  mesh(rbox(18, 0.5, 10, 0.1), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }), 0, -0.25, 1.5, group);

  // Máy cassette
  const deck = new THREE.Group();
  group.add(deck);
  const cream = new THREE.MeshPhysicalMaterial({ color: 0xf0d9b5, roughness: 0.4, clearcoat: 0.4 });
  const coral = new THREE.MeshStandardMaterial({ color: 0xe0775a, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2326, roughness: 0.5 });
  mesh(rbox(5.6, 2.5, 1.5, 0.22), cream, 0, 1.25, 0, deck);
  mesh(rbox(5.64, 0.14, 1.54, 0.05), coral, 0, 1.97, 0, deck);
  mesh(rbox(2.3, 1.05, 0.16, 0.08), dark, 0, 1.35, 0.7, deck);
  mesh(new THREE.PlaneGeometry(2.1, 0.9), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, clearcoat: 1, depthWrite: false }), 0, 1.35, 0.79, deck);
  mesh(new THREE.TorusGeometry(1.3, 0.07, 10, 40, Math.PI), dark, 0, 2.5, 0, deck).scale.y = 0.5;
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), dark, 2.4, 3.3, -0.5, deck).rotation.z = -0.3;
  [-1.15, 1.15].forEach((x) => mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 20), dark, x, 2.25, 0.78, deck).rotation.x = Math.PI / 2);
  const spTex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#2a2326'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#d8c4a4'; c.lineWidth = 5;
    [110, 86, 62, 38].forEach((r) => { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); });
    c.fillStyle = '#3a3033'; c.beginPath(); c.arc(128, 128, 22, 0, 7); c.fill();
  }).texture;
  const speakers = [-1, 1].map((s) => {
    mesh(new THREE.TorusGeometry(0.96, 0.05, 8, 48), cream, s * 1.85, 1.15, 0.752, deck);
    return mesh(new THREE.CircleGeometry(0.95, 48), new THREE.MeshStandardMaterial({ map: spTex, roughness: 0.6 }), s * 1.85, 1.15, 0.752, deck);
  });

  // Màn hình đếm vòng + thanh nhạc
  const disp = canvasTexture(256, 44);
  mesh(new THREE.PlaneGeometry(1.5, 0.26), new THREE.MeshBasicMaterial({ map: disp.texture, toneMapped: false }), 0, 2.25, 0.752, deck);
  function drawDisplay(bars) {
    const c = disp.ctx;
    c.fillStyle = '#0c1410'; c.fillRect(0, 0, 256, 44);
    c.fillStyle = '#ffb84d'; c.textAlign = 'left';
    c.font = "700 22px 'Courier New', monospace"; c.fillText(String(Math.floor(S.pos * 240)).padStart(3, '0'), 10, 24);
    c.font = "600 12px 'Be Vietnam Pro'";
    c.fillText(S.rewinding ? '◀◀ TUA' : S.mode === 'playing' ? '▶ PHÁT' : S.mode === 'paused' ? '❚❚ TẠM DỪNG' : '■ DỪNG', 66, 22);
    bars.forEach((v, i) => { const h = 4 + v * 30; c.fillRect(152 + i * 8, 40 - h, 6, h); });
    disp.texture.needsUpdate = true;
  }

  // Bốn phím bấm được
  const KEYS = [['rewind', -1.35, 0x9ad0b8], ['play', -0.45, 0xe0775a], ['pause', 0.45, 0xe9dcc2], ['stop', 1.35, 0x4a3f44]];
  const keyMesh = {};
  KEYS.forEach(([name, x, color]) => {
    const k = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: 0xffc890, emissiveIntensity: 0 });
    k.add(mesh(rbox(0.82, 0.46, 0.36, 0.08), mat));
    const icon = canvasTexture(128, 64, (c) => {
      c.fillStyle = name === 'stop' ? '#f0e6d6' : '#3a2a22';
      if (name === 'play') { c.beginPath(); c.moveTo(48, 12); c.lineTo(48, 52); c.lineTo(84, 32); c.fill(); }
      if (name === 'pause') { c.fillRect(44, 12, 14, 40); c.fillRect(70, 12, 14, 40); }
      if (name === 'stop') c.fillRect(46, 14, 36, 36);
      if (name === 'rewind') { c.fillRect(34, 12, 8, 40); c.beginPath(); c.moveTo(94, 12); c.lineTo(94, 52); c.lineTo(50, 32); c.fill(); }
    }).texture;
    mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshBasicMaterial({ map: icon, transparent: true }), 0, 0, 0.182, k);
    k.position.set(x, 0.62, KEY_Z);
    deck.add(k);
    reg(k, name);
    keyMesh[name] = { g: k, mat };
  });
  const caps = canvasTexture(1024, 44, (c) => {
    c.fillStyle = '#6b4a3a'; c.font = "600 22px 'Be Vietnam Pro'";
    [['PHÁT LẠI', -1.35], ['PHÁT', -0.45], ['TẠM DỪNG', 0.45], ['DỪNG', 1.35]].forEach(([t, x]) => c.fillText(t, 512 + (x / 4.6) * 1024, 22));
  }).texture;
  mesh(new THREE.PlaneGeometry(4.6, 0.2), new THREE.MeshBasicMaterial({ map: caps, transparent: true }), 0, 0.27, 0.752, deck);
  const latch = (n, on) => gsap.to(keyMesh[n].g.position, { z: on ? KEY_Z - 0.12 : KEY_Z, duration: 0.08 });
  const tap = (n) => gsap.fromTo(keyMesh[n].g.position, { z: KEY_Z }, { z: KEY_Z - 0.12, duration: 0.07, yoyo: true, repeat: 1 });

  // Phong bì + lá thư
  const envelope = new THREE.Group();
  envelope.position.set(1.55, 0, 2.2);
  envelope.rotation.y = -0.2;
  group.add(envelope);
  mesh(rbox(1.7, 0.05, 1.1, 0.01), new THREE.MeshStandardMaterial({ color: 0xf6ead2, roughness: 0.8 }), 0, 0.025, 0, envelope);
  const addr = canvasTexture(256, 64, (c) => {
    c.fillStyle = '#6b4a3a'; c.font = "italic 600 26px 'Be Vietnam Pro'";
    c.fillText(`Gửi ${person.display}`, 128, 32, 230);
  }).texture;
  mesh(new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshBasicMaterial({ map: addr, transparent: true }), 0, 0.053, 0.3, envelope).rotation.x = -Math.PI / 2;
  const flap = new THREE.Group();
  flap.position.set(0, 0.054, -0.55);
  envelope.add(flap);
  const tri = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.85, 0), new THREE.Vector2(0.85, 0), new THREE.Vector2(0, -0.62)]));
  mesh(tri, new THREE.MeshStandardMaterial({ color: 0xe0775a, roughness: 0.6, side: THREE.DoubleSide }), 0, 0, 0, flap).rotation.x = -Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0xc0504c, roughness: 0.4, metalness: 0.2 }), 0, 0.02, 0.5, flap);
  reg(envelope, 'letter');
  const paperTex = canvasTexture(256, 180, (c) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 180);
    c.strokeStyle = '#c9b79a'; c.lineWidth = 1;
    for (let y = 26; y < 170; y += 16) { c.beginPath(); c.moveTo(16, y); c.lineTo(240, y); c.stroke(); }
    c.fillStyle = '#c0504c'; c.fillRect(16, 12, 60, 4);
  }).texture;
  const paper = mesh(new THREE.PlaneGeometry(1.4, 0.98), new THREE.MeshStandardMaterial({ map: paperTex, transparent: true, side: THREE.DoubleSide, roughness: 0.9 }), 0, 0, 0, group);
  paper.visible = false;
  const resetLetter = () => { flap.rotation.x = 0; paper.visible = false; };

  // Đèn
  const key = new THREE.SpotLight(0xffe2c0, 220, 0, 0.8, 0.7, 1.6);
  key.position.set(-5, 9, 9); key.target.position.set(0, 1.2, 0.4);
  const rim = new THREE.SpotLight(0xff9ab0, 120, 0, 0.9, 0.8, 1.6);
  rim.position.set(6, 6, -4); rim.target.position.set(0, 1.2, 0);
  group.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xffd9c8, 0x3a2a40, 0.7));

  // Điều khiển băng
  function play() {
    if (S.mode === 'playing' || S.rewinding) return;
    if (S.pos >= 1) S.pos = 0;
    if (S.pos === 0) audio.rewind();
    S.mode = 'playing';
    audio.resume();
    latch('play', true); latch('pause', false);
    hooks.played();
  }
  function stop() {
    S.mode = 'stopped'; S.pos = 0;
    audio.pause(); audio.rewind();
    latch('play', false); latch('pause', false);
    tap('stop');
  }
  function replay() {
    if (S.rewinding) return;
    tap('rewind');
    audio.pause(); audio.rewind();
    S.mode = 'stopped';
    latch('play', false); latch('pause', false);
    S.rewinding = true; S.seen = false;
    resetLetter();
    gsap.to(S, { pos: 0, duration: 0.9, ease: 'power2.inOut', onComplete: () => { S.rewinding = false; play(); } });
  }
  function act(name) {
    audio.unlock(); audio.key();
    if (name === 'letter') return hooks.letter();
    if (name === 'play') return play();
    if (name === 'stop') return stop();
    if (name === 'rewind') return replay();
    if (S.mode === 'playing') { S.mode = 'paused'; audio.pause(); latch('play', false); latch('pause', true); } else if (S.mode === 'paused') play();
  }
  function hover(name) { Object.entries(keyMesh).forEach(([n, k]) => (k.mat.emissiveIntensity = n === name ? 0.35 : 0)); }
  function seat(hero) {
    deck.add(hero.group);
    hero.group.position.set(0, 1.35, 0.86);
    hero.group.rotation.set(0, 0, 0);
    hero.group.scale.setScalar(1.05);
    seated = hero;
  }
  function update(dt, t) {
    if (S.mode === 'playing') {
      S.pos = audio.advance(S.pos, dt, TAPE_SEC);
      if (S.pos >= 1) { S.pos = 1; S.mode = 'stopped'; audio.pause(); latch('play', false); hooks.ended(); }
    }
    spin += (S.rewinding ? -26 : S.mode === 'playing' ? 6 : 0) * dt;
    seated?.reels.forEach((r, i) => { r.g.rotation.z = -spin; r.pack.scale.setScalar(i ? 0.45 + 0.55 * S.pos : 1 - 0.55 * S.pos); });
    const bars = audio.bars(12);
    pulse += (bars.reduce((a, b) => a + b, 0) / 12 - pulse) * 0.3;
    speakers.forEach((s) => s.scale.setScalar(1 + pulse * 0.06));
    envelope.position.y = S.mode === 'playing' && !S.seen ? Math.abs(Math.sin(t * 3)) * 0.04 : 0;
    drawDisplay(bars);
  }
  return { group, interact, S, flap, paper, envelope, act, hover, seat, update, resetLetter };
}

/** Lớp phủ DOM: chuyển cảnh đen/trắng, phụ đề, nền mờ cho lá thư, nút bỏ qua */
function overlay() {
  const mk = (tag, cls, text) => {
    const e = document.createElement(tag);
    e.className = cls;
    if (text) e.textContent = text;
    document.body.append(e);
    return e;
  };
  return { fade: mk('div', 'cine-fade'), dim: mk('div', 'cine-dim'), cap: mk('div', 'cine-cap'), skip: mk('button', 'cine-skip', 'Bỏ qua ⏭') };
}

/** Cảnh kết: tường băng → chọn băng theo tên → máy chiếu → xuyên màn chiếu → máy cassette + lá thư */
export async function playFinale({ scene, camera, canvas, computer, world, liquid, person, answers, theme }) {
  const audio = tapeAudio(computer.audio);
  audio.stop();
  let sun;
  scene.traverse((o) => { if (o.isDirectionalLight) sun = o; });

  const wall = buildWall();
  const room = buildRoom();
  const hero = makeCassette(person.display);
  hero.group.visible = false;
  const root = new THREE.Group();
  root.visible = false;
  room.group.position.x = ROOM_X;
  room.group.visible = false;
  root.add(wall.group, room.group, hero.group);
  scene.add(root);

  let fx, ui, tl, phase = 'wall', settled = false, ready = false, letterOpen = false, busyLetter = false;
  const cam = { p: V(0, 0.2, 9), l: V(), sway: 1 };
  const heroDist = Math.max(3.6, 2.5 / (2 * T20 * camera.aspect));
  const stagePose = () => {
    const dist = Math.max(8.4, 3.3 / (T20 * camera.aspect));
    return { p: V(STAGE_X, 1.1 + dist * 0.36, dist * 0.93), l: V(STAGE_X, 1.1, 0.6) };
  };

  const say = (text) => {
    gsap.killTweensOf(ui.cap);
    ui.cap.textContent = text;
    gsap.fromTo(ui.cap, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6 });
  };

  // Lá thư: phong bì mở → tờ giấy bay lên trước mặt → hiện lá thư kính (theme.mount)
  function showLetter() {
    if (letterOpen) return;
    letterOpen = true;
    theme.mount(person, answers);
    const L = document.querySelector('#letter');
    L.append(Object.assign(document.createElement('button'), { textContent: '✕ Đóng thư', onclick: closeLetter }));
    gsap.to(ui.dim, { opacity: 1, duration: 0.6 });
    gsap.to(ui.cap, { opacity: 0, duration: 0.3 });
    canvas.style.cursor = '';
  }
  function closeLetter() {
    letterOpen = false;
    document.querySelector('#letter').hidden = true;
    gsap.to(ui.dim, { opacity: 0, duration: 0.5 });
    say('⏮ phát lại · ❚❚ tạm dừng · chạm phong bì để đọc lại thư');
  }
  function openLetter() {
    if (letterOpen || busyLetter) return;
    if (stage.S.seen) return showLetter();
    busyLetter = true;
    stage.S.seen = true;
    const { paper, flap, envelope } = stage;
    paper.visible = true;
    paper.material.opacity = 1;
    paper.position.copy(envelope.position).setY(0.06);
    paper.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, envelope.rotation.y));
    paper.scale.setScalar(1);
    const from = { p: paper.position.clone(), q: paper.quaternion.clone() };
    const rise = from.p.clone().setY(1.9);
    const toP = camera.position.clone().addScaledVector(camera.getWorldDirection(V()), 3.4).sub(stage.group.position);
    const k = { r: 0, u: 0 };
    audio.ding();
    gsap.timeline({ onComplete: () => { busyLetter = false; showLetter(); } })
      .to(flap.rotation, { x: -Math.PI * 0.95, duration: 0.7, ease: 'power2.inOut' })
      .to(k, { r: 1, duration: 0.9, ease: 'power2.out', onUpdate: () => paper.position.lerpVectors(from.p, rise, k.r) }, '-=0.1')
      .to(k, { u: 1, duration: 1.2, ease: 'power3.inOut', onUpdate: () => { paper.position.lerpVectors(rise, toP, k.u); paper.quaternion.slerpQuaternions(from.q, camera.quaternion, k.u); paper.scale.setScalar(1 + 1.4 * k.u); } })
      .to(paper.material, { opacity: 0, duration: 0.4 }, '-=0.3');
  }

  const stage = buildStage(audio, person, {
    letter: () => openLetter(),
    played: () => {
      say(stage.S.seen ? '⏮ phát lại · ❚❚ tạm dừng · ■ dừng' : 'Có thư gửi bạn. Chạm phong bì để mở');
    },
    ended: () => say('Hết băng rồi. Bấm ⏮ để nghe lại, hoặc chạm phong bì.'),
  });
  stage.group.position.x = STAGE_X;
  stage.group.visible = false;
  root.add(stage.group);

  // Các bước chuyển cảnh
  function revealHero() {
    wall.state.hide = true;
    hero.group.visible = true;
    hero.group.position.set(0, 0, 0);
    hero.group.rotation.set(0, 0, 0);
    hero.group.scale.setScalar(1);
    audio.ding();
    say(`Tìm thấy: ${person.display}`);
  }
  function toRoom() {
    phase = 'room';
    wall.group.visible = false;
    room.group.visible = true;
    room.group.add(hero.group);
    hero.group.position.set(0, 3.7, 6);
    hero.group.rotation.set(0, 0, 0);
    hero.group.scale.setScalar(1);
    cam.p.set(ROOM_X + 3.6, 3.3, 10.4);
    cam.l.set(ROOM_X, 1.6, 6);
    scene.fog = new THREE.FogExp2(BG, 0.012);
    say('Cuộn băng vào máy chiếu…');
  }
  function lampOn() { audio.whir(4); say('Đèn chiếu bật…'); }
  function toStage() {
    phase = 'stage';
    room.group.visible = false;
    stage.group.visible = true;
    stage.seat(hero);
    scene.background = new THREE.Color(0x1b1320);
    scene.fog = null;
    audio.boot();
    cam.p.set(STAGE_X, 6.5, 17);
    cam.l.set(STAGE_X, 1, 0.5);
    ui.cap.style.opacity = 0;
  }

  const tick = (time, ms) => {
    const dt = Math.min(0.05, ms / 1000);
    fx.update(dt);
    if (phase === 'wall') wall.update(dt);
    else if (phase === 'room') room.update(dt, time);
    else stage.update(dt, time);
    const s = cam.sway;
    camera.position.set(cam.p.x + fx.look.x + Math.sin(time * 0.7) * 0.05 * s, cam.p.y + fx.look.y + Math.sin(time * 0.9 + 1) * 0.04 * s, cam.p.z);
    camera.lookAt(cam.l);
    camera.rotation.z += Math.sin(time * 0.5) * 0.004 * s;
  };

  // Bấm vào phím / phong bì trên sân khấu
  const ray = new THREE.Raycaster();
  const pick = (e) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), camera);
    return ray.intersectObjects(stage.interact, true)[0]?.object.userData.btn;
  };
  let down = null;
  canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
  canvas.addEventListener('pointermove', (e) => {
    if (phase !== 'stage' || !ready || letterOpen) return;
    const b = pick(e);
    stage.hover(b);
    canvas.style.cursor = b ? 'pointer' : '';
  });
  canvas.addEventListener('pointerup', (e) => {
    if (phase !== 'stage' || !ready || letterOpen || busyLetter || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    down = null;
    const b = pick(e);
    if (b) stage.act(b);
  });

  /** Bắt đầu cảnh kết khi giọt nước phủ kín màn hình */
  function start() {
    world.group.visible = false;
    world.update = () => {};
    computer.update = () => {};
    liquid.mesh.visible = false;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.FogExp2(BG, 0.018);
    scene.environmentIntensity = 0.25;
    gsap.to(sun, { intensity: 0.12, duration: 1 });
    root.visible = true;
    ui = overlay();
    fx = cinema({ scene, camera, canvas, audio });
    gsap.ticker.add(tick);

    tl = gsap.timeline();
    ui.skip.onclick = () => tl.progress(1);
    const gate = fx.gates(tl, ui.skip);
    gate('Rút cuộn băng của bạn', 5.75);
    gate('Đút băng vào máy chiếu', 10.25);
    gate('Bật đèn chiếu', 12.35);
    const finals = [0.4, 1.1, 0.7, 0, 1.3, 0.2, 0.9]; // hàng giữa dừng đúng chỗ cuộn được chọn
    wall.spin.forEach((_, r) => tl.to(wall.spin, { [r]: finals[r], duration: r === 3 ? 5.4 : 4.4 + r * 0.1, ease: 'power3.out' }, 0.3));
    tl.to(cam.p, { z: 6.4, duration: 5.4, ease: 'power1.inOut' }, 0.3)
      .call(() => say('Đang tìm cuộn băng của bạn…'), null, 0.5)
      // tìm thấy: cuộn băng nổi ra khỏi tường
      .call(revealHero, null, 5.8)
      .to(wall.spot, { angle: 0.3, intensity: 420, duration: 1.2 }, 5.8)
      .to(hero.group.position, { z: 2.4, duration: 1.4, ease: 'power3.out' }, 5.85)
      .to(hero.group.scale, { x: 1.3, y: 1.3, z: 1.3, duration: 1.4, ease: 'power3.out' }, 5.85)
      .to(hero.group.rotation, { x: 0.1, y: -0.35, duration: 1.8, ease: 'power2.out' }, 5.85)
      .to(cam.p, { y: 0.15, z: 2.4 + heroDist, duration: 1.6, ease: 'power2.inOut' }, 5.85)
      .to(cam.l, { z: 2.4, duration: 1.2 }, 5.85)
      // cắt sang phòng chiếu
      .to(ui.fade, { opacity: 1, duration: 0.6 }, 8.5)
      .call(toRoom, null, 9.1)
      .to(ui.fade, { opacity: 0, duration: 0.7 }, 9.2)
      .to(cam.p, { x: ROOM_X + 2.6, y: 2.7, z: 9.4, duration: 3, ease: 'sine.inOut' }, 9.12)
      // cuộn băng rơi vào khe
      .to(hero.group.position, { y: 1.25, duration: 1.1, ease: 'power2.in' }, 10.3)
      .call(() => audio.clunk(), null, 11.4)
      .to(cam, { sway: 6, duration: 0.1, yoyo: true, repeat: 1 }, 11.4)
      // bật đèn chiếu, đếm ngược
      .call(lampOn, null, 12.4)
      .to(room.state, { lamp: 1, duration: 1, ease: 'power2.out' }, 12.4)
      .to(cam.p, { x: ROOM_X + 0.9, y: 1.8, z: 7.6, duration: 3.2, ease: 'power1.inOut' }, 12.4)
      .to(cam.l, { x: ROOM_X, y: 0.95, z: -4, duration: 3.2, ease: 'power1.inOut' }, 12.4)
      // lao vào màn chiếu, loé trắng
      .to(cam.p, { x: ROOM_X, y: 0.95, z: -5.5, duration: 1.9, ease: 'power3.in' }, 16)
      .to(cam.l, { x: ROOM_X, y: 0.95, z: -9, duration: 1.9, ease: 'power3.in' }, 16)
      .set(ui.fade, { background: '#fff' }, 17.4)
      .to(ui.fade, { opacity: 1, duration: 0.45 }, 17.4)
      .call(toStage, null, 17.9)
      .to(ui.fade, { opacity: 0, duration: 1, ease: 'power2.out' }, 18)
      .to(cam.l, { x: () => stagePose().l.x, y: () => stagePose().l.y, z: () => stagePose().l.z, duration: 2.8, ease: 'power3.out' }, 18)
      .to(cam.p, {
        x: () => stagePose().p.x, y: () => stagePose().p.y, z: () => stagePose().p.z, duration: 2.8, ease: 'power3.out',
        onComplete: () => { settled = ready = true; ui.skip.remove(); fx.stage(stage, hero); say('Bấm ▶ để nghe cuộn băng của bạn'); },
      }, 18);
  }

  await playOutro({ camera, computer, liquid, onCover: start });
  return {
    resize() {
      if (!settled) return;
      const p = stagePose();
      cam.p.copy(p.p);
      cam.l.copy(p.l);
    },
  };
}