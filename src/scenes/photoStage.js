import * as THREE from 'three';
import { filmAtlas } from './preloader.js';

/**
 * GLSL dùng chung cho nền ảnh và chữ kính: lấy ảnh chính (ô số 0 của atlas preloader) theo toạ độ màn hình 0..1,
 * cắt kiểu cover, Ken Burns, zoom và cùng màu phim cũ như cuộn phim của preloader.
 * bias = độ nhoè (mip), dùng cho nền đang "lấy nét" và cho lớp kính mờ của chữ.
 */
export const PHOTO_GLSL = `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform float uN, uAspect, uTime, uZoom, uBg;
  float ph_hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  vec3 ph_grade(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.6);
    c *= vec3(1.12, 0.98, 0.78);
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.5);
    c += (1.0 - l) * vec3(0.0, 0.03, 0.04);
    return clamp(c * 0.94 + 0.03, 0.0, 1.0);
  }
  vec3 photo(vec2 s, float bias){
    vec2 uv = 0.5 + (s - 0.5) / uZoom;
    float ca = 1.6;
    vec2 k = uAspect > ca ? vec2(1.0, ca / uAspect) : vec2(uAspect / ca, 1.0);
    vec2 l = 0.5 + (uv - 0.5) * k;
    float kb = 1.1 + 0.05 * sin(uTime * 0.2);
    vec2 pan = (vec2(ph_hash(1.0), ph_hash(2.0)) - 0.5) * 0.05 * sin(uTime * 0.13);
    l = clamp(0.5 + (l - 0.5) / kb + pan, 0.03, 0.97);
    vec2 a = vec2(l.x / uGrid.x, 1.0 - (1.0 - l.y) / uGrid.y);
    return ph_grade(texture2D(uAtlas, a, bias).rgb);
  }`;

/**
 * Nền ảnh phủ kín màn hình, vẽ trước mọi vật khác: chính là tấm ảnh chính mà preloader vừa dừng lại.
 * Nhờ vậy khi lớp ảnh của preloader tan đi, bên dưới là cùng một bức ảnh, cùng độ zoom và màu, nên chuyển cảnh liền mạch.
 * Các giọt kính và chữ kính nằm trên nền này nên bẻ cong chính bức ảnh đó.
 * Trả về null nếu preloader không có ảnh (khi đó phần mở màn dùng nền đen phẳng).
 */
export function createPhotoStage(camera) {
  if (!filmAtlas.texture) return null;
  const uniforms = {
    uAtlas: { value: filmAtlas.texture },
    uGrid: { value: new THREE.Vector2(filmAtlas.cols, filmAtlas.rows) },
    uN: { value: filmAtlas.count },
    uAspect: { value: camera.aspect },
    uTime: { value: 0 },
    uZoom: { value: 1.06 },   // khớp độ zoom của ảnh cuối trong preloader
    uBg: { value: 0 },        // độ nhoè của nền (lấy nét)
    uDim: { value: 1 },       // độ sáng của nền
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      ${PHOTO_GLSL}
      uniform float uDim;
      varying vec2 vUv;
      float st_hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float fr = floor(uTime * 24.0);
        vec3 c = photo(vUv, uBg);
        float vg = 1.0 - smoothstep(0.15, 1.2, length((vUv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.1)));
        c *= mix(0.3, 1.15, vg);                                   // cùng độ tối mép như cuộn phim của preloader
        c *= uDim * (0.95 + 0.1 * ph_hash(fr * 1.7));              // nhấp nháy rất nhẹ
        c += (st_hash2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.07; // hạt phim
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return {
    mesh,
    uniforms,
    /** cập nhật tỉ lệ màn hình mỗi khung */
    update() { uniforms.uAspect.value = camera.aspect; },
    /** giải phóng nền ảnh và ảnh phim của preloader */
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      filmAtlas.texture?.dispose();
      filmAtlas.texture = null;
    },
  };
}