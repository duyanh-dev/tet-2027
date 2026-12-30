import * as THREE from 'three';
import { filmAtlas } from './preloader.js';

/**
 * GLSL phông ảnh panorama (xem hàm photo bên dưới): lấy ảnh của preloader theo hướng nhìn thật của camera, cùng màu phim cũ như cuộn phim của preloader. bias = độ nhoè (mip).
 */
const PHOTO_GLSL = `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform float uN, uAspect, uTime, uBg, uYaw, uPitch, uBank, uTanH, uTanV, uWph, uWpv;
  float ph_hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  vec3 ph_grade(vec3 c){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.6);
    c *= vec3(1.12, 0.98, 0.78);
    c = mix(c, c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0)), 0.5);
    c += (1.0 - l) * vec3(0.0, 0.03, 0.04);
    return clamp(c * 0.94 + 0.03, 0.0, 1.0);
  }
  float ph_mirror(float v){ return 1.0 - abs(1.0 - mod(v, 2.0)); }
  /* phông panorama: các ảnh xếp thành một vòng tròn bao quanh người xem, ảnh chính ở hướng nhìn ban đầu.
     Từ mỗi điểm trên màn hình tính ra hướng nhìn thật trong không gian (theo hướng nhìn, độ nghiêng và độ xoay của camera),
     rồi lấy đúng chỗ của vòng ảnh ở hướng đó. Nên khi camera lượn quanh chữ, cả bức tường ảnh trượt ngang qua như môi trường thật. */
  vec3 photo(vec2 s, float bias){
    vec2 nd = (s - 0.5) * 2.0;
    vec2 q = vec2(nd.x * uAspect, nd.y);
    float cb = cos(uBank), sb = sin(uBank);
    q = vec2(cb * q.x - sb * q.y, sb * q.x + cb * q.y);       // camera nghiêng thì phông nghiêng theo
    nd = vec2(q.x / uAspect, q.y);
    float a = uYaw - atan(nd.x * uTanH);                       // góc phương vị của hướng nhìn qua điểm này
    float e = uPitch + atan(nd.y * uTanV);                     // góc ngẩng/cúi
    float slot = 6.2831853 / uN;
    float f = (a - 3.14159265) / slot;                         // ảnh số 0 nằm đúng hướng nhìn ban đầu
    float idx = floor(f + 0.5);
    float da = (f - idx) * slot;
    vec2 l = clamp(vec2(ph_mirror(0.5 + da / uWph), ph_mirror(0.5 + e / uWpv)), 0.03, 0.97);
    float id = mod(idx, uN);
    float cx = mod(id, uGrid.x), cy = floor(id / uGrid.x);
    return ph_grade(texture2D(uAtlas, vec2((cx + l.x) / uGrid.x, 1.0 - (cy + 1.0 - l.y) / uGrid.y), bias).rgb);
  }`;

/**
 * Phông ảnh phủ kín màn hình: chính là tấm ảnh chính mà preloader vừa dừng lại (cùng độ zoom, cùng màu, cùng hạt phim),
 * nên khi lớp ảnh của preloader tan đi, bên dưới là cùng một bức ảnh, không có điểm cắt.
 * Phông là một vòng ảnh bao quanh người xem (panorama): các ảnh của preloader xếp quanh một vòng tròn, ảnh chính ở hướng nhìn ban đầu.
 * Mỗi điểm trên màn hình lấy đúng chỗ của vòng ảnh theo hướng nhìn thật của camera (uYaw, uPitch, uBank), nên khi camera lượn quanh chữ
 * cả bức tường ảnh trượt ngang qua phía sau như môi trường thật, và người xem thấy rõ là CAMERA đang chuyển động. Chữ 3D và hạt nước vẽ ĐÈ LÊN phông.
 * Trên ảnh có một "lỗ" tròn ở đúng chỗ bụng chữ "o" (uHoleC, uHoleR, uHoleX): nhìn qua lỗ là thế giới Tết 3D thật phía sau,
 * lúc đầu phủ màu phim cũ (uTint), mép lỗ là một viền kính mảnh và ảnh hơi phồng ra như thấu kính.
 * Lỗ được đặt theo phối cảnh thật nên khi camera bay vào chữ "o" lỗ nở ra tự nhiên, tới khi phủ kín màn hình.
 * Vẽ sau thế giới (renderOrder 500) và trước chữ 3D (1000). Trả về null nếu preloader không có ảnh.
 */
export function createPhotoStage(camera) {
  if (!filmAtlas.texture) return null;
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const tanV = Math.tan(vfov / 2);
  const Wpv = vfov / 0.78;                           // góc dọc mà một tấm ảnh phủ: lúc đầu màn hình thấy khoảng 78% chiều cao ảnh, giống khung của preloader
  const uniforms = {
    uAtlas: { value: filmAtlas.texture },
    uGrid: { value: new THREE.Vector2(filmAtlas.cols, filmAtlas.rows) },
    uN: { value: filmAtlas.count },
    uAspect: { value: camera.aspect },
    uYaw: { value: Math.PI },                       // hướng nhìn ngang của camera (phương vị)
    uPitch: { value: 0 },                           // độ ngẩng/cúi của camera
    uBank: { value: 0 },                            // độ nghiêng (roll) của camera
    uTanH: { value: tanV * camera.aspect },
    uTanV: { value: tanV },
    uWph: { value: Wpv * 1.6 },                     // góc ngang mà một tấm ảnh phủ (ảnh tỉ lệ 1.6)
    uWpv: { value: Wpv },
    uTime: { value: 0 },
    uBg: { value: 0 },                              // độ nhoè của ảnh (lấy nét)
    uDim: { value: 1 },                             // độ sáng của ảnh
    uTint: { value: 0.6 },                          // phủ màu phim cũ lên thế giới nhìn qua lỗ (0 = màu đầy đủ)
    uHoleC: { value: new THREE.Vector2(0.5, 0.5) }, // tâm lỗ trên màn hình (0..1)
    uHoleR: { value: 0 },                           // bán kính lỗ, đơn vị chiều cao màn hình
    uHoleX: { value: 1 },                           // co theo chiều ngang khi nhìn nghiêng (lỗ thành hình elip)
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      ${PHOTO_GLSL}
      uniform float uDim, uTint, uHoleR, uHoleX;
      uniform vec2 uHoleC;
      varying vec2 vUv;
      float st_hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float fr = floor(uTime * 24.0);

        /* lỗ tròn (hơi elip khi nhìn nghiêng) ở bụng chữ "o" */
        vec2 hd = (vUv - uHoleC) * vec2(uAspect, 1.0);
        hd.x /= uHoleX;
        float len = length(hd);
        float dd = len - uHoleR;
        vec2 dir = hd / (len + 1e-4);
        float on = step(0.0005, uHoleR);
        float inside = (1.0 - smoothstep(-0.0015, 0.0015, dd)) * on;

        /* thấu kính: ảnh phồng nhẹ ra ngoài ở sát mép lỗ */
        float lens = exp(-pow(max(dd, 0.0) / 0.035, 2.0)) * on;
        vec2 ps = vUv - vec2(dir.x * uHoleX / uAspect, dir.y) * lens * 0.01;
        vec3 c = photo(ps, uBg);
        float vg = 1.0 - smoothstep(0.15, 1.2, length((vUv - 0.5) * vec2(uAspect, 1.0) * vec2(1.0, 1.1)));
        c *= mix(0.3, 1.15, vg);                                       // tối mép như đèn máy chiếu, cùng công thức với preloader
        c *= uDim * (0.95 + 0.1 * ph_hash(fr * 1.7));
        c += (st_hash2(gl_FragCoord.xy + fr * 17.0) - 0.5) * 0.07;     // hạt phim

        /* viền kính mảnh ôm mép lỗ */
        vec3 warm = vec3(1.0, 0.88, 0.65);
        float rim = exp(-pow(dd / 0.006, 2.0)) * on;
        float lit = 0.5 + 0.5 * dot(dir, vec2(0.6, -0.8));
        float rimA = clamp(rim * (0.3 + 0.9 * lit), 0.0, 1.0);
        vec3 outCol = c + warm * rimA * (1.0 - inside);

        /* trong lỗ: thấy thế giới phía sau, phủ màu phim cũ (uTint) rồi bung ra đủ màu, giữ lại viền kính */
        float aIn = max(rimA, uTint);
        vec3 cIn = mix(vec3(0.42, 0.33, 0.24), vec3(1.0, 0.92, 0.75) * (0.55 + 0.45 * lit), clamp(rimA / max(aIn, 1e-3), 0.0, 1.0));
        gl_FragColor = vec4(mix(outCol, cIn, inside), 1.0 - inside * (1.0 - aIn));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 500;
  return {
    mesh,
    uniforms,
    /** mỗi khung: cập nhật tỉ lệ màn hình */
    update() { uniforms.uAspect.value = camera.aspect; uniforms.uTanH.value = uniforms.uTanV.value * camera.aspect; },
    /** đặt lỗ: tâm (0..1), bán kính (đơn vị chiều cao màn hình), hệ số co theo chiều ngang */
    setHole(c, r, xs = 1) {
      uniforms.uHoleC.value.set(c[0], c[1]);
      uniforms.uHoleR.value = r;
      uniforms.uHoleX.value = xs;
    },
    /** giải phóng nền ảnh và ảnh phim của preloader */
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      filmAtlas.texture?.dispose();
      filmAtlas.texture = null;
    },
  };
}