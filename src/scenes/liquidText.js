import * as THREE from 'three';
import gsap from 'gsap'; // MỚI
import { canvasTexture } from './materials.js';

/**
 * Chữ lỏng: nhỏ ra từ giọt, mép mềm như nước, có viền sáng; width là bề ngang trong cảnh.
 * Nối tiếp preloader: chữ lộ ra qua một khe sáng mở từ giữa (uSlit) và được "rửa ảnh"
 * từ màu phim cũ nhiều hạt sang màu kính lỏng đầy đủ (uDev).
 * Phần chuyển động của uSlit, uDev và độ thu nhỏ nay tự chạy ngay trong file này,
 * nên file mở màn không cần điều khiển chúng.
 */
export function createLiquidText(text = 'Hello, Spring', width = 7.4) {
  const probe = canvasTexture(8, 8).ctx;
  probe.font = "600 100px 'Be Vietnam Pro'";
  const size = Math.min(150, (100 * 900) / probe.measureText(text).width);
  const { texture } = canvasTexture(1024, 256, (c) => {
    c.font = `600 ${size}px 'Be Vietnam Pro'`;
    c.fillStyle = '#fff';
    c.fillText(text, 512, 132);
  });
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;

  const uniforms = {
    uMap: { value: texture },
    uTime: { value: 0 },
    uBlur: { value: 1 },   // 1 = các giọt dính nhau, 0 = chữ rõ nét
    uAppear: { value: 0 }, // 0 = ẩn, 1 = hiện
    uPull: { value: 0 },   // 1 = chữ bị hút vào giữa
    uWarp: { value: 1 },   // độ lượn sóng của mép
    uSlit: { value: 0 },   // MỚI: bắt đầu từ 0 (khe chưa mở), tự chạy lên 1
    uDev: { value: 0 },    // MỚI: bắt đầu từ 0 (màu phim cũ), tự chạy lên 1
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    alphaToCoverage: true,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime, uBlur, uAppear, uPull, uWarp, uSlit, uDev;
      varying vec2 vUv;

      float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      void main(){
        float fr = floor(uTime * 24.0);                                  // nhịp 24 khung/giây như máy chiếu
        vec2 uv = vUv - 0.5;
        uv.x *= 1.0 + uPull * 3.5;
        uv.y *= 1.0 + uPull * 1.2;
        uv += 0.5;
        uv += (h1(fr) - 0.5) * vec2(0.004, 0.012) * (1.0 - uDev);        // khung phim nảy trong cửa chiếu, lặng dần khi "rửa" xong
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

        /* khe sáng mở từ giữa: vệt ngang giãn ra trước, rồi mở dọc; mép mờ mịn lúc đầu, sắc dần */
        vec2 q = abs(vUv - 0.5) * 2.0;
        float opn = smoothstep(0.3, 1.0, uSlit);
        float ex = mix(-0.3, 1.2, smoothstep(0.0, 0.55, uSlit));
        float ey = mix(0.0, 1.2, opn);
        float dd = max(q.x - ex, q.y - ey);
        float mask = 1.0 - smoothstep(0.0, mix(0.012, 0.22, 1.0 - opn), dd);

        float alpha = smoothstep(th - 0.06, th + 0.06, f) * uAppear * mask;
        if (alpha < 0.01) discard;
        vec3 n = normalize(vec3(-g * 2.4, 0.55));
        vec3 L = normalize(vec3(-0.5, 0.6, 0.7));
        float diff = clamp(dot(n, L) * 0.5 + 0.5, 0.0, 1.0);
        float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
        float rim = pow(1.0 - n.z, 1.5);
        vec3 col = mix(vec3(0.86, 0.52, 0.28), vec3(1.0, 0.9, 0.7), diff);
        col += 0.07 * vec3(sin(vUv.x * 6.0 + uTime), sin(vUv.x * 6.0 + 2.0 + uTime), sin(vUv.x * 6.0 + 4.0 + uTime));
        col += vec3(1.0, 0.95, 0.85) * spec * 1.1 + vec3(1.0, 0.7, 0.4) * rim * 0.35;

        /* "rửa ảnh": từ màu phim cũ (ngả nâu, hạt, nhấp nháy) về màu kính lỏng, cùng màu với ảnh retro của preloader */
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 old = vec3(lum) * vec3(1.18, 0.95, 0.68) * (0.88 + 0.24 * h1(fr * 1.7));
        old += (h2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.2;
        col = mix(old, col, smoothstep(0.0, 1.0, uDev));

        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), material);

  // MỚI: tự chạy phần nối tiếp preloader, giống hệt các tween trong playOpening bản mới
  mesh.scale.setScalar(1.14);
  const intro = gsap.timeline()
    .fromTo(uniforms.uSlit, { value: 0 }, { value: 1, duration: 1.9, ease: 'sine.inOut' }, 0)
    .fromTo(uniforms.uDev, { value: 0 }, { value: 1, duration: 2.2, ease: 'power2.inOut' }, 0.2)
    .to(mesh.scale, { x: 1, y: 1, z: 1, duration: 3.2, ease: 'expo.out' }, 0);

  // MỚI: dừng timeline khi chữ bị huỷ (hết opening hoặc bấm skip)
  const disposeMaterial = material.dispose.bind(material);
  material.dispose = () => { intro.kill(); disposeMaterial(); };

  return { mesh, uniforms };
}