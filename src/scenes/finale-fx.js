import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './materials.js';

// Bỏ file vào public/audio/ (đổi đường dẫn tại đây)
const SIDES = [['Mặt A: nhạc', '/audio/music.mp3'], ['Mặt B: lời nhắn', '/audio/voice.mp3']];
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
const tex = (w, h, draw) => canvasTexture(w, h, draw).texture;

/** Cuộn băng vỏ trong: thấy lõi băng, dây băng chạy, con lăn, ốc kim loại */
let heroName = '';
export function makeCassette(name) {
  heroName = name;
  const group = new THREE.Group();
  const metal = phys({ color: 0xd9a85a, metalness: 1, roughness: 0.2 });
  const rr = (p, w, h, r) => p.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const outline = rr(new THREE.Shape(), 0.8, 0.5, 0.08);
  outline.holes.push(rr(new THREE.Path(), 0.68, 0.36, 0.06));
  const rim = new THREE.ExtrudeGeometry(outline, { depth: 0.22, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4 }).translate(0, 0, -0.11);
  add(group, rim, phys({ color: 0x9c2b22, metalness: 0.5, roughness: 0.22, clearcoat: 1 }));
  add(group, new THREE.BoxGeometry(1.4, 0.76, 0.03), phys({ color: 0x1c100c, metalness: 0.7, roughness: 0.3 }), 0, 0, -0.1);
  add(group, new THREE.BoxGeometry(1.4, 0.76, 0.02), phys({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.02, clearcoat: 1, depthWrite: false }), 0, 0, 0.12);
  const label = tex(568, 100, (c) => {
    c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, 568, 100);
    c.fillStyle = '#3a2418'; c.textAlign = 'center'; c.font = "italic 700 52px 'Be Vietnam Pro'"; c.fillText(name, 284, 68, 540);
  });
  add(group, new THREE.BoxGeometry(1.2, 0.21, 0.015), phys({ map: label }), 0, 0.26, 0.14);
  const ribbon = tex(64, 8, (c) => { c.fillStyle = '#4a2a18'; c.fillRect(0, 0, 64, 8); c.fillStyle = '#c08a58'; c.fillRect(0, 0, 12, 8); });
  ribbon.wrapS = THREE.RepeatWrapping; ribbon.repeat.x = 10;
  const path = new THREE.CatmullRomCurve3([[-0.56, -0.08], [-0.6, -0.31], [-0.3, -0.34], [0.3, -0.34], [0.6, -0.31], [0.56, -0.08]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const tape = add(group, new THREE.TubeGeometry(path, 80, 0.016, 8), new THREE.MeshBasicMaterial({ map: ribbon }));
  const brown = phys({ color: 0x4a2414, metalness: 0.4, roughness: 0.25, clearcoat: 1 });
  const reels = [-0.33, 0.33].map((x) => {
    const pack = add(group, new THREE.CylinderGeometry(0.25, 0.25, 0.11, 56).rotateX(Math.PI / 2), brown, x, -0.07, -0.01);
    const g = new THREE.Group(); g.position.set(x, -0.07, 0.08); group.add(g);
    add(g, new THREE.TorusGeometry(0.105, 0.025, 12, 40), metal);
    for (let k = 0; k < 3; k++) add(g, new THREE.BoxGeometry(0.21, 0.028, 0.05), metal).rotation.z = (k * Math.PI) / 3;
    add(g, new THREE.SphereGeometry(0.04, 20, 12), metal, 0, 0, 0.03);
    return { g, pack };
  });
  [[-0.73, 0.43], [0.73, 0.43], [-0.73, -0.43], [0.73, -0.43]].forEach(([x, y]) => add(group, new THREE.SphereGeometry(0.035, 16, 10), metal, x, y, 0.13));
  tape.onBeforeRender = () => { ribbon.offset.x = reels[0].g.rotation.z * 0.1; };
  return { group, reels };
}

/** Bọc audio cũ: có file mp3 thì phát file, không có thì giữ nguyên âm thanh cũ */
export function tapeAudio(base) {
  const tracks = SIDES.map(([, url]) => { const el = new Audio(); el.preload = 'auto'; el.src = url; return el; });
  let side = 0, ctx, gain, an, data, vol = 0.9;
  const el = () => tracks[side];
  const ok = () => el().readyState > 0 && !el().error;
  const api = Object.create(base);
  // gọi hàm gốc với đúng this
  ['stop', 'key', 'ding', 'whir', 'clunk', 'boot'].forEach((k) => (api[k] = (...a) => base[k](...a)));
  api.unlock = () => {
    base.unlock();
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      gain = ctx.createGain(); an = ctx.createAnalyser(); an.fftSize = 64; gain.gain.value = vol;
      tracks.forEach((t) => ctx.createMediaElementSource(t).connect(gain));
      gain.connect(an).connect(ctx.destination);
      data = new Uint8Array(an.frequencyBinCount);
    }
    ctx.resume();
  };
  api.resume = () => (ok() ? el().play().catch(() => {}) : base.resume());
  api.pause = () => { tracks.forEach((t) => t.pause()); base.pause(); };
  api.rewind = () => { if (ok()) el().currentTime = 0; base.rewind(); };
  api.bars = (n) => {
    if (!ok() || !an) return base.bars(n);
    an.getByteFrequencyData(data);
    return Array.from({ length: n }, (_, i) => data[i * 2] / 255);
  };
  api.advance = (pos, dt, fallback) => (ok() && el().duration ? (el().ended ? 1 : el().currentTime / el().duration) : pos + dt / fallback);
  api.seek = (p) => { if (ok() && el().duration) el().currentTime = p * el().duration * 0.999; };
  api.flip = () => { side = 1 - side; return SIDES[side][0]; };
  api.volume = (v) => { vol = v; if (gain) gain.gain.value = v; };
  return api;
}

/** Lớp điện ảnh + tương tác kiểu game */
export function cinema({ scene, camera, canvas, audio }) {
  const css = document.createElement('style');
  css.textContent = `
  .fx-film{position:fixed;inset:0;pointer-events:none;z-index:15;background:radial-gradient(ellipse at center,#0000 52%,#000c)}
  .fx-film::before,.fx-film::after{content:'';position:absolute;left:0;right:0;height:5.5vh;background:#000}.fx-film::before{top:0}.fx-film::after{bottom:0}
  .fx-grain{position:fixed;inset:-50%;pointer-events:none;z-index:16;opacity:.11;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.8'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E");animation:fxg .5s steps(4) infinite}
  @keyframes fxg{25%{translate:3% -2%}50%{translate:-2% 3%}75%{translate:2% 2%}}
  @media(prefers-reduced-motion:reduce){.fx-grain{animation:none}}
  .fx-burn{position:fixed;inset:0;z-index:42;pointer-events:none;opacity:0;mix-blend-mode:screen;background:linear-gradient(100deg,#0000 20%,#ff5a1f 40%,#ffe9a8 50%,#ff2f55 62%,#0000 80%)}
  @property --r{syntax:'<percentage>';inherits:false;initial-value:110%}
  .fx-iris{position:fixed;inset:0;z-index:39;pointer-events:none;background:radial-gradient(circle,#0000 var(--r),#000 calc(var(--r) + 1%))}
  .fx-title{position:fixed;top:14vh;width:100%;text-align:center;z-index:41;pointer-events:none;opacity:0;color:#f6dca6;font:italic 600 26px 'Be Vietnam Pro',serif;text-shadow:0 0 24px #e8b04a}
  .fx-env{position:fixed;inset:0;z-index:30;display:grid;place-content:center;justify-items:center;gap:56px;background:#0b0508e6;color:#f6dca6;font:600 14px 'Be Vietnam Pro',sans-serif}
  .env{position:relative;width:min(84vw,420px);aspect-ratio:1.55;perspective:1000px;background:#8d1f1c;box-shadow:0 30px 80px #000}
  .env>div{position:absolute;inset:0}.env .paper{inset:8% 6%;z-index:1;background:repeating-linear-gradient(#fff8e8 0 21px,#d8c39c 22px)}
  .env .pocket{z-index:2;background:linear-gradient(#b32d26,#8d1f1c);clip-path:polygon(0 0,50% 55%,100% 0,100% 100%,0 100%)}
  .env .flap{z-index:3;transform-origin:top;background:linear-gradient(#d4453a,#a82a24);clip-path:polygon(0 0,100% 0,50% 60%)}
  .seal{position:absolute;left:calc(50% - 38px);top:calc(58% - 38px);z-index:4;width:76px;height:76px;border-radius:50%;border:5px solid #0000;touch-action:none;user-select:none;cursor:pointer;font-size:30px;color:#ffe3a1;background:radial-gradient(#b8862f,#7a4f14) padding-box,conic-gradient(#fff3c4 var(--p,0deg),#5a3a10 0) border-box}
  .env i{position:absolute;left:50%;top:58%;z-index:5;width:9px;height:6px;background:#e8b04a}
  .fx-look{position:fixed;inset:0;z-index:28;touch-action:none;cursor:grab;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:8vh;color:#f6dca6;font:600 13px 'Be Vietnam Pro',sans-serif;text-align:center}
  .fx-look div{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
  #letter{opacity:0!important}#letter,#letter *{pointer-events:none!important}
  .fx-btn{font:600 14px 'Be Vietnam Pro',sans-serif;color:#fff1d6;background:#3a1512cc;border:1px solid #e8b04a;border-radius:6px;padding:11px 20px;cursor:pointer}
  .fx-gate{position:fixed;left:50%;bottom:16vh;translate:-50% 0;z-index:41;box-shadow:0 0 28px #e8b04a88}
  .fx-hud{position:fixed;left:14px;top:calc(6.5vh + env(safe-area-inset-top));z-index:23;display:flex;gap:10px;align-items:center;flex-wrap:wrap;color:#fff1d6;font:13px 'Be Vietnam Pro',sans-serif}`;
  const el = (tag, cls, text = '') => { const e = Object.assign(document.createElement(tag), { className: cls, textContent: text }); document.body.append(e); return e; };
  document.head.append(css); el('div', 'fx-film'); el('div', 'fx-grain');
  canvas.style.touchAction = 'none';

  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  let stage, hero, drag = null;
  const ray = new THREE.Raycaster();
  const cast = (e, objs) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
    return ray.intersectObjects(objs, true)[0];
  };
  const reading = () => { const L = document.querySelector('#letter'); return L && !L.hidden; };
  canvas.addEventListener('pointerdown', (e) => {
    if (reading()) return;
    const onTape = stage && cast(e, [hero.group]);
    const k = stage && cast(e, knobs);
    const sp = stage && cast(e, speakers);
    if (sp) { const g = sp.object.parent; gsap.fromTo(g.scale, { x: 1.14, y: 1.14 }, { x: 1, y: 1, duration: 0.6, ease: 'elastic.out(1,.3)' }); audio.clunk(); }
    drag = { knob: !!k, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, tape: !!onTape };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (reading()) return;
    if (drag?.knob) {
      level = THREE.MathUtils.clamp(level + (e.clientX - drag.x - e.clientY + drag.y) / 200, 0, 1);
      audio.volume(level);
      knobs.forEach((k) => (k.rotation.z = (0.5 - level) * 4.5));
    } else if (drag?.tape && !stage.S.rewinding) {
      stage.S.pos = THREE.MathUtils.clamp(stage.S.pos + (e.clientX - drag.x) / 500, 0, 0.999);
      audio.seek(stage.S.pos);
      hero.reels.forEach((r) => (r.g.rotation.z -= (e.clientX - drag.x) / 40));
    } else if (drag) {
      aim.x = THREE.MathUtils.clamp(aim.x - (e.clientX - drag.x) / 120, -2.5, 2.5);
      aim.y = THREE.MathUtils.clamp(aim.y + (e.clientY - drag.y) / 160, -1, 1.8);
    }
    if (drag) { drag.x = e.clientX; drag.y = e.clientY; }
    else if (stage && cast(e, [hero.group])) canvas.style.cursor = 'grab';
  });
  window.addEventListener('pointerup', () => (drag = null));

  const brass = phys({ color: 0xd9a85a, metalness: 1, roughness: 0.24 });
  const walnut = phys({ color: 0x4a2414, roughness: 0.3, clearcoat: 1 });
  const glass = phys({ color: 0x223a55, metalness: 0.6, roughness: 0.03, clearcoat: 1, iridescence: 1 });
  const bar = (p, w, h, d, m, x, y, z) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) / 3), m, x, y, z);
  const screw = (p, x, y, z) => add(p, new THREE.SphereGeometry(0.045, 12, 8), brass, x, y, z);
  let level = 0.9;
  const knobs = [], speakers = [], mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: 0xffd27a }));

  // Máy chiếu và tường băng: đổi chất liệu, thêm chi tiết
  const bodies = [];
  scene.traverse((o) => {
    if (o.isInstancedMesh) { o.material.roughness = 0.22; o.material.metalness = 0.4; }
    const hex = o.material?.color?.getHex();
    if (hex === 0x7c8f78) bodies.push(o);
    if (hex === 0xcfcfd2) { o.material.color.setHex(0xd9a85a); o.material.roughness = 0.2; }
  });
  bodies.forEach((o) => {
    Object.assign(o.material, { metalness: 0.75, roughness: 0.22, clearcoat: 1 });
    o.material.color.setHex(0x17382f);
    const p = o.parent;
    [0.4, 1.4].forEach((y) => bar(p, 2.66, 0.07, 1.76, brass, 0, y, 0));
    for (let i = 0; i < 7; i++) bar(p, 0.07, 0.6, 0.04, walnut, -0.6 + i * 0.2, 0.9, 0.86);
    [-1.1, 1.1].forEach((x) => [0.58, 1.22].forEach((y) => screw(p, x, y, 0.86)));
    add(p, new THREE.SphereGeometry(0.36, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.95, -1.56).rotation.x = -Math.PI / 2;
  });

  let leds = [];
  function dress() {
    const deck = stage.group.children.find((c) => c.children.some((m) => m.material?.color?.getHex() === 0xf0d9b5));
    if (!deck) return;
    const chrome = phys({ color: 0xd5d8de, metalness: 1, roughness: 0.18 });
    const black = phys({ color: 0x141519, metalness: 0.4, roughness: 0.35, clearcoat: 0.6 });
    const print = (w, h, pw, ph, draw, x, y, z = 0.778) => add(deck, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(pw, ph, draw), transparent: true, toneMapped: false }), x, y, z);
    const grille = tex(256, 256, (c) => {
      c.fillStyle = '#0b0c0e'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#6d7078';
      for (let y = 6; y < 256; y += 9) for (let x = 6 + (y % 18 ? 4 : 0); x < 256; x += 9) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
    });
    const keys = [];
    deck.children.forEach((o) => {
      const m = o.material, gp = o.geometry?.parameters;
      if (o.userData.btn) keys.push(o);
      else if (gp?.width === 4.6) o.visible = false;
      else if (gp?.radius === 0.95) { m.map = grille; m.metalness = 0.6; m.needsUpdate = true; }
      else if (m?.color?.getHex() === 0xf0d9b5) { m.color.setHex(0x9ea3ac); m.metalness = 0.9; m.roughness = 0.34; }
      else if (m?.color?.getHex() === 0xe0775a) m.color.setHex(0x17181c);
    });
    // hàng phím piano nhỏ, sát nhau
    const names = { rewind: 'REW', play: 'PLAY', pause: 'PAUSE', stop: 'STOP' };
    bar(deck, 2.16, 0.36, 0.1, black, 0, 0.55, 0.76);
    keys.forEach((k, i) => {
      const x = -0.78 + i * 0.52;
      k.position.set(x, 0.55, 0.86); k.scale.set(0.57, 0.5, 1);
      if (k.userData.btn !== 'stop') k.children[0].material.color.setHex(k.userData.btn === 'play' ? 0xc8453a : 0xc4c8cf);
      print(0.46, 0.09, 184, 36, (c) => { c.fillStyle = '#17181c'; c.textAlign = 'center'; c.font = '700 26px Arial'; c.fillText(names[k.userData.btn], 92, 27); }, x, 0.28);
    });
    [-1.85, 1.85].forEach((x) => {
      const g = new THREE.Group(); g.position.set(x, 1.15, 0.77); deck.add(g); speakers.push(g);
      add(g, new THREE.TorusGeometry(0.97, 0.06, 16, 80), chrome);
      add(g, new THREE.TorusGeometry(0.72, 0.012, 8, 80), chrome);
      add(g, new THREE.SphereGeometry(0.2, 32, 16), black).scale.z = 0.3;
      [0.73, -0.73].forEach((dx) => [0.82, -0.82].forEach((dy) => screw(deck, x + dx, 1.15 + dy * 0.98, 0.76)));
    });
    [[2.34, 0.06, 0, 1.91], [2.34, 0.06, 0, 0.8], [0.06, 1.15, -1.17, 1.355], [0.06, 1.15, 1.17, 1.355]].forEach(([w, h, x, y]) => bar(deck, w, h, 0.08, chrome, x, y, 0.8));
    print(1.3, 0.11, 520, 44, (c) => { c.fillStyle = '#e8eaee'; c.textAlign = 'center'; c.font = 'italic 700 28px Arial'; c.fillText('STEREO CASSETTE · AUTO REVERSE', 260, 32, 510); }, 0, 1.97);
    print(1.35, 0.24, 540, 96, (c) => {
      c.fillStyle = '#10241c'; c.fillRect(0, 0, 540, 96); c.fillStyle = '#bfe8c8'; c.font = '700 22px Arial';
      c.fillText('FM', 12, 34); c.fillText('AM', 12, 76);
      [88, 92, 96, 100, 104, 108].forEach((n, i) => c.fillText(n, 70 + i * 78, 34));
      for (let x = 70; x < 520; x += 13) c.fillRect(x, 46, 2, 12);
      c.fillStyle = '#ff5340'; c.fillRect(330, 6, 4, 84);
    }, -1.95, 2.3);
    for (let i = 0; i < 24; i++) leds.push(add(deck, new THREE.BoxGeometry(0.07, 0.06, 0.03), new THREE.MeshBasicMaterial({ toneMapped: false }), 1.55 + (i % 12) * 0.075, i < 12 ? 2.35 : 2.25, 0.77));
    [-1.0, 1.0].forEach((x) => {
      const k = new THREE.Group(); k.position.set(x, 2.25, 0.82); deck.add(k); knobs.push(k);
      add(k, new THREE.CylinderGeometry(0.11, 0.12, 0.14, 48), chrome).rotation.x = Math.PI / 2;
      add(k, new THREE.BoxGeometry(0.018, 0.08, 0.02), black, 0, 0.05, 0.08);
    });
  }

  let visible = false;
  function letterWatch() {
    const L = document.querySelector('#letter'), now = !!L && !L.hidden;
    if (now === visible) return;
    visible = now;
    now ? inspect(L) : endInspect();
  }

  let view = null;

  // ---- Phong bì 3D: xoay tìm nắp, tự mở, tự rút thư ----
  const flat = (o) => new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, ...o });
  const paint = (w, h, bg, draw) => tex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(70,30,10,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    c.strokeStyle = '#d9a85a'; c.lineWidth = 10; c.strokeRect(24, 24, w - 48, h - 48);
    c.textAlign = 'center'; draw?.(c);
  });
  const fibers = (c, w, h) => {
    for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < 0.5 ? `rgba(110,75,35,${Math.random() * 0.09})` : `rgba(255,250,235,${Math.random() * 0.15})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 1); }
    const g = c.createRadialGradient(w * 0.4, h * 0.35, w * 0.1, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, '#0000'); g.addColorStop(1, 'rgba(80,45,15,0.3)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  };
  const paper = (w, h, base, draw) => tex(w, h, (c) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.textAlign = 'left'; draw?.(c); fibers(c, w, h); });
  function paginate(text) {
    const font = "italic 500 44px 'Be Vietnam Pro'", c = document.createElement('canvas').getContext('2d'); c.font = font;
    const lines = [];
    for (const para of text.split('\n').filter(Boolean)) {
      let line = '';
      for (const w of para.split(' ')) {
        if (line && c.measureText(line + ' ' + w).width > 820) { lines.push(line); line = w; } else line += (line ? ' ' : '') + w;
      }
      lines.push(line, '');
    }
    const n = Math.max(1, Math.ceil(lines.length / 15));
    return Array.from({ length: n }, (_, p) => paper(1024, 1352, '#f4ead2', (g) => {
      g.strokeStyle = '#8a6a4a33'; g.lineWidth = 2;
      for (let y = 180; y < 1250; y += 72) { g.beginPath(); g.moveTo(90, y + 14); g.lineTo(934, y + 14); g.stroke(); }
      g.fillStyle = '#2b2118'; g.font = font;
      lines.slice(p * 15, p * 15 + 15).forEach((l, i) => g.fillText(l, 100, 180 + i * 72));
      [451, 901].forEach((y) => { const f = g.createLinearGradient(0, y - 22, 0, y + 22); f.addColorStop(0, '#0000'); f.addColorStop(0.48, '#5a3a1a30'); f.addColorStop(0.52, '#fff8'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(0, y - 22, 1024, 44); });
      if (n > 1) { g.fillStyle = '#7a5a3a'; g.fillText(`${p + 1}/${n}`, 880, 1300); }
    }));
  }
  function endInspect() {
    if (!view) return;
    gsap.killTweensOf(view.tweens);
    stage.group.remove(view.root); view.ui.remove(); view = null;
    stage.envelope.visible = true;
    const dim = document.querySelector('.cine-dim'); if (dim) dim.style.visibility = '';
  }
  function inspect(L) {
    const text = [...L.children].filter((c) => c.tagName !== 'BUTTON').map((c) => c.innerText.trim()).filter(Boolean).join('\n');
    const dim = document.querySelector('.cine-dim'); if (dim) dim.style.visibility = 'hidden';
    const W = 1.7, H = 1.15, root = new THREE.Group(), env = new THREE.Group(), letter = new THREE.Group();
    stage.group.add(root); root.add(env); env.add(letter);
    const shade = add(root, new THREE.PlaneGeometry(30, 30), flat({ color: 0x0c0705, transparent: true, opacity: 0 }), 0, 0, -1.6);
    const kraft = paper(850, 575, '#cfa978');
    const front = paper(850, 575, '#cfa978', (c) => {
      c.fillStyle = '#f4ead2'; c.fillRect(660, 50, 140, 170); c.fillStyle = '#9b2a20'; c.fillRect(672, 62, 116, 146);
      c.fillStyle = '#f2d58a'; c.font = '700 80px serif'; c.fillText('春', 690, 165);
      c.fillStyle = '#cfa978'; for (let y = 56; y < 225; y += 20) [660, 800].forEach((x) => { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); });
      c.strokeStyle = '#3a2a2288'; c.lineWidth = 4; [52, 68].forEach((r) => { c.beginPath(); c.arc(640, 180, r, 0, 7); c.stroke(); });
      c.fillStyle = '#2b2118'; c.font = "italic 600 46px 'Be Vietnam Pro'"; c.fillText(`Gửi ${heroName}`, 180, 360, 600);
      c.font = "italic 400 28px 'Be Vietnam Pro'"; c.fillText('Xuân Đinh Mùi 2027', 180, 420);
    });
    const poly = (pts, mat, z) => {
      const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
      return add(env, geo, mat, 0, 0, z);
    };
    const a = W / 2, b = H / 2;
    add(env, new THREE.PlaneGeometry(W, H), flat({ map: front, side: THREE.FrontSide }), 0, 0, 0.012);
    [[-a, 0, 0.004, H], [a, 0, 0.004, H], [0, -b, W, 0.004]].forEach(([x, y, w, h]) => add(env, new THREE.BoxGeometry(w, h, 0.025), flat({ color: 0xa98457 }), x, y, 0));
    add(env, new THREE.PlaneGeometry(W, H), flat({ map: kraft, color: 0x9a8670, side: THREE.BackSide }), 0, 0, 0.012);
    const back = (pts, color, z) => poly(pts, flat({ map: kraft, color }), z);
    back([[-a, b], [0, -0.06], [-a, -b]], 0xe6d8c4, -0.012);
    back([[a, b], [a, -b], [0, -0.06]], 0xd8c8b0, -0.012);
    back([[-a, -b], [0, 0.02], [a, -b]], 0xf4ece0, -0.0135);
    const flap = new THREE.Group(); flap.position.set(0, b, -0.018); env.add(flap);
    // nắp là lưới nhiều đốt: mép nắp đi sau gốc nên cong như giấy thật
    const shade3 = (geo) => {
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const n = geo.attributes.normal, c = geo.attributes.color;
      for (let i = 0; i < n.count; i++) { const v = 0.72 + 0.28 * Math.min(1, Math.abs(n.getY(i) * 0.45 + n.getZ(i) * 0.89)); c.setXYZ(i, v, v, v); }
      c.needsUpdate = true;
    };
    const coloured = (geo) => geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    const lidGeo = coloured(new THREE.PlaneGeometry(1, 1, 16, 40));
    const lid = add(flap, lidGeo, flat({ map: kraft, color: 0xfff4e6, vertexColors: true }));
    const bendFlap = (o, seal) => {
      const p = lidGeo.attributes.position, L = 0.68;
      let y = 0, z = 0;
      for (let r = 0; r <= 40; r++) {
        const v = r / 40, th = Math.PI * THREE.MathUtils.smoothstep(o * 1.5 - 0.5 * v, 0, 1);
        if (r) { y -= Math.cos(th) * (L / 40); z -= Math.sin(th) * (L / 40); }
        const half = THREE.MathUtils.lerp(a, 0.07, v ** 1.15);
        for (let i = 0; i <= 16; i++) p.setXYZ(r * 17 + i, (i / 8 - 1) * half, y, z);
        if (r === 35) { seal.position.set(0, y, z - 0.002); seal.rotation.x = th; }
      }
      p.needsUpdate = true; shade3(lidGeo);
    };
    const blob = new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2, r = 0.13 + Math.sin(t * 5) * 0.008 + Math.random() * 0.007; return new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r); }));
    const wax = phys({ color: 0x8c140f, roughness: 0.38, clearcoat: 0.3, emissive: 0x240202 });
    const seal = new THREE.Group(); seal.position.set(0, -0.6, -0.002); flap.add(seal);
    add(seal, new THREE.ExtrudeGeometry(blob, { depth: 0.012, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 5 }), wax).rotation.y = Math.PI;
    add(seal, new THREE.TorusGeometry(0.082, 0.009, 10, 48), wax, 0, 0, -0.032);
    add(seal, new THREE.PlaneGeometry(0.12, 0.12), flat({ transparent: true, map: tex(128, 128, (c) => { c.fillStyle = '#e8b9a0'; c.textAlign = 'center'; c.font = '700 96px serif'; c.fillText('福', 64, 98); }) }), 0, 0, -0.036).rotation.y = Math.PI;

    bendFlap(0, seal);

    // tờ thư gấp ba, mềm: một lưới chia nhỏ, uốn theo nếp gấp
    const geo = new THREE.PlaneGeometry(1.5, 1.98, 24, 120), base = geo.attributes.position.array.slice();
    const pages = paginate(text), face = flat({ map: pages[0], side: THREE.FrontSide });
    add(letter, geo, face); add(letter, geo, flat({ map: paper(1024, 1352, '#ece0c4'), side: THREE.BackSide }));
    letter.rotation.y = Math.PI; letter.position.z = 0.006;
    const st = { fold: 1, fold2: 1, fly: 0 };
    coloured(geo); face.vertexColors = true;
    const bend = (t) => {
      const p = geo.attributes.position;
      for (let half = 0; half < 2; half++) {
        const sign = half ? -1 : 1, f = half ? st.fold2 : st.fold, width = half ? 0.007 : 0.003;
        let y = 0, z = 0, last = 0;
        for (let k = 0; k <= 60; k++) {
          const d = (k / 60) * 0.99, ang = Math.max(f, 0.035) * Math.PI * 0.995 * THREE.MathUtils.smoothstep(d, 0.33 - width - f * 0.001, 0.33 + width);
          y += Math.cos(ang) * (d - last); z += Math.sin(ang) * (d - last); last = d;
          const row = half ? 60 + k : 60 - k, open = 1 - f, billow = Math.sin(f * Math.PI) * 0.09 * Math.max(0, d - 0.33);
          for (let i = 0; i < 25; i++) {
            const n = row * 25 + i, x = base[n * 3];
            p.setXYZ(n, x, sign * y, z + billow + open * (0.05 * (x / 0.75) ** 2 + Math.sin(d * 5 + t * 1.3) * 0.015 * d + Math.sin(x * 3 + t) * 0.008));
          }
        }
      }
      p.needsUpdate = true; shade3(geo);
    };

    const ui = el('div', 'fx-look'), info = document.createElement('p'), row = document.createElement('div');
    const btn = (label, onclick) => row.append(Object.assign(document.createElement('button'), { className: 'fx-btn', textContent: label, onclick }));
    const again = [...L.querySelectorAll('button')].find((x) => x.textContent.includes('Viết lại'));
    if (again) btn('Viết lại từ đầu', () => again.click());
    btn('Đặt thư xuống', () => [...L.querySelectorAll('button')].pop()?.click());
    ui.append(info, row);
    const say = (m) => (info.textContent = m);
    let mode = 'fly', act = null, ry = 0, rx = 0, open = 0, pull = 0, o = 0, q = 0, page = 0, prev, moved = 0;
    const facingBack = () => Math.cos(env.rotation.y) < -0.8;
    ui.onpointerdown = (e) => {
      if (e.target !== ui || mode === 'fly' || mode === 'out') return;
      ui.setPointerCapture(e.pointerId); prev = e; moved = 0; act = 'turn';
      if (mode === 'flap' && facingBack() && cast(e, [flap])) act = 'flap';
      if (mode === 'pull' && facingBack() && cast(e, [env])) act = 'pull';
    };
    ui.onpointermove = (e) => {
      if (!act) return;
      const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY; prev = e; moved += Math.abs(dx) + Math.abs(dy);
      if (act === 'flap') open = THREE.MathUtils.clamp(open - dy / 200, 0, 1);
      else if (act === 'pull') pull = THREE.MathUtils.clamp(pull - dy / 280, 0, 1);
      else { ry += dx / 110; rx = THREE.MathUtils.clamp(rx + dy / 200, -0.7, 0.7); }
    };
    ui.onpointerup = ui.onpointercancel = () => {
      if (act === 'flap') { open = open > 0.45 ? 1 : 0; if (open) { mode = 'pull'; audio.clunk(); say('Vuốt lên để rút lá thư ra'); } }
      if (act === 'turn' && mode !== 'read' && facingBack()) { ry = Math.round((ry - Math.PI) / (Math.PI * 2)) * Math.PI * 2 + Math.PI; rx = 0; }
      if (mode === 'read' && moved < 8 && pages.length > 1) { page = (page + 1) % pages.length; face.map = pages[page]; audio.key(); }
      act = null;
    };
    const slide = () => {
      mode = 'out'; act = null; audio.ding(); say('');
      root.attach(letter);
      gsap.timeline({ onComplete: () => { mode = 'read'; ry = letter.rotation.y; rx = 0; say(pages.length > 1 ? 'Chạm để lật trang · kéo để xoay' : 'Kéo để xoay lá thư'); } })
        .to(env.position, { y: -3.6, duration: 1.3, ease: 'power2.in' }, 0)
        .to(letter.position, { x: 0, y: 0, z: 0.25, duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(letter.rotation, { x: 0, y: Math.round(letter.rotation.y / (Math.PI * 2)) * Math.PI * 2, z: 0, duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(st, { fold: 0, duration: 1.7, ease: 'power1.inOut' }, 0.9)
        .to(st, { fold2: 0, duration: 1.7, ease: 'power1.inOut' }, 1.5);
    };
    root.updateWorldMatrix(true, false);
    stage.envelope.visible = false;
    view = { root, ui, tweens: [st, env.position, letter.position, letter.rotation], update() {
      const dir = camera.getWorldDirection(new THREE.Vector3());
      root.position.copy(camera.position).addScaledVector(dir, 3.4).sub(stage.group.position);
      root.quaternion.copy(camera.quaternion);
      root.scale.setScalar(Math.min(0.9, camera.aspect * 1.25) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 0.364);
      const t = performance.now() / 1000;
      shade.material.opacity += (0.9 - shade.material.opacity) * 0.06;
      if (mode === 'fly') {
        if (!st.from) { root.updateWorldMatrix(true, false); st.from = root.worldToLocal(stage.envelope.getWorldPosition(new THREE.Vector3())); }
        st.fly = Math.min(1, st.fly + 0.011);
        const k = st.fly * st.fly * (3 - 2 * st.fly);
        env.position.copy(st.from).multiplyScalar(1 - k).y += Math.sin(k * Math.PI) * 0.35;
        env.rotation.set((-Math.PI / 2) * (1 - k), 0, -0.2 * (1 - k));
        if (st.fly === 1) { mode = 'find'; say('Kéo để xoay phong bì, tìm chỗ mở'); }
      } else if (mode !== 'read' && mode !== 'out') {
        env.rotation.y += (ry - env.rotation.y) * 0.1; env.rotation.x += (rx - env.rotation.x) * 0.1;
        env.position.y += (Math.sin(t * 1.4) * 0.025 - pull * 0.35 - env.position.y) * 0.1;
        if (mode === 'find' && facingBack()) { mode = 'flap'; say('Chạm vào nắp niêm sáp và vuốt lên'); }
        o += (open - o) * 0.09; q += (pull - q) * 0.12;
        bendFlap(o, seal);
        flap.position.z = THREE.MathUtils.lerp(-0.018, 0.015, THREE.MathUtils.smoothstep(o, 0.75, 1));
        letter.position.y = q * 1.05;
        if (mode === 'pull' && q > 0.93) slide();
      } else if (mode === 'read') { letter.rotation.y += (ry - letter.rotation.y) * 0.1; letter.rotation.x += (rx - letter.rotation.x) * 0.1; }
      bend(t);
    } };
  }

  // ---- Đi tìm băng: hộc tủ lật băng rẹt rẹt ----
  function vortex() {
    let inst;
    scene.traverse((x) => { if (x.isInstancedMesh) inst = x; });
    if (!inst) return () => {};
    inst.visible = false;
    const g = new THREE.Group(); inst.parent.add(g);
    const N = 130, T = 96, d = new THREE.Object3D(), col = new THREE.Color();
    const tapes = new THREE.InstancedMesh(new RoundedBoxGeometry(1.6, 1, 0.15, 3, 0.04), phys({ roughness: 0.35, metalness: 0.3, clearcoat: 0.6 }), N);
    const labels = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.42, 0.5), flat({ map: paper(568, 200, '#f3e6c8', (c) => { c.fillStyle = '#a8322b'; c.fillRect(0, 0, 568, 34); c.fillStyle = '#6b4a3a'; for (let y = 90; y < 180; y += 40) c.fillRect(40, y, 488, 3); }) }), N);
    [tapes, labels].forEach((m) => { m.frustumCulled = false; g.add(m); });
    for (let i = 0; i < N; i++) tapes.setColorAt(i, col.setHSL(0.02 + Math.random() * 0.1, 0.45, 0.18 + Math.random() * 0.3));
    const target = makeCassette(heroName).group; g.add(target);
    [-1.02, 1.02].forEach((x) => bar(g, 0.14, 0.75, 7, walnut, x, -1.35, -2));
    bar(g, 2.2, 0.12, 7, walnut, 0, -1.72, -2); bar(g, 2.3, 0.62, 0.16, walnut, 0, -1.48, 1.55); bar(g, 0.7, 0.09, 0.1, brass, 0, -1.45, 1.68);
    for (let x = -5; x <= 5; x++) for (let y = -4; y <= 4; y++) { bar(g, 2.3, 1.05, 0.3, walnut, x * 2.4, y * 1.15, -9); bar(g, 0.55, 0.08, 0.1, brass, x * 2.4, y * 1.15 - 0.15, -8.8); }
    const lamp = new THREE.PointLight(0xffd29a, 30, 14, 1.6); lamp.position.set(1, 2, 2.5); g.add(lamp);
    let t = 0, seen = 0, tick = 0;
    return (dt) => {
      if (!g.parent.visible) return;
      t += dt;
      const k = THREE.MathUtils.clamp((t - 0.4) / 4.6, 0, 1), pos = T * (1 - (1 - k) ** 3), rise = THREE.MathUtils.smoothstep(t, 4.9, 5.75);
      if (Math.floor(pos) !== seen && t - tick > 0.055) { seen = Math.floor(pos); tick = t; audio.key(); }
      const place = (i) => {
        const n = i - pos, flip = THREE.MathUtils.smoothstep(-n, 0, 1.4), up = Math.max(0, 1 - Math.abs(n));
        d.position.set(0, -1.55 + up * 0.55 + Math.max(0, Math.min(n, 12)) * 0.03, n > 0 ? -n * 0.24 : Math.min(-n * 0.16, 1.2));
        d.rotation.set(flip * 1.2, 0, 0); d.scale.setScalar(n < -8 ? 0 : 1); d.translateY(0.5);
        if (i === T) d.position.lerp(new THREE.Vector3(), rise);
      };
      for (let i = 0; i < N; i++) {
        place(i); if (i === T) d.scale.setScalar(0);
        d.updateMatrix(); tapes.setMatrixAt(i, d.matrix);
        d.translateY(0.2); d.translateZ(0.078); d.updateMatrix(); labels.setMatrixAt(i, d.matrix);
      }
      place(T); target.position.copy(d.position); target.rotation.copy(d.rotation); target.visible = t < 5.8;
      tapes.instanceMatrix.needsUpdate = labels.instanceMatrix.needsUpdate = true;
    };
  }

  let fly;

  return {
    look,
    /** Không dừng phim nữa: hàm này chỉ cài chuyển cảnh điện ảnh vào timeline */
    gates(tl) {
      const burn = el('div', 'fx-burn'), iris = el('div', 'fx-iris'), title = el('div', 'fx-title');
      const fov = camera.fov;
      const zoom = (v, d, at, ease = 'power2.inOut') => tl.to(camera, { fov: v, duration: d, ease, onUpdate: () => camera.updateProjectionMatrix() }, at);
      const chapter = (text, at) => tl.call(() => { title.textContent = text; gsap.timeline().fromTo(title, { opacity: 0, letterSpacing: '.6em' }, { opacity: 1, letterSpacing: '.18em', duration: 0.9 }).to(title, { opacity: 0, duration: 0.6 }, '+=1'); }, null, at);
      const flare = (at) => tl.fromTo(burn, { xPercent: -100, opacity: 1 }, { xPercent: 100, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, at).set(burn, { opacity: 0 }, at + 1.3);
      const blur = (px, d, at) => tl.to(canvas, { filter: `blur(${px}px)`, duration: d, ease: 'power2.in' }, at);
      chapter('I · Ký ức', 0.4); chapter('II · Buổi chiếu', 9.5); chapter('III · Dành cho bạn', 18.6);
      flare(8.1); flare(17);
      tl.fromTo(iris, { '--r': '110%' }, { '--r': '0%', duration: 0.7, ease: 'power3.in', immediateRender: false }, 8.4)
        .to(iris, { '--r': '110%', duration: 1, ease: 'power3.out' }, 9.2);
      zoom(fov - 9, 1.6, 5.85); zoom(fov, 1, 8.6);
      zoom(fov + 22, 1.9, 16, 'power3.in'); zoom(fov, 2.4, 18, 'power3.out');
      blur(9, 1.2, 16.6); blur(0, 1, 18);
      return () => {};
    },
    stage(s, h) {
      stage = s; hero = h;
      const act = s.act; // đánh dấu đã xem để thư không tự mở trên bàn
      s.act = (n) => { if (n === 'letter') s.S.seen = true; act(n); };
      scene.environmentIntensity = 0.9;
      dress();
      const noise = tex(256, 256, (c) => {
        for (let y = 0; y < 256; y++) { const v = 170 + Math.random() * 85; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, 256, 1); }
      });
      stage.group.traverse((o) => {
        const m = o.material;
        if (!m?.isMeshStandardMaterial || m.map || m.transparent) return;
        if (m.color.getHex() === 0xf0d9b5) { m.color.setHex(0xcdbb9a); m.metalness = 0.85; m.roughness = 0.42; }
        m.roughnessMap = noise; m.bumpMap = noise; m.bumpScale = 0.4; m.needsUpdate = true;
      });
      const soft = tex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
      add(stage.group, new THREE.PlaneGeometry(8, 3.2), new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.012, 0.3).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 26; i++) { // đèn bokeh phía sau
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: i % 3 ? 0xffc46b : 0xff7a7a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        sp.position.set((Math.random() - 0.5) * 22, 1 + Math.random() * 7, -7 - Math.random() * 2);
        sp.scale.setScalar(0.3 + Math.random());
        stage.group.add(sp);
      }
      const hud = el('div', 'fx-hud');
      const flip = Object.assign(document.createElement('button'), { className: 'fx-btn', textContent: 'Lật băng (đang mặt A)' });
      flip.onclick = () => {
        if (stage.S.rewinding) return;
        audio.unlock(); stage.act('stop');
        const name = audio.flip();
        flip.textContent = `Lật băng (đang ${name.replace('Mặt', 'mặt')})`;
      };
      hud.append(flip, 'Xoay núm: âm lượng · Gõ loa · Kéo băng: tua');
    },
    update(dt) {
      letterWatch();
      (fly ||= vortex())(dt);
      look.x += (aim.x - look.x) * 0.08; look.y += (aim.y - look.y) * 0.08;
      if (!stage) return;
      view?.update();
      const lv = audio.bars(12);
      leds.forEach((m, i) => m.material.color.setHex(lv[i % 12] * 12 > i % 12 ? (i % 12 > 8 ? 0xff4030 : 0x5dff8a) : 0x17261c));
    },
  };
}