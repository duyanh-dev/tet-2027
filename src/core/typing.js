import * as THREE from 'three';
import { normalize } from './matchName.js';

/** Tương tác với máy tính: gõ phím, chạm phím 3D, thao tác trên màn hình, kéo để xoay.
 *  zoomer (từ main.js) điều khiển phóng to / thu ra trên điện thoại */
export function setupTyping({ canvas, camera, computer, zoomer }) {
  const input = document.querySelector('#name');
  const ray = new THREE.Raycaster();
    let dead = false;
  let resolve = null;
  let start = null;
  let previous = '';
    let hint = '';
  let handled = false;

  /** Cập nhật màn hình theo ô nhập */
  const sync = () => { previous = input.value; computer.setText(input.value); zoomer.loupeText(input.value, hint); };

  /** Gửi câu trả lời */
    const submit = () => {
    computer.press('enter');
    const value = input.value.trim();
    if (!resolve || (!value && !resolve.optional)) return;
    zoomer.loupe(false);
    resolve.done(value);
    resolve = null;
  };
  computer.hooks.submit = submit;
  // Cần gõ chữ: thu camera ra để thấy bàn phím rồi mới bật bàn phím điện thoại
  computer.hooks.focus = () => { if (!resolve) return; zoomer.zoomOut(); zoomer.loupe(true); input.focus(); };

  /** Gõ ở đâu trên trang cũng vào được máy */
  addEventListener('keydown', (e) => {
    if (!resolve) return;
    input.focus();
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); return submit(); }
    const id = e.code.startsWith('Key') ? e.code[3].toLowerCase()
      : e.code.startsWith('Digit') ? e.code[5]
      : { Space: 'space', Backspace: 'backspace' }[e.code];
    handled = Boolean(id);
    computer.press(id);
  });

  /** Bàn phím điện thoại */
  input.addEventListener('input', () => {
    if (!handled) {
      const last = input.value.slice(-1);
      computer.press(input.value.length < previous.length ? 'backspace' : last === ' ' ? 'space' : normalize(last));
    }
    handled = false;
    sync();
  });

  /** Bắn tia từ điểm chạm */
  const aim = (e) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), camera);
  };
  /** Vật đầu tiên trúng: màn hình, phím hoặc linh vật */
    const first = (e) => {
    if (dead) return undefined;
    aim(e);
    return ray.intersectObject(computer.group, true).find((h) => h.object === computer.screen || h.object.userData.id);
  };
  /** Toạ độ chuẩn hoá trên màn hình máy tính nếu tia trúng màn hình */
  const toScreen = (hit) => (hit?.object === computer.screen ? { u: hit.uv.x, v: 1 - hit.uv.y } : null);

  /** Chạm xuống: bấm thanh tiêu đề cửa sổ hoặc vùng vẽ Paint thì kéo trong màn hình chứ không xoay máy */
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const pt = toScreen(first(e));
    const zoomed = zoomer.isZoomed();
    const live = !zoomer.enabled() || zoomed; // trên điện thoại, chạm đầu tiên chỉ để zoom
    start = { x: e.clientX, y: e.clientY, angle: computer.group.rotation.y, moved: false, still: zoomed, drag: Boolean(pt && live && computer.screenDown(pt.u, pt.v)) };
  });

  addEventListener('pointermove', (e) => {
    if (!start) { // chuột lướt qua: con trỏ trong màn hình đi theo
      if (e.pointerType === 'mouse') { const pt = toScreen(first(e)); computer.screenHover(pt?.u, pt?.v); }
      return;
    }
    if (start.drag) {
      aim(e);
      const hit = ray.intersectObject(computer.screen)[0];
      if (hit) computer.screenMove(hit.uv.x, 1 - hit.uv.y);
      start.moved = true;
      return;
    }
    const dx = e.clientX - start.x;
    if (Math.hypot(dx, e.clientY - start.y) > 8) start.moved = true;
    if (start.moved && !start.still) computer.group.rotation.y = THREE.MathUtils.clamp(start.angle + dx * 0.005, -0.7, 0.7);
  });
  addEventListener('pointercancel', () => { start = null; computer.screenUp(); });

  /** Nhấc tay: nếu không kéo thì tính là bấm */
  addEventListener('pointerup', (e) => {
    const s = start;
    start = null;
    if (!s) return;
    if (s.drag) return computer.screenUp();
    if (s.moved) return;
    const hit = first(e);
    const pt = toScreen(hit);
    if (zoomer.enabled()) {
      if (!zoomer.isZoomed()) { if (pt) return zoomer.zoomIn(); } // chạm màn hình: phóng to
      else if (!pt) return zoomer.zoomOut();                      // chạm ra ngoài màn hình: thu ra
    }
    if (pt) return computer.screenClick(pt.u, pt.v, { touch: e.pointerType === 'touch' });
    const id = hit?.object.userData.id;
    if (id === 'mascot') {
      computer.mascot.wave();
      computer.mascot.hop(0.3);
      computer.mascot.setMood('happy', 2);
      return;
    }
    if (!resolve) return;
    if (!id) return input.focus();
    if (id === 'enter') return submit();
    computer.press(id);
    input.value = id === 'backspace' ? input.value.slice(0, -1) : input.value + (id === 'space' ? ' ' : id);
    sync();
  });

  /** Chuột phải trên màn hình (cắm cờ trong Dò mìn) */
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (e.button !== 2 || (zoomer.enabled() && !zoomer.isZoomed())) return;
    const pt = toScreen(first(e));
    if (pt) computer.screenClick(pt.u, pt.v, { right: true });
  });

  /** Chờ người dùng trả lời một câu */
    function ask(question, placeholder, optional = false) {
    input.value = previous = '';
    computer.setQuestion(question, placeholder);
        zoomer.zoomOut(); // cần bàn phím: thu camera ra rồi bật kính lúp
            hint = placeholder;
    zoomer.loupeText('', hint);
    zoomer.loupe(true);
    input.focus();
    return new Promise((done) => (resolve = { done, optional }));
  }
  ask.destroy = () => { dead = true; };
  return ask;
}