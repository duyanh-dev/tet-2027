import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gold, glass, canvasTexture } from './materials.js';
import { seeded, lacquer, banhCorner, latBanhTet, mamNguQua, khayMut, quat, vanTho, phuc, mamCo, duaHanh, traSet, chauLan, cayNeu, gioQuaTet, binhMai, maiBranch } from './props.js';

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const ADD = THREE.AdditiveBlending;
const SOFT_RED = 0xd9534f;

/** Texture quầng sáng tròn */
const glow = (...stops) => canvasTexture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
}).texture;

/** Texture gạch Bát Tràng lát sân: ô gạch đỏ nâu sẫm nhạt khác nhau, mạch vữa, vết sờn */
function courtyardTexture() {
  const rand = seeded(77);
  const t = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#4a3a3e'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const l = 38 + rand() * 14;
      c.fillStyle = `hsl(${8 + rand() * 10},${28 + rand() * 10}%,${l}%)`;
      c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
      for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(0,0,0,${rand() * 0.08})`; c.fillRect(i * 64 + 2 + rand() * 58, j * 64 + 2 + rand() * 58, 1 + rand() * 3, 1 + rand() * 3); }
    }
  }).texture;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  t.anisotropy = 8;
  return t;
}

/** Texture vân gỗ vỏ cây (dùng làm bump cho thân mai đào) */
function barkTexture() {
  const rand = seeded(55);
  const t = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${rand() < 0.5 ? 0 : 255},${rand() < 0.5 ? 0 : 255},${rand() < 0.5 ? 0 : 255},0.25)`; c.fillRect(rand() * 128, rand() * 128, 1 + rand() * 2, 8 + rand() * 40); }
  }).texture;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 3);
  return t;
}

/** Hoa 5 cánh, hơi khum */
function flowerGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 0.045 + 0.1 * Math.pow(Math.abs(Math.sin(a * 2.5)), 0.6);
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ShapeGeometry(shape);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2 + p.getY(i) ** 2) * 3);
  g.computeVertexNormals();
  return g;
}

/** Thân cành thuôn dần (gộp 1 mesh) + vị trí hoa, nụ, lá non */
function buildTree(seed) {
  const rand = seeded(seed);
  const rd = (k) => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(k);
  const parts = [], blossoms = [], buds = [], leaves = [];
  const N = 5;
  const grow = (start, dir, length, radius, level) => {
    const d = dir.clone();
    const pts = [start.clone()];
    for (let i = 0; i < N; i++) {
      d.add(rd(0.2)).normalize();
      pts.push(pts[i].clone().addScaledVector(d, length / N));
    }
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1];
      const g = new THREE.CylinderGeometry(radius * (1 - (0.35 * (i + 1)) / N), radius * (1 - (0.35 * i) / N), a.distanceTo(b), 7, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize()));
      g.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
      parts.push(g);
    }
    if (level >= 3) {
      for (let i = 0; i < 8; i++) {
        const k = rand() * N, j = Math.floor(k);
        blossoms.push(pts[j].clone().lerp(pts[j + 1], k - j).add(rd(0.16)));
      }
      for (let i = 0; i < 2; i++) leaves.push(pts[Math.floor(rand() * N)].clone().add(rd(0.14)));
    }
    if (level === 6) {
      for (let i = 0; i < 3; i++) buds.push(pts[N].clone().add(rd(0.12)));
      return;
    }
    for (let i = 0; i < 2; i++) grow(pts[N], d.clone().add(rd(0.8)).add(new THREE.Vector3(0, 0.3, 0)).normalize(), length * 0.78, radius * 0.64, level + 1);
  };
  grow(new THREE.Vector3(), Y, 1.7, 0.17, 0);
  return { bark: mergeGeometries(parts), blossoms, buds, leaves };
}

/** Chậu men lớn cho cây mai/đào: men ngọc hoặc nâu rạn, vòng vàng, dải lụa đỏ, đất phủ rêu */
function treePot(peach) {
  const g = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({ color: peach ? 0x2f6a78 : 0x8a4a2c, roughness: 0.3, clearcoat: 0.8 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.42, 0.85, 40), glaze);
  pot.position.y = 0.325;
  g.add(pot);
  const ring = (y, r, mat, tube = 0.03) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 40), mat);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    g.add(m);
  };
  ring(0.75, 0.6, gold, 0.035);
  ring(0.1, 0.45, gold, 0.025);
  ring(0.5, 0.54, new THREE.MeshStandardMaterial({ color: SOFT_RED, roughness: 0.6 }), 0.03);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.57, 32), new THREE.MeshStandardMaterial({ color: 0x2f3a22, roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.745;
  g.add(soil);
  return g;
}

/** Cây mai (vàng) hoặc đào (hồng) trong chậu; lixi=true thì treo bao lì xì + đồng tiền vàng trên cành */
function tree(flower, seed, { peach = false, lixi = false } = {}) {
  const { bark, blossoms, buds, leaves } = buildTree(seed);
  const rand = seeded(seed + 1);
  const group = new THREE.Group();
  group.add(treePot(peach));
  group.add(new THREE.Mesh(bark, new THREE.MeshStandardMaterial({ color: peach ? 0x4a3036 : 0x4a3226, roughness: 0.9, bumpMap: barkTexture(), bumpScale: 2 })));
  const flowers = new THREE.InstancedMesh(flower, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: peach ? 0x7a3a4a : 0x8a6a20, emissiveIntensity: 0.3, roughness: 0.5, side: THREE.DoubleSide }), blossoms.length);
  const stamens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), gold, blossoms.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const centre = new THREE.Vector3(0, 2.6, 0);
  blossoms.forEach((p, i) => {
    const out = p.clone().sub(centre).normalize().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.9)).normalize();
    dummy.position.copy(p);
    dummy.quaternion.setFromUnitVectors(Z, out);
    dummy.rotateZ(rand() * 6.28);
    dummy.scale.setScalar(0.55 + rand() * 0.6);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    if (peach) color.setHSL(0.95 + rand() * 0.04, 0.7, 0.76 + rand() * 0.08);
    else color.setHSL(0.125 + rand() * 0.03, 0.9, 0.6 + rand() * 0.1);
    flowers.setColorAt(i, color);
    dummy.position.addScaledVector(out, 0.03);
    dummy.quaternion.identity();
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stamens.setMatrixAt(i, dummy.matrix);
  });
  const budMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: peach ? 0xd9707f : 0xe0a040, roughness: 0.6 }), buds.length);
  buds.forEach((p, i) => { dummy.position.copy(p); dummy.scale.setScalar(1); dummy.updateMatrix(); budMesh.setMatrixAt(i, dummy.matrix); });
  // lá non xanh nhạt: đào nhiều hơn mai
  const keep = peach ? 1 : 3;
  const leafPts = leaves.filter((_, i) => i % keep === 0);
  const leafMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), leafPts.length);
  leafPts.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    dummy.scale.set(1, 0.25, 2.2);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);
    leafMesh.setColorAt(i, color.setHSL(0.24 + rand() * 0.06, 0.5, 0.45 + rand() * 0.15));
  });
  group.add(flowers, stamens, budMesh, leafMesh);
  // Dây đèn nháy vàng ấm quấn trên cành (userData.fairy là vật liệu để nhấp nháy)
  const lightPts = blossoms.filter((_, i) => i % 11 === 0);
  const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffd890 });
  const fairy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 5), fairyMat, lightPts.length);
  lightPts.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); fairy.setMatrixAt(i, dummy.matrix); });
  group.add(fairy);
  group.userData.fairy = fairyMat;
  if (lixi) {
    const picks = blossoms.filter((_, i) => i % 14 === 0);
    const red = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.2, 0.015), new THREE.MeshStandardMaterial({ color: SOFT_RED, roughness: 0.5, emissive: 0x501818, emissiveIntensity: 0.4 }), picks.length);
    const seal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), gold, picks.length);
    const coin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 16), gold, picks.length);
    picks.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.14, p.z);
      dummy.rotation.set(0, rand() * 6.28, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      red.setMatrixAt(i, dummy.matrix);
      seal.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x + 0.08, p.y - 0.06, p.z + 0.05);
      dummy.rotation.set(Math.PI / 2, 0, rand() * 6.28);
      dummy.updateMatrix();
      coin.setMatrixAt(i, dummy.matrix);
    });
    group.add(red, seal, coin);
  }
  return group;
}

/** Đèn lồng san hô treo dây: khung nan vàng, tua rua, quầng sáng dịu; gốc xoay ở điểm treo */
function lantern(haloTexture) {
  const holder = new THREE.Group();
  const hang = new THREE.Group();
  hang.position.y = -1.7;
  holder.add(hang);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), glass(0xff8a78, { thickness: 1 }));
  body.scale.y = 0.84;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, color: 0xff9a80, blending: ADD, depthWrite: false, transparent: true, opacity: 0.32 }));
  halo.scale.setScalar(2.8);
  hang.add(body, core, halo);
  for (let i = 0; i < 6; i++) { // nan đèn dọc
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.006, 6, 48), gold);
    rib.rotation.y = (i * Math.PI) / 6;
    rib.scale.y = 0.84;
    hang.add(rib);
  }
  [[0.43, 0.2, 0.09], [-0.43, 0.2, 0.09], [2.22, 0.008, 3.5]].forEach(([y, r, h]) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), gold);
    part.position.y = y;
    hang.add(part);
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), gold);
  knot.position.y = -0.5;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 16), new THREE.MeshStandardMaterial({ color: SOFT_RED, roughness: 0.6 }));
  tassel.rotation.x = Math.PI;
  tassel.position.y = -0.82;
  hang.add(knot, tassel);
  for (let i = 0; i < 9; i++) { // sợi tua
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.35, 4), new THREE.MeshStandardMaterial({ color: SOFT_RED }));
    s.position.set((i - 4) * 0.014, -1.15, 0);
    hang.add(s);
  }
  holder.userData.halo = halo;
  return holder;
}

/** Tô màu đỉnh theo độ cao: chân toà nhà mờ sương, lên đỉnh đậm dần (mul làm sáng/tối từng toà) */
function paint(geo, lo, hi, y0, y1, mul = 1) {
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(b, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)).multiplyScalar(mul);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/** Đèn báo không lưu nhấp nháy đỏ trên đỉnh toà cao */
function beacon(texture, x, y) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: 0xff3a2a, blending: ADD, depthWrite: false, transparent: true, opacity: 0.9 }));
  s.scale.setScalar(0.7);
  s.position.set(x, y, 0.05);
  return s;
}

/** Cửa sổ sáng dạng instanced; spots = [x, y, loại màu]; độ sáng tăng theo lit để lớp xa dịu hơn */
function windowsMesh(spots, w, h, bright) {
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, spots.length));
  mesh.count = spots.length;
  spots.forEach(([sx, sy, k], i) => {
    d.position.set(sx, sy, 0.02);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, c.setHex(k < 0.7 ? 0xffd9a0 : k < 0.9 ? 0xffc080 : 0xcfe4ff).multiplyScalar(bright));
  });
  return mesh;
}

/** Một lớp thành phố: toà nhà tô gradient sương theo độ cao, viền sáng phía mặt trời, mái có tháp/ăng-ten/bồn nước, cửa sổ sáng theo từng tầng, đèn báo đỏ */
function skyline(seed, width, maxH, base, z, { hi, lo, lit = 0 }, beaconTex) {
  const rand = seeded(seed);
  const deco = seeded(seed + 100);
  const y0 = -1.4, y1 = base + maxH + 3;
  const geos = [], spots = [], tops = [];
  /** Thêm một hình chữ nhật đã tô màu (cx, cy là tâm) */
  const rect = (w, h, cx, cy, mul, zOff = 0) => {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(cx, cy, zOff);
    geos.push(paint(g, lo, hi, y0, y1, mul));
  };
  let x = -width / 2;
  while (x < width / 2) {
    if (deco() < 0.12) x += 0.25 + deco() * 0.4; // khe hở giữa các toà
    const w = 1.3 + rand() * 2.8;
    const h = 1.5 + Math.pow(rand(), 1.5) * maxH;
    const mul = 0.9 + deco() * 0.2;
    const cx = x + w / 2, roof = base + h;
    rect(w, h + 6, cx, base - 6 + (h + 6) / 2, mul);
    rect(0.07, h + 6, cx + (cx < 0 ? 1 : -1) * (w / 2 - 0.035), base - 6 + (h + 6) / 2, 1.35, 0.004); // viền sáng hướng mặt trời
    if (h > maxH * 0.7) { // đỉnh tháp bậc thang + ăng-ten
      rect(w * 0.6, 0.7, cx, roof + 0.35, mul);
      rect(w * 0.3, 0.7, cx, roof + 1.05, mul);
      rect(0.06, 1.6, cx, roof + 2.2, mul);
      tops.push([cx, roof + 3]);
    } else {
      const k = deco();
      if (k < 0.25) { const ah = 1.4 + deco() * 1.4; rect(0.07, ah, cx, roof + ah / 2, mul); }
      else if (k < 0.5) rect(w * 0.4, 0.55, x + w * 0.35, roof + 0.275, mul);
    }
    if (lit) { // cửa sổ: có tầng sáng cả hàng, có toà gần như tắt đèn
      const p = lit * (0.4 + deco() * 1.6);
      const cols = Math.floor((w - 0.3) / 0.42), rows = Math.floor((h - 0.8) / 0.62);
      for (let j = 0; j < rows; j++) {
        const rowOn = deco() < p * 1.5;
        for (let i = 0; i < cols; i++) if (rowOn ? deco() < 0.75 : deco() < p * 0.25) spots.push([x + 0.25 + i * 0.42, base + 0.5 + j * 0.62, deco()]);
      }
    }
    x += w;
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ vertexColors: true })));
  if (spots.length) group.add(windowsMesh(spots, 0.16, 0.26, Math.min(1, 0.55 + lit * 3)));
  group.userData.beacons = tops.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([bx, by]) => { const s = beacon(beaconTex, bx, by); group.add(s); return s; });
  group.position.z = z;
  return group;
}

/** Dựng toà nhà từ đường viền (shape): tô gradient sương, rải cửa sổ trong vùng thân, gắn đèn báo đỏ ở đỉnh */
function landmark(pts, x, z, { hi, lo }, bounds, density, seed, beaconTex, topY) {
  const rand = seeded(seed);
  const shape = new THREE.Shape();
  pts.forEach(([px, py], i) => shape[i ? 'lineTo' : 'moveTo'](px, py));
  const geo = paint(new THREE.ShapeGeometry(shape), lo, hi, -1.4, topY, 1);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })));
  const spots = [];
  bounds.forEach(([bx0, bx1, by0, by1]) => {
    for (let yy = by0; yy < by1; yy += 0.62) {
      const rowOn = rand() < density * 1.4;
      for (let xx = bx0; xx < bx1; xx += 0.42) if (rowOn ? rand() < 0.7 : rand() < density * 0.2) spots.push([xx, yy, rand()]);
    }
  });
  group.add(windowsMesh(spots, 0.16, 0.26, 0.85));
  const b = beacon(beaconTex, 0, topY);
  group.add(b);
  group.userData.beacons = [b];
  group.position.set(x, 0, z);
  return group;
}

/** Tháp cao thu dần có chóp nhọn (gợi dáng Landmark 81) */
function tower(x, base, z, colors, beaconTex) {
  const tiers = [[3.0, 9], [2.6, 8], [2.2, 7], [1.8, 6], [1.4, 4]];
  const left = [[-1.5, base - 6]];
  const bounds = [];
  let y = base;
  tiers.forEach(([w, h]) => { left.push([-w / 2, y], [-w / 2, y + h]); bounds.push([-w / 2 + 0.25, w / 2 - 0.2, y + 0.6, y + h - 0.4]); y += h; });
  const pts = [...left, [-0.15, y], [0, y + 7], [0.15, y], ...left.slice().reverse().map(([px, py]) => [-px, py])];
  return landmark(pts, x, z, colors, bounds, 0.3, 61, beaconTex, y + 7);
}

/** Toà nhà kiểu Bitexco: thân thon cong ở đỉnh, sân đỗ trực thăng nhô ra bên hông */
function bitexco(x, base, z, colors, beaconTex) {
  const left = [[-1.2, base - 6], [-1.2, base], [-1.15, base + 4], [-0.9, base + 9], [-0.75, base + 13], [-0.55, base + 15.6]];
  const right = [[0.55, base + 15.6], [0.75, base + 13], [0.8, base + 12.4], [1.9, base + 12.4], [1.9, base + 11.9], [0.82, base + 11.9], [0.9, base + 9], [1.15, base + 4], [1.2, base], [1.2, base - 6]];
  const pts = [...left, [-0.25, base + 16.6], [0, base + 17], [0.25, base + 16.6], ...right];
  return landmark(pts, x, z, colors, [[-0.7, 0.7, base + 0.6, base + 11], [-0.55, 0.55, base + 12.6, base + 15]], 0.28, 71, beaconTex, base + 17);
}

/** Pháo hoa xa: vài chùm nổ lần lượt phía sau thành phố, tia toả ra rồi rơi mờ dần */
function fireworks(sparkTexture) {
  const BURSTS = 3, N = 80;
  const pos = new Float32Array(BURSTS * N * 3);
  const col = new Float32Array(BURSTS * N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.45, map: sparkTexture, vertexColors: true, transparent: true, depthWrite: false, blending: ADD }));
  points.frustumCulled = false;
  const rand = seeded(123);
  const bursts = Array.from({ length: BURSTS }, (_, b) => ({
    cx: -16 + b * 16 + (rand() - 0.5) * 6, cy: 14 + rand() * 6, cz: -42,
    offset: b * 2.3, hue: [0.04, 0.12, 0.95][b],
    dirs: Array.from({ length: N }, () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.6 + rand() * 0.4)),
  }));
  const c = new THREE.Color();
  /** Cập nhật vị trí và độ sáng từng tia theo thời gian t */
  function update(t) {
    bursts.forEach((b, bi) => {
      const life = 2.6, period = 7, local = (t + b.offset) % period;
      const alive = local < life;
      const k = local / life;
      for (let i = 0; i < N; i++) {
        const o = (bi * N + i) * 3;
        const e = 1 - Math.pow(1 - k, 2.2);
        pos[o] = b.cx + b.dirs[i].x * 6 * e;
        pos[o + 1] = b.cy + b.dirs[i].y * 6 * e - k * k * 1.5;
        pos[o + 2] = b.cz + b.dirs[i].z * 6 * e;
        c.setHSL(b.hue, 0.8, 0.6).multiplyScalar(alive ? Math.max(0, 1 - k) * 0.9 : 0);
        col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
    });
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }
  return { points, update };
}

/** Đàn chim én bay chậm qua bầu trời chiều, báo hiệu mùa xuân; update(t) vỗ cánh và di chuyển */
function swallows() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x4a3d5c, side: THREE.DoubleSide });
  const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.12, 0, 0, -0.1, 0.6, 0.04, -0.22]), 3));
  const tail = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.04, 0, -0.08, 0.04, 0, -0.08, 0, 0, -0.42, -0.1, 0, -0.38, 0.1, 0, -0.38, 0, 0, -0.14]), 3));
  const birds = Array.from({ length: 7 }, (_, i) => {
    const b = new THREE.Group();
    const r = new THREE.Mesh(wing, mat), l = new THREE.Mesh(wing, mat);
    l.scale.x = -1;
    b.add(r, l, new THREE.Mesh(tail, mat));
    b.rotation.y = Math.PI / 2;
    b.scale.setScalar(0.9 + (i % 3) * 0.25);
    const holder = new THREE.Group();
    holder.add(b);
    group.add(holder);
    return { holder, r, l, i };
  });
  /** Cập nhật vị trí đàn chim theo thời gian t */
  function update(t) {
    birds.forEach(({ holder, r, l, i }) => {
      holder.position.set(((t * (1.1 + (i % 3) * 0.25) + i * 14) % 100) - 50, 9 + (i % 4) * 1.6 + Math.sin(t * 0.6 + i) * 0.4, -22 - (i % 3) * 3);
      const f = Math.sin(t * 8 + i * 1.3) * 0.5;
      r.rotation.z = f;
      l.rotation.z = -f;
    });
  }
  return { group, update };
}

/** Bật đổ bóng và nhận bóng cho mọi mesh trong một đối tượng */
function shade(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

/** Cảnh chiều 30 Tết: hoàng hôn tím hồng, thành phố xa dịu dàng, sân gạch, mai đào trong chậu, mâm cỗ và đồ Tết dày đặc, đèn lồng, pháo hoa xa */
export function createWorld({ shadows = true } = {}) {
  const group = new THREE.Group();
  group.add(new THREE.HemisphereLight(0xffdfd6, 0x4a3d5c, 0.6));

  // Nắng chiều xiên ấm: tạo khối và bóng cho đồ trưng bày (cần renderer.shadowMap.enabled = true để thấy bóng)
  const sun = new THREE.DirectionalLight(0xffc9a0, 1.0);
  sun.position.set(-9, 16, 12);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }
  group.add(sun);

  const background = canvasTexture(8, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#5d5b8c');
    g.addColorStop(0.4, '#a98bb4');
    g.addColorStop(0.62, '#e7b4b0');
    g.addColorStop(0.75, '#f6d3bd');
    g.addColorStop(1, '#4a3d5c');
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 512);
  }).texture;

  // Vài vì sao mờ ở nền trời tím phía trên
  const starRand = seeded(404);
  const starPos = new Float32Array(45 * 3);
  for (let i = 0; i < 45; i++) { starPos[i * 3] = (starRand() - 0.5) * 120; starPos[i * 3 + 1] = 16 + starRand() * 22; starPos[i * 3 + 2] = -60; }
  group.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: 0xfff2e0, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.35, depthWrite: false })));

  // Mặt trời dịu sau thành phố, sương mờ nhiều lớp, mây hồng
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow([0, 'rgba(255,200,180,0.55)'], [1, 'rgba(255,200,180,0)']), blending: ADD, depthWrite: false, transparent: true }));
  sunGlow.scale.setScalar(55);
  sunGlow.position.set(0, 3, -45);
  const sun3d = new THREE.Mesh(new THREE.CircleGeometry(5.5, 64), new THREE.MeshBasicMaterial({ color: 0xffe2cf }));
  sun3d.position.set(0, 3, -44);
  group.add(sunGlow, sun3d);
  const mistTexture = glow([0, 'rgba(255,215,215,0.55)'], [1, 'rgba(255,215,215,0)']);
  [[-33, 0.38, 22], [-26, 0.22, 14], [-42, 0.3, 26]].forEach(([mz, op, mh]) => {
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture, transparent: true, depthWrite: false, opacity: op }));
    mist.scale.set(160, mh, 1);
    mist.position.set(0, 1.5, mz);
    group.add(mist);
  });
  const clouds = Array.from({ length: 8 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture, transparent: true, opacity: 0.3, depthWrite: false }));
    s.scale.set(14 + (i % 3) * 4, 4 + (i % 2) * 2, 1);
    s.position.set(-40 + i * 12, 8 + (i % 3) * 3, -30 - (i % 2) * 6);
    group.add(s);
    return s;
  });

  // Pháo hoa xa (sau lớp thành phố xa nhất)
  const fw = fireworks(glow([0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']));
  group.add(fw.points);

  // Thành phố nhiều lớp (xa sáng mờ sương, gần đậm hơn) + hai toà nổi tiếng + ánh đèn phố ở chân trời
  const beaconTex = glow([0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']);
  const cityGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture, color: 0xffa070, blending: ADD, depthWrite: false, transparent: true, opacity: 0.2 }));
  cityGlow.scale.set(130, 9, 1);
  cityGlow.position.set(0, -0.4, -28);
  group.add(cityGlow);
  const city = [
    [skyline(3, 170, 10, -3, -40, { hi: 0xcdb3c9, lo: 0xf0c8bc }, beaconTex), 0.8],
    [tower(14, -3, -39, { hi: 0xc3a8c4, lo: 0xe8bdb8 }, beaconTex), 0.78],
    [bitexco(-17, -3, -38, { hi: 0xc3a8c4, lo: 0xe8bdb8 }, beaconTex), 0.76],
    [skyline(21, 160, 9, -3, -35.5, { hi: 0xb89fc3, lo: 0xdcb3b9, lit: 0.07 }, beaconTex), 0.65],
    [skyline(9, 140, 7, -3.5, -30, { hi: 0xa28bb6, lo: 0xc4a0b0, lit: 0.16 }, beaconTex), 0.5],
    [skyline(14, 120, 5, -3.5, -22, { hi: 0x84709f, lo: 0x9d84a3, lit: 0.22 }, beaconTex), 0.3],
  ];
  city.forEach(([m]) => group.add(m));
  const beacons = city.flatMap(([m]) => m.userData.beacons || []);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshBasicMaterial({ color: 0x4a3d5c }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.4;
  group.add(ground);

  // Sân gạch Bát Tràng quanh bục, mờ dần vào nền ở xa
  const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 64), new THREE.MeshStandardMaterial({ map: courtyardTexture(), color: 0xb8a8b8, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.395;
  floor.receiveShadow = shadows;
  group.add(floor);
  const fadeTexture = glow([0, 'rgba(74,61,92,0)'], [0.55, 'rgba(74,61,92,0)'], [1, 'rgba(74,61,92,1)']);
  const fade = new THREE.Mesh(new THREE.CircleGeometry(24.5, 64), new THREE.MeshBasicMaterial({ map: fadeTexture, transparent: true, depthWrite: false }));
  fade.rotation.x = -Math.PI / 2;
  fade.position.y = -1.39;
  fade.renderOrder = 1;
  group.add(fade);

  // Bục: đá chân bục + hai bậc sơn mài hồng san hô + vòng vàng nhạt
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.3, 96), new THREE.MeshStandardMaterial({ color: 0x8a7a80, roughness: 0.8 }));
  stone.position.y = -1.25;
  group.add(stone);
  const steps = [[8.0, -0.45, 0.4], [9.5, -0.85, 0.4]].map(([r, y, h]) => {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96), lacquer(0xa84546));
    step.position.y = y;
    group.add(step);
    return step;
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2cf8a, transparent: true, opacity: 0.8, toneMapped: false });
  [[7.8, -0.24], [9.3, -0.64]].forEach(([r, y]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 160), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  });
  if (shadows) { stone.receiveShadow = true; steps.forEach((s) => { s.receiveShadow = true; }); }

  // Cây: mai gần (có lì xì), đào xa — đều đặt trong chậu men
  const flower = flowerGeometry();
  const trees = [
    { t: tree(flower, 7, { lixi: true }), side: -1, far: false },
    { t: tree(flower, 21, { lixi: true }), side: 1, far: false },
    { t: tree(flower, 33, { peach: true }), side: -1, far: true },
    { t: tree(flower, 48, { peach: true }), side: 1, far: true },
    { t: tree(flower, 55, { peach: true }), side: -1, mid: true }, // tầng giữa: chỉ hiện ở màn dọc để dựng khung nhiều lớp
    { t: tree(flower, 66, { peach: true }), side: 1, mid: true },
  ];
  trees.forEach(({ t }) => group.add(t));

  // Đồ Tết
  const mam = mamNguQua(), banh = banhCorner(), mut = khayMut(), lat = latBanhTet();
  const quats = [quat(), quat()], vans = [vanTho(), vanTho()];
  const phucDiamond = phuc();
  group.add(mam, banh, mut, lat, ...quats, ...vans, phucDiamond);

  // Đồ Tết bổ sung: mâm cỗ, dưa hành, lì xì, bộ trà, lan hồ điệp, cây nêu
  const cho = mamCo(), jar = duaHanh(), tea = traSet();
  const orchids = [chauLan(), chauLan()], neu = [cayNeu(), cayNeu()];
  group.add(cho, jar, tea, ...orchids, ...neu);

  // Giỏ quà Tết và lọ mai
  const gio = gioQuaTet();
  const binhs = [binhMai(), binhMai()];
  group.add(gio, ...binhs);
  // Hai cành mai rủ từ trên cao xuống làm khung cho máy tính ở màn dọc
  const hangers = [maiBranch(61, 3.4, 120), maiBranch(62, 3.4, 120)];
  group.add(...hangers);
  const birds = swallows();
  group.add(birds.group);
  if (shadows) [mam, banh, mut, lat, ...quats, ...vans, cho, jar, tea, ...orchids, ...neu, gio, ...binhs, ...trees.map(({ t }) => t)].forEach(shade);

  // Đèn lồng lớn + dây đèn lồng nhỏ
  const lanternHalo = glow([0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']);
  const lanterns = [-1, -0.62, 0.62, 1].map((x) => {
    const l = lantern(lanternHalo);
    group.add(l);
    return [l, x];
  });
  const minis = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe0605a, emissive: 0xff6a5a, emissiveIntensity: 0.8, roughness: 0.4 }), 17);
  const string = new THREE.Mesh(new THREE.BufferGeometry(), gold);
  group.add(minis, string);
  const dummy = new THREE.Object3D();
  /** Căng dây đèn nhỏ giữa hai điểm */
  function garland(halfW, top, z) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-halfW, top, z), new THREE.Vector3(0, top - 1.6, z), new THREE.Vector3(halfW, top, z));
    string.geometry.dispose();
    string.geometry = new THREE.TubeGeometry(curve, 48, 0.012, 4);
    for (let i = 0; i < 17; i++) {
      const p = curve.getPoint(i / 16);
      dummy.position.set(p.x, p.y - 0.17, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1.25, 1);
      dummy.updateMatrix();
      minis.setMatrixAt(i, dummy.matrix);
    }
    minis.instanceMatrix.needsUpdate = true;
  }

  // Dây đèn lồng Hội An nhiều màu lụa, phát sáng ấm, giăng phía sau cây
  const HOI_AN = 17;
  const hoiAnColors = [0xe8453c, 0xf2a03a, 0xf6cf4a, 0xe86a8a, 0xf08a3c];
  const hoiAn = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), HOI_AN);
  const hoiAnCaps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), gold, HOI_AN * 2);
  const hoiAnTassels = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.25, 6), new THREE.MeshStandardMaterial({ color: SOFT_RED }), HOI_AN);
  const hoiAnString = new THREE.Mesh(new THREE.BufferGeometry(), gold);
  group.add(hoiAn, hoiAnCaps, hoiAnTassels, hoiAnString);
  /** Căng một dây đèn lồng Hội An giữa hai điểm, các đèn xếp đều theo đường võng */
  function hoiAnLine(halfW, top, z, sag) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-halfW, top, z), new THREE.Vector3(0, top - sag * 2, z), new THREE.Vector3(halfW, top, z));
    hoiAnString.geometry.dispose();
    hoiAnString.geometry = new THREE.TubeGeometry(curve, 60, 0.012, 4);
    for (let i = 0; i < HOI_AN; i++) {
      const p = curve.getPoint(i / (HOI_AN - 1));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1.2, 1);
      dummy.position.set(p.x, p.y - 0.35, p.z);
      dummy.updateMatrix();
      hoiAn.setMatrixAt(i, dummy.matrix);
      hoiAn.setColorAt(i, new THREE.Color(hoiAnColors[i % hoiAnColors.length]));
      dummy.scale.set(1, 1, 1);
      [0.26, -0.26].forEach((dy, k) => { dummy.position.set(p.x, p.y - 0.35 + dy, p.z); dummy.updateMatrix(); hoiAnCaps.setMatrixAt(i * 2 + k, dummy.matrix); });
      dummy.position.set(p.x, p.y - 0.35 - 0.42, p.z);
      dummy.rotation.x = Math.PI;
      dummy.updateMatrix();
      hoiAnTassels.setMatrixAt(i, dummy.matrix);
    }
    [hoiAn, hoiAnCaps, hoiAnTassels].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    hoiAn.instanceColor.needsUpdate = true;
  }

  // Vầng sáng ấm trải trên bục như ánh đèn nhà ngày giáp Tết
  const warmPool = new THREE.Mesh(new THREE.CircleGeometry(9.2, 64), new THREE.MeshBasicMaterial({ map: glow([0, 'rgba(255,170,90,0.9)'], [0.6, 'rgba(255,150,80,0.35)'], [1, 'rgba(255,140,70,0)']), blending: ADD, depthWrite: false, transparent: true, opacity: 0.28 }));
  warmPool.rotation.x = -Math.PI / 2;
  warmPool.position.y = -0.22;
  group.add(warmPool);

  // Cánh hoa rơi (vàng + hồng) và cánh hoa rải trên bục
  const rand = seeded(99);
  const color = new THREE.Color();
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x6a4a30, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  const PET = 130;
  const petals = new THREE.InstancedMesh(flower, petalMat, PET);
  const drift = Array.from({ length: PET }, (_, i) => {
    petals.setColorAt(i, rand() < 0.5 ? color.setHSL(0.13, 0.9, 0.68) : color.setHSL(0.96, 0.65, 0.82));
    return { x: (rand() - 0.5) * 20, z: rand() * 8 - 6, sp: 0.3 + rand() * 0.5, ph: rand() * 6.28 };
  });
  const fallen = new THREE.InstancedMesh(flower, petalMat, 140);
  for (let i = 0; i < 140; i++) {
    const a = rand() * 6.28, r = 2 + rand() * 6;
    dummy.position.set(Math.cos(a) * r, -0.235, Math.sin(a) * r);
    dummy.rotation.set(-Math.PI / 2, 0, rand() * 6.28);
    dummy.scale.setScalar(0.6 + rand() * 0.4);
    dummy.updateMatrix();
    fallen.setMatrixAt(i, dummy.matrix);
    fallen.setColorAt(i, rand() < 0.5 ? color.setHSL(0.13, 0.9, 0.66) : color.setHSL(0.96, 0.65, 0.8));
  }
  group.add(petals, fallen);

  const pointer = { x: 0, tx: 0 };
  addEventListener('pointermove', (e) => (pointer.tx = (e.clientX / innerWidth) * 2 - 1));

  const place = (obj, x, z, s = 1, y = -0.25, ry = 0) => { obj.visible = true; obj.position.set(x, y, z); obj.scale.setScalar(s); obj.rotation.y = ry; };

  /** Bố cục theo màn ngang hoặc dọc; chỉnh số ở đây nếu muốn dời đồ */
  function layout(aspect) {
    const narrow = aspect < 0.8;
    trees.forEach(({ t, side, far, mid }) => {
      t.visible = !mid || narrow;
      if (mid) { t.position.set(side * 6.0, -0.9, -7); t.scale.setScalar(1.25); }
      else if (far) { t.position.set(side * (narrow ? 8 : 12.5), -1.2, -12); t.scale.setScalar(narrow ? 1.1 : 1.5); }
      else { t.position.set(side * (narrow ? 3.9 : 6.1), -0.5, -3); t.scale.setScalar(narrow ? 0.85 : 1.1); }
      t.userData.lean = -side * 0.08;
    });
        lanterns.forEach(([l, x]) => {
      const inner = Math.abs(x) < 1;
      l.visible = !(narrow && inner); // màn dọc chỉ giữ 2 đèn ngoài cho đỡ rối
      l.position.set(x * (narrow ? 3.4 : 5.6), narrow ? 9.6 : Math.abs(x) === 1 ? 7.1 : 8.2, -2);
    });
    phucDiamond.position.set(0, narrow ? 11.6 : 8.9, -2.2);
    garland(narrow ? 3.7 : 8.6, narrow ? 10.4 : 8.1, -3);
    hoiAnLine(narrow ? 4.4 : 10.5, narrow ? 12.6 : 10.9, -5.5, narrow ? 0.9 : 1.2);
    fallen.visible = !narrow; // màn dọc bỏ hoa rải dưới đất cho gọn
    hangers.forEach((h, i) => {
      h.visible = narrow;
      h.position.set((i ? 1 : -1) * 3.7, 11.8, -2.8);
      h.rotation.set(0, i ? 0.6 : -0.6, Math.PI + (i ? 1 : -1) * 0.28);
      h.userData.base = h.rotation.z;
    });
    if (narrow) {
      // Màn dọc: KHÔNG đặt gì phía trước máy tính. Toàn bộ cây và decor dựng thành khung nhiều lớp ở hai bên và phía sau:
      //  - lớp sát máy (z -1.4..-2.4): quất, vạn thọ, lan, bánh chưng, mâm ngũ quả, khay mứt, giỏ quà ở chân cây (x ngoài thân máy ≥ 3.6)
      //  - lớp cây mai gần (z -3), cây nêu (z -4.8), đào tầng giữa (z -7), đào xa (z -12) lùi dần tạo chiều sâu
      //  - trên cao: đèn lồng, Phúc, Hội An, mai rủ, chim én
      const wide = THREE.MathUtils.clamp((aspect - 0.45) / 0.35, 0, 1);
      const k = 1 + wide * 0.25; // màn càng bè thì dãn ra hai bên
      place(quats[0], -4.6 * k, -1.4, 0.58, -0.25, 0.3);
      place(quats[1], 4.6 * k, -1.4, 0.58, -0.25, -0.3);
      place(vans[0], -3.7 * k, -2.0, 0.5, -0.25, 0.5);
      place(vans[1], 3.7 * k, -2.0, 0.5, -0.25, -0.5);
      place(orchids[0], -5.4 * k, -2.4, 0.55, -0.25, 0.3);
      place(orchids[1], 5.4 * k, -2.4, 0.55, -0.25, -0.3);
      place(banh, -4.7 * k, 0.3, 0.45, -0.25, 0.4);
      place(gio, -5.3 * k, -0.9, 0.45, -0.25, 0.3);
      place(mam, 4.7 * k, 0.4, 0.55, -0.25, -0.3);
      place(mut, 4.6 * k, 1.7, 0.42, -0.25, -0.2);
      neu.forEach((n, i) => place(n, (i ? 1 : -1) * 5.8 * k, -4.8, 0.8));
      [lat, cho, tea, jar, ...binhs].forEach((o) => (o.visible = false));
    } else {
      place(mam, -5.6, 3.2);
      place(banh, 5.6, 3.4);
      place(mut, -6.4, 1.0);
      place(lat, 6.4, 1.0);
      quats.forEach((q, i) => place(q, (i ? 1 : -1) * 4.9, 1.2));
      vans.forEach((v, i) => place(v, (i ? 1 : -1) * 3.9, 3.9, 0.9));
      // Đồ bổ sung: mâm cỗ, bộ trà, dưa hành, lan hồ điệp, cây nêu
      place(cho, -4.2, 5.6, 0.6);
      place(tea, 4.4, 5.6, 0.9);
      place(jar, -6.7, 2.4, 0.8);
      orchids.forEach((o, i) => place(o, (i ? 1 : -1) * 5.2, -1.6, 1));
      neu.forEach((n, i) => place(n, (i ? 1 : -1) * 7.4, -1.0, 1));
      place(gio, 1.5, 6.2, 0.8, -0.25, -0.2);
      binhs.forEach((b, i) => place(b, (i ? 1 : -1) * 8.2, 4.4, 0.9, -0.63));
    }
  }

  /** Cây đung đưa, đèn lắc và nhấp nháy dịu, cây nêu bay theo gió, hoa rơi, mây trôi, pháo hoa xa */
  function update(t) {
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    city.forEach(([m, k]) => (m.position.x = -pointer.x * k * 2));
    trees.forEach(({ t: tree }, i) => (tree.rotation.z = tree.userData.lean + Math.sin(t * 0.6 + i) * 0.012));
    lanterns.forEach(([l], i) => {
      l.rotation.z = Math.sin(t * 0.9 + i) * 0.06;
      l.userData.halo.material.opacity = 0.3 + 0.04 * Math.sin(t * 3 + i * 2) + 0.02 * Math.sin(t * 7.3 + i);
    });
    phucDiamond.rotation.z = Math.sin(t * 0.8) * 0.05;
    neu.forEach((n, i) => { n.userData.sway.rotation.z = Math.sin(t * 1.3 + i) * 0.1; n.userData.sway.rotation.y = Math.sin(t * 0.9 + i) * 0.15; });
    clouds.forEach((c, i) => { c.position.x += 0.004 * (1 + (i % 3)); if (c.position.x > 45) c.position.x = -45; });
    ringMat.opacity = 0.6 + 0.25 * Math.sin(t * 1.5);
    fw.update(t);
    birds.update(t);
    hangers.forEach((h, i) => { h.rotation.z = (h.userData.base ?? Math.PI) + Math.sin(t * 0.8 + i * 2) * 0.03; });
    trees.forEach(({ t: tr }, i) => tr.userData.fairy.color.setHex(0xffd890).multiplyScalar(0.75 + 0.25 * Math.sin(t * 2.5 + i * 1.7)));
    beacons.forEach((b, i) => { b.material.opacity = Math.sin(t * 2.2 + i * 1.7) > 0.55 ? 0.9 : 0.12; });
    drift.forEach((p, i) => {
      const y = 10 - ((t * p.sp + i * 1.3) % 11);
      dummy.position.set(p.x + Math.sin(t * 0.6 + p.ph) * 0.8 + (10 - y) * 0.15, y, p.z);
      dummy.rotation.set(t * 0.8 + i, t * 0.5 + i, i);
      dummy.scale.setScalar(0.5);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }

  return { group, background, layout, update };
}