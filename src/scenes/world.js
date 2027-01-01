import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gold, canvasTexture } from './materials.js';
import { seeded, binhMai } from './props.js';

const ADD = THREE.AdditiveBlending;
const DESK_Y = -0.27; // đúng đáy đế bàn phím
const WALL_Z = -4.5;

const tex = (w, h, draw) => canvasTexture(w, h, draw).texture;
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (p, w, h, d, mat, x, y, z) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(0.05, Math.min(w, h, d) * 0.4)), mat, x, y, z);
const cyl = (p, r0, r1, h, mat, x, y, z) => add(p, new THREE.CylinderGeometry(r0, r1, h, 32), mat, x, y, z);
const ball = (p, r, mat, x, y, z) => add(p, new THREE.SphereGeometry(r, 24, 16), mat, x, y, z);
const soft = (rgb) => tex(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});

/** Vân gỗ */
function wood(base, seed, rx = 1, ry = 1) {
  const rand = seeded(seed);
  const t = tex(512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 220; i++) {
      const y = rand() * 512;
      c.strokeStyle = `rgba(${rand() < 0.6 ? '40,18,8' : '255,210,160'},${0.05 + rand() * 0.14})`;
      c.lineWidth = 0.5 + rand() * 3;
      c.beginPath(); c.moveTo(0, y);
      c.bezierCurveTo(170, y + rand() * 16 - 8, 340, y + rand() * 16 - 8, 512, y);
      c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

/** Trời chiều ngoài cửa sổ: mặt trời, mây, mái ngói nhiều lớp, đèn nhà xa, dây điện */
function skyTexture() {
  const rand = seeded(30);
  return tex(1024, 768, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 768);
    [[0, '#7d86ad'], [0.4, '#d6a7a6'], [0.65, '#f6c79a'], [1, '#fbe3b4']].forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g; c.fillRect(0, 0, 1024, 768);
    const sun = c.createRadialGradient(240, 430, 40, 240, 430, 260);
    sun.addColorStop(0, '#fff3d0'); sun.addColorStop(0.22, '#ffe0a8'); sun.addColorStop(0.25, 'rgba(255,214,160,0.5)'); sun.addColorStop(1, 'rgba(255,214,160,0)');
    c.fillStyle = sun; c.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,235,220,${0.05 + rand() * 0.12})`; c.beginPath(); c.ellipse(rand() * 1024, 40 + rand() * 260, 30 + rand() * 90, 8 + rand() * 18, 0, 0, 7); c.fill(); }
  });
}

/** Không gian ngoài cửa sổ: nhiều lớp 3D, càng xa càng mờ vào sương chiều */
function outdoor() {
  const g = new THREE.Group();
  const rand = seeded(123), haze = new THREE.Color('#e7b9a2'), ground = -6;
  const cache = new Map();
  const far = (color, z, extra = {}) => {
    const k = Math.min(0.8, Math.max(0, -z - 3) / 28), key = color + k.toFixed(2) + (extra.map ? 'm' : '');
    if (!cache.has(key)) cache.set(key, new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(1 - k), emissive: haze.clone().multiplyScalar(k), side: THREE.DoubleSide, ...extra }));
    return cache.get(key);
  };
  add(g, new THREE.PlaneGeometry(90, 55), new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false }), 0, 8, -27);
  add(g, new THREE.PlaneGeometry(90, 26), far('#8a6a5c', -14), 0, ground, -13.5).rotation.x = -Math.PI / 2;

  // rặng cây và đồi xa
  [[-25, '#5f5468', 3], [-22, '#4f5a55', 1]].forEach(([z, col, h]) => {
    const shape = new THREE.Shape().moveTo(-40, ground);
    for (let x = -40; x <= 40; x += 2) shape.quadraticCurveTo(x - 1, h + rand() * 3, x, h + rand() * 1.5 - 1);
    shape.lineTo(40, ground);
    add(g, new THREE.ShapeGeometry(shape), far(col, z), 0, 0, z);
  });

  // ba dãy nhà mái ngói
  const tiles = tex(128, 128, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3;
    for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 * 8; x < 136; x += 16) { c.beginPath(); c.arc(x, y, 9, 0, Math.PI); c.stroke(); }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(0.7, 0.7);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd68a, toneMapped: false });
  [[-7, 0.2, 1.6], [-12, 1.6, 1.6], [-18, 3, 2]].forEach(([z, base, vary], row) => {
    for (let x = -24 + row * 1.3; x < 24;) {
      const w = 2.4 + rand() * 2.2, top = base + rand() * vary - 0.6, h = top - ground, cx = x + w / 2, zz = z + rand() * 1.4;
      const wallCol = ['#e0b45c', '#d8c4a2', '#9fbcae', '#d49a86', '#c9b27a'][Math.floor(rand() * 5)];
      add(g, new THREE.BoxGeometry(w, h, 2.4), far(wallCol, z), cx, ground + h / 2, zz);
      const gable = new THREE.Shape().moveTo(-w / 2 - 0.3, 0).lineTo(0, w * 0.32).lineTo(w / 2 + 0.3, 0);
      const roof = new THREE.ExtrudeGeometry(gable, { depth: 2.9, bevelEnabled: false });
      add(g, roof, far(rand() < 0.7 ? '#a8452f' : '#7d4a3c', z, { map: tiles }), cx, top, zz - 1.45);
      [-0.25, 0.25].forEach((d) => {
        add(g, new THREE.BoxGeometry(0.75, 1, 0.08), far('#5a3a2a', z), cx + d * w, top - 1, zz + 1.22);
        const lit = rand() < 0.6;
        add(g, new THREE.PlaneGeometry(0.55, 0.8), lit ? glow : far('#3d4a55', z), cx + d * w, top - 1, zz + 1.28);
      });
      x += w + 0.3 + rand() * 0.9;
    }
  });

  // dừa và tán cây
  const palms = [[-7.5, -9, 5.5], [8.5, -14, 7], [-2.5, -20, 7.5]].map(([x, z, y]) => {
    const curve = new THREE.CatmullRomCurve3([[x, ground, z], [x + 0.4, y - 4, z], [x + 1, y, z]].map((v) => new THREE.Vector3(...v)));
    add(g, new THREE.TubeGeometry(curve, 24, 0.17, 8), far('#6e5138', z));
    const crown = new THREE.Group();
    crown.position.set(x + 1, y, z);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698, dx = Math.cos(a), dz = Math.sin(a);
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const l = add(crown, new THREE.SphereGeometry(0.4 * (1.15 - t), 8, 6), far('#3f6a3a', z), dx * t * 2.6, Math.sin(t * 2.6) * 0.9 - t * 0.5, dz * t * 2.6);
        l.scale.set(1.3, 0.25, 1.3);
      }
    }
    g.add(crown);
    return crown;
  });
  [[5, -9.5], [-12, -10], [13, -10], [1, -15]].forEach(([x, z]) => {
    for (let i = 0; i < 14; i++) ball(g, 0.5 + rand() * 0.5, far(i % 3 ? '#4c7040' : '#6d8a45', z), x + (rand() - 0.5) * 2.6, -0.6 + rand() * 1.8, z + rand());
  });

  // cột điện, dây võng
  const pole = far('#5a4a42', -5);
  cyl(g, 0.12, 0.16, 13, pole, 4.6, 0.5, -5);
  [6.6, 6].forEach((y) => box(g, 1.4, 0.1, 0.1, pole, 4.6, y, -5));
  [6.6, 6].forEach((y, i) => [-18, 20].forEach((end) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(4.6, y, -5), new THREE.Vector3((end + 4.6) / 2, y - 1.2 - i * 0.3, -6), new THREE.Vector3(end, y + 0.5, -7));
    add(g, new THREE.TubeGeometry(curve, 40, 0.018, 4), pole);
  }));

  // chậu cúc vạn thọ ngay bậu ngoài, tạo lớp tiền cảnh
  [-4.4, -3.5, 4.1].forEach((x, i) => {
    cyl(g, 0.34, 0.24, 0.5, far('#a85a36', 0), x, 0.75, -0.65);
    for (let k = 0; k < 16; k++) ball(g, 0.1, far(k % 3 ? '#f0a818' : '#4f7a35', 0), x + (rand() - 0.5) * 0.7, 1.05 + rand() * 0.45 + i * 0.03, -0.65 + (rand() - 0.5) * 0.4);
  });

  // mây trôi và cánh diều
  const puff = soft('255,238,225');
  const clouds = Array.from({ length: 9 }, () => {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.55, depthWrite: false }));
    c.position.set(rand() * 60 - 30, 8 + rand() * 9, -23 - rand() * 2);
    c.scale.set(6 + rand() * 7, 1.6 + rand() * 1.4, 1);
    g.add(c);
    return c;
  });
  const kite = new THREE.Mesh(new THREE.CircleGeometry(0.6, 4), far('#c8402f', -10));
  g.add(kite);
  let last = 0;
  const update = (t) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    clouds.forEach((c, i) => { c.position.x += dt * (0.15 + (i % 3) * 0.08); if (c.position.x > 32) c.position.x = -32; });
    palms.forEach((c, i) => (c.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05));
    kite.position.set(-4 + Math.sin(t * 0.5), 9 + Math.sin(t * 0.9) * 0.5, -12);
    kite.rotation.z = Math.sin(t * 1.3) * 0.2;
  };
  return { g, update };
}

/** Cửa sổ gỗ, song sắt, bậu cửa và rèm voan */
function windowSet() {
  const g = new THREE.Group();
  const frame = std(0x6b3f28, 0.55, { map: wood('#9a6a48', 4) });
  [-6.15, 0, 6.15].forEach((x) => box(g, x ? 0.4 : 0.16, 9, 0.35, frame, x, 5, 0));
  [0.6, 7.2, 9.5].forEach((y) => box(g, 12.7, y === 7.2 ? 0.14 : 0.4, 0.35, frame, 0, y, 0));
  box(g, 13.2, 0.22, 0.9, frame, 0, 0.5, 0.3);
  const iron = std(0x33423f, 0.45, { metalness: 0.5 });
  for (let x = -5.2; x <= 5.3; x += 1.3) {
    box(g, 0.05, 6.4, 0.05, iron, x, 3.9, -0.2);
    [2.2, 5.6].forEach((y) => add(g, new THREE.TorusGeometry(0.34, 0.025, 8, 32), iron, x + 0.65 > 5.5 ? x - 0.65 : x + 0.65, y, -0.2));
  }
  [1.8, 2.6, 5.2, 6].forEach((y) => box(g, 12.2, 0.05, 0.05, iron, 0, y, -0.2));
  const curtainMat = std(0xfff3df, 0.9, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, emissive: 0x5a4030 });
  const curtains = [-1, 1].map((s) => {
    const geo = new THREE.PlaneGeometry(2.2, 9, 40, 20);
    const m = add(g, geo, curtainMat, s * 5.2, 5.1, 0.45);
    m.userData.base = geo.attributes.position.array.slice();
    return m;
  });
  return { g, curtains };
}

/** Lịch bloc: bìa đỏ chữ vàng, khoen đồng, nhiều lớp giấy, tờ ngoài cong nhẹ */
function calendar() {
  const g = new THREE.Group();
  const text = (c, str, x, y, font, color) => { c.font = `${font} 'Be Vietnam Pro'`; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, x, y); };
  const flower = (c, x, y, r) => {
    c.fillStyle = '#e3a622';
    for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * r, y + Math.sin(i * 1.257) * r, r * 0.7, 0, 7); c.fill(); }
    c.fillStyle = '#a83a2c'; c.beginPath(); c.arc(x, y, r * 0.4, 0, 7); c.fill();
  };
  const head = tex(512, 220, (c) => {
    c.fillStyle = '#9e2b22'; c.fillRect(0, 0, 512, 220);
    c.strokeStyle = '#e8c36a'; c.lineWidth = 5; c.strokeRect(14, 14, 484, 192); c.lineWidth = 2; c.strokeRect(26, 26, 460, 168);
    text(c, 'Cung chúc tân xuân', 256, 100, '700 40px', '#f6d98c');
    text(c, 'Vạn sự như ý', 256, 158, '500 26px', '#f6d98c');
    flower(c, 66, 64, 14); flower(c, 446, 64, 14);
  });
  const page = tex(512, 660, (c) => {
    c.fillStyle = '#f6ecd2'; c.fillRect(0, 0, 512, 660);
    c.strokeStyle = '#a83a2c'; c.lineWidth = 3; c.strokeRect(20, 30, 472, 610);
    text(c, 'Tháng Chạp', 256, 80, '600 46px', '#a83a2c');
    c.fillStyle = '#a83a2c'; c.fillRect(60, 122, 392, 3);
    text(c, '30', 256, 280, '700 270px', '#b03a2a');
    text(c, 'Tết', 256, 445, '700 64px', '#4a2a1c');
    c.fillRect(60, 495, 392, 2);
    text(c, 'Ngày tất niên', 256, 540, '500 34px', '#4a2a1c');
    text(c, 'Sum vầy đón giao thừa', 256, 595, '400 28px', '#7a5a40');
    for (let i = 0; i < 4; i++) { flower(c, 70 + i * 16, 180 + i * 26, 10); flower(c, 442 - i * 16, 420 - i * 22, 10); }
  });
  box(g, 1.9, 3.1, 0.08, std(0x8f271f, 0.5), 0, 0, 0);
  add(g, new THREE.PlaneGeometry(1.8, 0.77), std(0xffffff, 0.6, { map: head }), 0, 1.07, 0.05);
  for (let i = 0; i < 8; i++) box(g, 1.62 - (i % 2) * 0.02, 2.05, 0.025, std(0xeadfc0, 0.9), (i % 3) * 0.006, -0.38 - i * 0.004, 0.05 + i * 0.022);
  const geo = new THREE.PlaneGeometry(1.62, 2.05, 12, 16), at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, Math.max(0, -at.getY(i) - 0.4) ** 2 * 0.35 * (1 + at.getX(i)));
  geo.computeVertexNormals();
  add(g, geo, std(0xffffff, 0.85, { map: page, side: THREE.DoubleSide }), 0, -0.4, 0.25);
  [-0.5, 0.5].forEach((x) => add(g, new THREE.TorusGeometry(0.11, 0.025, 8, 24), gold, x, 0.65, 0.22).rotation.y = Math.PI / 2);
  return g;
}

/** Thanh tròn nối hai điểm */
function rod(p, a, b, r, mat) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A);
  const m = cyl(p, r, r, d.length(), mat, 0, 0, 0);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** Đèn bàn khớp xoay xanh ô liu, khớp đồng */
function deskLamp() {
  const g = new THREE.Group();
  const olive = std(0x5c6331, 0.18, { metalness: 0.35 });
  lathe(g, [[0, 0], [0.7, 0], [0.74, 0.1], [0.66, 0.22], [0.3, 0.3], [0, 0.31]], olive);
  const pts = [[0.1, 0.45, 0], [-0.55, 1.6, 0], [0.25, 2.55, 0]];
  rod(g, [0.1, 0.25, 0], pts[0], 0.08, gold);
  rod(g, pts[0], pts[1], 0.06, olive);
  rod(g, pts[1], pts[2], 0.06, olive);
  pts.forEach((v) => {
    ball(g, 0.13, gold, ...v);
    cyl(g, 0.05, 0.05, 0.42, gold, ...v).rotation.x = Math.PI / 2;
  });
  const head = new THREE.Group();
  head.position.set(0.55, 2.55, 0);
  head.rotation.z = 0.5;
  const dome = new THREE.SphereGeometry(0.75, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  add(head, dome, olive, 0, -0.35, 0);
  add(head, dome, std(0xffe9c0, 0.5, { emissive: 0x8a6a35, side: THREE.BackSide }), 0, -0.35, 0).scale.setScalar(0.96);
  add(head, new THREE.TorusGeometry(0.75, 0.025, 8, 48), olive, 0, -0.35, 0).rotation.x = Math.PI / 2;
  lathe(head, [[0.34, 0], [0.32, 0.25], [0.2, 0.4], [0, 0.43]], olive, 0, 0.3, 0);
  ball(head, 0.2, new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, -0.2, 0);
  g.add(head);
  const light = new THREE.SpotLight(0xffc477, 30, 12, 1.15, 0.7, 2);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0005;
  light.position.set(0.7, 2.1, 0);
  light.target.position.set(1.5, 0, 0.4);
  g.add(light, light.target);
  return g;
}

const lathe = (p, pts, mat, x = 0, y = 0, z = 0) => add(p, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 48), mat, x, y, z);

/** Tường vôi cũ loang màu, hoa văn in mờ */
function plasterTexture() {
  const rand = seeded(41);
  const t = tex(512, 512, (c) => {
    c.fillStyle = '#d6b686'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${rand() < 0.5 ? '110,75,45' : '255,238,200'},${rand() * 0.09})`;
      c.beginPath(); c.arc(rand() * 512, rand() * 512, 1 + rand() ** 4 * 30, 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(140,85,55,0.16)';
    for (let x = 64; x < 512; x += 128) for (let y = 64; y < 512; y += 128)
      for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + Math.cos(k) * 12, y + Math.sin(k) * 12, 10, 4, k, 0, 7); c.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.22, 0.22);
  return t;
}

/** Phích nước đỏ hoa mẫu đơn, nắp nhôm, quai dây */
function thermos() {
  const g = new THREE.Group();
  const paint = tex(512, 512, (c) => {
    c.fillStyle = '#a8121f'; c.fillRect(0, 0, 512, 512);
    const bloom = (x, y, r, col, n) => {
      c.fillStyle = col;
      for (let k = 0; k < n; k++) { const a = k * 6.283 / n; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.34, a, 0, 7); c.fill(); }
      c.fillStyle = '#f0c24a'; c.beginPath(); c.arc(x, y, r * 0.18, 0, 7); c.fill();
    };
    [0, 256].forEach((dx) => {
      c.fillStyle = '#2f5a38';
      for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(dx + 60 + (i * 47) % 140, 170 + (i * 71) % 250, 40, 11, i, 0, 7); c.fill(); }
      bloom(dx + 100, 190, 70, '#e8607a', 9); bloom(dx + 100, 190, 42, '#f5a0ae', 7);
      bloom(dx + 160, 300, 55, '#c9263c', 8);
      bloom(dx + 70, 320, 30, '#7fb6d9', 5); bloom(dx + 130, 390, 34, '#f4ece0', 6); bloom(dx + 190, 210, 22, '#7fb6d9', 5);
    });
  });
  const alu = std(0xd5d2cc, 0.3, { metalness: 0.8 });
  cyl(g, 0.52, 0.52, 0.16, alu, 0, 0.08, 0);
  cyl(g, 0.48, 0.48, 1.9, std(0xffffff, 0.22, { map: paint, metalness: 0.2 }), 0, 1.11, 0);
  lathe(g, [[0.5, 2.06], [0.5, 2.14], [0.32, 2.28], [0.3, 2.34]], alu);
  cyl(g, 0.31, 0.31, 0.5, alu, 0, 2.58, 0);
  [2.38, 2.44, 2.82].forEach((y) => add(g, new THREE.TorusGeometry(0.31, 0.018, 8, 32), alu, 0, y, 0).rotation.x = Math.PI / 2);
  [-0.5, 0.5].forEach((x) => { ball(g, 0.06, alu, x, 2.05, 0); rod(g, [x, 2.05, 0], [x * 0.9, 2.95, 0], 0.018, alu); });
  rod(g, [-0.45, 2.95, 0], [0.45, 2.95, 0], 0.022, alu);
  return g;
}

/** Bộ ấm chén men kem vẽ gà trống, chén úp trên đĩa */
function teaSet() {
  const g = new THREE.Group();
  const paint = (w) => tex(w, 256, (c) => {
    c.fillStyle = '#f1ead6'; c.fillRect(0, 0, w, 256);
    c.fillStyle = '#243f86'; c.fillRect(0, 18, w, 7); c.fillRect(0, 34, w, 3);
    const oval = (x, y, a, b, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
    for (let x = w / 4; x < w; x += w / 2) {
      for (let i = 0; i < 9; i++) oval(x - 70 + i * 6, 195, 4, 45, (i - 4) * 0.22, '#3d7f9a');
      oval(x - 68, 125, 9, 22, 0, '#c4682a');
      for (let i = 0; i < 4; i++) oval(x + 48, 130 + i * 8, 12, 50, 0.5 + i * 0.28, '#1d2f6e');
      oval(x + 8, 160, 42, 27, -0.2, '#b4601f'); oval(x - 22, 128, 16, 32, 0.35, '#c8782c');
      oval(x - 32, 98, 15, 15, 0, '#c8782c'); oval(x - 34, 80, 12, 9, 0, '#b52b22'); oval(x - 47, 100, 9, 4, 0, '#d8a22c');
      c.fillStyle = '#6b4a1c'; c.fillRect(x - 2, 182, 5, 40); c.fillRect(x + 20, 182, 5, 40);
    }
  });
  const china = (map) => new THREE.MeshPhysicalMaterial({ map, color: 0xffffff, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide });
  const cream = std(0xf1ead6, 0.15), blue = std(0x243f86, 0.2), wire = std(0xc9c9c4, 0.3, { metalness: 0.8 });
  lathe(g, [[0, 0], [0.8, 0], [1.15, 0.12], [1.12, 0.15], [0.78, 0.05], [0, 0.05]], cream, -0.65, 0, 0);
  const cupMat = china(paint(512));
  [[-1.05, -0.4], [-0.3, -0.42], [-1.0, 0.4], [-0.25, 0.38]].forEach(([x, z], i) => {
    lathe(g, [[0.36, 0], [0.34, 0.2], [0.27, 0.5], [0.23, 0.56]], cupMat, x, 0.07, z);
    lathe(g, [[0.23, 0.56], [0.16, 0.57], [0.15, 0.53], [0, 0.53]], cream, x, 0.07, z);
    const s = i % 2 ? 1 : -1;
    add(g, new THREE.TorusGeometry(0.15, 0.04, 10, 24, Math.PI), cream, x + s * 0.3, 0.37, z).rotation.z = -s * Math.PI / 2;
  });
  const px = 1.05;
  lathe(g, [[0.52, 0], [0.57, 0.06], [0.57, 1.15], [0.52, 1.25], [0.42, 1.28]], china(paint(1024)), px, 0, 0);
  lathe(g, [[0.43, 1.28], [0.38, 1.36], [0.15, 1.42], [0, 1.43]], cream, px, 0, 0);
  ball(g, 0.1, blue, px, 1.48, 0);
  const spout = new THREE.CatmullRomCurve3([[-0.52, 0.5], [-0.76, 0.68], [-0.8, 0.96], [-0.96, 1.14]].map(([x, y]) => new THREE.Vector3(px + x, y, 0)));
  add(g, new THREE.TubeGeometry(spout, 24, 0.1, 14), cream);
  add(g, new THREE.TorusGeometry(0.55, 0.028, 8, 40, Math.PI), wire, px, 1.2, 0).scale.y = 1.25;
  [-0.55, 0.55].forEach((x) => ball(g, 0.08, cream, px + x, 1.18, 0));
  return g;
}

/** Tô men lam gân dọc đựng cam, táo, chuối, nho */
function fruitBowl() {
  const g = new THREE.Group();
  const ribs = tex(512, 128, (c) => {
    c.fillStyle = '#1f4e5c'; c.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 10) { c.fillStyle = x % 20 ? '#7fa9a6' : '#4d808a'; c.fillRect(x, 6, 4, 114); }
  });
  lathe(g, [[0, 0], [0.55, 0], [0.62, 0.1], [1.05, 0.4], [1.3, 0.85], [1.22, 0.85], [0.95, 0.45], [0, 0.25]], std(0xffffff, 0.2, { map: ribs, side: THREE.DoubleSide }));
  const orange = std(0xe8771a, 0.55), apple = std(0xb8b63c, 0.35), banana = std(0xe3b526, 0.5), grape = std(0x4e1c2c, 0.25);
  [[0.15, 0.8, 0.62, orange], [0.72, 0.85, 0.15, orange], [0.55, 0.9, -0.5, orange], [-0.4, 0.98, 0.45, apple]].forEach(([x, y, z, m]) => ball(g, 0.4, m, x, y, z));
  [0, 0.3].forEach((d) => {
    const arc = new THREE.CatmullRomCurve3([[-1.15, 1.15, 0], [-0.9, 0.85, 0.3], [-0.45, 0.7, 0.5], [0, 0.72, 0.55]].map(([x, y, z]) => new THREE.Vector3(x, y + d * 0.5, z - d)));
    add(g, new THREE.TubeGeometry(arc, 20, 0.17, 10), banana);
    ball(g, 0.17, banana, -1.15, 1.15 + d * 0.5, -d); ball(g, 0.17, banana, 0, 0.72 + d * 0.5, 0.55 - d);
  });
  const rand = seeded(19);
  for (let i = 0; i < 55; i++) {
    const a = rand() * 6.28, k = i / 55, r = (1 - k) * 0.55 * Math.sqrt(rand());
    ball(g, 0.14, grape, -0.05 + Math.cos(a) * r, 1.05 + k * 0.55, -0.25 + Math.sin(a) * r);
  }
  return g;
}

/** Chồng bảy cuốn sách bìa da cổ, gáy ép nhũ vàng */
function bookStack() {
  const g = new THREE.Group(), pages = std(0xe6d3a8, 0.9);
  let y = 0;
  [[0x6e2f1f, 2.0, 0.26], [0x222a3a, 2.15, 0.25], [0xb97b2c, 2.0, 0.27], [0x33231d, 2.05, 0.3], [0x8a4222, 1.95, 0.28], [0x4a3528, 1.85, 0.24], [0xc79b6c, 1.75, 0.3]].forEach(([col, w, h], i) => {
    const b = new THREE.Group(), leather = std(col, 0.55);
    [0.025, h - 0.025].forEach((cy) => box(b, w, 0.05, 1.35, leather, 0, cy, 0));
    box(b, w - 0.1, h - 0.08, 1.24, pages, 0, h / 2, -0.04);
    box(b, w, h, 0.14, leather, 0, h / 2, 0.64);
    [-0.4, -0.33, 0.33, 0.4].forEach((k) => box(b, 0.03, h + 0.01, 0.16, gold, k * w, h / 2, 0.645));
    box(b, 0.3, h * 0.5, 0.02, gold, 0, h / 2, 0.715);
    b.position.set(((i * 7) % 3 - 1) * 0.06, y, 0);
    b.rotation.y = ((i * 5) % 4 - 1.5) * 0.07;
    y += h;
    g.add(b);
  });
  return g;
}

/** Radio gỗ retro: nan đồng, mặt số, hai núm vặn, quai xách */
function radio() {
  const g = new THREE.Group();
  const walnut = std(0xffffff, 0.35, { map: wood('#5a3622', 71) });
  const black = std(0x17120f, 0.4), ivory = std(0xe8dcc0, 0.4);
  box(g, 2.6, 1.6, 0.8, walnut, 0, 0.9, 0);
  [-1.1, 1.1].forEach((x) => cyl(g, 0.09, 0.07, 0.1, black, x, 0.05, 0.2));
  box(g, 2.34, 1.38, 0.04, gold, 0, 0.9, 0.4);
  box(g, 2.26, 1.3, 0.04, black, 0, 0.9, 0.42);
  for (let x = -1.05; x <= 1.06; x += 0.084) box(g, 0.03, 0.74, 0.04, gold, x, 1.15, 0.46);
  const dial = tex(512, 160, (c) => {
    c.fillStyle = '#17120f'; c.fillRect(0, 0, 512, 160);
    c.fillStyle = '#f0d9a0'; c.font = "600 22px 'Be Vietnam Pro'"; c.textAlign = 'center';
    [['FM  88  92  96  100  104  108', 38], ['MW  53  70  90  120  160', 82], ['SW  6  8  10  12  14  18', 126]].forEach(([s, y]) => { c.fillText(s, 256, y); c.fillRect(40, y + 9, 432, 2); });
    c.fillStyle = '#e0503a'; c.fillRect(318, 8, 5, 144);
  });
  add(g, new THREE.PlaneGeometry(1.3, 0.42), std(0xffffff, 0.3, { map: dial }), 0, 0.53, 0.47);
  [-0.88, 0.88].forEach((x) => {
    cyl(g, 0.23, 0.23, 0.1, gold, x, 0.52, 0.48).rotation.x = Math.PI / 2;
    cyl(g, 0.16, 0.18, 0.14, ivory, x, 0.52, 0.53).rotation.x = Math.PI / 2;
    box(g, 0.025, 0.14, 0.02, black, x, 0.58, 0.61);
  });
  for (let i = 0; i < 5; i++) box(g, 0.14, 0.07, 0.08, ivory, -0.4 + i * 0.2, 0.25, 0.46);
  add(g, new THREE.TorusGeometry(0.72, 0.08, 12, 40, Math.PI), black, 0, 1.72, 0).scale.y = 0.75;
  [-0.72, 0.72].forEach((x) => box(g, 0.26, 0.12, 0.24, gold, x, 1.73, 0));
  return g;
}

/** Đồng hồ quả lắc thùng gỗ đỏ, đỉnh vòm */
function clock() {
  const g = new THREE.Group();
  const w = std(0xffffff, 0.3, { map: wood('#7c2c1c', 9) }), dark = std(0x4a170e, 0.35);
  box(g, 1.6, 3.4, 0.2, w, 0, -0.7, 0);
  [[2.1, 0.16, 1.05], [1.85, 0.12, 0.92], [2.0, 0.16, -2.42], [1.65, 0.16, -2.58], [1.2, 0.16, -2.74], [1.7, 0.09, -0.62]].forEach(([wd, h, y]) => box(g, wd, h, 0.5, dark, 0, y, 0.08));
  const arch = new THREE.Shape().moveTo(-0.95, 0).quadraticCurveTo(-0.55, 0.05, -0.45, 0.35).quadraticCurveTo(0, 0.75, 0.45, 0.35).quadraticCurveTo(0.55, 0.05, 0.95, 0);
  add(g, new THREE.ExtrudeGeometry(arch, { depth: 0.3, bevelSize: 0.04, bevelThickness: 0.04 }), w, 0, 1.12, -0.05);
  for (let i = 0; i < 7; i++) ball(g, 0.07, dark, Math.cos(i * Math.PI / 6) * 0.2, 1.35 + Math.sin(i * Math.PI / 6) * 0.18, 0.3);
  [-0.74, 0.74].forEach((x) => {
    [[0.2, 1.45], [-1.52, 1.6]].forEach(([y, h]) => cyl(g, 0.075, 0.075, h, w, x, y, 0.27));
    [0.93, -0.5, -0.74, -2.3].forEach((y) => ball(g, 0.11, dark, x, y, 0.27));
  });
  const face = tex(512, 512, (c) => {
    c.fillStyle = '#e9d9b4'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = c.strokeStyle = '#2a1a12'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "600 48px serif"; c.lineWidth = 3;
    for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; c.fillText(i, 256 + Math.sin(a) * 196, 256 - Math.cos(a) * 196); }
    for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; c.beginPath(); c.moveTo(256 + Math.sin(a) * 232, 256 - Math.cos(a) * 232); c.lineTo(256 + Math.sin(a) * 246, 256 - Math.cos(a) * 246); c.stroke(); }
  });
  add(g, new THREE.CircleGeometry(0.62, 48), std(0xffffff, 0.5, { map: face }), 0, 0.22, 0.2);
  add(g, new THREE.TorusGeometry(0.64, 0.055, 12, 48), gold, 0, 0.22, 0.22);
  const ink = std(0x1c100a);
  [[0.04, 0.46, -0.65], [0.06, 0.32, 1.05]].forEach(([wd, len, a]) => {
    box(g, wd, len, 0.02, ink, Math.sin(-a) * len / 2, 0.22 + Math.cos(a) * len / 2, 0.24).rotation.z = a;
  });
  ball(g, 0.045, gold, 0, 0.22, 0.26);
  add(g, new THREE.PlaneGeometry(1.25, 1.65), std(0x2c0f0a, 0.6), 0, -1.52, 0.11);
  const swing = new THREE.Group();
  swing.position.set(0, -0.75, 0.2);
  box(swing, 0.035, 1.05, 0.02, gold, 0, -0.52, 0);
  cyl(swing, 0.26, 0.26, 0.07, gold, 0, -1.15, 0).rotation.x = Math.PI / 2;
  g.add(swing);
  add(g, new THREE.PlaneGeometry(1.25, 1.65), std(0xffffff, 0.05, { transparent: true, opacity: 0.08, depthWrite: false }), 0, -1.52, 0.33);
  return { g, swing };
}

/** Đàn chim én vỗ cánh bay ngoài cửa sổ */
function flock(parent) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x2b2030, side: THREE.DoubleSide });
  const tri = (pts) => { const geo = new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))); return geo; };
  const rand = seeded(77);
  const birds = Array.from({ length: 9 }, (_, i) => {
    const b = new THREE.Group(), body = new THREE.Group();
    ball(body, 0.09, mat, 0, 0, 0).scale.set(2.4, 0.8, 0.8);
    add(body, tri([[-0.15, 0], [-0.5, 0.14], [-0.3, 0]]), mat);
    add(body, tri([[-0.15, 0], [-0.5, -0.14], [-0.3, 0]]), mat);
    const wings = [-1, 1].map((s) => {
      const wing = new THREE.Group();
      add(wing, tri([[0.14, 0], [-0.12, 0], [-0.16, s * 0.55]]), mat);
      body.add(wing);
      return wing;
    });
    body.rotation.x = 0.45;
    b.add(body);
    parent.add(b);
    return { b, wings, s: 0.55 + rand() * 0.5, v: (0.7 + rand()) * (i % 3 ? 1 : -1), x: rand() * 18, y: 3.4 + rand() * 4, ph: rand() * 6.28 };
  });
  return (t) => birds.forEach(({ b, wings, s, v, x, y, ph }) => {
    const px = ((x * 2 + t * v) % 36 + 36) % 36 - 18;
    const glide = Math.sin(t * 0.7 + ph) > 0.6 ? 0.15 : 1;
    b.position.set(px, y + Math.sin(t * 0.8 + ph) * 0.6, -1.5 - ph * 1.6);
    b.scale.setScalar(s);
    b.rotation.set(0, v > 0 ? 0 : Math.PI, Math.cos(t * 0.8 + ph) * 0.2);
    wings.forEach((w, i) => (w.rotation.x = (i ? -1 : 1) * Math.sin(t * 11 + ph) * 0.9 * glide));
  });
}

/** Thư cũ, bao lì xì, kính gọng tròn trên bàn */
function desktopBits() {
  const g = new THREE.Group();
  const paper = std(0xe9d8ae, 0.9), red = std(0xab2f24, 0.6);
  [0.25, -0.15, 0.1].forEach((r, i) => (box(g, 1.1, 0.02, 0.75, paper, -2.9 + i * 0.08, DESK_Y + 0.02 + i * 0.022, -1.5).rotation.y = r));
  [-0.5, -0.1].forEach((r, i) => {
    const x = -2.1 + i * 0.25;
    box(g, 0.42, 0.02, 0.72, red, x, DESK_Y + 0.08 + i * 0.022, -1.3).rotation.y = r;
    cyl(g, 0.11, 0.11, 0.005, gold, x, DESK_Y + 0.094 + i * 0.022, -1.3);
  });
  [2.45, 2.95].forEach((x) => add(g, new THREE.TorusGeometry(0.21, 0.018, 8, 32), gold, x, DESK_Y + 0.03, -1.4).rotation.x = Math.PI / 2);
  box(g, 0.1, 0.02, 0.03, gold, 2.7, DESK_Y + 0.04, -1.4);
  [2.24, 3.16].forEach((x) => box(g, 0.03, 0.02, 0.6, gold, x, DESK_Y + 0.03, -1.68));
  return g;
}

/** Góc tivi retro: tivi đèn hình, loa thùng, dàn âm thanh, kệ sách, chậu cây, ghế cam */
function tvCorner(floor) {
  const g = new THREE.Group();
  const walnut = std(0xffffff, 0.35, { map: wood('#5a3420', 91) });
  const black = std(0x151312, 0.35), silver = std(0xbdb8ae, 0.3, { metalness: 0.7 }), cream = std(0xd8d0bc, 0.5), orange = std(0xd9561a, 0.65);
  const knob = (x, y, z, r, m = silver) => (cyl(g, r, r, 0.1, m, x, y, z).rotation.x = Math.PI / 2);
  // kệ gỗ và dàn máy
  [0.25, 1.4, 2.55].forEach((y) => box(g, 6.6, 0.16, 2, walnut, 0, floor + y, 1.1));
  [-3.25, 1.2, 3.25].forEach((x) => box(g, 0.16, 2.4, 2, walnut, x, floor + 1.35, 1.1));
  [0.62, 1.0, 1.78, 2.2].forEach((y, i) => {
    box(g, 3.9, 0.34, 1.7, i % 2 ? silver : black, -1.0, floor + y, 1.15);
    [0.3, 0.7].forEach((x) => knob(x, floor + y, 2.02, 0.09));
    box(g, 1.5, 0.12, 0.04, i % 2 ? black : silver, -1.8, floor + y, 2.02);
  });
  box(g, 1.7, 1.9, 1.5, cream, 2.22, floor + 1.4, 1.2);
  knob(2.22, floor + 1.4, 1.96, 0.6, black);
  // tivi
  box(g, 3.3, 2.7, 1.9, walnut, 0, floor + 4, 1.1);
  box(g, 3.0, 2.05, 0.1, black, 0, floor + 4.2, 2.06);
  const screen = tex(256, 192, (c) => {
    const r = c.createRadialGradient(100, 70, 10, 128, 96, 170);
    r.addColorStop(0, '#8d978f'); r.addColorStop(1, '#262d2b');
    c.fillStyle = r; c.fillRect(0, 0, 256, 192);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 192; y += 4) c.fillRect(0, y, 256, 1);
  });
  const geo = new THREE.PlaneGeometry(2.6, 1.8, 20, 16), at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, 0.16 * (1 - (at.getX(i) / 1.3) ** 2) * (1 - (at.getY(i) / 0.9) ** 2));
  geo.computeVertexNormals();
  add(g, geo, std(0xffffff, 0.12, { map: screen, emissive: 0x18201e }), 0, floor + 4.2, 2.13);
  for (let i = 0; i < 6; i++) knob(-0.9 + i * 0.36, floor + 2.92, 2.08, 0.07);
  [-1, 1].forEach((s) => rod(g, [0, floor + 5.4, 0.8], [s * 1.1, floor + 6.9, 0.6], 0.025, silver));
  // loa thùng
  [-2.45, 2.45].forEach((x) => {
    box(g, 1.35, 2.9, 1.5, black, x, floor + 4.1, 1);
    [[3.65, 0.5], [4.85, 0.27]].forEach(([y, r]) => {
      knob(x, floor + y, 1.76, r, cream);
      knob(x, floor + y, 1.8, r * 0.4, black);
      add(g, new THREE.TorusGeometry(r, 0.05, 8, 32), silver, x, floor + y, 1.8);
    });
  });
  box(g, 1.4, 0.7, 1.2, cream, -2.45, floor + 5.9, 1);
  // kệ sách đứng và đĩa băng
  const rand = seeded(55);
  [2.2, 3.8, 5.4, 7].forEach((y) => {
    box(g, 2.6, 0.12, 1.2, walnut, -4.9, floor + y, 0.65);
    for (let x = -6.05; x < -3.8; x += 0.24) {
      const h = 0.9 + rand() * 0.45;
      box(g, 0.19, h, 0.9, std([0x7a2d22, 0x2e4a55, 0xb98a3c, 0x4a3326, 0xd8c9a4][Math.floor(rand() * 5)], 0.6), x, floor + y + h / 2, 0.65);
    }
  });
  [-6.25, -3.55].forEach((x) => box(g, 0.14, 8.4, 1.3, walnut, x, floor + 4.2, 0.65));
  // chậu cây
  lathe(g, [[0, 0], [0.4, 0], [0.62, 0.9], [0.68, 1]], std(0xb4673a, 0.7), 4.5, floor + 3.2, 0.9);
  box(g, 1.7, 0.15, 1.5, walnut, 4.5, floor + 3.1, 0.9);
  [3.9, 5.1].forEach((x) => box(g, 0.14, 3.1, 0.14, walnut, x, floor + 1.55, 0.9));
  const leaf = std(0x3e6b35, 0.6);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, h = 0.7 + rand() * 1.5, tip = [4.5 + Math.cos(a) * 0.9, floor + 4.2 + h, 0.9 + Math.sin(a) * 0.7];
    rod(g, [4.5, floor + 4.1, 0.9], tip, 0.02, leaf);
    ball(g, 0.32, leaf, ...tip).scale.set(1.3, 0.15, 0.5);
  }
  // ghế cam chân xoay
  const chair = new THREE.Group();
  box(chair, 2.3, 0.6, 2.1, orange, 0, 1.6, 0);
  box(chair, 2.3, 2.4, 0.55, orange, 0, 2.8, 1.05).rotation.x = 0.22;
  cyl(chair, 0.14, 0.14, 1.2, black, 0, 0.75, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; rod(chair, [0, 0.35, 0], [Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1], 0.08, black); }
  chair.position.set(-3.4, floor, 5);
  chair.rotation.y = -0.7;
  g.add(chair);
  return g;
}

/** Ghế bành gỗ nệm kẻ vàng, gối thêu hoa */
function armchair() {
  const g = new THREE.Group();
  const teak = std(0xffffff, 0.35, { map: wood('#8a4a24', 95) });
  const plaid = tex(256, 256, (c) => {
    c.fillStyle = '#e9d6a4'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 64) {
      c.fillStyle = 'rgba(205,140,35,0.6)'; c.fillRect(0, i, 256, 22);
      c.fillStyle = 'rgba(255,250,225,0.8)'; c.fillRect(0, i + 30, 256, 8);
      c.fillStyle = 'rgba(160,110,45,0.5)'; c.fillRect(0, i + 46, 256, 4); c.fillRect(i, 0, 5, 256);
    }
  });
  const fabric = std(0xffffff, 0.95, { map: plaid });
  const pillow = tex(256, 192, (c) => {
    c.fillStyle = '#ddd0ac'; c.fillRect(0, 0, 256, 192);
    c.fillStyle = '#f1e8cc';
    for (let x = 8; x < 256; x += 16) for (let y = 8; y < 192; y += 16) c.fillRect(x, y, 5, 5);
    c.fillStyle = '#5f8f62';
    for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(80 + (i * 37) % 100, 60 + (i * 53) % 100, 18, 6, i, 0, 7); c.fill(); }
    [[100, 60], [160, 80], [140, 140]].forEach(([x, y]) => {
      [['#b8384a', 24], ['#e0707c', 15], ['#f3b4b0', 7]].forEach(([col, r]) => { c.fillStyle = col; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + Math.cos(k) * r * 0.6, y + Math.sin(k) * r * 0.6, r * 0.55, 0, 7); c.fill(); } });
    });
  });
  const seat = box(g, 2.3, 0.45, 2.1, fabric, 0, 1.35, 0.1);
  seat.rotation.x = -0.06;
  box(g, 2.3, 2.5, 0.35, fabric, 0, 2.65, -1.05).rotation.x = -0.25;
  box(g, 1.5, 1.05, 0.38, std(0xffffff, 0.9, { map: pillow }), 0.05, 2.1, -0.62).rotation.set(-0.3, 0, 0.06);
  box(g, 2.4, 0.18, 2.0, teak, 0, 1.08, 0.1);
  [-1.3, 1.3].forEach((x) => {
    rod(g, [x, 0, 1.25], [x, 2.1, 0.85], 0.1, teak);
    rod(g, [x, 0, -1.55], [x, 1.2, -0.7], 0.1, teak);
    rod(g, [x, 1.1, -0.7], [x, 3.4, -1.45], 0.09, teak);
    box(g, 0.28, 0.13, 2.2, teak, x, 2.12, 0.02).rotation.x = -0.04;
  });
  return g;
}

/** Góc trái retro: tủ gỗ cửa chớp, radio vàng, dương xỉ, đĩa sứ, gương mặt trời, quạt, đèn cây */
function retroCorner(floor) {
  const g = new THREE.Group();
  const teak = std(0xffffff, 0.35, { map: wood('#86481f', 97) });
  const dark = std(0x4a2513, 0.45), chrome = std(0xc4c0b6, 0.25, { metalness: 0.8 });
  box(g, 6.4, 2.8, 1.7, teak, 0, floor + 2, 0.9);
  box(g, 6.7, 0.18, 1.95, dark, 0, floor + 3.48, 0.95);
  [-2.9, 2.9].forEach((x) => rod(g, [x, floor, 0.9], [x * 0.95, floor + 0.65, 0.9], 0.12, dark));
  for (let i = 0; i < 12; i++) box(g, 1.8, 0.08, 0.08, dark, 0, floor + 1 + i * 0.18, 1.79);
  [-2.1, 2.1].forEach((x) => [1.35, 2.65].forEach((y) => { box(g, 1.9, 1.15, 0.07, teak, x, floor + y, 1.78); box(g, 0.6, 0.09, 0.1, gold, x, floor + y + 0.3, 1.86); }));
  // radio vàng
  const y0 = floor + 3.57;
  box(g, 2.5, 1.35, 0.9, std(0xe0a528, 0.35), -0.4, y0 + 0.7, 0.9);
  box(g, 1.5, 0.95, 0.05, std(0xefe5c8, 0.5), -0.8, y0 + 0.78, 1.36);
  for (let i = 0; i < 9; i++) box(g, 1.4, 0.035, 0.03, chrome, -0.8, y0 + 0.4 + i * 0.095, 1.4);
  [0.4, 1.05].forEach((y) => cyl(g, 0.17, 0.17, 0.12, chrome, 0.45, y0 + y, 1.38).rotation.x = Math.PI / 2);
  // chậu dương xỉ
  const leaf = std(0x4b7a3a, 0.65);
  [[-2.5, 0x86b7a4], [2.2, 0xb5653c]].forEach(([x, col]) => {
    lathe(g, [[0, 0], [0.34, 0], [0.48, 0.7], [0.54, 0.78]], std(col, 0.4), x, y0, 0.9);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a) * 0.6, h = 1.1 + (i % 4) * 0.22;
      for (let k = 1; k <= 7; k++) {
        const t = k / 7;
        const l = ball(g, 0.16 * (1.15 - t), leaf, x + dx * t * 1.1, y0 + 0.7 + Math.sin(t * 2.4) * h * 0.8, 0.9 + dz * t);
        l.scale.set(1.4, 0.35, 1.4);
      }
    }
  });
  // gương mặt trời và đĩa sứ
  const my = floor + 8.2;
  for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, r = i % 2 ? 1.75 : 1.4; rod(g, [Math.cos(a) * 0.85, my + Math.sin(a) * 0.85, 0.1], [Math.cos(a) * r, my + Math.sin(a) * r, 0.1], 0.035, gold); }
  add(g, new THREE.CircleGeometry(0.85, 48), std(0x9fb0b0, 0.08, { metalness: 0.9 }), 0, my, 0.12);
  add(g, new THREE.TorusGeometry(0.87, 0.09, 12, 48), gold, 0, my, 0.14);
  const plate = tex(256, 256, (c) => {
    c.fillStyle = '#efe6cf'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#28528c'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke();
    for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#b8453a' : '#28528c'; c.beginPath(); c.ellipse(128 + Math.cos(k * 0.785) * 45, 128 + Math.sin(k * 0.785) * 45, 35, 14, k * 0.785, 0, 7); c.fill(); }
  });
  const china = std(0xffffff, 0.15, { map: plate });
  [[-2.9, 7.4, 0.75], [2.9, 7.4, 0.75], [-2.5, 9.4, 0.5], [2.5, 9.4, 0.5]].forEach(([x, y, r]) => add(g, new THREE.CircleGeometry(r, 40), china, x, floor + y, 0.1));
  // quạt bàn đứng
  cyl(g, 0.6, 0.7, 0.18, dark, -4.6, floor + 0.09, 1.4);
  rod(g, [-4.6, floor, 1.4], [-4.6, floor + 3.6, 1.4], 0.08, chrome);
  [0.9, 0.62, 0.34].forEach((r) => add(g, new THREE.TorusGeometry(r, 0.025, 8, 40), chrome, -4.6, floor + 4.2, 1.75));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rod(g, [-4.6, floor + 4.2, 1.78], [-4.6 + Math.cos(a) * 0.9, floor + 4.2 + Math.sin(a) * 0.9, 1.75], 0.012, chrome); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094; ball(g, 0.34, std(0x5f8f86, 0.3), -4.6 + Math.cos(a) * 0.38, floor + 4.2 + Math.sin(a) * 0.38, 1.6).scale.set(1.2, 0.9, 0.12); }
  ball(g, 0.28, dark, -4.6, floor + 4.2, 1.5);
  return g;
}

/** Nhà ba mặt: gạch bông, xà gỗ, góc ghế bên trái, góc tivi bên phải */
function room(floor) {
  const g = new THREE.Group();
  const tile = tex(512, 512, (c) => {
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const curl = (r, col, w) => { c.strokeStyle = col; c.lineWidth = w; [-1, 1].forEach((k) => { c.beginPath(); c.arc(k * 22, -r, 22, k > 0 ? 3.14 : -1.6, k > 0 ? 7.8 : 3.14); c.stroke(); }); };
    const leaf = (y, len, wd, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(0, -y, wd, len, 0, 0, 7); c.fill(); };
    const around = (x, y, n, off, fn) => { for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(off + i * 6.283 / n); fn(); c.restore(); } };
    c.fillStyle = '#a98c57'; c.fillRect(0, 0, 512, 512);
    dot(256, 256, 226, '#7d6336'); dot(256, 256, 214, '#bdb098'); dot(256, 256, 160, '#a98c57'); dot(256, 256, 150, '#bdb098');
    around(256, 256, 8, 0.393, () => curl(112, '#6b3b2c', 16));
    around(256, 256, 8, 0, () => { leaf(170, 30, 9, '#6b3b2c'); leaf(112, 22, 14, '#8a6c38'); });
    around(256, 256, 8, 0.393, () => leaf(55, 42, 17, '#8a6c38'));
    around(256, 256, 8, 0.393, () => leaf(55, 32, 10, '#c9bea6'));
    dot(256, 256, 18, '#6b3b2c');
    [[0, 0], [512, 0], [0, 512], [512, 512]].forEach(([x, y]) => around(x, y, 4, 0.785, () => { curl(78, '#6b3b2c', 10); curl(130, '#7d6336', 8); leaf(112, 24, 8, '#6b3b2c'); }));
    c.fillStyle = 'rgba(60,35,15,0.6)';
    [0, 254, 508].forEach((v) => { c.fillRect(v, 0, 4, 512); c.fillRect(0, v, 512, 4); });
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(10, 22 / 3); tile.anisotropy = 8;
  add(g, new THREE.PlaneGeometry(30, 22), std(0xb9ab98, 0.95, { map: tile }), 0, floor + 0.02, 6.5).rotation.x = -Math.PI / 2;
  // lớp bụi thời gian phủ cả nền, không lặp lại: ố, mòn, xước, nứt, sứt góc
  const grime = tex(1024, 752, (c) => {
    const rand = seeded(207);
    const blot = (x, y, r, rgb, a) => {
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const size = 1024 / 20;
    for (let x = 0; x < 1024; x += size) for (let y = 0; y < 752; y += size) {
      c.fillStyle = `rgba(${rand() < 0.65 ? '60,40,22' : '215,200,170'},${rand() * 0.16})`;
      c.fillRect(x, y, size, size);
    }
    for (let i = 0; i < 260; i++) blot(rand() * 1024, rand() * 752, 10 + rand() ** 3 * 110, rand() < 0.75 ? '55,36,20' : '205,190,160', 0.08 + rand() * 0.2);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(45,28,16,${rand() * 0.45})`; c.fillRect(rand() * 1024, rand() * 752, 1 + rand() * 2, 1 + rand() * 2); }
    c.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      let x = rand() * 1024, y = rand() * 752, a = rand() * 6.28;
      c.strokeStyle = `rgba(40,24,14,${0.2 + rand() * 0.4})`;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 7; k++) { a += rand() - 0.5; x += Math.cos(a) * 9; y += Math.sin(a) * 9; c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const x = Math.round(rand() * 20) * size, y = Math.round(rand() * 14) * size, r = 3 + rand() * 7;
      c.fillStyle = 'rgba(70,52,38,0.75)';
      c.beginPath(); c.moveTo(x - r, y); c.lineTo(x, y - r * rand()); c.lineTo(x + r * rand(), y); c.lineTo(x, y + r); c.fill();
    }
    [0, 1024].forEach((x) => { for (let y = 0; y <= 752; y += 47) blot(x, y, 130, '40,25,14', 0.3); });
  });
  add(g, new THREE.PlaneGeometry(30, 22), std(0xffffff, 1, { map: grime, transparent: true, depthWrite: false }), 0, floor + 0.035, 6.5).rotation.x = -Math.PI / 2;
  const dark = std(0xffffff, 0.4, { map: wood('#5b321f', 81) });
  add(g, new THREE.PlaneGeometry(30, 22), std(0x8a6446, 0.9), 0, 19, 6.5).rotation.x = Math.PI / 2;
  [-2, 4, 10, 15].forEach((z) => box(g, 30, 0.5, 0.5, dark, 0, 18.7, z));
  const wall = (x, ry) => { const p = new THREE.Group(); p.position.set(x, 0, 6.5); p.rotation.y = ry; g.add(p); return p; };
  const left = wall(-14.95, Math.PI / 2);
  const corner = retroCorner(floor);
  corner.position.x = 1;
  const seat = armchair();
  seat.position.set(5.2, floor, 3.6);
  seat.rotation.y = -0.6;
  seat.scale.setScalar(1.35);
  left.add(corner, seat);
  const tvSet = tvCorner(floor);
  tvSet.position.x = -3.5;
  wall(14.95, -Math.PI / 2).add(tvSet);
  const warm = new THREE.PointLight(0xffc889, 60, 28, 2);
  warm.position.set(0, 9, 11);
  g.add(warm);
  return g;
}

/** Góc bàn gỗ bên cửa sổ chiều 30 Tết: tĩnh, ấm, hoài cổ */
export function createWorld({ shadows = true } = {}) {
  const group = new THREE.Group();
  const background = tex(8, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#8f6f5c'); g.addColorStop(0.7, '#b58b6c'); g.addColorStop(1, '#3d2a24');
    c.fillStyle = g; c.fillRect(0, 0, 8, 512);
  });

  group.add(new THREE.HemisphereLight(0xffe6cc, 0x4a342c, 0.75));
  const sun = new THREE.DirectionalLight(0xffbd80, 1.25);
  sun.position.set(-9, 11, 7);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }
  group.add(sun);

  // Tường vôi vàng, chừa ô cửa sổ
  const plaster = std(0xffffff, 0.95, { map: plasterTexture() });
  const wallParts = [[60, 20, 0, -9.4], [60, 16, 0, 17.6], [24, 9, -18.2, 5.1], [24, 9, 18.2, 5.1]]
    .map(([w, h, x, y]) => {
      const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, at = geo.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) + x, at.getY(i) + y); // hoa văn liền mạch
      return add(group, geo, plaster, x, y, WALL_Z);
    });
  const panel = std(0x7a4a30, 0.5, { map: wood('#a06c48', 33) });
  for (let x = -18; x <= 18; x += 1.2) box(group, 1.14, 3, 0.12, panel, x, -1.4, WALL_Z + 0.06);
  const win = windowSet();
  win.g.position.z = WALL_Z;
  group.add(win.g);
  const view = outdoor();
  view.g.position.z = WALL_Z;
  group.add(view.g);
  const birds = flock(view.g);
  group.add(room(DESK_Y - 5.3), desktopBits());
  // Hai tường bên giống tường chính: vôi loang và ốp gỗ
  [-15, 15].forEach((x) => {
    const dir = -Math.sign(x);
    const geo = new THREE.PlaneGeometry(22, 30), uv = geo.attributes.uv, at = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i), at.getY(i) + 5);
    add(group, geo, plaster, x, 5, 6.5).rotation.y = dir * Math.PI / 2;
    for (let z = -3.9; z < 17.4; z += 1.2) box(group, 0.12, 3, 1.14, panel, x + dir * 0.06, -1.4, z);
  });
  add(group, new THREE.PlaneGeometry(40, 30), std(0x5a3a2a, 0.8, { map: wood('#704830', 50, 6, 6) }), 0, DESK_Y - 5.3, 6).rotation.x = -Math.PI / 2;

  // Mặt bàn gỗ, viền, ngăn kéo, chân
  const desk = new THREE.Group();
  const top = std(0xffffff, 0.42, { map: wood('#8b5534', 12, 1.5, 1) });
  const side = std(0x5c3523, 0.55);
  box(desk, 16, 0.35, 6.8, top, 0, DESK_Y - 0.175, 1.1);
  box(desk, 15.4, 0.8, 0.2, side, 0, DESK_Y - 0.75, 4.1);
  [-4.5, 0, 4.5].forEach((x) => { box(desk, 4, 0.5, 0.06, top, x, DESK_Y - 0.75, 4.22); ball(desk, 0.09, gold, x, DESK_Y - 0.75, 4.3); });
  [-7.4, 7.4].forEach((x) => [-1.8, 4].forEach((z) => box(desk, 0.45, 5, 0.45, side, x, DESK_Y - 2.8, z)));
  group.add(desk);

  const lamp = deskLamp(), rad = radio(), tea = teaSet(), mam = fruitBowl(), vase = binhMai();
  const books = bookStack();
  const cal = calendar(), clk = clock();
  const flask = thermos();
  // khăn ren và giấy thư cũ
  const lace = tex(256, 256, (c) => {
    c.fillStyle = '#f3e8d0';
    c.beginPath(); c.arc(128, 128, 100, 0, 7); c.fill();
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; c.beginPath(); c.arc(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106, 17, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'destination-out';
    [40, 68, 92].forEach((r, j) => { for (let i = 0; i < 12 + j * 8; i++) { const a = i * Math.PI * 2 / (12 + j * 8); c.beginPath(); c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 6, 0, 7); c.fill(); } });
  });
  const doilies = [tea, mam].map(() => {
    const d = add(group, new THREE.PlaneGeometry(2.6, 2.6), std(0xffffff, 0.9, { map: lace, transparent: true }));
    d.rotation.x = -Math.PI / 2;
    return d;
  });
  // bóng tiếp xúc mềm cho đồ đứng vững trên bàn
  const shadowMat = new THREE.MeshBasicMaterial({ map: soft('30,14,6'), transparent: true, opacity: 0.6, depthWrite: false });
  const grounded = [lamp, rad, tea, mam, vase, books, flask];
  const contacts = grounded.map(() => {
    const m = add(group, new THREE.PlaneGeometry(2.8, 2), shadowMat);
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  group.add(lamp, rad, tea, mam, vase, books, cal, clk.g, flask);
  if (shadows) {
    [desk, win.g, rad, tea, mam, vase, books, cal, clk.g, flask].forEach((o) => o.traverse((m) => {
      if (m.isMesh && !m.material.transparent) { m.castShadow = true; m.receiveShadow = true; }
    }));
    wallParts.forEach((w) => (w.receiveShadow = true));
  }

  // Vệt nắng, bụi vàng lơ lửng, khói trà
  const rays = [0, 1, 2].map((i) => {
    const r = add(group, new THREE.PlaneGeometry(1 + i * 0.4, 12), new THREE.MeshBasicMaterial({ map: soft('255,205,140'), transparent: true, opacity: 0.08, blending: ADD, depthWrite: false }), -4 + i * 1.7, 4, -2.6 - i * 0.2);
    r.rotation.z = 0.6;
    return r;
  });
  const rand = seeded(8);
  const motes = Array.from({ length: 90 }, () => [(rand() - 0.5) * 13, rand() * 8, rand() * 5 - 3.5, rand() * 6.28]);
  const moteGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(270), 3));
  const dust = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: soft('255,230,180'), size: 0.09, transparent: true, opacity: 0.7, blending: ADD, depthWrite: false }));
  dust.frustumCulled = false;
  group.add(dust);
  const steamMap = soft('255,250,240');
  const steam = [0, 1, 2, 3, 4].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamMap, transparent: true, depthWrite: false }));
    group.add(s);
    return s;
  });
  const place = (o, x, y, z, s = 1, ry = 0) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry; };

  /** Bố cục màn ngang / dọc */
  function layout(aspect) {
    const n = aspect < 0.8;
    desk.scale.x = n ? 0.68 : 1;
    win.g.scale.x = n ? 0.72 : 1;
    const edge = 12 + 6.2 * win.g.scale.x; // tường hai bên ôm sát khung cửa
    wallParts[2].position.x = -edge;
    wallParts[3].position.x = edge;
    place(lamp, n ? -4.4 : -5.3, DESK_Y, n ? -1 : 0.2, n ? 0.75 : 1);
    place(vase, n ? 4.4 : 6.5, DESK_Y, -1.1, n ? 0.6 : 0.85);
    place(rad, -6.4, DESK_Y, -1.5, 0.85, 0.25);
    place(flask, 4.3, DESK_Y, -1.6, 0.95);
    flask.visible = !n;
    place(books, 6.7, DESK_Y, 0.5, 0.8, -0.25);
    place(tea, n ? 4.6 : 5.3, DESK_Y, 2.5, n ? 0.5 : 0.8, -0.3);
    place(mam, n ? -4.4 : -5.5, DESK_Y, 2.5, n ? 0.45 : 0.65, 0.3);
    rad.visible = books.visible = !n;
    place(cal, n ? -3 : -8.4, n ? 11.3 : 5.8, WALL_Z + 0.3, n ? 0.9 : 1);
    place(clk.g, n ? 3 : 8.5, n ? 11.6 : 6.6, WALL_Z + 0.3, n ? 0.9 : 1);
    [tea, mam].forEach((o, i) => { doilies[i].visible = o !== tea; doilies[i].position.set(o.position.x, DESK_Y + 0.006, o.position.z); doilies[i].scale.setScalar(o.scale.x * 1.2); });
    grounded.forEach((o, i) => { contacts[i].visible = o.visible; contacts[i].position.set(o.position.x, DESK_Y + 0.012, o.position.z); contacts[i].scale.setScalar(o.scale.x); });
  }

  /** Mọi chuyển động đều chậm để giữ cảm giác bình yên */
  function update(t) {
    view.update(t);
    win.curtains.forEach((m, i) => {
      const p = m.geometry.attributes.position, b = m.userData.base;
      for (let k = 0; k < p.count; k++) {
        const x = b[k * 3], loose = (4.5 - b[k * 3 + 1]) / 9;
        p.setZ(k, Math.sin(x * 7) * 0.12 + Math.sin(t * 0.9 + x * 2 + i * 2) * 0.35 * loose);
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    });
    birds(t);
    clk.swing.rotation.z = Math.sin(t * Math.PI) * 0.18;
    rays.forEach((r, i) => (r.material.opacity = 0.07 + 0.025 * Math.sin(t * 0.4 + i * 2)));
    motes.forEach(([x, y, z, ph], i) => moteGeo.attributes.position.setXYZ(i, x + Math.sin(t * 0.2 + ph) * 0.4, y + Math.sin(t * 0.3 + ph) * 0.3, z));
    moteGeo.attributes.position.needsUpdate = true;
    steam.forEach((s, i) => {
      const k = (t * 0.18 + i / 5) % 1;
      s.position.set(tea.position.x + 0.08 + Math.sin(k * 6 + i) * 0.12, DESK_Y + 1.2 * tea.scale.y + k * 1.4, tea.position.z);
      s.scale.setScalar(0.2 + k * 0.6);
      s.material.opacity = Math.sin(k * Math.PI) * 0.22;
    });
  }

  layout(1.6);
  return { group, background, layout, update };
}