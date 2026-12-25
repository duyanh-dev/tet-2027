import * as THREE from 'three';
import { canvasTexture } from './materials.js';
import { PHOTO_GLSL } from './photoStage.js';

/**
 * Chữ lỏng "Hello, Spring": kính mờ bẻ cong chính bức ảnh nền của preloader.
 * Chữ chảy ra từ giữa sang hai bên như nước (uReveal), mép sóng lượn, mũi chữ tròn lẳn như giọt;
 * bên trong là ảnh nền nhoè và sáng lên, bẻ theo mép kính, tách sắc rất nhẹ; có vệt phản chiếu, viền sáng và vệt sáng quét qua.
 * Phần giọt dính nhau, lượn sóng, bị hút vào giữa (uBlur, uAppear, uPull, uWarp) giữ nguyên như cũ.
 * stage là uniform của nền ảnh (nếu có); không có thì chữ chỉ là một màu kem. caption là dòng phụ nhỏ bên dưới ('' = không có).
 * width là bề ngang trong cảnh.
 */
export function createLiquidText(text = 'Hello, Spring', width = 7.4, stage = null, caption = '') {
  const TRACK = 0.07;                                   // giãn chữ như tiêu đề phim
  const chars = [...text];
  const probe = canvasTexture(8, 8).ctx;
  probe.font = "600 100px 'Be Vietnam Pro'";
  const size = Math.min(150, (100 * 900) / (probe.measureText(text).width + 100 * TRACK * (chars.length - 1)));
  const { texture } = canvasTexture(1024, 256, (c) => {
    c.font = `600 ${size}px 'Be Vietnam Pro'`;
    c.fillStyle = '#fff';
    c.textAlign = 'left';
    const gap = size * TRACK;
    const ws = chars.map((ch) => c.measureText(ch).width);
    let x = 512 - (ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;   // căn giữa cả dòng đã giãn
    chars.forEach((ch, i) => { c.fillText(ch, x, 132); x += ws[i] + gap; });
    if (caption) {                                      // dòng phụ nhỏ, giãn rộng, nằm dưới tiêu đề
      const cs = 28, cg = cs * 0.6, cc = [...caption];
      c.font = `600 ${cs}px 'Be Vietnam Pro'`;
      const cw = cc.map((ch) => c.measureText(ch).width);
      let cx = 512 - (cw.reduce((a, b) => a + b, 0) + cg * (cc.length - 1)) / 2;
      cc.forEach((ch, i) => { c.fillText(ch, cx, 232); cx += cw[i] + cg; });
    }
  });
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;

  /* khi không có nền ảnh thì dùng uniform giả để shader vẫn chạy */
  const shared = stage ?? {
    uAtlas: { value: new THREE.Texture() }, uGrid: { value: new THREE.Vector2(1, 1) }, uN: { value: 1 },
    uAspect: { value: 1 }, uTime: { value: 0 }, uZoom: { value: 1 }, uShift: { value: new THREE.Vector2() },
  };
  const uniforms = {
    uMap: { value: texture },
    uBlur: { value: 1 },    // 1 = các giọt dính nhau, 0 = chữ rõ nét
    uAppear: { value: 0 },  // 0 = ẩn, 1 = hiện
    uPull: { value: 0 },    // 1 = chữ bị hút vào giữa
    uWarp: { value: 1 },    // độ lượn sóng của mép
    uReveal: { value: 1 },  // 0 = chưa chảy ra, 1 = đã chảy ra hết (từ giữa sang hai bên)
    uSweep: { value: -0.6 },// vệt sáng quét qua chữ (-0.6 = chưa tới, 1.6 = đã qua)
    uHasPhoto: { value: stage ? 1 : 0 },
    uAtlas: shared.uAtlas, uGrid: shared.uGrid, uN: shared.uN, uAspect: shared.uAspect, uTime: shared.uTime, uZoom: shared.uZoom, uShift: shared.uShift,
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.ShaderMaterial({
    uniforms,
    alphaToCoverage: true,
    vertexShader: `
      varying vec2 vUv; varying vec2 vScr;
      void main(){
        vUv = uv;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vScr = p.xy / p.w * 0.5 + 0.5;                    // vị trí trên màn hình, để lấy đúng chỗ của ảnh nền phía sau chữ
        gl_Position = p;
      }`,
    fragmentShader: `
      ${PHOTO_GLSL}
      uniform sampler2D uMap;
      uniform float uBlur, uAppear, uPull, uWarp, uReveal, uSweep, uHasPhoto;
      varying vec2 vUv; varying vec2 vScr;
      void main(){
        vec2 uv = vUv - 0.5;
        uv.x *= 1.0 + uPull * 3.5;
        uv.y *= 1.0 + uPull * 1.2;
        uv += 0.5;
        uv += uWarp * 0.014 * vec2(sin(uv.y * 16.0 + uTime * 1.6) + sin(uv.x * 9.0 - uTime), cos(uv.x * 13.0 + uTime * 1.3));
        float r = mix(0.0016, 0.024, uBlur);
        float f = 0.0, w = 0.0;
        vec2 g = vec2(0.0);
        for (int i = -2; i <= 2; i++) {
          for (int j = -2; j <= 2; j++) {
            vec2 o = vec2(float(i), float(j));
            float k = exp(-dot(o, o) * 0.3);
            float a = texture2D(uMap, uv + o * r * vec2(1.0, 4.0)).a;
            f += a * k; w += k; g += o * a * k;
          }
        }
        f /= w; g /= w;
        float th = mix(0.5, 0.2, uBlur);

        /* chảy ra từ giữa sang hai bên: mép sóng lượn; nhân vào f nên mũi chữ tròn lẳn như giọt nước */
        float wob = 0.03 * sin(vUv.y * 13.0 + uTime * 2.2) + 0.018 * sin(vUv.y * 29.0 - uTime * 3.1);
        float hw = mix(0.0, 0.64, uReveal);
        float rev = 1.0 - smoothstep(hw - 0.07, hw, abs(vUv.x - 0.5) + wob);
        f *= rev;

        float alpha = smoothstep(th - 0.06, th + 0.06, f) * uAppear;
        if (alpha < 0.01) discard;

        /* kính mờ: ảnh nền phía sau chữ, nhoè, sáng lên, bẻ theo mép và tách sắc nhẹ */
        vec3 n = normalize(vec3(-g * 2.4, 0.55));
        vec3 L = normalize(vec3(-0.5, 0.6, 0.7));
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float spec = pow(max(dot(n, H), 0.0), 50.0);
        float rim = pow(1.0 - n.z, 2.0);
        vec3 cream = vec3(0.94, 0.9, 0.83);
        vec2 off = g * vec2(0.010, 0.022);
        vec2 cs = g * vec2(0.003, 0.006);
        vec3 bgc = vec3(photo(vScr - off + cs, 2.4).r, photo(vScr - off, 2.4).g, photo(vScr - off - cs, 2.4).b) * 1.35 + 0.1;
        vec3 base = mix(cream, bgc, 0.5 * uHasPhoto);
        vec3 col = base * (0.9 + 0.1 * clamp(dot(n, L), 0.0, 1.0));
        col += vec3(1.0) * spec * 0.9;
        col = mix(col, vec3(1.0), rim * 0.55);

        /* vệt sáng quét qua chữ một lần */
        float sw = 1.0 - smoothstep(0.0, 0.06, abs(vUv.x * 0.8 + vUv.y * 0.55 - uSweep));
        col += vec3(1.0) * sw * 0.5 * smoothstep(0.2, 0.8, f);

        gl_FragColor = vec4(col, alpha);
      }`,
  }));
  return { mesh, uniforms };
}