import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rnd, mat, canvasTex, FONT, mesh, box, cyl } from './util.js';

const grain = (base, dark) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.strokeStyle = dark; g.globalAlpha = rnd(.05, .25); g.lineWidth = rnd(.5, 3); const y = rnd(0, h); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd(-6, 6), 170, y + rnd(-6, 6), w, y); g.stroke(); }
});
const tiles = (base, line, rep) => canvasTex(256, 256, (g, w) => {
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < .5 ? '#fff' : '#000'; g.globalAlpha = .06; g.fillRect(rnd(0, w), rnd(0, w), 2, 2); }
  g.globalAlpha = 1; g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, w, w);
}, rep);
const tm = map => new THREE.MeshLambertMaterial({ map });
export const M = {};
function initMats() {
  M.wood = tm(grain('#6b2f1d', '#2a0d06')); M.wood2 = tm(grain('#8a4a2a', '#3a1a0a')); M.dark = tm(grain('#43190f', '#160503'));
  M.wall = mat(0xd9c49c); M.green = tm(tiles('#3c5540', '#3c5540', [3, 2])); M.floor = tm(tiles('#b89c74', '#7c6648', [14, 24])); M.stone = tm(tiles('#77736b', '#4d4a45', [10, 8]));
}

// 静态场景按材质合并，减少绘制次数
function bake(group) {
  group.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group();
  group.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); } });
  for (const [m, list] of by) out.add(new THREE.Mesh(mergeGeometries(list), m));
  return out;
}
export function signTex(lines, o = {}) {
  return canvasTex(o.w || 512, o.h || 128, (g, w, h) => {
    if (o.bg !== null) { g.fillStyle = o.bg || '#efe2c2'; g.fillRect(0, 0, w, h); g.strokeStyle = o.border || '#6b2f1d'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${o.size || 72}px ${FONT}`;
    if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = 8; g.strokeText(lines, w / 2, h / 2 + 4); }
    g.fillStyle = o.color || '#2a120a'; g.fillText(lines, w / 2, h / 2 + 4);
  });
}
export function plane(w, h, tex, x, y, z, p, transparent) {
  return mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, toneMapped: false }), x, y, z, p);
}

export function buildCourt(scene) {
  initMats();
  const s = new THREE.Group(), court = new THREE.Group(); scene.add(court);
  mesh(new THREE.PlaneGeometry(14, 22), M.floor, 0, 0, -3, court).rotation.x = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(14, 22), mat(0xcdbf9f), 0, 6.2, -3, court).rotation.x = Math.PI / 2;
  // 天窗与横梁
  for (let z = -12; z <= 6; z += 2.2) { box(14, .28, .2, M.dark, 0, 6.05, z, s); for (let x = -5; x <= 5; x += 2.5) box(1.7, .02, 1.6, mat(0xffffff, { emissive: 0xfff4d8 }), x, 6.18, z + 1.1, s); }
  for (let x = -6.25; x <= 6.3; x += 2.5) box(.16, .24, 22, M.dark, x, 6.08, -3, s);
  // 墙：后墙留门洞
  box(5.9, 6.2, .3, M.wall, -4.05, 3.1, -13.1, s); box(5.9, 6.2, .3, M.wall, 4.05, 3.1, -13.1, s); box(2.2, 3.4, .3, M.wall, 0, 4.5, -13.1, s);
  for (const x of [-7.15, 7.15]) box(.3, 6.2, 22, M.wall, x, 3.1, -3, s);
  box(14, 6.2, .3, M.wall, 0, 3.1, 7.1, s);
  for (const side of [-1, 1]) {
    box(.12, 1.7, 20, M.wood, side * 6.97, .85, -3, s); box(.2, .14, 20, M.dark, side * 6.93, 1.75, -3, s);
    for (let z = -12.5; z <= 6; z += 2.6) box(.3, 6.2, .34, M.wood, side * 6.95, 3.1, z, s);
    for (let z = -11.2; z <= 3; z += 2.6) { box(.06, 2.2, 1.5, mat(0xfff8e6, { emissive: 0xbfae88 }), side * 6.96, 3.7, z, s); for (let y = 2.8; y < 4.8; y += .22) box(.08, .03, 1.5, M.wood2, side * 6.93, y, z, s); box(.1, .12, 1.7, M.dark, side * 6.93, 4.85, z, s); box(.1, .12, 1.7, M.dark, side * 6.93, 2.55, z, s); }
  }
  for (const x of [-6.8, -4.4, -1.35, 1.35, 4.4, 6.8]) box(.26, 6.2, .14, M.wood, x, 3.1, -12.9, s);
  for (const x of [-4.05, 4.05]) { box(5.9, 1.7, .1, M.wood, x, .85, -12.9, s); box(5.9, .14, .16, M.dark, x, 1.75, -12.9, s); box(5.9, .2, .2, M.dark, x, 4.3, -12.9, s); }
  for (const x of [-4.3, 4.3]) { box(1.5, 2.7, .12, M.dark, x, 1.35, -12.85, s); for (const dx of [-.34, .34]) box(.56, 2.2, .06, M.wood2, x + dx, 1.3, -12.78, s); }
  box(2.5, .24, .2, M.dark, 0, 2.92, -12.9, s); for (const x of [-1.2, 1.2]) box(.2, 2.9, .2, M.dark, x, 1.45, -12.9, s);
  // 旁听席台阶与栏杆
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) box(5.4, .18 * (i + 1), 1.3, M.wood2, sx * 3.75, .09 * (i + 1), -7.3 - i * 1.4, s);
  for (const sx of [-1, 1]) { box(5.6, .1, .14, M.wood2, sx * 4, 1.05, -5.6, s); box(5.6, .14, .1, M.dark, sx * 4, .12, -5.6, s); for (let x = 1.25; x <= 6.8; x += .24) cyl(.035, .035, .95, M.wood, sx * x, .55, -5.6, s, 6); box(.18, 1.25, .18, M.dark, sx * 1.15, .62, -5.6, s); }
  // 两侧席位
  for (const sx of [-1, 1]) { box(1.3, .9, 2.6, M.wood, sx * 5.4, .45, -2.2, s); box(1.45, .08, 2.75, M.wood2, sx * 5.4, .94, -2.2, s); box(.5, .06, .7, mat(0xe8e2d0), sx * 5.3, 1.01, -1.8, s); }
  // 书记员桌
  box(2, .7, .8, M.wood, 0, .35, .2, s); box(2.15, .08, .95, M.dark, 0, .74, .2, s);
  court.add(bake(s));
  plane(.55, .2, signTex('出口', { bg: '#0d6b3a', color: '#fff', border: '#0d6b3a', w: 256, h: 96, size: 60 }), -4.3, 3, -12.75, court);
  plane(.55, .2, signTex('出口', { bg: '#0d6b3a', color: '#fff', border: '#0d6b3a', w: 256, h: 96, size: 60 }), 4.3, 3, -12.75, court);
  plane(2.6, .55, signTex('抽象人民法庭', { w: 640, h: 136, bg: '#43190f', color: '#f1d58a', border: '#c9a24a' }), 0, 4.95, -12.9, court);
  const clock = plane(.7, .7, canvasTex(128, 128, g => { g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#3a1a0a'; g.stroke(); g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(92, 76); g.stroke(); }), 0, 3.9, -12.9, court, true);
  // 大门（可撞开）
  const doors = [-1, 1].map(sx => { const h = new THREE.Group(); h.position.set(sx * 1.1, 0, -13); court.add(h); box(1.08, 2.8, .12, M.wood2, -sx * .55, 1.4, 0, h); box(.7, 1.1, .14, M.dark, -sx * .55, 1.9, 0, h); box(.7, .9, .14, M.dark, -sx * .55, .7, 0, h); cyl(.04, .04, .3, 0xc9a24a, -sx * .95, 1.35, .1, h, 8); return h; });
  plane(2.2, 3.4, canvasTex(8, 64, c => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#6b4a2c'); gr.addColorStop(1, '#f6dca4'); c.fillStyle = gr; c.fillRect(0, 0, 8, 64); }), 0, 1.7, -14.6, court);
  // 被告席
  const dock = new THREE.Group(); court.add(dock); dock.position.set(0, 0, -3.3);
  box(1.3, 1.02, .12, M.wood, 0, .51, .45, dock); box(1.45, .1, .24, M.dark, 0, 1.05, .45, dock); box(.9, .6, .14, M.dark, 0, .5, .47, dock);
  for (const x of [-.64, .64]) box(.1, 1.02, .9, M.wood, x, .51, 0, dock);
  box(.62, 1.2, .5, M.wood2, 1.25, .6, .2, dock); box(.7, .06, .58, M.dark, 1.25, 1.23, .2, dock);
  return { court, doors, dock, clock };
}

export function buildBench(scene) {
  const g = new THREE.Group(), s = new THREE.Group(); scene.add(g);
  box(7.4, .14, 1.85, M.wood, 0, 1.42, 2.55, s); box(7.1, .03, 1.6, M.green, 0, 1.5, 2.55, s);
  box(7.4, .1, .12, M.dark, 0, 1.52, 3.46, s); box(7.4, .1, .12, M.dark, 0, 1.52, 1.66, s);
  box(7.2, 1.36, .14, M.wood, 0, .68, 1.75, s); for (let x = -3; x <= 3; x += 1.2) box(.9, .9, .06, M.dark, x, .68, 1.66, s);
  box(7.6, .5, 1.6, M.wood2, 0, .25, 4.3, s); box(9, .02, 2.4, M.stone, 0, .02, 5.6, s);
  for (let i = 0; i < 3; i++) box(.5, .09, .36, [0x6d1d1d, 0x1e2c48, 0x33291c][i], -1.22, 1.56 + i * .09, 2.05, s);
  for (const x of [-.6, .72]) { cyl(.07, .08, .03, 0x111111, x, 1.53, 1.95, s); const n = cyl(.012, .012, .34, 0x222222, x, 1.68, 1.97, s, 6); n.rotation.x = .25; box(.05, .05, .09, 0x111111, x, 1.85, 2.02, s); }
  g.add(bake(s));
  const paper = canvasTex(128, 160, c => { c.fillStyle = '#f2ead6'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#6a6256'; for (let y = 18; y < 150; y += 12) c.fillRect(12, y, rnd(60, 104), 3); });
  const p = plane(.34, .44, paper, -.93, 1.53, 2.95, g); p.rotation.set(-Math.PI / 2, 0, .2);
  // 五个判决木钮
  const defs = [['free', '无罪', 0x2e4a2c, -.52, 2.52], ['minus', '−5年', 0x26344f, -.27, 2.4], ['plus', '+5年', 0x8a4420, 0, 2.34], ['ok', '宣判', 0x8a6a1e, .27, 2.4], ['death', '死刑', 0x6b1616, .52, 2.52]];
  const buttons = defs.map(([id, label, color, x, z]) => {
    const b = new THREE.Group(); b.position.set(x, 1.52, z); g.add(b);
    cyl(.15, .165, .05, M.wood2, 0, .025, 0, b, 24);
    const top = new THREE.Group(); b.add(top); cyl(.112, .12, .07, mat(color), 0, .075, 0, top, 24);
    const l = plane(.25, .11, signTex(label, { bg: null, w: 256, h: 112, size: 68, color: '#fff6df', stroke: '#1b0b05' }), 0, .165, .03, top, true); l.rotation.x = -.55;
    b.userData = { id, top, press: 0 }; return b;
  });
  const hint = plane(.42, .1, signTex('敲圆木判决', { w: 384, h: 92, size: 50 }), 0, 1.53, 2.68, g); hint.rotation.x = -1.0;
  const board = plane(.72, .2, signTex('监禁 0年', { w: 460, h: 128 }), 0, 1.74, 1.9, g);
  const close = plane(.27, .14, signTex('闭庭', { w: 256, h: 132, color: '#8b1e1e' }), .62, 1.66, 2.0, g);
  close.userData.id = 'close';
  let last = 0;
  return { g, buttons, board, close, hint, setYears(n) { if (n === last) return; last = n; board.material.map.dispose(); board.material.map = signTex(`监禁 ${n}年`, { w: 460, h: 128, color: n ? '#7a1710' : '#2a120a' }); } };
}

export function buildCorridor(scene) {
  const g = new THREE.Group(), s = new THREE.Group(); g.position.x = 100; g.visible = false; scene.add(g);
  mesh(new THREE.PlaneGeometry(6, 36), M.floor, 0, 0, -18, g).rotation.x = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(6, 36), mat(0xf1e6cd), 0, 4.4, -18, g).rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) {
    box(.3, 4.4, 36, M.wall, sx * 3.15, 2.2, -18, s); box(.12, 1.4, 36, M.wood, sx * 2.98, .7, -18, s);
    for (let z = -3; z > -34; z -= 5) { box(.14, 2.5, 1.2, M.dark, sx * 2.96, 1.25, z, s); box(.2, 4.4, .3, M.wood, sx * 2.96, 2.2, z - 2.5, s); box(.5, .45, 1.4, M.wood2, sx * 2.6, .23, z - 2.5, s); }
  }
  for (let z = -2; z > -35; z -= 4) { box(6, .2, .2, M.dark, 0, 4.3, z, s); box(1.6, .02, 1.2, mat(0xffffff, { emissive: 0xfff4d8 }), 0, 4.38, z - 2, s); }
  box(6, 4.4, .3, M.wall, 0, 2.2, 1, s); box(2, 4.4, .3, M.wall, -2.2, 2.2, -35, s); box(2, 4.4, .3, M.wall, 2.2, 2.2, -35, s); box(2.4, 1.4, .3, M.wall, 0, 3.7, -35, s);
  g.add(bake(s));
  plane(2.4, 3, canvasTex(64, 64, c => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(1, '#ffe2a0'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }), 0, 1.5, -35.3, g);
  plane(1.2, .38, signTex('自由出口', { bg: '#0d6b3a', color: '#fff', border: '#0d6b3a', w: 384, h: 120 }), 0, 3.4, -34.8, g);
  const gate = new THREE.Group(); g.add(gate); for (let x = -1.1; x <= 1.15; x += .22) cyl(.035, .035, 3, 0x333333, x, 1.5, -34.7, gate, 8); box(2.4, .1, .1, 0x333333, 0, 2.4, -34.7, gate);
  for (const [i, t] of ['禁止抽象', '今日宜发疯', '请保持高雅', '爱你老己', '蒜鸟办公室'].entries()) { const sx = i % 2 ? 1 : -1; const p = plane(1.2, .34, signTex(t, { w: 420, h: 120 }), sx * 2.9, 2.6, -5.5 - i * 5.5, g); p.rotation.y = -sx * Math.PI / 2; }
  return { g, gate };
}

export function chair() {
  const g = new THREE.Group();
  box(.5, .08, .46, mat(0x31464a), 0, .46, 0, g); box(.5, .5, .07, mat(0x31464a), 0, .75, -.22, g);
  box(.56, .06, .08, M.wood2, 0, 1.03, -.23, g); for (const x of [-.27, .27]) { box(.05, .66, .06, M.wood2, x, .33, .2, g); box(.05, 1.02, .06, M.wood2, x, .51, -.23, g); }
  return g;
}
let crackTex;
export function crack(p, pos, normal, size = 1.3) {
  crackTex ||= canvasTex(256, 256, g => {
    g.strokeStyle = '#140a05'; g.lineCap = 'round';
    for (let i = 0; i < 11; i++) { let x = 128, y = 128, a = i / 11 * 6.28 + rnd(-.2, .2); for (let j = 0; j < 5; j++) { g.lineWidth = 6 - j; g.beginPath(); g.moveTo(x, y); a += rnd(-.6, .6); x += Math.cos(a) * rnd(12, 30); y += Math.sin(a) * rnd(12, 30); g.lineTo(x, y); g.stroke(); } }
    g.fillStyle = '#140a05'; g.beginPath(); g.arc(128, 128, 14, 0, 7); g.fill();
  });
  const m = plane(size, size, crackTex, pos.x, pos.y, pos.z, p, true); m.material.depthWrite = false; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2;
  m.lookAt(m.getWorldPosition(V()).add(normal)); m.rotateZ(rnd(0, 6)); return m;
}
