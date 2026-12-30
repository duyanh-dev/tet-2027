import * as THREE from 'three';
import gsap from 'gsap';
import { layout, writer } from './handwriting.js';
import { openReply, SENDER } from './reply.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './materials.js';

// ĐỔI NGUỒN BĂNG Ở ĐÂY: '/audio/music.mp3' (nhạc) hoặc '/audio/voice.mp3' (giọng nói)
const TAPE_SRC = '/audio/music.mp3';
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
const tex = (w, h, draw) => canvasTexture(w, h, draw).texture;

/** Cuộn băng vỏ trong: thấy lõi băng, dây băng chạy, con lăn, ốc kim loại */
let heroName = '';
let heroTape = null; // cuộn băng nhân vật chính (tạo đầu tiên)
export function makeCassette(name) {
  heroName = name;
  const group = new THREE.Group();
  heroTape ||= group;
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
  const tracks = [TAPE_SRC].map((url) => { const el = new Audio(); el.preload = 'auto'; el.src = url; return el; });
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
  .cine-skip{display:none!important}.cine-cap{bottom:calc(6px + env(safe-area-inset-bottom))!important}
  .fx-acts{gap:44px!important;align-items:center;animation:fxup 1.2s .4s both}
  .fx-act{background:none;border:0;padding:12px 2px;cursor:pointer;color:#f3e4c4;font:italic 400 16px Georgia,'Times New Roman',serif;letter-spacing:.06em;text-shadow:0 1px 8px #000;background-image:linear-gradient(#e6c27e,#e6c27e);background-repeat:no-repeat;background-position:50% 80%;background-size:22px 1px;transition:background-size .5s cubic-bezier(.2,.8,.2,1),color .3s,letter-spacing .5s}
  .fx-act:hover,.fx-act:focus-visible{background-size:100% 1px;color:#fff;letter-spacing:.11em;outline:none}
  @keyframes fxup{from{opacity:0;transform:translateY(14px)}}
  .fx-ask{gap:26px!important;animation:fxup 1s .5s both}
  .fx-ask p{width:100%;margin:0;color:#f6dca6;font:italic 400 19px Georgia,serif;text-shadow:0 2px 10px #000}
  body,body *:not(textarea):not(input){-webkit-user-select:none;user-select:none;-webkit-user-drag:none}
  .fx-btn{font:600 14px 'Be Vietnam Pro',sans-serif;color:#fff1d6;background:#3a1512cc;border:1px solid #e8b04a;border-radius:6px;padding:11px 20px;cursor:pointer}
  .fx-gate{position:fixed;left:50%;bottom:16vh;translate:-50% 0;z-index:41;box-shadow:0 0 28px #e8b04a88}
  .fx-hud{position:fixed;left:14px;top:calc(6.5vh + env(safe-area-inset-top));z-index:23;display:flex;gap:10px;align-items:center;flex-wrap:wrap;color:#fff1d6;font:13px 'Be Vietnam Pro',sans-serif}`;
  const el = (tag, cls, text = '') => { const e = Object.assign(document.createElement(tag), { className: cls, textContent: text }); document.body.append(e); return e; };
  document.head.append(css); el('div', 'fx-film'); el('div', 'fx-grain');
  canvas.style.touchAction = 'none';

  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  const shots = [];
  let film = null;
  scene.onBeforeRender = () => shots.forEach((f) => f());
  const path3 = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  // đi theo đường quay, rồi hoà dần về máy quay gốc của phim (w = 0..1)
  const direct = (eye, at, u, w, rest) => {
    if (w >= 1) return;
    const p = eye.getPoint(u).lerp(camera.position, w), l = at.getPoint(u).lerp(rest, w);
    camera.position.copy(p); camera.lookAt(l); camera.updateMatrixWorld();
  };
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
  let glowLamp = () => {};
  bodies.forEach((o) => {
    const p = o.parent, old = [...p.children];
    const reels = old.filter((c) => c.geometry?.type === 'ExtrudeGeometry'), lens = old.find((c) => c.geometry?.type === 'CircleGeometry');
    old.forEach((c) => (c.visible = false));
    const grain = tex(256, 256, (c) => { for (let i = 0; i < 9000; i++) { const v = 90 + Math.random() * 160; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } });
    const paint = phys({ color: 0x4d5250, metalness: 0.85, roughness: 0.48, bumpMap: grain, bumpScale: 1.2 });
    const steel = phys({ color: 0xc9ccd0, metalness: 1, roughness: 0.22 }), black = phys({ color: 0x0e0f10, metalness: 0.5, roughness: 0.4 });
    const hot = new THREE.MeshBasicMaterial({ color: 0x1a0d04 });
    const cyl = (r, h, m, x, y, z, axis = 'z') => { const c = add(p, new THREE.CylinderGeometry(r, r, h, 40), m, x, y, z); if (axis === 'z') c.rotation.x = Math.PI / 2; else if (axis === 'x') c.rotation.z = Math.PI / 2; return c; };
    bar(p, 1.5, 1.2, 1.5, paint, 0, 0.98, 0.05); bar(p, 1.6, 0.2, 1.7, black, 0, 0.3, 0.05);
    bar(p, 1.54, 0.04, 1.54, steel, 0, 1.3, 0.05);
    for (let i = 0; i < 9; i++) { bar(p, 0.03, 0.5, 0.05, hot, -0.76, 0.8, -0.5 + i * 0.1); bar(p, 0.06, 0.05, 0.11, black, -0.77, 1.08, -0.5 + i * 0.1); }
    [0.52, 0.99].forEach((y) => { cyl(0.08, 0.12, steel, 0.8, y, 0.68, 'x'); cyl(0.03, 0.16, black, 0.82, y, 0.68, 'x'); });
    // khay nạp băng: hốc tối, khung thép, nắp kính gập
    bar(p, 0.02, 0.7, 1.06, black, 0.755, 0.95, -0.07);
    [[0.05, 1.14, 1.33], [0.05, 1.14, 0.57]].forEach(([h, d, y]) => bar(p, 0.16, h, d, steel, 0.8, y, -0.07));
    [-0.62, 0.48].forEach((z) => bar(p, 0.16, 0.76, 0.05, steel, 0.8, 0.95, z));
    const door = new THREE.Group(); door.position.set(0.9, 0.6, -0.07); p.add(door);
    add(door, new THREE.BoxGeometry(0.025, 0.7, 1.04), phys({ color: 0xaed4ff, transparent: true, opacity: 0.18, roughness: 0.03, clearcoat: 1, depthWrite: false }), 0, 0.35, 0);
    bar(door, 0.06, 0.07, 0.5, steel, 0.02, 0.68, 0);
    let tape = null, open = 1, hidden = false;
    cyl(0.34, 0.5, black, 0, 0.95, -0.92); cyl(0.27, 0.45, steel, 0, 0.95, -1.3); cyl(0.3, 0.16, black, 0, 0.95, -1.5);
    [-0.8, -1.12, -1.4, -1.57].forEach((z) => add(p, new THREE.TorusGeometry(0.3, 0.025, 10, 48), steel, 0, 0.95, z));
    if (lens) { lens.visible = true; lens.position.z = -1.59; lens.scale.setScalar(0.72); }
    reels.forEach((r, i) => {
      const h = new THREE.Group(); h.position.set(0, 2.45, i ? 0.72 : -0.68); h.rotation.y = Math.PI / 2; p.add(h);
      h.add(r); r.visible = true; r.material = steel; r.position.set(0, 0, 0);
      add(r, new THREE.CylinderGeometry(i ? 0.3 : 0.5, i ? 0.3 : 0.5, 0.05, 64).rotateX(Math.PI / 2), phys({ color: 0x24150d, metalness: 0.4, roughness: 0.3 }), 0, 0, 0.03);
      add(r, new THREE.TorusGeometry(0.62, 0.025, 10, 80), steel, 0, 0, 0.08);
      const arm = bar(p, 0.1, 1.1, 0.14, black, -0.12, 1.98, i ? 0.6 : -0.56); arm.rotation.x = i ? 0.2 : -0.2;
      cyl(0.07, 0.3, steel, -0.02, 2.45, i ? 0.72 : -0.68, 'x');
    });
    const film = new THREE.CatmullRomCurve3([[2.9, -0.9], [2.0, -1.15], [1.3, -0.85], [1.72, -0.3], [1.72, 0.35], [2.1, 1.1], [2.7, 1.2]].map(([y, z]) => new THREE.Vector3(0.03, y, z)));
    add(p, new THREE.TubeGeometry(film, 90, 0.022, 6), black);
    [[1.68, -0.3], [1.68, 0.35]].forEach(([y, z]) => cyl(0.09, 0.2, steel, 0, y, z, 'x'));
    const lamp = new THREE.PointLight(0xffa348, 0, 5, 1.8); lamp.position.set(1.1, 0.9, 0); p.add(lamp);
    const loadTape = () => {
      if (!heroTape) return;
      const room = p.parent, inRoom = heroTape.parent === room;
      // chỉ ẩn khi ở phòng chiếu, không đụng lúc chưa được tìm thấy
      if (inRoom) { heroTape.visible = false; hidden = true; }
      else if (hidden) { heroTape.visible = true; hidden = false; }
      if (!inRoom) { if (tape) tape.visible = false; return; }
      if (!tape) { const keep = heroName; tape = makeCassette(keep).group; tape.scale.setScalar(0.58); room.add(tape); }
      const k = THREE.MathUtils.clamp((3.7 - heroTape.position.y) / 2.45, 0, 1); // đi theo nhịp timeline cũ
      const near = THREE.MathUtils.smoothstep(k, 0, 0.6), push = THREE.MathUtils.smoothstep(k, 0.65, 1);
      tape.visible = true;
      tape.position.set(2.5 - near * 1.15 - push * 0.58, 1.5 - near * 0.55 + Math.sin(performance.now() / 400) * 0.03 * (1 - near), p.position.z - 0.07);
      tape.rotation.set(0, Math.PI / 2 + (1 - near) * 0.6, (1 - near) * 0.15);
      open += ((k < 0.999 ? 1 : 0) - open) * 0.12;
      door.rotation.z = -1.15 * open;
    };
    const brassP = phys({ color: 0xc79a52, metalness: 1, roughness: 0.3 }), gears = [];
    const gear = (y, z, r, dir) => {
      const g = new THREE.Group(); g.position.set(0.79, y, z); g.rotation.y = Math.PI / 2; p.add(g);
      add(g, new THREE.TorusGeometry(r, 0.016, 8, 40), brassP);
      const teeth = Math.round(r * 130);
      for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.283; add(g, new THREE.BoxGeometry(0.03, 0.022, 0.035), brassP, Math.cos(a) * (r + 0.025), Math.sin(a) * (r + 0.025), 0).rotation.z = a; }
      for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(r * 2, 0.02, 0.02), brassP).rotation.z = i * 0.785;
      add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.07, 20).rotateX(Math.PI / 2), steel);
      gears.push({ g, speed: dir / r });
    };
    gear(1.48, -0.42, 0.12, 1); gear(1.47, -0.19, 0.08, -1); gear(1.48, 0.08, 0.14, 1);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; bar(p, 0.022, 0.022, 0.2, black, Math.cos(a) * 0.345, 0.95 + Math.sin(a) * 0.345, -0.95); }
    for (let i = 0; i < 8; i++) bar(p, 0.7, 0.025, 0.5, i % 2 ? black : paint, -0.2, 1.62 + i * 0.045, 0.1); // cánh tản nhiệt
    [-0.68, 0.72].forEach((z) => add(p, new THREE.TubeGeometry(path3([[0.1, 2.45, z - 0.11], [0.12, 1.55, z * 0.5 - 0.08], [0.12, 1.45, z * 0.5 + 0.08], [0.1, 2.45, z + 0.11]]), 60, 0.014, 6), black));
    [[0.45, 0.72], [1.46, 0.72], [0.45, -0.66], [1.46, -0.66], [1.46, 0.45]].forEach(([y, z]) => { cyl(0.028, 0.04, steel, 0.77, y, z, 'x'); bar(p, 0.008, 0.006, 0.04, black, 0.792, y, z); });
    [-0.3, -0.12, 0.06].forEach((z, i) => { cyl(0.04, 0.05, steel, 0.79, 0.47, z, 'x'); const lever = bar(p, 0.16, 0.025, 0.025, steel, 0.85, 0.47, z); lever.rotation.z = i ? -0.45 : 0.45; });
    add(p, new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3b24 }), 0.79, 0.47, 0.3);
    add(p, new THREE.PlaneGeometry(0.62, 0.11), new THREE.MeshStandardMaterial({ metalness: 0.8, roughness: 0.35, map: tex(496, 88, (c) => { c.fillStyle = '#c9a45e'; c.fillRect(0, 0, 496, 88); c.strokeStyle = '#3a2a10'; c.lineWidth = 4; c.strokeRect(8, 8, 480, 72); c.fillStyle = '#2a1c08'; c.textAlign = 'center'; c.font = '700 36px Georgia, serif'; c.fillText('XUÂN · 16mm · 2027', 248, 56); }) }), 0.772, 0.3, -0.45).rotation.y = Math.PI / 2;
    add(p, new THREE.TubeGeometry(path3([[-0.4, 0.3, 0.85], [-0.5, 0.05, 1.3], [-1.2, 0.03, 1.2], [-2.3, 0.03, 0.4]]), 60, 0.035, 8), black);
    const rim = new THREE.PointLight(0x6fa8ff, 9, 7, 1.6); rim.position.set(-1.6, 2.4, -1.4); p.add(rim);

    // cú máy: cận ống kính → lướt lên cuộn phim → bánh răng → lùi ra toàn cảnh
    const room = p.parent, ox = room.position.x, oz = p.position.z;
    const rel = (list) => path3(list.map(([x, y, z]) => [ox + x, y, oz + z]));
    const eye = rel([[0.55, 1.05, -2.7], [1.45, 1.25, -1.9], [2.1, 2.7, -1.1], [2.1, 2.55, 0.9], [1.75, 1.6, 0.15], [3.1, 2.4, 2.2]]);
    const at = rel([[0, 0.95, -1.55], [0, 0.95, -1.35], [0, 2.4, -0.68], [0, 2.3, 0.5], [0.6, 1.45, -0.15], [0, 1.6, 0]]);
    const rest = new THREE.Vector3(ox, 1.6, oz);
    let start = 0;
    shots.push(() => {
      if (!room.visible) { start = 0; return; }
      start ||= performance.now();
      const s = (performance.now() - start) / 1000, u = Math.min(1, s / 4.6);
      direct(eye, at, u, THREE.MathUtils.smoothstep(s, 4.2, 5.2), rest);
      gears.forEach(({ g, speed }) => (g.rotation.z += 0.004 * speed * (1 + THREE.MathUtils.smoothstep(s, 0.3, 2) * 1.5)));
    });
    glowLamp = () => { loadTape(); const k = lens ? Math.max(0, lens.material.color.r - 0.13) : 0; hot.color.setRGB(0.1 + k * 1.2, 0.05 + k * 0.6, 0.02 + k * 0.2); lamp.intensity = k * 9; };
  });

  let anim = () => {};
  function dress(sg) {
    const deck = sg.children.find((c) => c.children.some((m) => m.material?.color?.getHex() === 0xf0d9b5));
    if (!deck) return;
    const keys = [];
    deck.children.forEach((o) => { if (o.userData.btn) keys.push(o); else o.visible = false; });
    const silver = phys({ color: 0xb4b7ba, metalness: 0.9, roughness: 0.36 });
    const chrome = phys({ color: 0xe2e4e8, metalness: 1, roughness: 0.14 });
    const black = phys({ color: 0x101113, metalness: 0.3, roughness: 0.42 });
    const box = (w, h, d, m, x, y, z, r = 0.02) => add(deck, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 3, h / 3, d / 3)), m, x, y, z);
    const print = (w, h, pw, ph, draw, x, y, z) => add(deck, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(pw, ph, draw), transparent: true, toneMapped: false }), x, y, z);
    const text = (t, x, y, w = 0.5) => print(w, 0.07, Math.round(w * 400), 28, (c) => { c.fillStyle = '#1b1c1f'; c.textAlign = 'center'; c.font = '700 20px Arial'; c.fillText(t, w * 200, 21); }, x, y, 0.79);
    const dial = (x, y, z, r, list) => {
      const k = new THREE.Group(); k.position.set(x, y, z); deck.add(k); list?.push(k);
      add(k, new THREE.CylinderGeometry(r, r * 1.08, 0.14, 40), chrome).rotation.x = Math.PI / 2;
      add(k, new THREE.BoxGeometry(0.018, r * 0.8, 0.02), black, 0, r * 0.5, 0.08);
      return k;
    };
    box(5.6, 2.5, 1.4, silver, 0, 1.25, 0, 0.1);
    // tay xách và ăng-ten
    box(4.3, 0.2, 0.34, black, 0, 3.02, -0.1, 0.07);
    for (let i = -20; i <= 20; i++) box(0.035, 0.012, 0.3, silver, i * 0.095, 3.125, -0.1);
    [-2.2, 2.2].forEach((x) => { box(0.14, 0.62, 0.22, chrome, x, 2.75, -0.1); box(0.34, 0.14, 0.3, black, x, 2.54, -0.1); });
    add(deck, new THREE.CylinderGeometry(0.016, 0.028, 2.6, 12), chrome, -1.5, 2.95, -0.55).rotation.z = 1.25;
    for (let i = 0; i < 9; i++) box(0.2, 0.1, 0.26, i % 3 ? chrome : black, -1 + i * 0.25, 2.55, 0.2);
    [-2.4, -2.05, 2.05, 2.4].forEach((x) => add(deck, new THREE.CylinderGeometry(0.11, 0.12, 0.2, 32), chrome, x, 2.6, 0.15));
    // hai đồng hồ kim
    const needles = [-2.28, -1.65].map((x) => {
      box(0.6, 0.38, 0.06, black, x, 2.17, 0.72);
      print(0.52, 0.3, 208, 120, (c) => {
        c.fillStyle = '#efe6cc'; c.fillRect(0, 0, 208, 120); c.strokeStyle = '#222'; c.lineWidth = 3; c.beginPath(); c.arc(104, 150, 110, 4.0, 5.42); c.stroke();
        c.strokeStyle = '#b3261c'; c.lineWidth = 9; c.beginPath(); c.arc(104, 150, 104, 5.0, 5.42); c.stroke(); c.fillStyle = '#222'; c.font = '700 24px Arial'; c.fillText('VU', 88, 100);
      }, x, 2.17, 0.753);
      const n = new THREE.Group(); n.position.set(x, 2.05, 0.76); deck.add(n);
      add(n, new THREE.PlaneGeometry(0.008, 0.22), new THREE.MeshBasicMaterial({ color: 0x111111 }), 0, 0.11, 0);
      return n;
    });
    // thanh dò đài
    box(2.95, 0.4, 0.06, black, 0.28, 2.17, 0.72);
    print(2.85, 0.32, 1140, 128, (c) => {
      c.fillStyle = '#0b0c0e'; c.fillRect(0, 0, 1140, 128); c.fillStyle = '#e9ecef'; c.font = '700 30px Arial';
      c.fillText('FM', 20, 48); c.fillText('AM', 20, 108);
      [88, 90, 92, 95, 98, 100, 104, 108].forEach((v, i) => c.fillText(v, 110 + i * 128, 44));
      [530, 600, 700, 800, 1000, 1200, 1400, 1600].forEach((v, i) => c.fillText(v, 104 + i * 128, 110));
      for (let x = 100; x < 1120; x += 16) c.fillRect(x, 60, 3, x % 64 < 16 ? 22 : 12);
      c.fillStyle = '#ff4a2e'; c.fillRect(640, 6, 6, 116);
    }, 0.28, 2.17, 0.753);
    dial(2.1, 2.17, 0.76, 0.15, knobs);
    box(0.36, 0.34, 0.08, black, 2.52, 2.17, 0.71);
    // loa: khung vuông, lưới đen, chóp giữa, ốc góc
    const mesh3 = tex(256, 256, (c) => {
      c.fillStyle = '#08090a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#4b4e54';
      for (let y = 4; y < 256; y += 7) for (let x = 4 + (y % 14 ? 3 : 0); x < 256; x += 7) { c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); }
    });
    const domes = [-1.85, 1.85].map((x) => {
      box(1.78, 1.8, 0.1, silver, x, 0.99, 0.72, 0.05);
      const g = new THREE.Group(); g.position.set(x, 0.99, 0.79); deck.add(g); speakers.push(g);
      const cap = new THREE.SphereGeometry(1.6, 64, 24, 0, Math.PI * 2, 0, 0.51).rotateX(Math.PI / 2), cp = cap.attributes.position;
      for (let i = 0; i < cp.count; i++) cap.attributes.uv.setXY(i, cp.getX(i) / 1.56 + 0.5, cp.getY(i) / 1.56 + 0.5);
      add(g, cap, phys({ map: mesh3, metalness: 0.5, roughness: 0.45 }), 0, 0, -1.39);
      add(g, new THREE.TorusGeometry(0.79, 0.055, 16, 80), chrome);
      const dome = add(g, new THREE.SphereGeometry(0.24, 40, 20), phys({ color: 0x55585e, metalness: 0.9, roughness: 0.3 }), 0, 0, 0.19);
      dome.scale.z = 0.35;
      [-0.76, 0.76].forEach((dx) => [-0.77, 0.77].forEach((dy) => add(deck, new THREE.TorusGeometry(0.035, 0.016, 8, 16), chrome, x + dx, 0.99 + dy, 0.78)));
      return dome;
    });
    // chỉnh âm sắc
    box(1.84, 0.46, 0.06, silver, 0, 1.68, 0.72);
    const faders = [0, 1, 2, 3, 4, 5].map((i) => { const x = -0.7 + i * 0.25; box(0.09, 0.34, 0.03, black, x, 1.68, 0.755); return box(0.14, 0.07, 0.07, chrome, x, 1.68, 0.8); });
    dial(0.82, 1.68, 0.77, 0.07, knobs);
    // hộc băng và cuộn băng nằm trong
    box(1.84, 0.92, 0.06, chrome, 0, 0.97, 0.69);
    box(1.34, 0.8, 0.02, black, 0, 0.99, 0.73);
    [[1.4, 0.05, 0, 1.4], [1.4, 0.05, 0, 0.58], [0.05, 0.86, -0.69, 0.99], [0.05, 0.86, 0.69, 0.99]].forEach(([w, h, x, y]) => box(w, h, 0.14, silver, x, y, 0.8));
    text('STEREO · AUTO STOP', 0, 0.52, 0.9);
    // hàng phím piano
    box(1.9, 0.34, 0.14, black, 0, 0.24, 0.72);
    const names = { rewind: 'REW', play: 'PLAY', pause: 'PAUSE', stop: 'STOP' };
    keys.forEach((k, i) => {
      const x = -0.465 + i * 0.31;
      k.position.set(x, 0.24, 0.86); k.scale.set(0.35, 0.5, 1);
      k.children[0].material.color.setHex(k.userData.btn === 'play' ? 0xc4483c : k.userData.btn === 'stop' ? 0x45474d : 0xc9ccd1);
      k.children[0].material.metalness = 0.7;
      text(names[k.userData.btn], x, 0.45, 0.28);
    });
    [-0.775, 0.775].forEach((x) => box(0.28, 0.23, 0.36, chrome, x, 0.24, 0.82));
    // hông trái: khe tản nhiệt, giắc cắm
    for (let i = 0; i < 12; i++) box(0.03, 0.05, 0.8, black, -2.81, 0.35 + i * 0.11, -0.15);
    [1.75, 2.05].forEach((y) => add(deck, new THREE.TorusGeometry(0.08, 0.035, 12, 24), black, -2.82, y, 0.2).rotation.y = Math.PI / 2);
    [-2.3, 2.3].forEach((x) => box(0.4, 0.12, 0.9, black, x, -0.02, 0, 0.05));
    deck.rotation.y = 0.16;
    const known = new Set(deck.children);
    anim = (t, lv) => {
      const h = deck.children.find((c) => c.isGroup && !known.has(c)); // cuộn băng vừa được đặt vào
      if (h) { h.position.set(0, 0.99, 0.79); h.scale.setScalar(0.74); }
      const level = lv.reduce((m, v) => m + v, 0) / lv.length;
      needles.forEach((n, i) => (n.rotation.z += (0.8 - Math.min(1, level * 2.2 + lv[i * 3] * 0.3) * 1.6 - n.rotation.z) * 0.2));
      faders.forEach((f, i) => (f.position.y += (1.56 + lv[i * 2] * 0.24 - f.position.y) * 0.25));
      domes.forEach((d) => d.scale.set(1 + level * 0.15, 1 + level * 0.15, 0.35));
    };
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
  const rnd = (n) => Math.random() * n;
  const blossom = (c, x, y, r, color, heart = '#e8c27a') => {
    c.fillStyle = color;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.68, 0, 7); c.fill(); }
    c.fillStyle = heart; c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.fill();
  };
  const paper = (w, h, base, draw) => tex(w, h, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); c.textAlign = 'left'; draw?.(c);
    for (let i = 0; i < 7000; i++) { c.fillStyle = Math.random() < 0.5 ? `rgba(110,75,35,${rnd(0.07)})` : `rgba(255,250,235,${rnd(0.12)})`; c.fillRect(rnd(w), rnd(h), 1 + rnd(5), 1); }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(140,90,40,${0.03 + rnd(0.07)})`; c.beginPath(); c.arc(rnd(w), rnd(h), 1 + rnd(7), 0, 7); c.fill(); }
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, '#0000'); g.addColorStop(1, 'rgba(120,75,25,0.26)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  // viền thư máy bay: sọc đỏ và xanh chéo
  const airmail = (c, w, h, t = 18, sidesOnly = false) => {
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(t, sidesOnly ? 0 : t, w - t * 2, sidesOnly ? h : h - t * 2); c.clip('evenodd');
    for (let x = -h, i = 0; x < w + h; x += t * 2.2, i++) { c.fillStyle = i % 2 ? '#35527a' : '#a8443a'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + t * 1.3, 0); c.lineTo(x + t * 1.3 - h, h); c.lineTo(x - h, h); c.fill(); }
    c.restore();
  };
  const TYPE = "500 40px 'Courier New', monospace";
  function paginate(text) {
    const all = layout(text, { lineHeight: 84 }), n = all.length;
    return all.map((strokes, p) => {
      const map = paper(1024, 1352, '#efe3c6', (g) => {
        g.strokeStyle = '#8a5a3a55'; g.lineWidth = 2; g.strokeRect(54, 54, 916, 1244);
        blossom(g, 870, 130, 20, '#b4524a'); blossom(g, 915, 170, 11, '#c9766a');
        g.fillStyle = '#8a5a3a'; g.font = "italic 500 30px Georgia, serif"; g.fillText('Xuân Đinh Mùi · 2027', 112, 132);
        if (n > 1) g.fillText(`${p + 1} / ${n}`, 860, 1262);
      });
      return { map, pen: writer(map.image, strokes) };
    });
  }
  // bút máy: ngòi đặt tại gốc toạ độ, thân nghiêng về phía người viết
  function fountainPen() {
    const g = new THREE.Group(), body = new THREE.Group();
    const lacquer = phys({ color: 0x3a0f14, metalness: 0.3, roughness: 0.18, clearcoat: 1 }), gold = phys({ color: 0xd6ad5c, metalness: 1, roughness: 0.22 });
    add(body, new THREE.ConeGeometry(0.018, 0.09, 24).rotateX(Math.PI), gold, 0, 0.045, 0);
    add(body, new THREE.CylinderGeometry(0.03, 0.018, 0.09, 24), lacquer, 0, 0.135, 0);
    add(body, new THREE.CylinderGeometry(0.034, 0.03, 0.42, 32), lacquer, 0, 0.39, 0);
    [0.185, 0.6].forEach((y) => add(body, new THREE.CylinderGeometry(0.037, 0.037, 0.022, 32), gold, 0, y, 0));
    add(body, new THREE.SphereGeometry(0.034, 24, 16), lacquer, 0, 0.61, 0);
    add(body, new THREE.BoxGeometry(0.012, 0.2, 0.012), gold, 0, 0.47, 0.042);
    body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.55, -0.45, 0.7).normalize());
    g.add(body); g.visible = false;
    return g;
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
    const W = 1.7, H = 1.15, a = W / 2, b = H / 2, V3 = THREE.Vector3;
    const root = new THREE.Group(), env = new THREE.Group(), letter = new THREE.Group();
    stage.group.add(root); root.add(env); env.add(letter);
    const shade = add(root, new THREE.PlaneGeometry(30, 30), flat({ color: 0x0e0906, transparent: true, opacity: 0 }), 0, 0, -1.6);
    const aura = add(root, new THREE.PlaneGeometry(4, 4), flat({ map: glow, color: 0xffb765, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -1);
    const motes = Float32Array.from({ length: 240 }, (_, i) => (Math.random() - 0.5) * [3.4, 2.8, 0.8][i % 3]);
    const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motes, 3)), new THREE.PointsMaterial({ size: 0.022, map: glow, color: 0xffd79a, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    dust.position.z = -0.5; root.add(dust);

    // ---- phong bì thư máy bay cũ ----
    const skin = paper(850, 575, '#dcc59c', (c) => airmail(c, 850, 575));
    const front = paper(850, 575, '#dcc59c', (c) => {
      airmail(c, 850, 575);
      c.fillStyle = '#f3ead2'; c.fillRect(660, 56, 128, 156); c.strokeStyle = '#35527a'; c.lineWidth = 3; c.strokeRect(670, 66, 108, 136);
      c.strokeStyle = '#5a3a26'; c.beginPath(); c.moveTo(682, 186); c.quadraticCurveTo(720, 150, 765, 90); c.stroke();
      blossom(c, 728, 138, 13, '#b4524a'); blossom(c, 757, 102, 9, '#c9766a'); blossom(c, 700, 170, 8, '#c9766a');
      c.strokeStyle = '#3a2a2270'; [46, 60].forEach((r) => { c.beginPath(); c.arc(636, 176, r, 0, 7); c.stroke(); });
      for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 500; x < 610; x += 4) c.lineTo(x, 150 + i * 16 + Math.sin(x / 9) * 4); c.stroke(); }
      c.fillStyle = '#35527a'; c.font = 'italic 700 26px Georgia, serif'; c.fillText('PAR AVION · BƯU ĐIỆN XUÂN', 64, 88);
      c.fillStyle = '#35271c'; c.font = TYPE; c.fillText(`Gửi: ${heroName}`, 180, 350, 560); c.font = "500 28px 'Courier New', monospace"; c.fillText('Xuân Đinh Mùi 2027', 180, 408);
    });
    const poly = (pts, color, z) => {
      const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
      return add(env, geo, flat({ map: skin, color }), 0, 0, z);
    };
    add(env, new THREE.PlaneGeometry(W, H), flat({ map: front, side: THREE.FrontSide }), 0, 0, 0.012);
    add(env, new THREE.PlaneGeometry(W, H), flat({ map: skin, color: 0x8f8170, side: THREE.BackSide }), 0, 0, 0.012);
    [[-a, 0, 0.004, H], [a, 0, 0.004, H], [0, -b, W, 0.004]].forEach(([x, y, w, h]) => add(env, new THREE.BoxGeometry(w, h, 0.025), flat({ color: 0xb49a70 }), x, y, 0));
    poly([[-a, b], [0, -0.06], [-a, -b]], 0xe8ddcc, -0.012);
    poly([[a, b], [a, -b], [0, -0.06]], 0xddd0bc, -0.012);
    poly([[-a, -b], [0, 0.02], [a, -b]], 0xf6f0e6, -0.0135);

    const coloured = (geo) => geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    const shade3 = (geo) => {
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const n = geo.attributes.normal, c = geo.attributes.color;
      for (let i = 0; i < n.count; i++) { const v = 0.82 + 0.18 * Math.min(1, Math.abs(n.getY(i) * 0.4 + n.getZ(i) * 0.92)); c.setXYZ(i, v, v, v); }
      c.needsUpdate = true;
    };
    const flap = new THREE.Group(); flap.position.set(0, b, -0.018); env.add(flap);
    const lidGeo = coloured(new THREE.PlaneGeometry(1, 1, 16, 40));
    add(flap, lidGeo, flat({ map: paper(512, 512, '#e2cda6', (c) => airmail(c, 512, 512, 16, true)), vertexColors: true }));
    // dấu sáp nhỏ, lì, dập nổi một bông mai
    const wax = phys({ color: 0x6e1c1a, roughness: 0.52, clearcoat: 0.25, emissive: 0x1c0303 });
    const seal = new THREE.Group(); flap.add(seal);
    const sealB = new THREE.Group(); env.add(sealB);
    [seal, sealB].forEach((half, n) => {
      const pts = Array.from({ length: 19 }, (_, i) => { const t = -1.571 + n * 3.1416 + (i / 18) * 3.1416, r = 0.072 + rnd(0.003); return new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r); });
      [0.035, 0, -0.03].forEach((y, i) => pts.push(new THREE.Vector2((i % 2 ? -1 : 1) * 0.009, n ? -y : y)));
      add(half, new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.004, bevelSize: 0.006, bevelThickness: 0.007, bevelSegments: 4 }), wax).rotation.y = Math.PI;
    });
    for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 + 1.57; add(Math.cos(t) > 0 ? sealB : seal, new THREE.SphereGeometry(0.014, 16, 10), wax, Math.cos(t) * 0.022, Math.sin(t) * 0.022, -0.012).scale.z = 0.4; }
    let raw = 0, broken = false, ac, last = 0;
    const crumbs = [];
    const rustle = (speed) => {
      if (speed < 2 || performance.now() - last < 75) return;
      last = performance.now(); ac ||= new AudioContext(); ac.resume();
      const buf = ac.createBuffer(1, ac.sampleRate * 0.11, ac.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI) ** 2 * (Math.random() < 0.3 ? 1 : 0.35);
      const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
      src.buffer = buf; filter.type = 'bandpass'; filter.frequency.value = 2600 + rnd(2400); gain.gain.value = Math.min(0.22, speed / 90);
      src.connect(filter).connect(gain).connect(ac.destination); src.start();
    };
    const crack = () => {
      broken = true; audio.clunk(); navigator.vibrate?.(18);
      for (let i = 0; i < 14; i++) crumbs.push({ m: add(env, new THREE.TetrahedronGeometry(0.006 + rnd(0.01)), wax, rnd(0.06) - 0.03, b - 0.6, -0.04), v: new V3(rnd(0.6) - 0.3, rnd(0.5), -rnd(0.3)) });
      gsap.fromTo(env.scale, { x: 1.035, y: 0.975 }, { x: 1, y: 1, duration: 0.7, ease: 'elastic.out(1, 0.35)' });
      gsap.to(sealB.position, { y: sealB.position.y - 0.014, duration: 0.25 });
    };
    const drop = add(root, new THREE.PlaneGeometry(2.3, 2.7), flat({ map: glow, color: 0x000000, transparent: true, opacity: 0, depthWrite: false }), 0.08, -0.12, -0.2);
    const bendFlap = (o) => {
      const p = lidGeo.attributes.position, L = 0.68;
      let y = 0, z = 0;
      for (let r = 0; r <= 40; r++) {
        const v = r / 40, th = Math.PI * THREE.MathUtils.smoothstep(o * 1.5 - 0.5 * v, 0, 1);
        if (r) { y -= Math.cos(th) * (L / 40); z -= Math.sin(th) * (L / 40); }
        const half = THREE.MathUtils.lerp(a, 0.07, v ** 1.15);
        for (let i = 0; i <= 16; i++) p.setXYZ(r * 17 + i, (i / 8 - 1) * half, y, z);
        if (r === 35) { seal.position.set(0, y, z - 0.003); seal.rotation.x = th; }
      }
      p.needsUpdate = true; shade3(lidGeo);
    };
    bendFlap(0);

    // ---- tờ thư gấp ba ----
    const sheet = add(env, new THREE.PlaneGeometry(1.5, 0.66), flat({ map: paper(750, 330, '#e6d8b8') }), 0, 0, 0);
    letter.visible = false; letter.rotation.y = Math.PI;
    const geo = coloured(new THREE.PlaneGeometry(1.5, 1.98, 32, 120)), base = geo.attributes.position.array.slice();
    const pages = paginate(text), face = flat({ map: pages[0].map, side: THREE.FrontSide, vertexColors: true });
    add(letter, geo, face); add(letter, geo, flat({ map: paper(1024, 1352, '#e3d3b0'), side: THREE.BackSide, vertexColors: true }));
    // mọi lớp giấy dùng CHUNG một độ cong theo vị trí, nên không bao giờ cắt xuyên nhau
    const st = { f1: 1, f2: 1, v1: 0, v2: 0, t1: 1, t2: 1, fly: 0 };
    const bend = (t) => {
      const p = geo.attributes.position, amp = 1 - 0.3 * (st.f1 + st.f2);
      for (let half = 0; half < 2; half++) {
        const sign = half ? -1 : 1, f = half ? st.f2 : st.f1, w = half ? 0.035 : 0.02;
        let y = 0, z = 0, last = 0;
        for (let k = 0; k <= 60; k++) {
          const d = (k / 60) * 0.99, out = THREE.MathUtils.clamp((d - 0.33) / 0.66, 0, 1);
          const fd = THREE.MathUtils.clamp(f + Math.sin(f * Math.PI) * 0.24 * out, 0, 1); // mép giấy đi sau nên cong mềm
          const ang = fd * Math.PI * THREE.MathUtils.smoothstep(d, 0.33 - w, 0.33 + w);
          y += Math.cos(ang) * (d - last); z += Math.sin(ang) * (d - last); last = d;
          const row = half ? 60 + k : 60 - k;
          for (let i = 0; i < 33; i++) {
            const n = row * 33 + i, x = base[n * 3], Y = sign * y;
            p.setXYZ(n, x, Y, z + amp * (0.04 * (x / 0.75) ** 2 + 0.011 * Math.sin(Y * 3 + t * 1.2) + 0.006 * Math.sin(x * 2.5 + t * 0.8)));
          }
        }
      }
      p.needsUpdate = true; shade3(geo);
    };

    // ---- chỉ dẫn không chữ: đốm sáng lướt theo đúng động tác ----
    const hint = new THREE.Group(); hint.renderOrder = 20; root.add(hint);
    const tipTex = tex(128, 128, (c) => { const ring = (w, col, r) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); }; ring(10, 'rgba(20,8,4,.55)', 42); ring(3.5, '#fff', 42); c.fillStyle = '#1a0a05'; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 7, 0, 7); c.fill(); });
    const hintMats = Array.from({ length: 12 }, () => flat({ map: tipTex, transparent: true, depthTest: false, depthWrite: false }));
    const dots = hintMats.map((m, i) => { const d = add(hint, new THREE.PlaneGeometry(0.17, 0.17), m); d.renderOrder = 30 - i; return d; });
    const paths = { find: [-0.45, -0.82, 0.45, -0.82], flap: [0, -0.08, 0, 0.5], pull: [0, 0.3, 0, 0.95], open2: [0, -0.1, 0, -0.72], open1: [0, 0.1, 0, 0.72], read: [0.56, -0.84, 0.56, -0.84] };

    const ui = el('div', 'fx-look'), row = document.createElement('div');
    row.className = 'fx-acts';
    const btn = (label, onclick) => row.append(Object.assign(document.createElement('button'), { className: 'fx-act', textContent: label, onclick }));
    const again = [...L.querySelectorAll('button')].find((x) => x.textContent.includes('Viết lại'));
    if (again) btn('Viết lại từ đầu', () => again.click());
    btn('Đặt thư xuống', () => [...L.querySelectorAll('button')].pop()?.click());
    ui.append(row);
    let mode = 'fly', act = null, ry = 0, rx = 0, open = 0, pull = 0, o = 0, q = 0, page = 0, prev, moved = 0, part = 0, touched = performance.now() / 1000;
    const facingBack = () => Math.cos(env.rotation.y) < -0.8;
    ui.onpointerdown = (e) => {
      if (e.target !== ui || mode === 'fly' || mode === 'out') return;
      ui.setPointerCapture(e.pointerId); prev = e; moved = 0; part = 0; act = 'turn';
      e.preventDefault(); window.getSelection()?.removeAllRanges();
      const gesture = { flap: 'flap', pull: 'pull', open2: 'unfold', open1: 'unfold' }[mode];
      if (gesture && (mode.startsWith('open') || facingBack())) act = 'pending'; // hướng vuốt quyết định, không cần bấm trúng
    };
    ui.onpointermove = (e) => {
      if (!act) return;
      if (act === 'pending') {
        const mx = e.clientX - prev.clientX, my = e.clientY - prev.clientY;
        if (Math.hypot(mx, my) < 5) return;
        act = Math.abs(my) >= Math.abs(mx) * 0.7 ? { flap: 'flap', pull: 'pull', open2: 'unfold', open1: 'unfold' }[mode] : 'turn';
      }
      const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY; prev = e; moved += Math.abs(dx) + Math.abs(dy);
      rustle(Math.hypot(dx, dy) * (act === 'turn' ? 0.3 : 1));
      if (act === 'flap') {
        raw = THREE.MathUtils.clamp(raw - dy / 220, 0, 1);
        if (!broken && raw > 0.3) crack();
        open = broken ? raw : raw * 0.1; // sáp còn dính thì nắp ghì lại
      }
      else if (act === 'pull') pull = THREE.MathUtils.clamp(pull - dy / 280, 0, 1);
      else if (act === 'unfold') { part = THREE.MathUtils.clamp(part + (mode === 'open2' ? dy : -dy) / 260, 0, 1); st[mode === 'open2' ? 't2' : 't1'] = 1 - part; }
      else { ry += dx / 110; rx = THREE.MathUtils.clamp(rx + dy / 200, -0.7, 0.7); }
    };
    ui.onpointerup = ui.onpointercancel = () => {
      if (act === 'flap') { open = broken && raw > 0.45 ? 1 : 0; raw = open; if (open) mode = 'pull'; }
      if (act === 'unfold') {
        const done = part > 0.35;
        st[mode === 'open2' ? 't2' : 't1'] = done ? 0 : 1;
        if (done) { audio.key(); if (mode === 'open2') mode = 'open1'; else { mode = 'read'; audio.ding(); moved = 99; } }
      }
      if (act === 'turn' && (mode === 'flap' || mode === 'pull') && facingBack()) { ry = Math.round((ry - Math.PI) / (Math.PI * 2)) * Math.PI * 2 + Math.PI; rx = 0; }
      const current = pages[page].pen;
      if (act && mode === 'read' && moved < 8 && !current.done) { current.finish(); pages[page].map.needsUpdate = true; } // chạm để hiện hết chữ
      else if (act && mode === 'read' && moved < 8 && pages.length > 1) { page = (page + 1) % pages.length; face.map = pages[page].map; audio.key(); }
      act = null;
    };
    const nib = fountainPen(); letter.add(nib);
    let wait = 0.9, lift = 0.6, before = performance.now();
    const write = (t) => {
      const now = performance.now(), dt = Math.min(0.05, (now - before) / 1000); before = now;
      const sheetPage = pages[page];
      if (mode !== 'read' || (wait -= dt) > 0) return;
      if (sheetPage.pen.done) { // viết xong thì nhấc bút đi
        lift += dt; nib.position.x += dt * 0.5; nib.position.z += dt * 0.6; nib.visible = lift < 0.7; return;
      }
      const { tip, up } = sheetPage.pen.step(dt);
      sheetPage.map.needsUpdate = true;
      const x = (tip[0] / 1024 - 0.5) * 1.5, y = (0.5 - tip[1] / 1352) * 1.98;
      lift += ((up ? 0.035 : 0.004) - Math.min(lift, 0.05)) * 0.5;
      nib.visible = true;
      nib.position.set(x, y, 0.04 * (x / 0.75) ** 2 + 0.011 * Math.sin(y * 3 + t * 1.2) + 0.006 * Math.sin(x * 2.5 + t * 0.8) + lift);
      if (!up) rustle(7);
    };
    let asked = false;
    // tạm ẩn cảnh 3D khi đang viết để bút được dành trọn khung hình
    const compose = () => { scene.visible = false; openReply(() => (scene.visible = true)); };
    const invite = () => {
      asked = true;
      const box = document.createElement('div'); box.className = 'fx-ask';
      const q = document.createElement('p'); q.textContent = `Bạn muốn viết gì cho ${SENDER} không?`;
      const yes = Object.assign(document.createElement('button'), { className: 'fx-act', textContent: 'Có, mình viết', onclick: () => { box.remove(); compose(); } });
      const no = Object.assign(document.createElement('button'), { className: 'fx-act', textContent: 'Để sau', onclick: () => box.remove() });
      box.append(q, yes, no); ui.insertBefore(box, row);
      btn('Viết hồi âm', compose); // đổi ý vẫn viết được
    };
    const slide = () => {
      mode = 'out'; act = null; audio.ding();
      letter.visible = true; env.remove(sheet);
      root.attach(letter);
      gsap.timeline({ onComplete: () => { mode = 'open2'; ry = letter.rotation.y; rx = 0; touched = performance.now() / 1000; } })
        .to(env.position, { y: -3.6, duration: 0.9, ease: 'power2.in' }, 0)
        .to(letter.scale, { x: 1.04, y: 1.04, duration: 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.3)
        .to(letter.position, { x: 0, y: 0, z: 0.25, duration: 1.4, ease: 'sine.inOut' }, 0.6)
        .to(letter.rotation, { x: 0, y: Math.round(letter.rotation.y / (Math.PI * 2)) * Math.PI * 2, z: 0, duration: 1.4, ease: 'sine.inOut' }, 0.6);
    };
    stage.envelope.visible = false;
    view = { root, ui, tweens: [env.position, letter.position, letter.rotation], update() {
      const dir = camera.getWorldDirection(new V3());
      root.position.copy(camera.position).addScaledVector(dir, 3.4).sub(stage.group.position);
      root.quaternion.copy(camera.quaternion);
      root.scale.setScalar(Math.min(0.9, camera.aspect * 1.25) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 0.364);
      const t = performance.now() / 1000, breathe = Math.max(0, Math.sin(t * 2.2)) ** 3;
      shade.material.opacity += (0.92 - shade.material.opacity) * 0.06;
      aura.material.opacity += ((mode === 'read' ? 0.3 : 0.12) - aura.material.opacity) * 0.03;
      dust.rotation.y = Math.sin(t * 0.15) * 0.4; dust.position.y = Math.sin(t * 0.3) * 0.08;
      // lò xo có giảm chấn: giấy đuổi theo tay và nảy rất nhẹ
      for (const i of [1, 2]) {
        const goal = st[`t${i}`] - (!act && mode === `open${i}` ? breathe * 0.045 : 0);
        st[`v${i}`] = (st[`v${i}`] + (goal - st[`f${i}`]) * 0.055) * 0.8;
        st[`f${i}`] = THREE.MathUtils.clamp(st[`f${i}`] + st[`v${i}`], 0, 1);
      }
      if (mode === 'fly') {
        if (!st.from) { root.updateWorldMatrix(true, false); st.from = root.worldToLocal(stage.envelope.getWorldPosition(new V3())); }
        st.fly = Math.min(1, st.fly + 0.011);
        const k = st.fly * st.fly * (3 - 2 * st.fly);
        env.position.copy(st.from).multiplyScalar(1 - k).y += Math.sin(k * Math.PI) * 0.35;
        env.rotation.set((-Math.PI / 2) * (1 - k), 0, -0.2 * (1 - k));
        if (st.fly === 1) { mode = 'find'; touched = t; }
      } else if (mode === 'find' || mode === 'flap' || mode === 'pull') {
        env.rotation.y += (ry - env.rotation.y) * 0.1;
        env.rotation.x += ((mode === 'pull' ? rx - 0.6 : rx) - env.rotation.x) * 0.05;
        env.rotation.z += ((mode === 'pull' ? 0.12 : 0) - env.rotation.z) * 0.05;
        env.position.y += (Math.sin(t * 1.4) * 0.025 - pull * 0.35 - env.position.y) * 0.1;
        if (mode === 'find' && facingBack()) mode = 'flap';
        o += (open + (mode === 'flap' && !act && broken ? breathe * 0.05 : 0) - o) * 0.09; q += (pull - q) * 0.1;
        bendFlap(o);
        if (!broken) { sealB.position.copy(flap.position).add(seal.position); sealB.rotation.copy(seal.rotation); }
        flap.position.z = THREE.MathUtils.lerp(-0.018, 0.015, THREE.MathUtils.smoothstep(o, 0.75, 1));
        letter.position.y = sheet.position.y = q * 1.05 + (mode === 'pull' && !act ? breathe * 0.035 : 0);
        sheet.rotation.z = (pull - q) * 0.28 + (act === 'pull' ? Math.sin(t * 34) * 0.004 * Math.abs(pull - q) * 8 : 0); // giấy cọ vào bì
        env.scale.x = 1 - Math.min(0.025, Math.abs(pull - q) * 0.12);
        if (mode === 'pull' && q > 0.93) slide();
      } else if (mode !== 'out') { letter.rotation.y += (ry - letter.rotation.y) * 0.08; letter.rotation.x += (rx - letter.rotation.x) * 0.08; }
      bend(t);
      write(t);
      if (!asked && mode === 'read' && page === pages.length - 1 && pages[page].pen.done) invite();
      drop.material.opacity += ((mode === 'read' || mode === 'open1' || mode === 'open2' ? 0.55 : 0) - drop.material.opacity) * 0.05;
      crumbs.forEach(({ m, v }) => { v.y -= 0.03; m.position.addScaledVector(v, 0.016); m.rotation.x += 0.2; m.visible = m.position.y > -2.5; });
      if (act) touched = t;
      const path = paths[mode], k = (t * 0.55) % 1, e = k * k * (3 - 2 * k);
      hint.visible = !!path && !act && t - touched > 0.9 && (mode !== 'read' || (pages.length > 1 && page === 0 && pages[0].pen.done));
      if (hint.visible) {
        dots.forEach((d, i) => {
          const u = THREE.MathUtils.clamp(k * 1.25 - i * 0.028, 0, 1), v = u * u * (3 - 2 * u);
          d.position.set(path[0] + (path[2] - path[0]) * v, path[1] + (path[3] - path[1]) * v, 0.5);
          d.scale.setScalar(i ? 0.34 - i * 0.018 : mode === 'read' ? 0.8 + k * 0.6 : 1);
          d.material.opacity = Math.sin(k * Math.PI) * (i ? 0.75 - i * 0.06 : 1) * (mode === 'read' && i ? 0 : 1);
        });
      }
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
    const mid = new THREE.Group(); g.add(mid); // ngăn giữa: cả hộc và băng cùng trượt ra
    [tapes, labels].forEach((m) => { m.frustumCulled = false; mid.add(m); });
    for (let i = 0; i < N; i++) tapes.setColorAt(i, col.setHSL(0.02 + Math.random() * 0.1, 0.45, 0.18 + Math.random() * 0.3));
    const target = makeCassette(heroName).group; mid.add(target);
    const dark = new THREE.MeshBasicMaterial({ color: 0x070302 });
    const front = (d, w) => { bar(d, w, 0.98, 0.14, walnut, 0, 0, 0); bar(d, w - 0.3, 0.72, 0.03, walnut, 0, 0, 0.08); bar(d, 0.6, 0.08, 0.1, brass, 0, -0.18, 0.14); bar(d, 0.46, 0.18, 0.03, brass, 0, 0.14, 0.1); };
    [-1.02, 1.02].forEach((x) => bar(mid, 0.08, 0.7, 6.8, walnut, x, -1.45, -2));
    bar(mid, 2.1, 0.08, 6.8, walnut, 0, -1.76, -2); bar(mid, 2.2, 0.98, 0.14, walnut, 0, -1.48, 1.55); bar(mid, 0.7, 0.09, 0.1, brass, 0, -1.45, 1.68);
    const Z = -3.6, CW = 2.4, CH = 1.15, Y = -1.48, moving = [];
    const order = [[-2, 1], [-1, 2], [-1, 3], [0, 3], [1, 2], [2, 2], [2, 1], [1, 0]];
    for (let c = -4; c <= 4; c++) for (let r = -1; r <= 4; r++) {
      if (!c && !r) continue; // ô của ngăn giữa để trống
      const d = new THREE.Group(); d.position.set(c * CW, Y + r * CH, Z); g.add(d); front(d, 2.22);
      const n = order.findIndex(([x, y]) => x === c && y === r);
      if (n < 0) continue;
      moving[n] = d;
      bar(d, 2, 0.06, 2.4, walnut, 0, -0.4, -1.25);
      [-1, 1].forEach((x) => bar(d, 0.06, 0.6, 2.4, walnut, x, -0.12, -1.25));
      for (let i = 0; i < 9; i++) add(d, new RoundedBoxGeometry(1.6, 0.66, 0.1, 2, 0.03), phys({ color: new THREE.Color().setHSL(Math.random() * 0.12, 0.5, 0.3), roughness: 0.3 }), 0, -0.04, -0.3 - i * 0.23).rotation.x = -0.14;
    }
    // vách ngăn thật: nhìn vào ô trống sẽ thấy lòng tủ tối
    for (let c = -5; c <= 4; c++) bar(g, 0.14, 6 * CH, 2.7, walnut, c * CW + CW / 2, Y + 1.5 * CH, Z - 1.4);
    for (let r = -2; r <= 4; r++) bar(g, 9 * CW, 0.12, 2.7, walnut, 0, Y + r * CH + CH / 2, Z - 1.4);
    add(g, new THREE.PlaneGeometry(9 * CW, 6 * CH), dark, 0, Y + 1.5 * CH, Z - 2.75);
    const lamp = new THREE.PointLight(0xffd29a, 30, 14, 1.6); lamp.position.set(1, 2, 2.5); g.add(lamp);
    const shaft = add(g, new THREE.ConeGeometry(2.6, 8, 40, 1, true), flat({ color: 0xffc879, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 3, -0.5);
    const motes = Float32Array.from({ length: 900 }, (_, i) => (Math.random() - 0.5) * [9, 6, 9][i % 3]);
    const cloud = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motes, 3)), new THREE.PointsMaterial({ size: 0.04, color: 0xffd9a0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(cloud);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffc060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.z = -0.4; halo.scale.setScalar(4.5); g.add(halo);
    const WAIT = 3.6, ROOM_WAIT = 4; // thêm thời gian cho hai cú máy
    film?.shiftChildren(WAIT, false, 0.2);
    film?.shiftChildren(ROOM_WAIT, false, 10.25 + WAIT);
    const stops = order.map(([c, r]) => [c * CW, Y + r * CH]);
    const eye = path3([...stops.map(([x, y], i) => [x + (i % 2 ? 0.9 : -0.9), y + 0.75, 0.9 + (i % 3) * 0.25]), [1.6, 0.6, 5.5], [0, 0.2, 9]]);
    const at = path3([...stops.map(([x, y]) => [x, y - 0.1, -2.2]), [0, -0.8, -1], [0, 0, 0]]);
    const origin = new THREE.Vector3();
    let t = 0, seen = 0, tick = 0;
    shots.push(() => {
      if (!g.parent.visible) return;
      const u = THREE.MathUtils.clamp(t / (WAIT + 0.6), 0, 1);
      direct(eye, at, u * u * (3 - 2 * u) * 0.55 + u * 0.45, THREE.MathUtils.smoothstep(t, WAIT, WAIT + 1), origin);
    });
    return (dt) => {
      if (!g.parent.visible) return;
      t += dt;
      const ease = THREE.MathUtils.smoothstep, u = Math.max(0, t - WAIT);
      mid.position.z = -4.9 * (1 - ease(u, 0.05, 1.1));
      moving.forEach((d, i) => { const at = 0.05 + i * 0.4; d.position.z = Z + 2.1 * (ease(t, at, at + 0.5) - ease(t, at + 2.3, at + 3)); });
      cloud.rotation.y = t * 0.06; shaft.material.opacity = 0.03 + 0.07 * ease(u, 4, 5.6);
      halo.material.opacity = 0.75 * ease(u, 5, 5.8) * (1 - ease(u, 6.6, 8));
      const k = THREE.MathUtils.clamp((u - 0.4) / 4.6, 0, 1), pos = T * (1 - (1 - k) ** 3), rise = ease(u, 4.9, 5.75);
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
      place(T); target.position.copy(d.position); target.rotation.copy(d.rotation); target.visible = u < 5.8;
      tapes.instanceMatrix.needsUpdate = labels.instanceMatrix.needsUpdate = true;
    };
  }

  let fly;

  const glow = tex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#fff8'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const items = [];
  let ambient = () => glowLamp();
  function setStage(sg) {
    dress(sg);
    sg.children.forEach((c) => { if (c.geometry?.parameters?.width === 70) c.visible = false; });
    // thư trên bàn: giấy kraft và sáp niêm
    const env = sg.children.find((c) => c.isGroup && Math.abs(c.position.x - 1.55) < 0.01);
    if (env) {
      env.traverse((c) => { if (c.isMesh) c.visible = false; });
      const tag = (m) => ((m.userData.btn = 'letter'), m);
      tag(bar(env, 1.7, 0.04, 1.12, phys({ map: paper(512, 340, '#cfa978', (c) => { c.strokeStyle = '#7a5a38'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 190); c.lineTo(512, 0); c.stroke(); }), roughness: 0.95 }), 0, 0.025, 0));
      tag(add(env, new THREE.CylinderGeometry(0.07, 0.075, 0.02, 40), phys({ color: 0x6e1c1a, roughness: 0.5 }), 0, 0.055, 0.06));
    }
    const brass = phys({ color: 0xc89a50, metalness: 1, roughness: 0.25 }), wood = phys({ color: 0x2b150c, roughness: 0.35, clearcoat: 0.8 });
    // tường và cửa sổ đêm giao thừa
    const sky = tex(1024, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#050a1e'); g.addColorStop(0.7, '#1b2150'); g.addColorStop(1, '#5a2f4e'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,255,255,${Math.random()})`; c.fillRect(Math.random() * 1024, Math.random() * 300, 2, 2); }
      for (let x = 0; x < 1024; x += 30 + Math.random() * 30) { const h = 60 + Math.random() * 150; c.fillStyle = '#070a16'; c.fillRect(x, 512 - h, 34, h); c.fillStyle = '#ffc56a'; for (let y = 520 - h; y < 500; y += 16) if (Math.random() < 0.4) c.fillRect(x + 6 + Math.random() * 18, y, 5, 7); }
    });
    const win = add(sg, new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, fog: false }), 0, 2.2, -6);
    items.push({ o: win, tap: (p) => burst(p.x, p.y) });
    [-6, -2, 2, 6].forEach((x) => bar(sg, 0.18, 6.2, 0.2, wood, x, 2.2, -5.85));
    [-0.8, 3.7, 5.2].forEach((y) => bar(sg, 12.2, 0.14, 0.2, wood, 0, y, -5.85));
    [-12, 12].forEach((x) => bar(sg, 12, 14, 0.2, phys({ color: 0x2a1018, roughness: 0.9 }), x, 3, -5.9));
    // đèn bàn chụp xanh: chạm để bật/tắt
    const lamp = new THREE.Group(); lamp.position.set(-3.9, 0, 0.9); sg.add(lamp);
    add(lamp, new THREE.CylinderGeometry(0.42, 0.5, 0.12, 48), brass, 0, 0.06, 0);
    add(lamp, new THREE.CylinderGeometry(0.04, 0.05, 1.5, 16), brass, 0, 0.85, 0);
    const shadeMat = phys({ color: 0x0f5a3c, roughness: 0.08, clearcoat: 1, emissive: 0x0d5030, side: THREE.DoubleSide });
    add(lamp, new THREE.CylinderGeometry(0.36, 0.36, 1.2, 48, 1, true, 0, Math.PI), shadeMat, 0, 1.6, 0).rotation.z = Math.PI / 2;
    const bulb = new THREE.PointLight(0xffc070, 9, 7, 1.6); bulb.position.set(0, 1.4, 0.2); lamp.add(bulb);
    items.push({ o: lamp, tap: () => { const on = !bulb.intensity; bulb.intensity = on ? 9 : 0; shadeMat.emissiveIntensity = on ? 1 : 0; audio.key(); } });
    // quả cầu tuyết vàng: chạm để lắc
    const globe = new THREE.Group(); globe.position.set(3.8, 0, 1.2); sg.add(globe);
    add(globe, new THREE.CylinderGeometry(0.45, 0.55, 0.3, 48), wood, 0, 0.15, 0);
    add(globe, new THREE.TorusGeometry(0.45, 0.03, 12, 48), brass, 0, 0.3, 0).rotation.x = Math.PI / 2;
    add(globe, new THREE.SphereGeometry(0.55, 48, 32), phys({ color: 0xbfd8ff, transparent: true, opacity: 0.16, roughness: 0.02, clearcoat: 1, depthWrite: false }), 0, 0.78, 0);
    [0, 1, 2].forEach((i) => add(globe, new THREE.ConeGeometry(0.24 - i * 0.05, 0.25, 32), brass, 0, 0.45 + i * 0.16, 0));
    const flakes = Array.from({ length: 90 }, () => ({ m: add(globe, new THREE.OctahedronGeometry(0.012), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })), a: Math.random() * 6.28, r: Math.random() * 0.45, h: Math.random() }));
    let shake = 0;
    items.push({ o: globe, tap: () => { shake = 1; audio.ding(); } });
    // pháo hoa
    const N = 900, pos = new Float32Array(N * 3).fill(-99), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), base = new Float32Array(N * 3), c3 = new THREE.Color();
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
    const fw = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    fw.frustumCulled = false; sg.add(fw);
    let next = 0, wait = 0;
    const burst = (x, y) => {
      c3.setHSL(Math.random(), 0.9, 0.65);
      for (let k = 0; k < 110; k++) {
        const i = next++ % N, a = Math.random() * 6.28, v = 0.5 + Math.random() * 1.1;
        pos.set([x, y, -5.7], i * 3); vel.set([Math.cos(a) * v, Math.sin(a) * v, 0], i * 3); base.set([c3.r, c3.g, c3.b], i * 3); life[i] = 1;
      }
    };
    ambient = (dt, t) => {
      glowLamp();
      if (!sg.visible) return;
      if ((wait -= dt) < 0) { wait = 0.7 + Math.random(); burst((Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3.5), 2 + Math.random() * 2); }
      for (let i = 0; i < N; i++) {
        life[i] = Math.max(0, life[i] - dt * 0.6);
        vel[i * 3 + 1] -= dt * 0.35;
        for (let j = 0; j < 3; j++) { pos[i * 3 + j] += vel[i * 3 + j] * dt * life[i]; col[i * 3 + j] = base[i * 3 + j] * life[i]; }
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      shake = Math.max(0, shake - dt * 0.22);
      flakes.forEach((f) => { const h = shake > 0.05 ? (f.h + t * 0.25 * shake) % 1 : f.h * 0.12; f.m.position.set(Math.cos(f.a + t * 3 * shake) * f.r * (1 - h * 0.5), 0.34 + h * 0.85, Math.sin(f.a + t * 3 * shake) * f.r * (1 - h * 0.5)); });
    };
  }
  let press = null;
  canvas.addEventListener('pointerdown', (e) => (press = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', (e) => {
    if (!stage || view || !press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 8) return;
    const hit = cast(e, items.map((i) => i.o));
    if (!hit) return;
    let o = hit.object;
    while (o && !items.some((i) => i.o === o)) o = o.parent;
    items.find((i) => i.o === o)?.tap(stage.group.worldToLocal(hit.point.clone()));
  });
  let stageGroup;
  scene.traverse((o) => { if (o.isGroup && o.position.x === 120) stageGroup = o; });
  if (stageGroup) setStage(stageGroup);

  return {
    look,
    /** Không dừng phim nữa: hàm này chỉ cài chuyển cảnh điện ảnh vào timeline */
    gates(tl) {
      film = tl;
      const burn = el('div', 'fx-burn'), iris = el('div', 'fx-iris'), title = el('div', 'fx-title');
      const fov = camera.fov;
      const zoom = (v, d, at, ease = 'power2.inOut') => tl.to(camera, { fov: v, duration: d, ease, onUpdate: () => camera.updateProjectionMatrix() }, at);
      const chapter = (text, at) => tl.call(() => { title.textContent = text; gsap.timeline().fromTo(title, { opacity: 0, letterSpacing: '.6em' }, { opacity: 1, letterSpacing: '.18em', duration: 0.9 }).to(title, { opacity: 0, duration: 0.6 }, '+=1'); }, null, at);
      const flare = (at) => tl.fromTo(burn, { xPercent: -100, opacity: 1 }, { xPercent: 100, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, at).set(burn, { opacity: 0 }, at + 1.3);
      const blur = (px, d, at) => tl.to(canvas, { filter: `blur(${px}px)`, duration: d, ease: 'power2.in' }, at);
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
      aim.y = -1;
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
    },
    update(dt) {
      letterWatch();
      (fly ||= vortex())(dt);
      look.x += (aim.x - look.x) * 0.08; look.y += (aim.y - look.y) * 0.08;
      anim(performance.now() / 1000, audio.bars(12));
      ambient(dt, performance.now() / 1000);
      if (!stage) return;
      view?.update();
    },
  };
}