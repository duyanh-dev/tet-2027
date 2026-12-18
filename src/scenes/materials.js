import * as THREE from 'three';

/** Vàng champagne cho chi tiết nhỏ */
export const gold = new THREE.MeshStandardMaterial({ color: 0xd9b77c, metalness: 1, roughness: 0.22 });
/** Trắng ngọc trai */
export const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe9e3da, metalness: 0.25, roughness: 0.28, clearcoat: 1 });
/** Kính lỏng, tint là màu ánh bên trong */
export const glass = (tint = 0xffffff, extra) => new THREE.MeshPhysicalMaterial({ color: tint, transmission: 1, thickness: 0.8, ior: 1.38, roughness: 0.06, clearcoat: 1, iridescence: 0.35, ...extra });

/** Tạo canvas texture, draw là hàm vẽ nội dung */
export function canvasTexture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  draw?.(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { ctx, texture };
}