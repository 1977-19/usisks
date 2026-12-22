import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mats = new Map();
export function mat(color, opt) {
  const k = color + JSON.stringify(opt || '');
  if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color, ...opt }));
  return mats.get(k);
}
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const FONT = '"Songti SC","STSong","Noto Serif CJK SC",serif';
export function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m); o.position.set(x, y, z); parent?.add(o); return o;
}
const boxes = new Map(), cyls = new Map();
export function box(w, h, d, m, x, y, z, p) {
  const k = [w, h, d] + ''; if (!boxes.has(k)) boxes.set(k, new THREE.BoxGeometry(w, h, d));
  return mesh(boxes.get(k), m, x, y, z, p);
}
export function cyl(rt, rb, h, m, x, y, z, p, seg = 12) {
  const k = [rt, rb, h, seg] + ''; if (!cyls.has(k)) cyls.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
  return mesh(cyls.get(k), m, x, y, z, p);
}
