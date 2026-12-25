// Cách dùng: node apply-fx.mjs src/finale.js   (tự tạo bản sao .bak)
import fs from 'node:fs';
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
let out = src.replace(/\r\n/g, '\n');
const swap = (a, b) => {
  if (!out.includes(a)) throw new Error('Không tìm thấy đoạn: ' + a);
  out = out.replace(a, () => b);
};
swap("import { playOutro } from './liquid.js';", "import { playOutro } from './liquid.js';\nimport { makeCassette, tapeAudio, cinema } from './finale-fx.js';");
swap('function makeCassette(name) {', 'function makeCassetteOld(name) {');
swap('const audio = computer.audio;', 'const audio = tapeAudio(computer.audio);');
swap('S.pos += dt / TAPE_SEC;', 'S.pos = audio.advance(S.pos, dt, TAPE_SEC);');
// thư chỉ mở khi người chơi chạm phong bì
swap("      gsap.delayedCall(2.4, () => { if (stage.S.mode === 'playing' && !stage.S.seen && !letterOpen) openLetter(); });\n", '');
swap("say('⏮ phát lại · ❚❚ tạm dừng · ■ dừng');", "say(stage.S.seen ? '⏮ phát lại · ❚❚ tạm dừng · ■ dừng' : 'Có thư gửi bạn. Chạm phong bì để mở');");
// đưa cuộn băng ra trước khay (bản cũ bị hộp đen che mất nhãn)
swap('hero.group.position.set(0, 1.35, 0.68);', 'hero.group.position.set(0, 1.35, 0.86);');
swap('hero.group.scale.setScalar(1.15);', 'hero.group.scale.setScalar(1.05);');
swap('let ui, tl, phase', 'let fx, ui, tl, phase');
swap('const dt = Math.min(0.05, ms / 1000);', 'const dt = Math.min(0.05, ms / 1000);\n    fx.update(dt);');
swap('cam.p.x + Math.sin(time * 0.7) * 0.05 * s, cam.p.y +', 'cam.p.x + fx.look.x + Math.sin(time * 0.7) * 0.05 * s, cam.p.y + fx.look.y +');
swap('    gsap.ticker.add(tick);', '    fx = cinema({ scene, camera, canvas, audio });\n    gsap.ticker.add(tick);');
swap('ui.skip.onclick = () => tl.progress(1);', "ui.skip.onclick = () => tl.progress(1);\n    const gate = fx.gates(tl, ui.skip);\n    gate('Rút cuộn băng của bạn', 5.75);\n    gate('Đút băng vào máy chiếu', 10.25);\n    gate('Bật đèn chiếu', 12.35);");
swap('settled = ready = true; ui.skip.remove();', 'settled = ready = true; ui.skip.remove(); fx.stage(stage, hero);');
fs.writeFileSync(file + '.bak', src);
fs.writeFileSync(file, out);
console.log('Đã áp xong:', file);