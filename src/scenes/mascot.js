import * as THREE from 'three';
import gsap from 'gsap';
import { gold, canvasTexture } from './materials.js';

/** Tên linh vật */
export const MASCOT_NAME = 'Kweitei';

/** Các màu áo xoay vòng khi bấm đổi áo: đỏ gấm, vàng hoàng kim, hồng đào, xanh ngọc, tím hoa cà */
const OUTFITS = [0xd9534f, 0xf2b632, 0xf08aa0, 0x2fa58f, 0x7a6ad8];

/** Những câu Kweitei hay nói */
const LINES = {
  intro: `Chào bạn! Mình là ${MASCOT_NAME}`,
  poke: ['Hihi, nhột quá!', 'Chúc mừng năm mới!', `${MASCOT_NAME} đây nè!`, 'Lì xì cho mình hông?', 'Năm Mùi vui nha!', 'An khang thịnh vượng!', 'Mình thương bạn lắm!'],
  wave: ['Xin chào nè!', 'Tiếp nhé bạn!', 'Giỏi quá!', 'Sắp tới rồi!'],
  outfit: ['Áo mới nè, đẹp hông?', 'Xinh chưa nào!', 'Đổi áo đón Tết!'],
  wake: ['Ơ, bạn đây rồi!', 'Mình ngủ quên mất!'],
  fast: ['Gõ nhanh quá trời!', 'Tay bạn nhanh ghê!'],
};
/** Chọn ngẫu nhiên một phần tử */
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Bo phẳng theo mặt elip để mặt/huy hiệu ôm sát thân */
function wrap(geometry, [a, b, c]) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - (p.getX(i) / a) ** 2 - (p.getY(i) / b) ** 2;
    p.setZ(i, c * Math.sqrt(Math.max(0, k)) + 0.008);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Vẽ trái tim tại (x, y) cỡ s lên canvas c (dùng tô mắt "yêu" và hạt tim bay) */
function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.8, y - s * 1.1, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  c.fill();
}

/** Texture hoa văn mai vàng nhạt trên nền trắng, nhân với màu áo sẽ ra áo gấm có họa tiết */
function clothTexture() {
  return canvasTexture(256, 128, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#ffe3a8';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
      const cx = i * 32 + (j % 2) * 16 + 8, cy = j * 32 + 14;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        c.beginPath(); c.arc(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3.2, 0, 7); c.fill();
      }
    }
  }).texture;
}

/** Linh vật Kweitei: dê Đinh Mùi lông kem mềm, sừng vàng, áo gấm đổi màu được, hoa mai, lì xì; chân đặt tại y=0.
 *  Truyền { camera, domElement } (camera có thể là hàm trả về camera hiện tại) để tự xử lý chạm/click; hoặc gọi attach(camera, dom) sau. */
export function createMascot({ camera, domElement } = {}) {
  const root = new THREE.Group();
  const hopper = new THREE.Group();
  const rig = new THREE.Group();
  root.add(hopper);
  hopper.add(rig);

  // Vật liệu: lông kem có sheen mềm như nhung, áo gấm có họa tiết
  const fur = new THREE.MeshPhysicalMaterial({ color: 0xfff1e0, roughness: 0.55, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffd9c8), emissive: 0x4a2a18, emissiveIntensity: 0.1 });
  const red = new THREE.MeshStandardMaterial({ color: OUTFITS[0], roughness: 0.5, map: clothTexture() });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6e6b8, roughness: 0.5 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xff9fb0, roughness: 0.6 });
  const hoof = new THREE.MeshStandardMaterial({ color: 0x6b3b2a, roughness: 0.55 });
  /** Thêm mesh vào parent với vị trí, tỉ lệ, góc xoay */
  const add = (parent, geo, mat, [x, y, z] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // Thân áo gấm, đai vàng, huy hiệu hoa mai
  const body = add(rig, new THREE.SphereGeometry(0.5, 40, 28), red, [0, 0.6, 0], [1, 0.95, 0.9]);
  add(rig, new THREE.TorusGeometry(0.31, 0.03, 8, 32), gold, [0, 0.2, 0], [1, 1, 0.9], [Math.PI / 2, 0, 0]);
  const medal = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#ffd36b';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      c.beginPath(); c.arc(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 24, 0, 7); c.fill();
    }
    c.fillStyle = '#d9892b'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill();
  }).texture;
  add(rig, wrap(new THREE.CircleGeometry(0.2, 24).translate(0, -0.02, 0), [0.5, 0.475, 0.45]), new THREE.MeshBasicMaterial({ map: medal, transparent: true }), [0, 0.6, 0]);

  // Cổ lông xù một vòng + chuông vàng nhỏ
  const ruff = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 12, 10), fur, 14);
  const d = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    d.position.set(Math.cos(a) * 0.42, 1.0 + (i % 2) * 0.03, Math.sin(a) * 0.36);
    d.scale.set(1, 0.8, 1);
    d.updateMatrix();
    ruff.setMatrixAt(i, d.matrix);
  }
  rig.add(ruff);
  const bell = new THREE.Group();
  bell.position.set(0, 1.08, 0.4);
  rig.add(bell);
  add(bell, new THREE.SphereGeometry(0.075, 14, 10), gold, [0, -0.08, 0.02]);
  add(bell, new THREE.TorusGeometry(0.04, 0.012, 6, 14), gold, [0, 0, 0.0]);
  add(bell, new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), hoof, [0, -0.1, 0.09], [1, 1, 1], [Math.PI / 2, 0, 0]);

  // Đuôi tròn xù
  const tail = new THREE.Group();
  tail.position.set(0, 0.36, -0.44);
  rig.add(tail);
  add(tail, new THREE.SphereGeometry(0.11, 14, 10), fur, [0, 0.05, -0.04]);

  // Đầu tròn to, mặt vẽ thẳng lên lông
  const head = new THREE.Group();
  head.position.y = 1.5;
  rig.add(head);
  add(head, new THREE.SphereGeometry(0.62, 48, 32), fur, [0, 0, 0], [1.15, 0.95, 1]);
  [-1, 1].forEach((s) => add(head, new THREE.SphereGeometry(0.2, 14, 10), fur, [s * 0.6, -0.22, 0.26], [1, 0.8, 0.7])); // má phính
  [[0, 0.6, 0.12, 0.13], [-0.11, 0.57, 0.1, 0.1], [0.11, 0.57, 0.1, 0.1]].forEach(([x, y, z, r]) => add(head, new THREE.SphereGeometry(r, 12, 10), fur, [x, y, z], [1, 1.2, 1])); // chỏm lông
  add(head, new THREE.ConeGeometry(0.07, 0.2, 10), cream, [0, -0.6, 0.4], [1, 1, 1], [0.35, 0, Math.PI]); // chòm râu dê
  const face = canvasTexture(256, 192);
  add(head, wrap(new THREE.PlaneGeometry(1.2, 0.8, 24, 16), [0.713, 0.589, 0.62]), new THREE.MeshBasicMaterial({ map: face.texture, transparent: true, toneMapped: false }));

  // Tai cụp
  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.8, 0.12, 0.02);
    ear.rotation.z = -side * 0.45;
    head.add(ear);
    add(ear, new THREE.SphereGeometry(0.34, 16, 12), fur, [0, 0, 0], [1.1, 0.36, 0.58]);
    add(ear, new THREE.SphereGeometry(0.24, 16, 12), pink, [side * 0.02, 0, 0.07], [1, 0.3, 0.35]);
    return ear;
  });

  // Sừng vàng cong ra sau (ống dọc theo đường cong) có chỏm tròn ở đầu mút
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.03, 0.16, -0.03], [0.09, 0.28, -0.12], [0.17, 0.32, -0.26]].map(([x, y, z]) => new THREE.Vector3(side * x, y, z)));
    const horn = add(head, new THREE.TubeGeometry(curve, 16, 0.05, 8), gold, [side * 0.28, 0.5, 0.02]);
    add(horn, new THREE.SphereGeometry(0.05, 10, 8), gold, [side * 0.17, 0.32, -0.26]);
  });

  // Hoa mai cài đầu
  const blossom = new THREE.Group();
  blossom.position.set(0.5, 0.52, 0.32);
  blossom.rotation.set(-0.5, 0.5, 0);
  head.add(blossom);
  const petal = new THREE.MeshStandardMaterial({ color: 0xffc933, emissive: 0x7a5200, emissiveIntensity: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(blossom, new THREE.SphereGeometry(0.08, 12, 8), petal, [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [1, 1, 0.5]);
  }
  add(blossom, new THREE.SphereGeometry(0.04, 10, 8), gold, [0, 0, 0.03]);

  // Tay: phải để vẫy, trái cầm lì xì có chữ Lộc
  /** Dựng một cánh tay có trục xoay ở vai */
  const arm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.47, 0.82, 0.05);
    pivot.rotation.z = side * 0.45;
    rig.add(pivot);
    add(pivot, new THREE.CapsuleGeometry(0.085, 0.2, 6, 12), red, [0, -0.17, 0]);
    add(pivot, new THREE.SphereGeometry(0.1, 14, 10), fur, [0, -0.37, 0]);
    return pivot;
  };
  const armR = arm(1);
  const armL = arm(-1);
  const envelope = new THREE.Group();
  envelope.position.set(0, -0.4, 0.13);
  envelope.rotation.x = -0.3;
  armL.add(envelope);
  add(envelope, new THREE.BoxGeometry(0.26, 0.36, 0.03), new THREE.MeshStandardMaterial({ color: 0xd9534f, roughness: 0.5 }));
  const loc = canvasTexture(64, 64, (c) => { c.fillStyle = '#ffd36b'; c.font = "700 22px 'Be Vietnam Pro'"; c.textAlign = 'center'; c.fillText('Lộc', 32, 38); }).texture;
  add(envelope, new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: loc, transparent: true }), [0, 0.02, 0.0165]);

  // Chân móng
  [-1, 1].forEach((s) => add(rig, new THREE.SphereGeometry(0.18, 16, 12), hoof, [s * 0.2, 0.09, 0.08], [1, 0.55, 1.4]));

  // ---- Hạt hiệu ứng: tim, sao, nốt nhạc, chữ Z ----
  const tex = {
    heart: canvasTexture(64, 64, (c) => { c.fillStyle = '#ff5a7a'; heart(c, 32, 30, 20); }).texture,
    star: canvasTexture(64, 64, (c) => {
      c.fillStyle = '#ffd36b'; c.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 7 : 26; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      c.closePath(); c.fill();
    }).texture,
    note: canvasTexture(64, 64, (c) => { c.fillStyle = '#7a6ad8'; c.font = "700 46px 'Be Vietnam Pro'"; c.textAlign = 'center'; c.fillText('♪', 32, 46); }).texture,
    z: canvasTexture(64, 64, (c) => { c.fillStyle = '#7a8ad8'; c.font = "700 44px 'Be Vietnam Pro'"; c.textAlign = 'center'; c.fillText('Z', 32, 46); }).texture,
  };
  const pool = Array.from({ length: 18 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.heart, transparent: true, depthTest: false, toneMapped: false }));
    s.visible = false;
    s.renderOrder = 9;
    s.raycast = () => {};
    root.add(s);
    return s;
  });
  /** Phát n hạt loại kind (heart, star, note, z) bay lên từ quanh đầu */
  function emit(kind, n = 4, spread = 0.9) {
    for (let i = 0; i < n; i++) {
      const s = pool.find((p) => !p.visible);
      if (!s) return;
      s.material.map = tex[kind];
      s.material.needsUpdate = true;
      s.material.opacity = 1;
      s.visible = true;
      s.scale.setScalar(0.05);
      const x0 = (Math.random() - 0.5) * spread;
      s.position.set(x0, 1.9 + Math.random() * 0.5, 0.55);
      gsap.timeline({ onComplete: () => { s.visible = false; } })
        .to(s.scale, { x: 0.34, y: 0.34, duration: 0.25, ease: 'back.out(3)' })
        .to(s.position, { y: `+=${0.9 + Math.random() * 0.6}`, x: x0 + (Math.random() - 0.5) * 0.8, duration: 1.3, ease: 'power1.out' }, 0)
        .to(s.material, { opacity: 0, duration: 0.5 }, 0.8);
    }
  }

  // ---- Bong bóng thoại ----
  const talk = canvasTexture(512, 176);
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: talk.texture, transparent: true, depthTest: false, toneMapped: false }));
  bubble.scale.setScalar(0.001);
  bubble.position.set(0, 3.25, 0.3);
  bubble.renderOrder = 11;
  bubble.raycast = () => {};
  root.add(bubble);
  /** Hiện bong bóng thoại với câu text trong sec giây */
  function say(text, sec = 2.6) {
    const c = talk.ctx;
    c.clearRect(0, 0, 512, 176);
    c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
    c.fillStyle = '#fff8e8';
    c.beginPath(); c.roundRect(14, 10, 484, 116, 36); c.fill();
    c.beginPath(); c.moveTo(232, 120); c.lineTo(256, 162); c.lineTo(280, 120); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#e9b44c'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(14, 10, 484, 116, 36); c.stroke();
    c.fillStyle = '#7a1713';
    c.font = "700 44px 'Be Vietnam Pro'";
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 256, 68, 440);
    talk.texture.needsUpdate = true;
    gsap.killTweensOf(bubble.scale);
    gsap.timeline()
      .to(bubble.scale, { x: 2.9, y: 1.0, duration: 0.25, ease: 'back.out(2.5)' })
      .to(bubble.scale, { x: 0.001, y: 0.001, duration: 0.2, ease: 'power2.in' }, `+=${sec}`);
  }

  // ---- Trạng thái và biểu cảm ----
  let mood = 'open', moodUntil = 0, open = 1, last = '', blinkAt = 2, blinkT = -1, now = 0, prev = 0;
  let sleeping = false, lastActive = 0, zAcc = 0, noteAcc = 0, dancing = false, introDone = false;
  let outfit = 0, pokeCount = 0, lastFast = -99, nextIdle = 7;
  const pokes = [], keyTimes = [];
  const look = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  const fx = { ear: 0 };
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; wake(); });

  /** Vẽ mặt theo cảm xúc: mắt (theo dõi con trỏ), má hồng, mũi, miệng */
  function drawFace() {
    const dx = Math.round(look.x), dy = Math.round(look.y);
    const closed = open < 0.5 ? 1 : 0;
    const key = `${mood}${closed}${dx}${dy}${mood === 'dizzy' ? Math.floor(now * 10) : 0}`;
    if (key === last) return;
    last = key;
    const c = face.ctx;
    const ink = '#2a1810';
    c.clearRect(0, 0, 256, 192);
    c.fillStyle = mood === 'love' || mood === 'happy' ? 'rgba(255,100,130,0.7)' : 'rgba(255,120,150,0.5)';
    [46, 210].forEach((x) => { c.beginPath(); c.ellipse(x, 126, 24, 14, 0, 0, 7); c.fill(); });
    c.fillStyle = '#e9788a';
    c.beginPath(); c.ellipse(128, 112, 9, 6, 0, 0, 7); c.fill();
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 9; c.lineCap = 'round';
    [80, 176].forEach((x, i) => {
      if (mood === 'happy') { c.beginPath(); c.arc(x, 98, 19, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); return; }
      if (mood === 'love') { c.fillStyle = '#ff4f78'; heart(c, x, 92, 24); c.fillStyle = ink; return; }
      if (mood === 'sleepy') { c.beginPath(); c.arc(x, 84, 17, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); return; }
      if (mood === 'wink' && i === 1) { c.beginPath(); c.arc(x, 100, 17, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); return; }
      if (mood === 'dizzy') {
        c.lineWidth = 5; c.beginPath();
        for (let a = 0; a < 12; a += 0.3) { const r = 2 + a * 1.6, ph = now * 8; c[a ? 'lineTo' : 'moveTo'](x + Math.cos(a + ph) * r, 92 + Math.sin(a + ph) * r); }
        c.stroke(); c.lineWidth = 9;
        return;
      }
      const big = mood === 'wow' ? 1.25 : 1;
      c.beginPath(); c.ellipse(x + dx, 92 + dy, 17 * big, Math.max(2, 26 * big * open), 0, 0, 7); c.fill();
      if (open > 0.5) {
        c.fillStyle = '#fff';
        c.beginPath(); c.arc(x + dx - 5 * big, 80 + dy, 7 * big, 0, 7); c.fill();
        c.beginPath(); c.arc(x + dx + 6, 102 + dy, 3.5, 0, 7); c.fill();
        c.fillStyle = ink;
      }
    });
    c.lineWidth = 6;
    if (mood === 'happy' || mood === 'love') {
      c.fillStyle = '#b83a52'; c.beginPath(); c.arc(128, 126, 18, 0, Math.PI); c.closePath(); c.fill();
      c.fillStyle = '#ff8aa0'; c.beginPath(); c.ellipse(128, 140, 10, 6, 0, 0, 7); c.fill();
    } else if (mood === 'wow') {
      c.fillStyle = '#7a2a3a'; c.beginPath(); c.ellipse(128, 134, 9, 12, 0, 0, 7); c.fill();
    } else if (mood === 'sleepy') {
      c.fillStyle = '#7a2a3a'; c.beginPath(); c.ellipse(128, 132, 5, 4, 0, 0, 7); c.fill();
    } else if (mood === 'dizzy') {
      c.beginPath(); c.moveTo(106, 134); for (let k = 1; k <= 6; k++) c.lineTo(106 + k * 8, 134 + (k % 2 ? -5 : 5)); c.stroke();
    } else {
      c.beginPath(); c.arc(116, 130, 10, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(140, 130, 10, 0, Math.PI); c.stroke();
    }
    face.texture.needsUpdate = true;
  }

  /** Đánh thức khi có tương tác; nếu đang ngủ thì giật mình chào */
  function wake() {
    lastActive = now;
    if (!sleeping) return;
    sleeping = false;
    mood = 'wow'; moodUntil = now + 1;
    say(pick(LINES.wake));
    hop(0.2);
  }

  /** Nhảy nhẹ (h là độ cao), co giãn khi chạm đất; gõ nhanh liên tục sẽ được khen */
  function hop(h = 0.12) {
    wake();
    keyTimes.push(now);
    while (keyTimes.length && now - keyTimes[0] > 2.5) keyTimes.shift();
    if (keyTimes.length >= 9 && now - lastFast > 10) { lastFast = now; say(pick(LINES.fast)); emit('star', 3); }
    gsap.fromTo(hopper.position, { y: 0 }, { y: h, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1, overwrite: 'auto' });
    gsap.fromTo(hopper.scale, { x: 1.07, y: 0.93, z: 1.07 }, { x: 1, y: 1, z: 1, duration: 0.35, ease: 'elastic.out(1,0.4)', overwrite: 'auto' });
    if (Math.random() < 0.3) gsap.fromTo(fx, { ear: 1 }, { ear: 0, duration: 0.5 });
  }
  /** Vẫy tay, đôi khi kèm lời chào */
  function wave(text) {
    wake();
    gsap.timeline({ overwrite: true })
      .to(armR.rotation, { z: 2.5, duration: 0.3, ease: 'power2.out' })
      .to(armR.rotation, { z: 2.0, duration: 0.18, yoyo: true, repeat: 5, ease: 'sine.inOut' })
      .to(armR.rotation, { z: 0.45, duration: 0.4 });
    if (text || Math.random() < 0.45) say(text || pick(LINES.wave));
  }
  /** Đổi mặt: 'open', 'happy', 'love', 'wow', 'wink', 'sleepy', 'dizzy'; tự về mặc định sau sec giây. 'happy' có thêm tim bay */
  function setMood(m, sec = 1.2) {
    mood = m;
    moodUntil = now + sec;
    if (m === 'happy') emit('heart', 3);
  }
  /** Đổi sang màu áo kế tiếp, xoay một vòng, rải sao */
  function nextOutfit() {
    wake();
    outfit = (outfit + 1) % OUTFITS.length;
    const col = new THREE.Color(OUTFITS[outfit]);
    gsap.to(red.color, { r: col.r, g: col.g, b: col.b, duration: 0.5, ease: 'power2.out' });
    mood = 'happy'; moodUntil = now + 1.4;
    emit('star', 8, 1.4);
    hop(0.3);
    gsap.fromTo(hopper.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.8, ease: 'power2.inOut', onComplete: () => { hopper.rotation.y = 0; } });
    say(pick(LINES.outfit));
  }
  /** Chóng mặt khi bị chọc quá nhiều */
  function dizzy() {
    mood = 'dizzy'; moodUntil = now + 2.2;
    emit('star', 6, 1.2);
    say('Ui, chóng mặt quá!', 2);
    pokes.length = 0;
  }
  /** Bị chọc vào: mỗi lần một phản ứng khác (cười, nhảy xoay, vẫy, bật cao, lộn nhào, đổi áo); chọc dồn dập thì chóng mặt */
  function poke() {
    wake();
    pokes.push(now);
    while (pokes.length && now - pokes[0] > 3) pokes.shift();
    if (pokes.length >= 6) return dizzy();
    const r = pokeCount++ % 6;
    if (r === 0) {
      mood = 'happy'; moodUntil = now + 1.4;
      gsap.fromTo(rig.rotation, { z: -0.12 }, { z: 0, duration: 0.6, ease: 'elastic.out(1,0.3)' });
      emit('heart', 5);
      say(pick(LINES.poke));
    } else if (r === 1) {
      hop(0.45);
      gsap.fromTo(hopper.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.7, ease: 'power2.inOut', onComplete: () => { hopper.rotation.y = 0; } });
      emit('star', 5);
      say(pick(LINES.poke));
    } else if (r === 2) {
      wave(pick(LINES.poke));
      mood = 'wink'; moodUntil = now + 1.2;
    } else if (r === 3) {
      mood = 'wow'; moodUntil = now + 1;
      gsap.timeline().to(hopper.scale, { x: 0.9, y: 1.15, z: 0.9, duration: 0.12 }).to(hopper.scale, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'elastic.out(1,0.3)' });
      emit('heart', 3);
      say(pick(LINES.poke));
    } else if (r === 4) {
      hop(0.55);
      gsap.fromTo(hopper.rotation, { x: 0 }, { x: -Math.PI * 2, duration: 0.8, ease: 'power2.inOut', onComplete: () => { hopper.rotation.x = 0; } });
      mood = 'love'; moodUntil = now + 1.6;
      emit('heart', 6);
    } else {
      nextOutfit();
    }
  }
  /** Rê chuột vào linh vật: cười và vểnh tai */
  function hover(on = true) {
    if (!on) return;
    wake();
    if (mood === 'open') setMood('happy', 0.9);
    gsap.fromTo(fx, { ear: 1 }, { ear: 0, duration: 0.6 });
  }
  /** Bật/tắt điệu nhảy theo nhạc */
  function setDance(on) {
    if (on === dancing) return;
    dancing = on;
    if (on) { wake(); say('Nhảy nào!', 1.6); }
    if (!on) { gsap.to(armR.rotation, { z: 0.45, duration: 0.3 }); gsap.to(armL.rotation, { z: -0.45, duration: 0.3 }); head.rotation.z = 0; }
  }

  /** Gọi mỗi khung hình: thở, đung đưa, theo dõi con trỏ, ngủ gật, chớp mắt, hoạt động ngẫu nhiên */
  function update(t) {
    if (!prev) lastActive = t; // khung hình đầu: tính từ lúc này để không ngủ ngay
    const dt = Math.min(0.05, t - prev);
    prev = t;
    now = t;
    if (!introDone && t > 1.2) { introDone = true; wave(LINES.intro); }
    if (!sleeping && !dancing && t - lastActive > 16) { sleeping = true; mood = 'sleepy'; moodUntil = Infinity; say('Zzz...', 2); }
    if (sleeping) { zAcc += dt; if (zAcc > 1.4) { zAcc = 0; emit('z', 1, 0.3); } }
    if (dancing) { noteAcc += dt; if (noteAcc > 0.45) { noteAcc = 0; emit('note', 1, 1.2); } }
    if (!sleeping && !dancing && t > nextIdle) { // hoạt động ngẫu nhiên khi rảnh
      nextIdle = t + 7 + Math.random() * 6;
      const r = Math.random();
      if (r < 0.4) { mood = 'wink'; moodUntil = t + 1; }
      else if (r < 0.7) gsap.fromTo(fx, { ear: 1 }, { ear: 0, duration: 0.7 });
      else emit('star', 2);
    }
    body.scale.y = 0.95 * (1 + Math.sin(t * 2.1) * 0.015);
    rig.position.y = dancing ? Math.abs(Math.sin(t * 6)) * 0.08 : Math.sin(t * 2.2) * 0.025;
    rig.rotation.z += ((dancing ? Math.sin(t * 3) * 0.1 : Math.sin(t * 1.1) * 0.02) - rig.rotation.z) * 0.2;
    tail.rotation.y = Math.sin(t * (dancing || mood === 'happy' || mood === 'love' ? 12 : 3)) * 0.5;
    bell.rotation.z = Math.sin(t * 5) * 0.08 * (dancing ? 3 : 1);
    if (dancing) {
      armR.rotation.z = 1.6 + Math.sin(t * 6) * 0.5;
      armL.rotation.z = -1.6 - Math.sin(t * 6 + 1) * 0.5;
    }
    head.rotation.z += ((mood === 'dizzy' ? Math.sin(t * 14) * 0.15 : dancing ? Math.sin(t * 6) * 0.12 : Math.sin(t * 1.3) * 0.03) - head.rotation.z) * 0.3;
    ears.forEach((e, i) => (e.rotation.z = (i ? 0.45 : -0.45) * -1 + Math.sin(t * 2.4 + i) * 0.08 + fx.ear * Math.sin(t * 32 + i) * 0.22));
    head.rotation.y += ((sleeping ? 0 : pointer.x * 0.5) - head.rotation.y) * 0.08;
    head.rotation.x += ((sleeping ? 0.3 : pointer.y * 0.25) - head.rotation.x) * 0.08;
    const lookOn = mood === 'open' || mood === 'wow';
    look.x += ((lookOn ? pointer.x * 4 : 0) - look.x) * 0.15;
    look.y += ((lookOn ? pointer.y * 3 : 0) - look.y) * 0.15;
    if (mood !== 'open' && t > moodUntil) mood = sleeping ? 'sleepy' : 'open';
    if (t > blinkAt) { blinkT = t; blinkAt = t + 2 + Math.random() * 3; }
    open = t - blinkT < 0.14 ? 0.1 : 1;
    drawFace();
  }

  /** Ôm: giơ hai tay, mắt trái tim, tim bay (khi nhấn giữ vào Kweitei) */
  function hug() {
    wake();
    mood = 'love'; moodUntil = now + 2.2;
    emit('heart', 7, 1.2);
    say('Ôm cái nào!', 2);
    gsap.timeline()
      .to(armR.rotation, { z: 1.3, duration: 0.25, ease: 'power2.out' }, 0)
      .to(armL.rotation, { z: -1.3, duration: 0.25, ease: 'power2.out' }, 0)
      .to(hopper.scale, { x: 1.08, y: 0.94, z: 1.08, duration: 0.25 }, 0)
      .to(hopper.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'elastic.out(1,0.4)' }, 1.4)
      .to(armR.rotation, { z: 0.45, duration: 0.4 }, 1.6)
      .to(armL.rotation, { z: -0.45, duration: 0.4 }, 1.6);
  }

  /** Tự xử lý chạm/click lên Kweitei: chạm nhanh = poke, nhấn giữ = ôm, rê chuột = cười và đổi con trỏ. Trả về hàm gỡ sự kiện. */
  function attach(cam, dom) {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null, holdTimer = 0, over = false, saved = '', raf = 0, pending = null;
    /** Tia từ vị trí con trỏ có trúng Kweitei không */
    const hits = (e) => {
      const r = dom.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, typeof cam === 'function' ? cam() : cam);
      return ray.intersectObject(root, true).some((h) => h.object.visible);
    };
    /** Bắt đầu chạm: nếu trúng thì chờ nhả tay (hoặc giữ 0.65s để ôm) */
    const onDown = (e) => {
      if (!hits(e)) return;
      down = { x: e.clientX, y: e.clientY, t: performance.now(), long: false };
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { if (down) { down.long = true; hug(); } }, 650);
    };
    /** Nhả tay: chạm ngắn, ít xê dịch thì poke */
    const onUp = (e) => {
      clearTimeout(holdTimer);
      if (down && !down.long && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && performance.now() - down.t < 600) poke();
      down = null;
    };
    /** Huỷ khi bị ngắt (vd cuộn trang) */
    const onCancel = () => { clearTimeout(holdTimer); down = null; };
    /** Rê chuột (không áp dụng cho cảm ứng): đổi con trỏ và cho Kweitei cười, chạy tối đa một lần mỗi khung hình */
    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      pending = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const h = hits(pending);
        if (h && !over) { over = true; saved = dom.style.cursor; dom.style.cursor = 'pointer'; hover(true); }
        else if (!h && over) { over = false; dom.style.cursor = saved; }
      });
    };
    dom.addEventListener('pointerdown', onDown);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    dom.addEventListener('pointermove', onMove);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
      dom.removeEventListener('pointermove', onMove);
      clearTimeout(holdTimer);
      cancelAnimationFrame(raf);
      if (over) dom.style.cursor = saved;
    };
  }

  drawFace();
  const api = { group: root, name: MASCOT_NAME, hop, wave, setMood, setDance, update, poke, hug, say, nextOutfit, hover, attach };
  if (camera && domElement) api.detach = attach(camera, domElement);
  return api;
}