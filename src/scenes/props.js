import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gold, canvasTexture } from './materials.js';

const Y = new THREE.Vector3(0, 1, 0);
const PI = Math.PI;

/** Ngẫu nhiên có seed */
export const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
/** Sơn mài bóng */
export const lacquer = (color = 0xb04a48) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1 });

/* ------------------------------------------------------------------ */
/*  Bộ nhớ đệm: texture và vật liệu chỉ tạo một lần, dùng chung        */
/* ------------------------------------------------------------------ */
const texCache = {};
/** Lấy texture canvas theo khoá, vẽ đúng một lần */
const tex = (key, w, h, draw) => (texCache[key] ??= canvasTexture(w, h, draw).texture);
const matCache = {};
/** Lấy vật liệu theo khoá, tạo đúng một lần */
const mat = (key, make) => (matCache[key] ??= make());

/** Texture lá dong / lá chuối: nền xanh, sọc gân dọc (dùng làm map và bump) */
const leafTex = () => tex('leaf', 256, 256, (c) => {
  const r = seeded(3);
  c.fillStyle = '#3b7437'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = `rgba(${(20 + r() * 40) | 0},${(70 + r() * 70) | 0},${(25 + r() * 30) | 0},0.3)`;
    c.fillRect(r() * 256, 0, 1 + r() * 4, 256);
  }
  c.fillStyle = 'rgba(190,220,130,0.22)';
  for (let i = 0; i < 6; i++) c.fillRect(i * 43 + 10, 0, 2, 256);
});
/** Texture lỗ chân lông vỏ cam, quýt, bưởi, da gà (nền trắng để nhân với màu vật liệu) */
const peelTex = () => {
  const t = tex('peel', 128, 128, (c) => {
    const r = seeded(8);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
      c.beginPath(); c.arc(r() * 128, r() * 128, 0.6 + r() * 1.2, 0, 7); c.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  return t;
};
/** Texture hạt nếp li ti (xôi gấc, cơm, nhân bánh) */
const riceTex = () => {
  const t = tex('rice', 128, 128, (c) => {
    const r = seeded(13);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.14})`;
      c.beginPath(); c.ellipse(r() * 128, r() * 128, 1.6, 0.8, r() * 3, 0, 7); c.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return t;
};

/** Lá dong có vân và bump */
const leaf = () => mat('leaf', () => std(0xffffff, { map: leafTex(), bumpMap: leafTex(), bumpScale: 1.4, roughness: 0.75 }));
/** Lá xanh nhạt hơn (nếp gấp trên bánh chưng, rau thơm) */
const leafLight = () => mat('leafLight', () => std(0x6aa655, { roughness: 0.7 }));
/** Vỏ trái cây có lỗ chân lông */
const fruitMat = (color, o = {}) => std(color, { map: peelTex(), bumpMap: peelTex(), bumpScale: 0.7, roughness: 0.45, ...o });
const rope = std(0xd8c08a, { roughness: 0.9 });
const porcelain = std(0xf4f1ea, { roughness: 0.22, side: THREE.DoubleSide });
const cobalt = std(0x2a4f9a, { roughness: 0.3 });
const woodDark = std(0x4a2a1a, { roughness: 0.6 });

/* ------------------------------------------------------------------ */
/*  Hàm phụ dựng hình                                                  */
/* ------------------------------------------------------------------ */

/** Thêm mesh vào group */
function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** Dựng vật xoay tròn (đĩa, bát, ấm, chén) từ danh sách điểm [bán kính, độ cao] */
function lathe(points, material, segments = 40) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), material);
}

/** Thanh tròn nối hai điểm a→b, to ở a, nhỏ ở b */
function limb(parent, a, b, r0, r1, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 8), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
  parent.add(m);
  return m;
}

/** Ellipsoid đã đặt sẵn vị trí/góc xoay, để gộp thành cánh hoa */
function blob([sx, sy, sz], [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const geo = new THREE.SphereGeometry(1, 12, 8);
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  return geo;
}

/** Tạo InstancedMesh; fn(i, dummy, color) đặt từng thể hiện, trả về color nếu muốn tô màu riêng */
function instanced(parent, geometry, material, count, fn) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    d.position.set(0, 0, 0);
    d.rotation.set(0, 0, 0);
    d.scale.set(1, 1, 1);
    const col = fn(i, d, c);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    if (col) mesh.setColorAt(i, col);
  }
  parent.add(mesh);
  return mesh;
}

/** Đĩa sứ trắng viền xanh cobalt; gốc ở đáy, lòng đĩa cao ~0.03 */
function plate(r) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [r * 0.7, 0.005], [r * 0.9, 0.03], [r, 0.07], [r * 0.985, 0.075]], porcelain, 56));
  put(g, new THREE.TorusGeometry(r * 0.96, 0.008, 6, 56), cobalt, 0, 0.07, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(r * 0.74, 0.005, 6, 56), cobalt, 0, 0.022, 0).rotation.x = PI / 2;
  return g;
}

/** Bát sứ; soup là vật liệu mặt nước canh (có thể bỏ trống) */
function bowl(r, h, soup) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [r * 0.45, 0], [r * 0.7, h * 0.12], [r * 0.95, h * 0.6], [r, h], [r * 0.96, h]], porcelain, 40));
  put(g, new THREE.TorusGeometry(r * 0.985, 0.006, 6, 40), cobalt, 0, h, 0).rotation.x = PI / 2;
  if (soup) put(g, new THREE.CircleGeometry(r * 0.94, 32), soup, 0, h * 0.82, 0).rotation.x = -PI / 2;
  return g;
}

/* ------------------------------------------------------------------ */
/*  Bánh chưng, bánh tét                                               */
/* ------------------------------------------------------------------ */

/** Bánh chưng: khối vuông lá dong có vân, nếp gấp trên đỉnh, buộc lạt hình dấu # có nút */
export function banhChung() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(1, 0.42, 1, 5, 0.1), leaf());
  put(g, new RoundedBoxGeometry(0.92, 0.03, 0.5, 2, 0.012), leafLight(), 0, 0.212, -0.24).rotation.x = 0.05;
  put(g, new RoundedBoxGeometry(0.92, 0.03, 0.5, 2, 0.012), leafLight(), 0, 0.22, 0.24).rotation.x = -0.05;
  [-0.18, 0.18].forEach((o) => {
    put(g, new RoundedBoxGeometry(1.03, 0.45, 0.035, 2, 0.015), rope, 0, 0, o);
    put(g, new RoundedBoxGeometry(0.035, 0.45, 1.03, 2, 0.015), rope, o, 0, 0);
  });
  put(g, new THREE.SphereGeometry(0.04, 10, 8), rope, 0.18, 0.225, 0.18).scale.y = 0.7;
  put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5), rope, 0.24, 0.225, 0.24).rotation.set(0, 0, 1.2);
  return g;
}

/** Bánh tét: trụ dài lá có vân, buộc lạt từng đoạn, đường nối lá, hai đầu bó lại có đuôi lá */
export function banhTet() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.2, 0.2, 1.5, 32), leaf()).rotation.z = PI / 2;
  for (let i = 0; i < 7; i++) put(g, new THREE.TorusGeometry(0.205, 0.016, 6, 28), rope, -0.66 + i * 0.22, 0, 0).rotation.y = PI / 2;
  put(g, new RoundedBoxGeometry(1.45, 0.02, 0.05, 1, 0.008), leafLight(), 0, 0.198, 0);
  [-1, 1].forEach((s) => {
    put(g, new THREE.ConeGeometry(0.14, 0.26, 14), leaf(), s * 0.87, 0, 0).rotation.z = -s * PI / 2;
    put(g, new THREE.TorusGeometry(0.11, 0.014, 6, 16), rope, s * 0.78, 0, 0).rotation.y = PI / 2;
    put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.12, 4), rope, s * 1.02, 0.03, 0).rotation.z = PI / 2 + s * 0.4;
  });
  return g;
}

/** Chồng 4 bánh chưng + chồng 3 đòn bánh tét */
export function banhCorner() {
  const g = new THREE.Group();
  [[-0.55, 0.21, -0.1, 0.1], [0.55, 0.21, -0.05, -0.15], [0, 0.63, -0.1, 0.5], [0.02, 1.02, -0.1, -0.3, 0.85]].forEach(([x, y, z, r, s = 1]) => {
    const b = banhChung();
    b.position.set(x, y, z);
    b.rotation.y = r;
    b.scale.setScalar(s);
    g.add(b);
  });
  [[0, 0.2, 0.95, 0.06], [0.15, 0.2, 1.3, -0.08], [0.07, 0.5, 1.12, 0.02]].forEach(([x, y, z, r]) => {
    const t = banhTet();
    t.position.set(x, y, z);
    t.rotation.y = r;
    g.add(t);
  });
  return g;
}

/** Đĩa bánh tét cắt lát: mặt cắt có nếp, đậu xanh, thịt mỡ; kèm dưa hành, ớt, bát nước chấm */
export function latBanhTet() {
  const g = new THREE.Group();
  g.add(plate(0.78));
  const section = tex('latSection', 256, 256, (c) => {
    const r = seeded(4);
    c.fillStyle = '#3d7a3a'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#f3e7b8'; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.fill();
    for (let i = 0; i < 220; i++) {
      c.fillStyle = `rgba(160,140,90,${0.08 + r() * 0.12})`;
      const a = r() * 6.283, d = r() * 100;
      c.beginPath(); c.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4, 2, r() * 3, 0, 7); c.fill();
    }
    c.fillStyle = '#e8c74e'; c.beginPath(); c.ellipse(128, 128, 62, 50, 0, 0, 7); c.fill();
    c.fillStyle = '#d6b23a'; c.beginPath(); c.ellipse(120, 124, 40, 30, 0.4, 0, 7); c.fill();
    c.fillStyle = '#f2ece2'; c.beginPath(); c.ellipse(128, 128, 24, 17, 0, 0, 7); c.fill();
    c.fillStyle = '#e29a92'; c.beginPath(); c.ellipse(128, 128, 14, 9, 0, 0, 7); c.fill();
  });
  const cap = new THREE.MeshStandardMaterial({ map: section, roughness: 0.6 });
  for (let i = 0; i < 7; i++) {
    const s = put(g, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 32), [leaf(), cap, cap], -0.6 + i * 0.2, 0.26, (i % 2) * 0.07);
    s.rotation.set(PI / 2, 0, (i - 3) * 0.07);
  }
  const onion = std(0xf6efd6, { roughness: 0.4 });
  for (let i = 0; i < 6; i++) put(g, new THREE.SphereGeometry(0.045, 10, 8), onion, -0.35 + i * 0.1, 0.1, 0.5 + (i % 2) * 0.07).scale.set(1, 1.2, 1);
  for (let i = 0; i < 3; i++) put(g, new THREE.TorusGeometry(0.03, 0.01, 6, 12), std(0xd02a22, { roughness: 0.4 }), 0.1 + i * 0.07, 0.085, 0.55).rotation.x = PI / 2;
  const dip = bowl(0.14, 0.07, std(0x5a2a10, { roughness: 0.2 }));
  dip.position.set(0.52, 0.06, 0.38);
  g.add(dip);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Mâm ngũ quả                                                        */
/* ------------------------------------------------------------------ */

/** Mâm ngũ quả: đế sơn mài vòng vàng, đĩa vàng, bưởi–cam–quýt–mãng cầu–dưa hấu–đu đủ–thanh long–xoài–nho–chuối–sung xếp dày, lá lót */
export function mamNguQua() {
  const g = new THREE.Group();
  const rand = seeded(21);
  put(g, new THREE.CylinderGeometry(0.34, 0.5, 0.4, 40), lacquer(), 0, 0.2, 0);
  [[0.03, 0.49], [0.2, 0.425], [0.38, 0.357]].forEach(([y, r]) => put(g, new THREE.TorusGeometry(r, 0.02, 8, 40), gold, 0, y, 0).rotation.x = PI / 2);
  put(g, new THREE.CylinderGeometry(1.05, 0.8, 0.12, 56), gold, 0, 0.46, 0);
  put(g, new THREE.TorusGeometry(1.05, 0.045, 8, 56), gold, 0, 0.52, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(0.9, 0.012, 6, 56), gold, 0, 0.524, 0).rotation.x = PI / 2;
  const base = 0.52;
  const stem = std(0x4f7a2a, { roughness: 0.7 });

  /** Lá lót mâm: lá xanh dẹt xoè quanh rìa, lộ giữa các quả */
  instanced(g, new THREE.SphereGeometry(0.1, 6, 4), std(0xffffff, { roughness: 0.7 }), 54, (i, d, c) => {
    const a = rand() * 6.283, r = 0.3 + rand() * 0.65;
    d.position.set(Math.cos(a) * r, base + 0.03 + rand() * 0.03, Math.sin(a) * r);
    d.rotation.set(0, rand() * 6.283, (rand() - 0.5) * 0.4);
    d.scale.set(1.5, 0.18, 0.55);
    return c.setHSL(0.28 + rand() * 0.06, 0.55, 0.2 + rand() * 0.12);
  });

  /** Một quả tròn/bầu, có núm cuống */
  const fruit = (m, r, [x, z], sy = 1, rot = 0) => {
    const f = put(g, new THREE.SphereGeometry(r, 28, 20), m, x, base + r * sy - 0.01, z);
    f.scale.y = sy;
    f.rotation.y = rot;
    put(g, new THREE.SphereGeometry(r * 0.16, 8, 6), stem, x, base + 2 * r * sy - 0.02, z).scale.y = 0.5;
    return f;
  };
  fruit(fruitMat(0xc9c75a), 0.36, [0, 0], 0.92); // bưởi
  [[0.56, 0.2], [-0.21, 0.56], [-0.16, -0.58]].forEach((p) => fruit(fruitMat(0xf08a1c), 0.2, p)); // cam vòng trong
  [[0.67, 0.57]].forEach((p) => fruit(fruitMat(0xf08a1c), 0.17, p)); // cam vòng ngoài
  [[0.25, 0.54], [0.3, -0.52]].forEach((p) => fruit(fruitMat(0xf5a21d), 0.15, p, 0.8)); // quýt dẹt
  fruit(fruitMat(0xe8872a, { roughness: 0.4 }), 0.16, [0.6, -0.16], 1.6); // đu đủ
  fruit(fruitMat(0xc97b8a), 0.11, [0.88, -0.1]); // sung
  put(g, new THREE.IcosahedronGeometry(0.19, 1), std(0x8cbf4a, { flatShading: true, roughness: 0.6 }), -0.56, base + 0.19, 0.2); // mãng cầu
  const mango = put(g, new THREE.SphereGeometry(0.17, 24, 16), fruitMat(0xe9a62e, { bumpScale: 0.3 }), -0.57, base + 0.15, 0.67); // xoài
  mango.scale.set(1.3, 1, 0.85);
  mango.rotation.y = 0.5;
  const dragon = new THREE.Group(); // thanh long: ruột hồng, vảy xanh
  put(dragon, new THREE.SphereGeometry(0.17, 20, 14), std(0xd8367a, { roughness: 0.45 })).scale.y = 1.25;
  for (let i = 0; i < 14; i++) {
    const n = new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 1.2, rand() - 0.5).normalize();
    const fin = put(dragon, new THREE.ConeGeometry(0.03, 0.1, 6), std(0x6fae3e, { roughness: 0.6 }), n.x * 0.17, n.y * 0.21, n.z * 0.17);
    fin.quaternion.setFromUnitVectors(Y, n);
  }
  dragon.position.set(0.08, base + 0.2, 0.88);
  dragon.rotation.z = 0.3;
  g.add(dragon);
  // dưa hấu sọc
  const stripes = tex('stripes', 128, 64, (c) => {
    c.fillStyle = '#4f9a47'; c.fillRect(0, 0, 128, 64);
    c.fillStyle = '#2f6d33';
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 16 + 4, 0); c.quadraticCurveTo(i * 16 + 12, 32, i * 16 + 4, 64); c.lineTo(i * 16 + 11, 64); c.quadraticCurveTo(i * 16 + 19, 32, i * 16 + 11, 0); c.fill(); }
  });
  put(g, new THREE.SphereGeometry(0.27, 28, 18), std(0xffffff, { map: stripes, roughness: 0.4 }), -0.62, base + 0.27, -0.25).scale.set(1.12, 1, 1);
  // nho: chùm tròn xếp chóp
  const grape = instanced(g, new THREE.SphereGeometry(0.05, 12, 8), std(0x5a2a6a, { roughness: 0.25 }), 26, (i, d, c) => {
    const layer = Math.floor(i / 9), a = rand() * 6.283, r = 0.1 * (1 - layer * 0.3) * (0.4 + rand() * 0.6);
    d.position.set(0.66 + Math.cos(a) * r, base + 0.05 + layer * 0.07, -0.58 + Math.sin(a) * r);
    return c.setHSL(0.78 + rand() * 0.04, 0.45, 0.22 + rand() * 0.08);
  });
  grape.castShadow = true;
  // nải chuối 6 quả: ống 5 cạnh tạo gờ, cuống và đầu nâu
  const banana = std(0xf2cf3a, { roughness: 0.5, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0.28, 0.12, 0), new THREE.Vector3(0.5, 0.46, 0));
    const b = put(g, new THREE.TubeGeometry(curve, 14, 0.052, 5), banana, -0.45, base + 0.05, -0.82 + (i - 2.5) * 0.075);
    b.rotation.y = (i - 2.5) * 0.1;
    put(b, new THREE.SphereGeometry(0.03, 8, 6), woodDark, 0.5, 0.46, 0);
    put(b, new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6), stem, -0.02, -0.02, 0);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*  Cây quất, chậu cúc, khay mứt                                       */
/* ------------------------------------------------------------------ */

/** Lì xì treo trên cành: dây, bao đỏ, dấu vàng, tua; gốc ở điểm treo */
function hangEnvelope(parent, x, y, z, ry) {
  const e = new THREE.Group();
  put(e, new THREE.CylinderGeometry(0.003, 0.003, 0.14, 4), gold, 0, 0.07, 0);
  put(e, new THREE.BoxGeometry(0.14, 0.22, 0.02), std(0xd9534f, { roughness: 0.5 }), 0, -0.11, 0);
  put(e, new THREE.CircleGeometry(0.032, 16), gold, 0, -0.09, 0.0105);
  put(e, new THREE.ConeGeometry(0.02, 0.07, 8), gold, 0, -0.255, 0).rotation.x = PI;
  e.position.set(x, y, z);
  e.rotation.y = ry;
  parent.add(e);
}

/** Cây quất: chậu men đỏ vòng vàng, thân + cành, tán lá dày, quả quất chi chít có lỗ chân lông, lì xì treo */
export function quat() {
  const g = new THREE.Group();
  const rand = seeded(5);
  const bark = std(0x4a3226, { roughness: 0.9 });
  put(g, new THREE.CylinderGeometry(0.5, 0.36, 0.7, 40), lacquer(0xc0504c), 0, 0.35, 0);
  [[0.62, 0.49], [0.35, 0.435], [0.1, 0.385]].forEach(([y, r]) => put(g, new THREE.TorusGeometry(r, 0.025, 8, 40), gold, 0, y, 0).rotation.x = PI / 2);
  put(g, new THREE.CircleGeometry(0.46, 32), std(0x3a2a20, { roughness: 1 }), 0, 0.705, 0).rotation.x = -PI / 2;
  put(g, new THREE.CylinderGeometry(0.05, 0.07, 0.8, 8), bark, 0, 1.0, 0);
  [[0.35, 1.7, 0.1], [-0.3, 1.75, 0.2], [0.1, 1.8, -0.35], [-0.15, 1.55, -0.3], [0.3, 1.55, 0.35], [-0.4, 1.6, -0.1]].forEach(([x, y, z]) =>
    limb(g, new THREE.Vector3(0, 1.38, 0), new THREE.Vector3(x, y, z), 0.04, 0.012, bark));
  const point = (r) => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(r);
  instanced(g, new THREE.SphereGeometry(0.1, 6, 4), std(0xffffff, { roughness: 0.6 }), 560, (i, d, c) => {
    const p = point(0.3 + rand() * 0.62);
    d.position.set(p.x, 1.75 + p.y * 0.85, p.z);
    d.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    d.scale.set(1, 0.5, 1.8);
    return c.setHSL(0.3 + rand() * 0.04, 0.5, 0.22 + rand() * 0.14);
  });
  const fruitSkin = std(0xffffff, { map: peelTex(), bumpMap: peelTex(), bumpScale: 0.6, emissive: 0x6a2400, emissiveIntensity: 0.35, roughness: 0.4 });
  instanced(g, new THREE.SphereGeometry(0.075, 12, 10), fruitSkin, 170, (i, d, c) => {
    const p = point(i < 120 ? 0.85 + rand() * 0.12 : 0.55 + rand() * 0.3);
    d.position.set(p.x, 1.75 + p.y * 0.85, p.z);
    d.scale.setScalar(0.85 + rand() * 0.3);
    return c.setHSL(0.07 + rand() * 0.03, 1, 0.5 + rand() * 0.06);
  });
  hangEnvelope(g, 0.62, 1.4, 0.5, 0.4);
  hangEnvelope(g, -0.55, 1.28, 0.55, -0.4);
  hangEnvelope(g, 0.05, 1.12, 0.78, 0.1);
  return g;
}

/** Hoa cúc vạn thọ: nụ giữa + 3 vòng cánh xoè nhỏ dần, gộp một geometry để vẽ hàng trăm bông */
function marigoldGeometry() {
  const parts = [blob([0.07, 0.04, 0.07], [0, 0.02, 0])];
  for (let k = 0; k < 3; k++) {
    const count = 9 + k * 3, r = 0.055 + k * 0.022;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * PI * 2 + k * 0.3;
      parts.push(blob([0.045, 0.018, 0.024], [Math.cos(a) * r, 0.03 - k * 0.012, Math.sin(a) * r], [0, -a, 0.5 - k * 0.4]));
    }
  }
  return mergeGeometries(parts);
}

/** Chậu cúc vạn thọ: chậu đất nung viền, khối lá xanh, 150 bông nhiều tầng cam–vàng */
export function vanTho() {
  const g = new THREE.Group();
  const rand = seeded(11);
  put(g, new THREE.CylinderGeometry(0.42, 0.3, 0.5, 32), std(0xa8472a, { roughness: 0.85 }), 0, 0.25, 0);
  put(g, new THREE.TorusGeometry(0.42, 0.035, 8, 32), std(0xb5502f, { roughness: 0.85 }), 0, 0.5, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(0.36, 0.012, 6, 32), gold, 0, 0.2, 0).rotation.x = PI / 2;
  put(g, new THREE.SphereGeometry(0.46, 24, 14), std(0x3f8a3a), 0, 0.5, 0).scale.y = 0.55;
  instanced(g, new THREE.SphereGeometry(0.1, 6, 4), std(0xffffff, { roughness: 0.7 }), 80, (i, d, c) => {
    const v = new THREE.Vector3(rand() - 0.5, rand() * 0.7 + 0.1, rand() - 0.5).normalize().multiplyScalar(0.5);
    d.position.set(v.x, 0.5 + v.y * 0.55, v.z);
    d.rotation.set(rand() * 3, rand() * 6, rand() * 3);
    d.scale.set(1.6, 0.2, 0.7);
    return c.setHSL(0.3 + rand() * 0.05, 0.55, 0.22 + rand() * 0.1);
  });
  instanced(g, marigoldGeometry(), std(0xffffff, { roughness: 0.6 }), 150, (i, d, c) => {
    const v = new THREE.Vector3(rand() - 0.5, rand() * 0.85 + 0.12, rand() - 0.5).normalize();
    d.position.set(v.x * 0.46, 0.5 + v.y * 0.3, v.z * 0.46);
    d.quaternion.setFromUnitVectors(Y, v);
    d.scale.setScalar(0.75 + rand() * 0.5);
    return c.setHSL(0.075 + rand() * 0.05, 1, 0.48 + rand() * 0.1);
  });
  return g;
}

/** Khay mứt Tết 7 ngăn: khay sơn mài bát giác, vách ngăn, mỗi ngăn đầy mứt khác nhau (dừa, hạt sen, gừng, bí, quất, hạt dưa) */
export function khayMut() {
  const g = new THREE.Group();
  const rand = seeded(31);
  put(g, new THREE.CylinderGeometry(0.9, 0.78, 0.14, 8), lacquer(), 0, 0.07, 0);
  put(g, new THREE.TorusGeometry(0.86, 0.03, 6, 8), gold, 0, 0.15, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(0.3, 0.014, 6, 32), gold, 0, 0.145, 0).rotation.x = PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2;
    put(g, new THREE.BoxGeometry(0.6, 0.06, 0.02), gold, Math.cos(a) * 0.6, 0.17, Math.sin(a) * 0.6).rotation.y = -a;
  }
  /** Đổ một đống mứt gồm n miếng giống nhau quanh tâm (cx, cz) */
  const heap = (geo, hue, sat, light, [cx, cz], n, rad, flat = 1) => instanced(g, geo, std(0xffffff, { roughness: 0.5 }), n, (i, d, c) => {
    const rr = rad * Math.sqrt(rand()), a = rand() * 6.283;
    d.position.set(cx + Math.cos(a) * rr, 0.16 + (1 - rr / rad) * 0.07 + rand() * 0.02, cz + Math.sin(a) * rr);
    d.rotation.set(rand() * 3, rand() * 6, rand() * 3);
    d.scale.setScalar(0.8 + rand() * 0.5);
    d.scale.y *= flat;
    return c.setHSL(hue + (rand() - 0.5) * 0.03, sat, light + (rand() - 0.5) * 0.1);
  });
  const at = (i) => [Math.cos((i / 6) * PI * 2) * 0.5, Math.sin((i / 6) * PI * 2) * 0.5];
  heap(new THREE.BoxGeometry(0.085, 0.012, 0.022), 0.12, 0.3, 0.9, at(0), 36, 0.15); // mứt dừa
  heap(new THREE.SphereGeometry(0.035, 8, 6), 0.95, 0.6, 0.72, at(1), 40, 0.15); // hạt sen hồng
  heap(new THREE.BoxGeometry(0.06, 0.025, 0.04), 0.1, 0.8, 0.5, at(2), 34, 0.15); // mứt gừng
  heap(new THREE.BoxGeometry(0.05, 0.02, 0.05), 0.25, 0.5, 0.5, at(3), 34, 0.15); // mứt bí
  heap(new THREE.SphereGeometry(0.04, 8, 6), 0.02, 0.8, 0.45, at(4), 32, 0.15, 0.7); // mứt quất đỏ
  heap(new THREE.SphereGeometry(0.03, 8, 6), 0.01, 0.7, 0.28, at(5), 60, 0.15, 0.5); // hạt dưa
  heap(new THREE.SphereGeometry(0.04, 8, 6), 0.13, 0.3, 0.88, [0, 0], 40, 0.22); // hạt sen trắng
  return g;
}

/* ------------------------------------------------------------------ */
/*  Phúc, câu đối                                                      */
/* ------------------------------------------------------------------ */

/** Chữ Phúc hình thoi đỏ viền vàng (có hoạ tiết góc), dây treo có hạt vàng, nút kết và tua rua; gốc ở điểm treo */
export function phuc() {
  const g = new THREE.Group();
  const { texture } = canvasTexture(512, 512, (c) => {
    c.scale(2, 2);
    c.translate(128, 128);
    c.rotate(PI / 4);
    c.fillStyle = '#c4443f'; c.beginPath(); c.roundRect(-84, -84, 168, 168, 18); c.fill();
    c.strokeStyle = '#ecc977'; c.lineWidth = 6; c.beginPath(); c.roundRect(-72, -72, 144, 144, 12); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.roundRect(-64, -64, 128, 128, 8); c.stroke();
    c.fillStyle = '#ecc977';
    [[-78, -78], [78, -78], [78, 78], [-78, 78]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); });
    c.rotate(-PI / 4);
    c.strokeStyle = 'rgba(246,217,138,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke();
    c.fillStyle = '#f6d98a'; c.font = "700 64px 'Be Vietnam Pro'"; c.fillText('Phúc', 0, 4);
  });
  put(g, new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xe0d0c8 }), 0, -1.7, 0);
  put(g, new THREE.CylinderGeometry(0.01, 0.01, 2.5, 6), gold, 0, 0.35, 0);
  for (let i = 0; i < 4; i++) put(g, new THREE.SphereGeometry(0.03, 8, 6), gold, 0, -0.1 + i * 0.35, 0);
  put(g, new THREE.TorusGeometry(0.07, 0.014, 6, 16), std(0xd9534f), 0, -0.52 - 0.35 * 0, 0).rotation.x = PI / 2;
  put(g, new THREE.SphereGeometry(0.06, 12, 8), gold, 0, -2.55, 0);
  put(g, new THREE.ConeGeometry(0.1, 0.5, 16), std(0xd9534f), 0, -2.85, 0).rotation.x = PI;
  for (let i = 0; i < 7; i++) put(g, new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), std(0xd9534f), (i - 3) * 0.022, -3.2, 0);
  return g;
}

/** Một vế câu đối đỏ, chữ vàng xếp dọc, viền hoạ tiết; thanh treo có núm vàng, dây treo, tua; gốc ở thanh treo trên */
export function cauDoi(words) {
  const g = new THREE.Group();
  const { texture } = canvasTexture(256, 1280, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#b9443f'; c.fillRect(0, 0, 128, 640);
    c.strokeStyle = '#ecc977'; c.lineWidth = 6; c.strokeRect(8, 8, 112, 624);
    c.lineWidth = 1.5; c.strokeRect(15, 15, 98, 610);
    c.fillStyle = '#ecc977';
    for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(64, 30 + i * 44, 1.8, 0, 7); c.fill(); }
    c.fillStyle = '#f6d98a'; c.font = "700 38px 'Be Vietnam Pro'";
    words.forEach((w, i) => c.fillText(w, 64, 85 + i * 155, 100));
  });
  put(g, new THREE.PlaneGeometry(0.85, 4.25), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, color: 0xd8c8c0 }), 0, -2.2, 0);
  [0, -4.35].forEach((y) => {
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 1.05, 12), std(0x6b3b1e), 0, y, 0).rotation.z = PI / 2;
    [-1, 1].forEach((s) => put(g, new THREE.SphereGeometry(0.07, 12, 8), gold, s * 0.54, y, 0));
  });
  [-1, 1].forEach((s) => limb(g, new THREE.Vector3(s * 0.4, 0, 0), new THREE.Vector3(0, 0.6, 0), 0.008, 0.008, gold));
  put(g, new THREE.ConeGeometry(0.07, 0.4, 12), std(0xd9534f), 0, -4.65, 0).rotation.x = PI;
  put(g, new THREE.SphereGeometry(0.04, 8, 6), gold, 0, -4.45, 0);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Món mặn cỗ Tết                                                     */
/* ------------------------------------------------------------------ */

/** Gà luộc cúng: da vàng có lỗ chân lông, cổ cong ngậm hoa hồng, mào đỏ, chân quắp, lá chanh rải đĩa */
export function gaLuoc() {
  const g = new THREE.Group();
  g.add(plate(0.72));
  const bird = new THREE.Group();
  bird.position.set(0, 0.05, -0.12);
  g.add(bird);
  const skin = fruitMat(0xf2c660, { bumpScale: 0.5, roughness: 0.4 });
  put(bird, new THREE.SphereGeometry(0.3, 28, 20), skin, 0, 0.25, 0.02).scale.set(0.9, 0.8, 1.2); // thân
  put(bird, new THREE.SphereGeometry(0.19, 20, 14), skin, 0, 0.3, 0.16).scale.set(1, 0.9, 1); // ức
  [-1, 1].forEach((s) => {
    put(bird, new THREE.SphereGeometry(0.13, 16, 12), skin, s * 0.2, 0.17, -0.12).scale.set(0.8, 1, 1.2); // đùi
    put(bird, new THREE.SphereGeometry(0.1, 14, 10), skin, s * 0.27, 0.3, 0.06).scale.set(0.4, 0.7, 1); // cánh
    const leg = limb(bird, new THREE.Vector3(s * 0.2, 0.1, -0.1), new THREE.Vector3(s * 0.1, 0.07, 0.34), 0.032, 0.022, std(0xd9a04a, { roughness: 0.55 }));
    leg.castShadow = true;
    put(bird, new THREE.SphereGeometry(0.03, 8, 6), std(0xd9a04a), s * 0.1, 0.07, 0.36);
  });
  put(bird, new THREE.ConeGeometry(0.07, 0.15, 10), skin, 0, 0.3, -0.38).rotation.x = -PI / 2; // đuôi
  const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.34, 0.28), new THREE.Vector3(0, 0.46, 0.46), new THREE.Vector3(0, 0.6, 0.56)]);
  put(bird, new THREE.TubeGeometry(neck, 12, 0.06, 10), skin);
  put(bird, new THREE.SphereGeometry(0.075, 16, 12), skin, 0, 0.64, 0.6);
  put(bird, new THREE.ConeGeometry(0.025, 0.09, 8), std(0xe0902a), 0, 0.62, 0.69).rotation.x = PI / 2;
  put(bird, new THREE.SphereGeometry(0.04, 10, 8), std(0xd02a22, { roughness: 0.4 }), 0, 0.72, 0.6).scale.set(0.5, 1, 1.3); // mào
  [-1, 1].forEach((s) => put(bird, new THREE.SphereGeometry(0.012, 6, 6), woodDark, s * 0.05, 0.66, 0.64));
  put(bird, new THREE.SphereGeometry(0.045, 12, 10), std(0xd02a38, { roughness: 0.4 }), 0, 0.6, 0.74); // bông hồng ngậm
  put(bird, new THREE.SphereGeometry(0.03, 10, 8), std(0xb01a28, { roughness: 0.4 }), 0.01, 0.62, 0.75);
  [[-0.5, 0.35], [0.5, 0.3], [-0.4, -0.4], [0.42, -0.42], [0, 0.6]].forEach(([x, z], i) => { // lá chanh
    const l = put(g, new THREE.SphereGeometry(0.08, 8, 6), leafLight(), x, 0.06, z);
    l.scale.set(1.4, 0.15, 0.7);
    l.rotation.y = i * 1.3;
  });
  return g;
}

/** Xôi gấc: đĩa xôi đỏ cam hình vun, hạt nếp bóng, vài cọng rau thơm */
export function xoiGac() {
  const g = new THREE.Group();
  g.add(plate(0.5));
  const dome = put(g, new THREE.SphereGeometry(0.38, 32, 16, 0, PI * 2, 0, PI / 2), std(0xd8501c, { map: riceTex(), bumpMap: riceTex(), bumpScale: 1, roughness: 0.35 }), 0, 0.06, 0);
  dome.scale.y = 0.62;
  instanced(g, new THREE.SphereGeometry(0.025, 6, 5), std(0xffffff, { roughness: 0.25 }), 130, (i, d, c) => {
    const a = Math.random() * 6.283, p = Math.acos(Math.random() * 0.85 + 0.15);
    d.position.set(Math.sin(p) * Math.cos(a) * 0.39, 0.06 + Math.cos(p) * 0.39 * 0.62, Math.sin(p) * Math.sin(a) * 0.39);
    d.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    d.scale.set(1.5, 0.8, 0.8);
    return c.setHSL(0.03 + Math.random() * 0.04, 0.9, 0.42 + Math.random() * 0.1);
  });
  [0.3, 2.4, 4.2].forEach((a) => { const s = put(g, new THREE.SphereGeometry(0.05, 8, 6), leafLight(), Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42); s.scale.set(1.5, 0.2, 0.7); s.rotation.y = a; });
  return g;
}

/** Giò lụa: đòn gói lá chuối buộc lạt, mặt cắt hồng, các lát xếp quạt trên đĩa */
export function gioLua() {
  const g = new THREE.Group();
  g.add(plate(0.58));
  const meat = tex('meat', 128, 128, (c) => {
    const r = seeded(6);
    c.fillStyle = '#f1d9d0'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = r() < 0.2 ? 'rgba(40,30,25,0.55)' : `rgba(255,248,240,${0.2 + r() * 0.3})`;
      c.beginPath(); c.arc(r() * 128, r() * 128, 0.6 + r() * 1.4, 0, 7); c.fill();
    }
  });
  const cap = new THREE.MeshStandardMaterial({ map: meat, roughness: 0.55 });
  const wrap = std(0x7aa356, { roughness: 0.6 });
  const logMesh = put(g, new THREE.CylinderGeometry(0.13, 0.13, 0.62, 28), [wrap, cap, cap], 0.0, 0.2, -0.12);
  logMesh.rotation.set(0, 0.1, PI / 2);
  for (let i = 0; i < 4; i++) put(g, new THREE.TorusGeometry(0.135, 0.01, 6, 24), rope, -0.22 + i * 0.15, 0.2, -0.12 + (i - 1.5) * 0.014).rotation.y = PI / 2;
  for (let i = 0; i < 5; i++) {
    const s = put(g, new THREE.CylinderGeometry(0.13, 0.13, 0.035, 28), [cap, cap, cap], -0.3 + i * 0.15, 0.2, 0.26 + (i % 2) * 0.035);
    s.rotation.set(PI / 2, 0, (i - 2) * 0.08);
  }
  return g;
}

/** Đĩa nem rán: chồng cuốn vàng nâu trên lá xà lách */
export function nemRan() {
  const g = new THREE.Group();
  g.add(plate(0.52));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    const l = put(g, new THREE.SphereGeometry(0.17, 12, 8), std(0x6fae3e, { roughness: 0.6 }), Math.cos(a) * 0.3, 0.075, Math.sin(a) * 0.3);
    l.scale.set(1, 0.12, 0.9);
  }
  const rows = [[0.115, [-0.15, -0.05, 0.05, 0.15]], [0.193, [-0.1, 0, 0.1]], [0.271, [-0.05, 0.05]], [0.349, [0]]];
  const rolls = [];
  rows.forEach(([y, zs]) => zs.forEach((z) => rolls.push([y, z])));
  const rand = seeded(9);
  instanced(g, new THREE.CapsuleGeometry(0.045, 0.28, 4, 12), std(0xffffff, { map: peelTex(), bumpMap: peelTex(), bumpScale: 0.5, roughness: 0.4 }), rolls.length, (i, d, c) => {
    d.position.set((rand() - 0.5) * 0.04, rolls[i][0], rolls[i][1]);
    d.rotation.set(0, (rand() - 0.5) * 0.25, PI / 2);
    return c.setHSL(0.08 + rand() * 0.02, 0.75, 0.38 + rand() * 0.1);
  });
  return g;
}

/** Hũ dưa hành: thuỷ tinh trong, nước dưa vàng nhạt, hành trắng, ớt lát, nắp đỏ viền vàng */
export function duaHanh() {
  const g = new THREE.Group();
  const rand = seeded(15);
  put(g, new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28), std(0xdfeee6, { roughness: 0.2 }), 0, 0.02, 0);
  instanced(g, new THREE.SphereGeometry(0.07, 10, 8), std(0xffffff, { roughness: 0.4 }), 46, (i, d, c) => {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * 0.21;
    d.position.set(Math.cos(a) * r, 0.1 + rand() * 0.32, Math.sin(a) * r);
    d.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    d.scale.set(1, 1.25, 1);
    return c.setHSL(0.13 + rand() * 0.02, 0.35, 0.86 + rand() * 0.08);
  });
  instanced(g, new THREE.TorusGeometry(0.025, 0.008, 5, 10), std(0xd02a22, { roughness: 0.4 }), 12, (i, d) => {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * 0.23;
    d.position.set(Math.cos(a) * r, 0.1 + rand() * 0.32, Math.sin(a) * r);
    d.rotation.set(rand() * 3, rand() * 3, 0);
  });
  put(g, new THREE.CylinderGeometry(0.27, 0.27, 0.42, 28), new THREE.MeshStandardMaterial({ color: 0xf2e6a8, transparent: true, opacity: 0.35, roughness: 0.2 }), 0, 0.25, 0);
  put(g, new THREE.CylinderGeometry(0.3, 0.3, 0.5, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xdfeee6, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide }), 0, 0.27, 0);
  put(g, new THREE.CylinderGeometry(0.31, 0.31, 0.07, 32), lacquer(0xb02a28), 0, 0.56, 0);
  put(g, new THREE.TorusGeometry(0.31, 0.012, 6, 32), gold, 0, 0.52, 0).rotation.x = PI / 2;
  return g;
}

/** Mâm cỗ Tết trên mâm đồng: gà luộc, xôi gấc, giò lụa, nem rán, bát canh măng, bát nước mắm, chén rượu, đũa */
export function mamCo() {
  const g = new THREE.Group();
  const brass = std(0xb8862b, { metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
  g.add(lathe([[0, 0.02], [1.55, 0.02], [1.72, 0.12], [1.74, 0.16], [1.7, 0.16]], brass, 64));
  put(g, new THREE.TorusGeometry(1.72, 0.03, 8, 64), gold, 0, 0.15, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(1.4, 0.012, 6, 64), gold, 0, 0.025, 0).rotation.x = PI / 2;
  /** Đặt một món lên mâm */
  const add = (obj, x, z, s = 1, ry = 0) => { obj.position.set(x, 0.03, z); obj.scale.setScalar(s); obj.rotation.y = ry; g.add(obj); };
  add(gaLuoc(), 0, -0.3);
  add(xoiGac(), -1.0, 0.45);
  add(gioLua(), 1.0, 0.45, 1, -0.3);
  add(nemRan(), 0, 1.05);
  const canh = bowl(0.32, 0.2, std(0x8a5a2a, { roughness: 0.2 }));
  for (let i = 0; i < 8; i++) put(canh, new THREE.SphereGeometry(0.03, 6, 5), i % 2 ? leafLight() : std(0xe8dcb0), Math.cos(i) * 0.16, 0.172, Math.sin(i * 1.7) * 0.16).scale.y = 0.4;
  add(canh, -0.8, -0.95);
  add(bowl(0.2, 0.11, std(0x5a2a10, { roughness: 0.2 })), 0.85, -0.95);
  [[1.1, -0.7], [1.35, -0.4]].forEach(([x, z]) => {
    const cup = lathe([[0, 0], [0.04, 0], [0.07, 0.04], [0.08, 0.1], [0.075, 0.1]], porcelain, 24);
    put(cup, new THREE.CircleGeometry(0.07, 20), std(0xe8d28a, { roughness: 0.1 }), 0, 0.08, 0).rotation.x = -PI / 2;
    add(cup, x, z);
  });
  [-0.03, 0.03].forEach((o) => put(g, new THREE.CylinderGeometry(0.012, 0.01, 0.9, 6), std(0x2a1a10, { roughness: 0.5 }), 0, 0.06, -1.3 + o).rotation.z = PI / 2);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Đồ trưng bày thêm                                                  */
/* ------------------------------------------------------------------ */

/** Chồng bao lì xì đỏ dấu vàng, vài bao dựng nghiêng phía sau, đồng tiền vàng rải quanh */
export function lixiStack() {
  const g = new THREE.Group();
  const red = std(0xd23a35, { roughness: 0.45 });
  for (let i = 0; i < 5; i++) {
    const e = new THREE.Group();
    put(e, new THREE.BoxGeometry(0.2, 0.012, 0.3), red);
    put(e, new THREE.CircleGeometry(0.045, 20), gold, 0, 0.0065, 0.02).rotation.x = -PI / 2;
    put(e, new THREE.BoxGeometry(0.17, 0.0125, 0.01), gold, 0, 0.0005, -0.12);
    e.position.y = 0.007 + i * 0.013;
    e.rotation.y = (i - 2) * 0.12;
    g.add(e);
  }
  [-0.1, 0, 0.1].forEach((x, i) => {
    const e = new THREE.Group();
    put(e, new THREE.BoxGeometry(0.15, 0.24, 0.012), red);
    put(e, new THREE.CircleGeometry(0.035, 16), gold, 0, 0.02, 0.0065);
    e.position.set(x * 1.4, 0.15, -0.22);
    e.rotation.set(-0.35, (i - 1) * 0.25, 0);
    g.add(e);
  });
  [[0.22, 0.1], [-0.2, 0.18], [0.26, -0.12], [-0.24, -0.08]].forEach(([x, z]) => put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.008, 18), gold, x, 0.005, z));
  return g;
}

/** Bộ ấm trà: khay gỗ, ấm sứ có vòi–quai–nắp, 4 chén có nước trà */
export function traSet() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(0.95, 0.04, 0.65, 3, 0.015), woodDark, 0, 0.02, 0);
  put(g, new RoundedBoxGeometry(0.88, 0.012, 0.58, 2, 0.005), std(0x6b3b1e, { roughness: 0.5 }), 0, 0.042, 0);
  const pot = new THREE.Group();
  pot.add(lathe([[0, 0], [0.14, 0], [0.2, 0.05], [0.24, 0.14], [0.22, 0.24], [0.16, 0.3], [0.1, 0.32], [0, 0.32]], porcelain, 36));
  put(pot, new THREE.TorusGeometry(0.235, 0.008, 6, 36), cobalt, 0, 0.12, 0).rotation.x = PI / 2;
  put(pot, new THREE.TorusGeometry(0.19, 0.008, 6, 36), gold, 0, 0.26, 0).rotation.x = PI / 2;
  limb(pot, new THREE.Vector3(0.2, 0.1, 0), new THREE.Vector3(0.4, 0.26, 0), 0.04, 0.02, porcelain);
  put(pot, new THREE.TorusGeometry(0.09, 0.016, 8, 16, PI * 1.2), porcelain, -0.22, 0.18, 0).rotation.z = PI * 0.4;
  put(pot, new THREE.CylinderGeometry(0.1, 0.12, 0.04, 24), porcelain, 0, 0.335, 0);
  put(pot, new THREE.SphereGeometry(0.03, 10, 8), gold, 0, 0.375, 0);
  pot.position.set(-0.2, 0.048, 0);
  pot.scale.setScalar(0.8);
  g.add(pot);
  [[0.25, 0.14], [0.25, -0.14], [0.38, 0], [-0.2, 0.24]].forEach(([x, z]) => {
    const cup = lathe([[0, 0], [0.03, 0], [0.05, 0.03], [0.065, 0.075], [0.068, 0.08]], porcelain, 24);
    put(cup, new THREE.CircleGeometry(0.06, 16), std(0xc98a2a, { roughness: 0.1 }), 0, 0.066, 0).rotation.x = -PI / 2;
    cup.position.set(x, 0.048, z);
    g.add(cup);
  });
  return g;
}

/** Hoa lan hồ điệp: chậu sứ viền vàng, lá bản rộng, cành cong nhiều bông trắng–hồng, nụ cuối cành */
export function chauLan() {
  const g = new THREE.Group();
  const rand = seeded(27);
  put(g, new THREE.CylinderGeometry(0.17, 0.13, 0.26, 28), porcelain, 0, 0.13, 0);
  put(g, new THREE.TorusGeometry(0.162, 0.01, 6, 28), gold, 0, 0.2, 0).rotation.x = PI / 2;
  put(g, new THREE.CircleGeometry(0.15, 20), std(0x2f4a22, { roughness: 1 }), 0, 0.262, 0).rotation.x = -PI / 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.4;
    const l = put(g, new THREE.SphereGeometry(1, 14, 8), std(0x3f7a3a, { roughness: 0.4 }), Math.cos(a) * 0.14, 0.3, Math.sin(a) * 0.14);
    l.scale.set(0.3, 0.025, 0.085);
    l.rotation.set(0, -a, 0.25);
  }
  const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(0, 0.85, 0), new THREE.Vector3(0.3, 1.1, 0), new THREE.Vector3(0.62, 0.92, 0));
  put(g, new THREE.TubeGeometry(curve, 24, 0.012, 6), std(0x5a7a3a, { roughness: 0.6 }));
  const petals = mergeGeometries([
    blob([0.065, 0.11, 0.012], [0, 0.075, 0]),
    blob([0.13, 0.1, 0.012], [-0.11, 0.02, 0.004], [0, 0, 0.3]),
    blob([0.13, 0.1, 0.012], [0.11, 0.02, 0.004], [0, 0, -0.3]),
    blob([0.06, 0.1, 0.012], [-0.055, -0.085, 0], [0, 0, 0.5]),
    blob([0.06, 0.1, 0.012], [0.055, -0.085, 0], [0, 0, -0.5]),
  ]);
  const N = 9;
  instanced(g, petals, std(0xffffff, { roughness: 0.35, side: THREE.DoubleSide }), N, (i, d, c) => {
    const p = curve.getPoint(0.32 + (i / (N - 1)) * 0.62);
    d.position.copy(p).add(new THREE.Vector3(0, 0, 0.02));
    d.rotation.set(0.15, 0, (rand() - 0.5) * 0.6);
    d.scale.setScalar(1.2 - (i / N) * 0.5);
    return c.setHSL(0.92 + rand() * 0.06, 0.35 + rand() * 0.3, 0.9 - rand() * 0.1);
  });
  instanced(g, new THREE.SphereGeometry(0.03, 10, 8), std(0xc01a6a, { roughness: 0.4 }), N, (i, d) => {
    const p = curve.getPoint(0.32 + (i / (N - 1)) * 0.62);
    d.position.copy(p).add(new THREE.Vector3(0, -0.03, 0.04));
    d.scale.setScalar(1.2 - (i / N) * 0.5);
  });
  instanced(g, new THREE.SphereGeometry(0.03, 8, 6), std(0xe8a0c0, { roughness: 0.5 }), 3, (i, d) => {
    d.position.copy(curve.getPoint(0.97 + i * 0.015)).add(new THREE.Vector3(0, 0.03, 0));
    d.scale.setScalar(0.8 - i * 0.2);
  });
  return g;
}

/** Cây nêu ngày Tết: tre cao có mấu, ngọn lá, giỏ, khánh đất nung, dải vải đỏ, lì xì; userData.sway là phần đung đưa theo gió */
export function cayNeu() {
  const g = new THREE.Group();
  const rand = seeded(17);
  const H = 8.5;
  const bamboo = std(0x8a9a3a, { roughness: 0.55 });
  put(g, new THREE.CylinderGeometry(0.06, 0.09, H, 14), bamboo, 0, H / 2 + 0.2, 0);
  for (let i = 1; i < 11; i++) {
    const y = (i * H) / 11 + 0.2;
    put(g, new THREE.TorusGeometry(0.09 - 0.03 * (y / H) + 0.005, 0.014, 6, 14), std(0x6f7f2c, { roughness: 0.6 }), 0, y, 0).rotation.x = PI / 2;
  }
  put(g, new THREE.CylinderGeometry(0.32, 0.4, 0.4, 20), std(0x8a7a6a, { roughness: 0.9 }), 0, 0.2, 0);
  put(g, new THREE.ConeGeometry(0.3, 0.2, 16), std(0xd8cfc0, { roughness: 1 }), 0, 0.5, 0);
  const top = new THREE.Vector3(0, H + 0.2, 0);
  const upDir = new THREE.Vector3();
  instanced(g, new THREE.ConeGeometry(0.035, 0.7, 4), std(0xffffff, { roughness: 0.6 }), 90, (i, d, c) => {
    const a = rand() * 6.283;
    upDir.set(Math.cos(a) * 0.8, rand() * 0.9 - 0.25, Math.sin(a) * 0.8).normalize();
    d.position.copy(top).addScaledVector(upDir, 0.35);
    d.quaternion.setFromUnitVectors(Y, upDir);
    return c.setHSL(0.27 + rand() * 0.05, 0.5, 0.25 + rand() * 0.1);
  });
  const sway = new THREE.Group();
  sway.position.set(0, H + 0.1, 0.08);
  g.add(sway);
  const cloth = tex('neuCloth', 128, 256, (c) => {
    c.fillStyle = '#c4382f'; c.fillRect(0, 0, 128, 256);
    c.strokeStyle = '#ecc977'; c.lineWidth = 5; c.strokeRect(5, 5, 118, 246);
    c.fillStyle = '#f6d98a'; c.font = "700 44px 'Be Vietnam Pro'"; c.textAlign = 'center';
    c.fillText('Tết', 64, 138);
  });
  put(sway, new THREE.PlaneGeometry(0.4, 0.9), new THREE.MeshBasicMaterial({ map: cloth, side: THREE.DoubleSide, color: 0xe0d0c8 }), 0.28, -0.6, 0);
  [[-0.22, -0.7, 0.13], [-0.1, -1.1, 0.1], [-0.3, -1.5, 0.12]].forEach(([x, y, r]) => {
    put(sway, new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4), rope, x, y + 0.3, 0);
    put(sway, new THREE.ConeGeometry(r * 0.55, r, 12), std(0xa8562c, { roughness: 0.8 }), x, y, 0);
    put(sway, new THREE.SphereGeometry(0.02, 8, 6), woodDark, x, y - r * 0.55, 0);
  });
  put(sway, new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4), rope, 0.1, -1.9 + 0.25, 0);
  const basket = put(sway, new THREE.CylinderGeometry(0.16, 0.1, 0.16, 14, 1, true), std(0xb08a4a, { roughness: 0.9, side: THREE.DoubleSide }), 0.1, -1.9, 0);
  basket.castShadow = true;
  hangEnvelope(sway, 0.4, -1.0, 0.02, 0.2);
  g.userData.sway = sway;
  return g;
}

/* ------------------------------------------------------------------ */
/*  Đồ Tết giàu tình cảm: cành mai, nồi bánh chưng, xe đạp chở mai,    */
/*  dê Mùi (Đinh Mùi 2027), giỏ quà Tết                                */
/* ------------------------------------------------------------------ */

const Zv = new THREE.Vector3(0, 0, 1);

/** Texture quầng sáng mềm (rgb dạng "255,140,40") cho lửa, hơi nước, ánh lửa hắt xuống đất */
const glowTex = (rgb) => tex(`glow${rgb}`, 64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});

/** Hoa mai 5 cánh vàng gộp một geometry, mặt hoa hướng +z */
function maiFlowerGeometry() {
  const parts = [blob([0.014, 0.014, 0.014], [0, 0, 0.012])];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2;
    parts.push(blob([0.034, 0.05, 0.008], [Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0], [0, 0, a - PI / 2]));
  }
  return mergeGeometries(parts);
}

/** Cành mai vàng: thân phân nhánh, hoa 5 cánh và nụ; gốc ở chân cành, mọc theo +y */
export function maiBranch(seed, length = 2, count = 70) {
  const g = new THREE.Group();
  const rand = seeded(seed);
  const bark = std(0x4a3226, { roughness: 0.9 });
  const segs = [], ends = [];
  const grow = (a, dir, len, r, level) => {
    const b = a.clone().addScaledVector(dir, len);
    limb(g, a, b, r, r * 0.66, bark);
    if (level >= 1) segs.push([a, b]);
    if (level >= 3) { ends.push(b); return; }
    for (let i = 0, n = level === 0 ? 3 : 2; i < n; i++) {
      const nd = dir.clone().add(new THREE.Vector3(rand() - 0.5, rand() * 0.35 - 0.05, rand() - 0.5).multiplyScalar(0.9)).normalize();
      grow(b, nd, len * 0.7, r * 0.62, level + 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0.08, 1, 0).normalize(), length * 0.38, 0.035, 0);
  instanced(g, maiFlowerGeometry(), std(0xffffff, { roughness: 0.45, emissive: 0x6a4a10, emissiveIntensity: 0.3, side: THREE.DoubleSide }), count, (i, d, c) => {
    const [a, b] = segs[Math.floor(rand() * segs.length)];
    d.position.copy(a).lerp(b, rand()).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.12));
    d.quaternion.setFromUnitVectors(Zv, new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.2).normalize());
    d.scale.setScalar(0.6 + rand() * 0.5);
    return c.setHSL(0.125 + rand() * 0.03, 0.9, 0.58 + rand() * 0.1);
  });
  instanced(g, new THREE.SphereGeometry(0.03, 8, 6), std(0xe0a040, { roughness: 0.6 }), ends.length * 2, (i, d) => {
    d.position.copy(ends[i % ends.length]).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.1));
  });
  return g;
}

/** Lọ gốm men lam hoa văn cắm hai cành mai vàng nở rộ */
export function binhMai() {
  const g = new THREE.Group();
  const pattern = tex('vase', 128, 256, (c) => {
    c.fillStyle = '#27508f'; c.fillRect(0, 0, 128, 256);
    c.strokeStyle = 'rgba(245,240,225,0.85)'; c.lineWidth = 2;
    for (let row = 0; row < 8; row++) for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(i * 16 + (row % 2) * 8, row * 30 + 20, 9, PI, 0); c.stroke(); c.beginPath(); c.arc(i * 16 + (row % 2) * 8, row * 30 + 20, 5, PI, 0); c.stroke(); }
    c.fillStyle = '#ecc977'; c.fillRect(0, 118, 128, 5); c.fillRect(0, 20, 128, 4);
  });
  g.add(lathe([[0, 0], [0.18, 0], [0.26, 0.2], [0.3, 0.45], [0.22, 0.75], [0.12, 0.9], [0.15, 1.0], [0.17, 1.02]], new THREE.MeshPhysicalMaterial({ map: pattern, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }), 40));
  put(g, new THREE.TorusGeometry(0.17, 0.014, 6, 24), gold, 0, 1.02, 0).rotation.x = PI / 2;
  const a = maiBranch(31, 2.3, 100);
  a.position.y = 0.98;
  a.rotation.z = 0.15;
  const b = maiBranch(32, 1.9, 80);
  b.position.set(0.03, 0.98, 0.02);
  b.rotation.set(0.1, 1.2, -0.35);
  g.add(a, b);
  return g;
}

/** Nồi bánh chưng bên bếp lửa: ba ông đầu rau, củi cháy, lửa bập bùng, hơi nước bốc; userData.tick(t) để hoạt hoạ */
export function bepBanhChung() {
  const g = new THREE.Group();
  const rand = seeded(44);
  const ADDM = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
  put(g, new THREE.CircleGeometry(0.75, 28), std(0x1e1a18, { roughness: 1 }), 0, 0.01, 0).rotation.x = -PI / 2;
  const brick = std(0x7a4a3a, { roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5;
    put(g, new RoundedBoxGeometry(0.3, 0.5, 0.3, 2, 0.04), brick, Math.cos(a) * 0.42, 0.25, Math.sin(a) * 0.42).rotation.y = -a;
  }
  const wood = std(0x5a3a22, { roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    const log = put(g, new THREE.CylinderGeometry(0.045, 0.05, 0.75, 8), wood, Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42);
    log.quaternion.setFromUnitVectors(Y, new THREE.Vector3(Math.cos(a), 0.18, Math.sin(a)).normalize());
    put(g, new THREE.SphereGeometry(0.05, 8, 6), std(0xff6a20, { emissive: 0xff5a10, emissiveIntensity: 1.2 }), Math.cos(a) * 0.18, 0.15, Math.sin(a) * 0.18);
  }
  const steel = std(0xbfc3c8, { metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
  const pot = lathe([[0, 0], [0.55, 0], [0.72, 0.1], [0.78, 0.8], [0.82, 0.86], [0.78, 0.86]], steel, 40);
  pot.position.y = 0.5;
  g.add(pot);
  put(g, new THREE.TorusGeometry(0.8, 0.04, 8, 40), steel, 0, 1.36, 0).rotation.x = PI / 2;
  [-1, 1].forEach((s) => put(g, new THREE.TorusGeometry(0.08, 0.022, 6, 12), steel, s * 0.83, 1.2, 0));
  put(g, new THREE.CircleGeometry(0.76, 32), std(0x3a4638, { roughness: 0.1 }), 0, 1.28, 0).rotation.x = -PI / 2;
  [[0, 0, 0], [0.4, 0.1, 0.6], [-0.4, 0.15, 1.9], [0.15, -0.38, 3.2], [-0.2, 0.4, 4.4]].forEach(([x, z, r], i) => {
    const b = banhChung();
    b.position.set(x, 1.28 + (i === 0 ? 0.08 : 0.02), z);
    b.rotation.y = r;
    b.scale.setScalar(0.6);
    g.add(b);
  });
  const lid = lathe([[0, 0.14], [0.3, 0.11], [0.78, 0.02], [0.8, 0]], steel, 32);
  lid.position.set(1.25, 0, 0.5);
  g.add(lid);
  put(g, new THREE.SphereGeometry(0.05, 10, 8), steel, 1.25, 0.15, 0.5);
  for (let i = 0; i < 5; i++) put(g, new THREE.CylinderGeometry(0.06, 0.065, 0.8, 8), wood, -1.2, 0.07 + (i % 3) * 0.12 + (i > 2 ? 0.06 : 0), 0.15 * (i % 3) - 0.1 + (i > 2 ? 0.08 : 0)).rotation.z = PI / 2;
  const flames = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const inner = i % 2 === 1;
    const m = put(g, new THREE.ConeGeometry(inner ? 0.07 : 0.11, inner ? 0.32 : 0.5, 8), new THREE.MeshBasicMaterial({ color: inner ? 0xffd860 : 0xff7a1a, opacity: 0.85, ...ADDM }), Math.cos(a) * 0.3, inner ? 0.2 : 0.24, Math.sin(a) * 0.3);
    flames.push({ m, base: inner ? 0.32 : 0.5, ph: rand() * 6 });
  }
  const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,140,40'), opacity: 0.55, ...ADDM }));
  fireGlow.scale.setScalar(4);
  fireGlow.position.y = 0.4;
  const spill = put(g, new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ map: glowTex('255,130,40'), opacity: 0.4, ...ADDM }), 0, 0.02, 0);
  spill.rotation.x = -PI / 2;
  g.add(fireGlow);
  const steam = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('235,235,240'), opacity: 0, depthWrite: false, transparent: true }));
    s.position.set(0, 1.5, 0);
    g.add(s);
    return { s, ph: i / 7, dx: (rand() - 0.5) * 0.5 };
  });
  /** Lửa nhảy múa, ánh lửa chập chờn và hơi nước bốc lên theo thời gian t */
  g.userData.tick = (t) => {
    flames.forEach(({ m, base, ph }, i) => {
      const f = 0.8 + 0.3 * Math.sin(t * 9 + ph) + 0.15 * Math.sin(t * 17 + i);
      m.scale.set(0.9 + 0.2 * Math.sin(t * 7 + ph), f, 0.9 + 0.2 * Math.cos(t * 8 + ph));
      m.position.y = (base * f) / 2 + 0.04;
    });
    fireGlow.material.opacity = 0.5 + 0.1 * Math.sin(t * 11) + 0.05 * Math.sin(t * 23);
    spill.material.opacity = 0.36 + 0.06 * Math.sin(t * 9.5);
    steam.forEach(({ s, ph, dx }) => {
      const k = (t * 0.22 + ph) % 1;
      s.position.set(dx * k + Math.sin(t + ph * 6) * 0.1, 1.5 + k * 2.4, 0);
      s.scale.setScalar(0.5 + k * 1.8);
      s.material.opacity = 0.3 * (1 - k) * Math.min(1, k * 6);
    });
  };
  return g;
}

/** Xe đạp chở cành mai Tết: khung đỏ, giỏ trước đầy cúc vạn thọ, giá sau buộc hai cành mai vàng nở rộ và lì xì */
export function xeDapMai() {
  const g = new THREE.Group();
  const rand = seeded(52);
  const frame = std(0xb02a28, { roughness: 0.4, metalness: 0.3 });
  const steel = std(0x2a2a2e, { roughness: 0.5, metalness: 0.6 });
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  [-0.62, 0.62].forEach((x) => {
    put(g, new THREE.TorusGeometry(0.5, 0.028, 8, 40), steel, x, 0.53, 0);
    put(g, new THREE.TorusGeometry(0.46, 0.008, 6, 40), steel, x, 0.53, 0);
    put(g, new THREE.SphereGeometry(0.04, 8, 6), steel, x, 0.53, 0);
    instanced(g, new THREE.CylinderGeometry(0.003, 0.003, 0.92, 4), steel, 8, (i, d) => { d.position.set(x, 0.53, 0); d.rotation.set(0, 0, (i / 8) * PI); });
  });
  const R = V(-0.62, 0.53), F = V(0.62, 0.53), BB = V(0, 0.38), S = V(-0.2, 1.0), H = V(0.4, 0.96);
  [[R, BB], [BB, S], [S, R], [S, H], [BB, H], [H, F]].forEach(([a, b]) => limb(g, a, b, 0.022, 0.022, frame));
  limb(g, V(0.42, 0.96), V(0.4, 1.12), 0.015, 0.015, steel);
  put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.56, 8), steel, 0.4, 1.12, 0).rotation.x = PI / 2;
  [-1, 1].forEach((s) => put(g, new THREE.SphereGeometry(0.025, 8, 6), woodDark, 0.4, 1.12, s * 0.28));
  put(g, new THREE.SphereGeometry(0.09, 12, 8), std(0x1a1a1a, { roughness: 0.6 }), -0.22, 1.04, 0).scale.set(1.6, 0.5, 0.8);
  put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8), steel, 0, 0.38, 0).rotation.x = PI / 2;
  put(g, new RoundedBoxGeometry(0.5, 0.025, 0.3, 2, 0.01), steel, -0.7, 0.98, 0);
  [-0.12, 0.12].forEach((z) => limb(g, V(-0.62, 0.53), V(-0.7, 0.98, z), 0.012, 0.012, steel));
  put(g, new THREE.CylinderGeometry(0.19, 0.15, 0.22, 16, 1, true), std(0xb08a4a, { roughness: 0.9, side: THREE.DoubleSide }), 0.72, 0.95, 0);
  put(g, new THREE.CircleGeometry(0.15, 16), std(0x6a4a22), 0.72, 0.84, 0).rotation.x = -PI / 2;
  instanced(g, marigoldGeometry(), std(0xffffff, { roughness: 0.6 }), 14, (i, d, c) => {
    d.position.set(0.72 + (rand() - 0.5) * 0.22, 1.07 + rand() * 0.04, (rand() - 0.5) * 0.22);
    d.quaternion.setFromUnitVectors(Y, new THREE.Vector3(rand() - 0.5, 1, rand() - 0.5).normalize());
    d.scale.setScalar(0.7 + rand() * 0.4);
    return c.setHSL(0.08 + rand() * 0.05, 1, 0.5);
  });
  const b1 = maiBranch(41, 2.6, 120);
  b1.position.set(-0.7, 1.0, 0);
  b1.rotation.z = 0.55;
  const b2 = maiBranch(42, 2.2, 90);
  b2.position.set(-0.7, 1.0, 0.05);
  b2.rotation.set(0, 0.6, 0.2);
  g.add(b1, b2);
  put(g, new THREE.TorusGeometry(0.07, 0.014, 6, 16), std(0xd9534f), -0.72, 1.06, 0).rotation.x = PI / 2;
  hangEnvelope(g, -1.2, 1.85, 0.1, 0.3);
  return g;
}

/** Dê gốm men trắng năm Đinh Mùi 2027: sừng vàng, khăn quàng đỏ, chuông nhỏ, bao lì xì dưới chân, đứng trên đế sơn mài */
export function deMui() {
  const g = new THREE.Group();
  const cream = std(0xf7efe0, { roughness: 0.25 });
  const hoof = std(0xd4a537, { metalness: 0.6, roughness: 0.35 });
  put(g, new THREE.CylinderGeometry(0.55, 0.62, 0.12, 40), lacquer(0xa84546), 0, 0.06, 0);
  put(g, new THREE.TorusGeometry(0.56, 0.02, 8, 40), gold, 0, 0.125, 0).rotation.x = PI / 2;
  const a = new THREE.Group();
  a.position.y = 0.12;
  g.add(a);
  put(a, new THREE.SphereGeometry(0.3, 28, 20), cream, 0, 0.62, 0).scale.set(1, 0.8, 1.4);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    put(a, new THREE.CylinderGeometry(0.05, 0.04, 0.4, 10), cream, sx * 0.14, 0.25, sz * 0.26);
    put(a, new THREE.CylinderGeometry(0.052, 0.052, 0.06, 10), hoof, sx * 0.14, 0.03, sz * 0.26);
  });
  limb(a, new THREE.Vector3(0, 0.72, 0.3), new THREE.Vector3(0, 1.0, 0.42), 0.1, 0.08, cream);
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0.5);
  head.rotation.x = 0.12;
  a.add(head);
  put(head, new THREE.SphereGeometry(0.14, 24, 18), cream).scale.set(1, 1, 1.15);
  put(head, new THREE.SphereGeometry(0.075, 16, 12), cream, 0, -0.05, 0.13).scale.set(0.9, 0.85, 1.1);
  put(head, new THREE.SphereGeometry(0.02, 8, 6), woodDark, 0, -0.02, 0.2);
  [-1, 1].forEach((s) => {
    put(head, new THREE.SphereGeometry(0.024, 10, 8), std(0x14100e, { roughness: 0.15 }), s * 0.075, 0.03, 0.12);
    put(head, new THREE.SphereGeometry(0.008, 6, 5), std(0xffffff), s * 0.08, 0.04, 0.14);
    const ear = put(head, new THREE.SphereGeometry(0.09, 12, 8), cream, s * 0.15, 0.06, -0.03);
    ear.scale.set(1, 0.38, 0.55);
    ear.rotation.z = s * -0.5;
    put(head, new THREE.SphereGeometry(0.05, 10, 6), std(0xe9a7a0, { roughness: 0.5 }), s * 0.155, 0.055, -0.01).scale.set(1, 0.3, 0.5);
    const horn = put(head, new THREE.TorusGeometry(0.1, 0.02, 8, 16, PI * 1.15), gold, s * 0.06, 0.13, -0.04);
    horn.rotation.set(0.2, s * 0.35, s > 0 ? 0.5 : -0.5 - 0.15 * PI);
    put(head, new THREE.SphereGeometry(0.03, 8, 6), std(0xf2a0a0, { roughness: 0.6, transparent: true, opacity: 0.55 }), s * 0.1, -0.02, 0.1).scale.y = 0.6;
  });
  put(head, new THREE.ConeGeometry(0.03, 0.12, 8), cream, 0, -0.17, 0.12).rotation.x = PI - 0.3;
  const scarf = put(a, new THREE.TorusGeometry(0.105, 0.035, 8, 20), std(0xd9392f, { roughness: 0.6 }), 0, 0.9, 0.38);
  scarf.rotation.x = PI / 2 - 0.5;
  [-0.03, 0.04].forEach((x, i) => put(a, new THREE.BoxGeometry(0.06, 0.2 - i * 0.05, 0.012), std(0xd9392f, { roughness: 0.6 }), x, 0.76 - i * 0.02, 0.5).rotation.x = 0.2);
  put(a, new THREE.SphereGeometry(0.032, 10, 8), gold, 0, 0.8, 0.55);
  put(a, new THREE.ConeGeometry(0.05, 0.1, 8), cream, 0, 0.82, -0.42).rotation.x = -PI / 2 - 0.5;
  const env = new THREE.Group();
  put(env, new THREE.BoxGeometry(0.16, 0.24, 0.012), std(0xd23a35, { roughness: 0.45 }));
  put(env, new THREE.CircleGeometry(0.04, 16), gold, 0, 0.02, 0.0065);
  env.position.set(0.32, 0.13, 0.4);
  env.rotation.set(-0.25, -0.4, 0.15);
  g.add(env);
  return g;
}

/** Giỏ quà Tết: giỏ mây có quai, rượu, hộp bánh, hộp trà, gói cellophane vàng buộc nơ đỏ */
export function gioQuaTet() {
  const g = new THREE.Group();
  const weave = tex('weave', 64, 64, (c) => {
    c.fillStyle = '#b08a4a'; c.fillRect(0, 0, 64, 64);
    c.strokeStyle = '#8a6a30'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, i * 8 + 4); c.lineTo(64, i * 8 + 4); c.stroke(); c.beginPath(); c.moveTo(i * 8 + (i % 2 ? 0 : 4), 0); c.lineTo(i * 8 + (i % 2 ? 0 : 4), 64); c.stroke(); }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(6, 1);
  put(g, new THREE.CylinderGeometry(0.42, 0.34, 0.38, 28, 1, true), std(0xffffff, { map: weave, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.19, 0);
  put(g, new THREE.CircleGeometry(0.34, 20), std(0x8a6a30), 0, 0.02, 0).rotation.x = -PI / 2;
  put(g, new THREE.TorusGeometry(0.42, 0.025, 6, 28), std(0xc09a58, { roughness: 0.8 }), 0, 0.38, 0).rotation.x = PI / 2;
  put(g, new THREE.TorusGeometry(0.4, 0.022, 6, 24, PI), std(0xc09a58, { roughness: 0.8 }), 0, 0.38, 0);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x3a1a10, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide });
  [[-0.14, 0.05, 0.04, 1], [0.1, 0.05, -0.1, 0.9]].forEach(([x, y, z, s]) => {
    const bottle = lathe([[0, 0], [0.06, 0], [0.07, 0.05], [0.07, 0.28], [0.035, 0.4], [0.03, 0.52], [0, 0.52]], glass, 20);
    put(bottle, new THREE.CylinderGeometry(0.072, 0.072, 0.1, 16), std(0xf2e2b0, { roughness: 0.5 }), 0, 0.15, 0);
    put(bottle, new THREE.CylinderGeometry(0.033, 0.033, 0.05, 10), lacquer(0xb02a28), 0, 0.53, 0);
    bottle.position.set(x, y, z);
    bottle.scale.setScalar(s);
    g.add(bottle);
  });
  const box = put(g, new THREE.BoxGeometry(0.26, 0.12, 0.2), lacquer(0xb02a28), 0.15, 0.2, 0.12);
  box.rotation.y = 0.4;
  put(box, new THREE.BoxGeometry(0.265, 0.125, 0.03), gold);
  const tea = put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16), std(0xd4a537, { metalness: 0.5, roughness: 0.4 }), -0.17, 0.28, 0.14);
  put(tea, new THREE.TorusGeometry(0.062, 0.01, 6, 16), lacquer(0xb02a28), 0, 0.03, 0).rotation.x = PI / 2;
  put(g, new THREE.ConeGeometry(0.5, 0.9, 28, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.2, roughness: 0.05, side: THREE.DoubleSide }), 0, 0.82, 0);
  const red = std(0xd9392f, { roughness: 0.5 });
  [-1, 1].forEach((s) => {
    const loop = put(g, new THREE.TorusGeometry(0.08, 0.022, 8, 16), red, s * 0.08, 1.3, 0);
    loop.scale.set(1.2, 1, 1);
    loop.rotation.set(0.2, 0, s * 0.25);
    put(g, new THREE.ConeGeometry(0.03, 0.22, 8), red, s * 0.07, 1.12, 0).rotation.z = s * 0.2;
  });
  put(g, new THREE.SphereGeometry(0.04, 10, 8), red, 0, 1.3, 0);
  return g;
}