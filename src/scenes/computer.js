import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './materials.js';
// import { createMascot } from './mascot.js';
import { createDesktop, W, H, S } from './xp/desktop.js';

const U = 0.58; // bước phím
const CAP = 0xefe6d6;
const HOT = new THREE.Color(0xffa13a);
const SW = 5.7, SH = 4.275; // màn hình 4:3
const cream = () => new THREE.MeshPhysicalMaterial({ color: CAP, roughness: 0.45, clearcoat: 0.3 });

/** Thêm khối bo góc vào group */
function box(group, [w, h, d], material, [x, y, z], radius = 0.05) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

/** Bố cục bàn phím thật: [z, lệch, [id, nhãn, độ rộng]]; id null là phím trang trí */
const letters = (s) => [...s].map((c) => [c, c.toUpperCase(), 1]);
const ROWS = [
  [0.62, 0, [...letters('1234567890'), ['backspace', '⌫', 1.6]]],
  [1.26, 0.5, letters('qwertyuiop')],
  [1.9, 0.75, [...letters('asdfghjkl'), ['enter', 'Enter', 1.85]]],
  [2.54, 0, [[null, '⇧', 1.25], ...letters('zxcvbnm'), [null, ',', 1], [null, '.', 1], [null, '⇧', 1.35]]],
  [3.18, 0, [[null, '⌃', 1.25], [null, '⌥', 1.25], [null, '⌘', 1.25], ['space', '', 5], [null, '⌘', 1.25], [null, '⌥', 1.25]]],
];

/** Phím nhựa kem, mỗi phím có vật liệu riêng để đổi màu khi bấm */
function makeKey(id, label, w, x, z, parent, keys) {
  const key = new THREE.Group();
  const width = w * U - 0.07;
  const material = new THREE.MeshPhysicalMaterial({ color: CAP, roughness: 0.5, clearcoat: 0.25, emissive: 0xff7a1a, emissiveIntensity: 0 });
  box(key, [width, 0.14, 0.52], material, [0, 0, 0]);
  const { texture } = canvasTexture(Math.round(width * 160), 84, (c) => {
    c.fillStyle = '#4a2a1c';
    c.font = `600 ${label.length > 1 ? 26 : 38}px 'Be Vietnam Pro'`;
    c.fillText(label, c.canvas.width / 2, 44);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.52), new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.4 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.075;
  key.add(face);
  if (id) key.traverse((o) => (o.userData.id = id));
  key.position.set(x, 0.2, z);
  parent.add(key);
  if (id) keys[id] = { key, material, x, z, base: material.color.clone() };
}

/** Máy tính all-in-one màn hình 4:3 viền mỏng: Windows XP thao tác được, bàn phím thật, linh vật ngồi trên */
export function createComputer() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = -0.22; // ngồi sát bục
  group.add(body);
  const monitor = new THREE.Group(); // màn hình + chân đế; phóng to được trên điện thoại
  body.add(monitor);
  const keys = {};
  const noRay = (o) => (o.raycast = () => {}); // không cản tia chạm

  // Hào quang rất nhẹ sau máy
  const halo = canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,190,150,0.8)');
    g.addColorStop(1, 'rgba(255,190,150,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }).texture;
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  aura.position.set(0, 3.6, -1.8);
  noRay(aura);
  monitor.add(aura);

  // Thân máy: vỏ kem 6.0×4.875, viền kính đen 5.8×4.375, màn hình 5.7×4.275
  box(monitor, [6.0, 4.875, 0.34], cream(), [0, 3.5875, -1.1], 0.16);
  box(monitor, [5.8, 4.375, 0.05], new THREE.MeshPhysicalMaterial({ color: 0x0b0b0e, roughness: 0.2, clearcoat: 1 }), [0, 3.7375, -0.925], 0.05);
  const logo = canvasTexture(64, 64, (c) => {
    c.fillStyle = '#d9a441';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      c.beginPath(); c.arc(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, 11, 0, 7); c.fill();
    }
  }).texture;
  const logoMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: logo, transparent: true, alphaTest: 0.4 }));
  logoMesh.position.set(0, 1.33, -0.928);
  monitor.add(logoMesh);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: 0x2a2a35 }));
  cam.position.set(0, 5.97, -0.928);
  monitor.add(cam);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd9cdb8, metalness: 0.6, roughness: 0.35 });
  box(monitor, [0.9, 1.2, 0.14], metal, [0, 0.55, -1.1], 0.04);
  box(monitor, [2.4, 0.08, 1.5], metal, [0, 0.04, -0.95], 0.04);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: 0xffa94d }));
  led.position.set(2.7, 1.33, -0.928);
  monitor.add(led);

  // Màn hình (canvas) + lớp phản chiếu kính
  const { ctx, texture } = canvasTexture(W * S, H * S);
  texture.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(0, 3.7375, -0.895);
  monitor.add(screen);
  const glare = canvasTexture(256, 192, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 192);
    g.addColorStop(0, 'rgba(255,255,255,0.0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.04)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 192);
  }).texture;
  const glareMesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: glare, transparent: true, depthWrite: false, toneMapped: false }));
  glareMesh.position.set(0, 3.7375, -0.89);
  noRay(glareMesh);
  monitor.add(glareMesh);

  // Đế bàn phím + phím
  box(body, [7.15, 0.16, 3.3], new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.5 }), [0, 0.03, 1.9], 0.06);
  const x0 = -(11.6 * U) / 2;
  ROWS.forEach(([z, offset, row]) => {
    let cursor = offset;
    row.forEach(([id, label, w]) => {
      makeKey(id, label, w, x0 + (cursor + w / 2) * U, z, body, keys);
      cursor += w;
    });
  });

  // Bong bóng chữ nổi lên khi bấm phím
  const pv = canvasTexture(128, 128);
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: pv.texture, transparent: true, depthTest: false, toneMapped: false }));
  bubble.scale.setScalar(0.001);
  bubble.renderOrder = 10;
  noRay(bubble);
  body.add(bubble);
  function showBubble(k, label) {
    const c = pv.ctx;
    c.clearRect(0, 0, 128, 128);
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = '#ffcf5a';
    c.beginPath(); c.roundRect(14, 10, 100, 100, 26); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = '#7a1713';
    c.font = `700 ${label.length > 1 ? 28 : 64}px 'Be Vietnam Pro'`;
    c.fillText(label, 64, 62, 80);
    pv.texture.needsUpdate = true;
    gsap.killTweensOf([bubble.scale, bubble.position]);
    bubble.position.set(k.x, 0.95, k.z - 0.15);
    gsap.timeline()
      .fromTo(bubble.scale, { x: 0.4, y: 0.4 }, { x: 0.85, y: 0.85, duration: 0.18, ease: 'back.out(3)' })
      .to(bubble.position, { y: 1.2, duration: 0.18 }, 0)
      .to(bubble.scale, { x: 0.001, y: 0.001, duration: 0.2, delay: 0.25, ease: 'power2.in' });
  }

  // Linh vật ngồi trên mép máy, chạm vào thì vẫy tay
    // Đã bỏ linh vật: đối tượng rỗng để các lệnh mascot.* còn lại không làm gì
  const noop = () => {};
  const mascot = {
    group: new THREE.Group(), // không add vào màn hình nên không hiển thị
    hop: noop, wave: noop, setMood: noop, setDance: noop, update: noop,
    poke: noop, hug: noop, say: noop, nextOutfit: noop, hover: noop,
    attach: () => noop,
  };

  // Màn hình hắt ánh sáng lên bàn phím và linh vật
  const glowLight = new THREE.PointLight(0xbcd4ff, 0, 8, 2);
  glowLight.position.set(0, 3.6, -0.3);
  monitor.add(glowLight);

  // Kích thước màn hình theo bố cục; trên màn dọc phóng to 18% cho rộng bằng bàn phím
  const metrics = { at: new THREE.Vector3(0, 3.7375 - 0.22, -0.895), w: SW, h: SH };
  function layout(narrow) {
    const s = narrow ? 1.18 : 1;
    monitor.scale.setScalar(s);
    monitor.position.set(0, 0, -1.1 * (1 - s));
    metrics.at.set(0, 3.7375 * s - 0.22, -1.1 + 0.205 * s);
    metrics.w = SW * s;
    metrics.h = SH * s;
  }

  // Trạng thái câu hỏi (màn hình đọc qua hooks.ask)
  let question = 'Bạn là ai?', placeholder = 'Tên của bạn', value = '', step = 0;
  let choices = null, picked = -1, chooser = null;
  const ui = { q: 1, prog: 1 / 3 };
  const hooks = {
    submit: null, focus: null,
    ask: () => ({ question, placeholder, value, step: Math.max(1, step), q: ui.q, prog: ui.prog, choices, picked }),
  };
  hooks.react = (k) => {
    if (k === 'wave') mascot.wave();
    else { mascot.hop(0.3); mascot.setMood('happy', 1.5); }
  };
    // Di chuột, chạm, cuộn hay gõ phím ở bất kỳ đâu đều tính là đang dùng máy
  const wake = () => desktop.poke();
  ['pointermove', 'pointerdown', 'wheel', 'keydown'].forEach((type) =>
    addEventListener(type, wake, { capture: true, passive: true }));
  const desktop = createDesktop({ hooks });

  /** Đổi câu hỏi trên màn hình */
  function setQuestion(q, hint = '') {
    question = q;
    placeholder = hint;
    value = '';
    step = Math.min(3, step + 1);
    gsap.fromTo(ui, { q: 0 }, { q: 1, duration: 0.8, ease: 'power3.out' });
    gsap.to(ui, { prog: step / 3, duration: 0.8, ease: 'power2.out' });
    if (step > 1) mascot.wave();
  }
  const setText = (v) => (value = v);

  /** Câu hỏi chọn ngay trên màn hình: trả về nhãn người dùng chọn */
  function choose(q, options) {
    setQuestion(q, '');
    choices = options;
    picked = -1;
    return new Promise((done) => (chooser = done));
  }
  hooks.pick = (i) => {
    if (!choices || picked >= 0) return;
    picked = i;
    desktop.audio.ding();
    mascot.hop(0.25);
    mascot.setMood('happy', 1.2);
    gsap.delayedCall(0.5, () => {
      const label = choices[i], done = chooser;
      choices = null;
      chooser = null;
      done(label);
    });
  };

  /** Phím lún sâu, đổi sang màu cam rồi tắt dần, bong bóng chữ nổi lên, linh vật nhảy */
  function press(id) {
    const k = keys[id];
    if (!k) return;
    desktop.audio.key();
    desktop.poke();
    mascot.hop(id === 'enter' ? 0.35 : 0.09);
    if (id === 'enter') { mascot.setMood('happy'); desktop.enter(); }
    gsap.fromTo(k.key.position, { y: 0.2 }, { y: 0.06, duration: 0.06, yoyo: true, repeat: 1, ease: 'power2.out', overwrite: true });
    gsap.fromTo(k.material, { emissiveIntensity: 1.8 }, { emissiveIntensity: 0, duration: 0.9, ease: 'power2.out', overwrite: true });
    gsap.fromTo(k.material.color, { r: HOT.r, g: HOT.g, b: HOT.b }, { r: k.base.r, g: k.base.g, b: k.base.b, duration: 0.9, ease: 'power2.out', overwrite: true });
    showBubble(k, id === 'space' ? 'Space' : id === 'backspace' ? '⌫' : id === 'enter' ? '↵' : id.toUpperCase());
  }

  // Kính lúp: sao chép ô nhập trên màn hình sang một canvas DOM
  let loupe = null, lctx = null;
  function setLoupe(el) {
    loupe = el;
    lctx = el ? el.getContext('2d') : null;
    if (el) { const r = desktop.fieldRect(); el.width = 720; el.height = Math.round((720 * r.h) / r.w); }
  }

    /** Điểm sát mép trên giữa ô nhập, tính theo toạ độ thế giới (để bong bóng chữ chỉ đúng vào đó) */
  function fieldAnchor(out) {
    const r = desktop.fieldRect();
    const u = (r.x + r.w / 2) / W, v = (r.y + 8) / H;
    screen.updateWorldMatrix(true, false);
    return screen.localToWorld(out.set((u - 0.5) * SW, (0.5 - v) * SH, 0));
  }

  let lastDraw = -1, lit = 0;
  /** Gọi mỗi khung hình */
  function update(t) {
    mascot.update(t);
    lit += (desktop.glow() - lit) * 0.08;
    glowLight.intensity = 3.5 * lit;
    led.material.color.set(lit > 0.9 ? 0xffffff : 0xffa94d);
    mascot.setDance(desktop.audio.state.playing && !desktop.audio.state.muted);
        if (t - lastDraw > 1 / 30 - 0.005) { // trừ sai số để nhịp vẽ đều 30 hình/giây
      lastDraw = t;
      desktop.draw(ctx, t);
      texture.needsUpdate = true;
      if (lctx) { const r = desktop.fieldRect(); lctx.drawImage(ctx.canvas, r.x * S, r.y * S, r.w * S, r.h * S, 0, 0, loupe.width, loupe.height); }
    }
  }

  layout(false);
  desktop.draw(ctx, 0);
  texture.needsUpdate = true;
  return {
    group, screen, hooks, mascot, metrics, audio: desktop.audio,
    setText, setQuestion, choose, press, update, layout, setLoupe, fieldAnchor,
        boot: () => desktop.boot(),
    // Thao tác trên màn hình: u, v chuẩn hoá 0..1 (v tính từ trên xuống)
    screenDown: (u, v) => desktop.down(u * W, v * H),
    screenMove: (u, v) => desktop.move(u * W, v * H),
    screenUp: () => desktop.up(),
    screenClick: (u, v, opts) => desktop.click(u * W, v * H, opts),
    screenHover: (u, v) => desktop.hover(u == null ? null : u * W, v * H),
  };
}