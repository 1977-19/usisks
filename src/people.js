import * as THREE from 'three';
import { V, rnd, pick, mesh, box, cyl } from './util.js';
const sphere = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 12);
const ball = (r, c, x, y, z, p, sx = 1, sy = 1, sz = 1) => { const m = mesh(sphere, c, x, y, z, p); m.scale.set(r * sx, r * sy, r * sz); return m; };
const SKIN = [0xf0c8a0, 0xe5b48c, 0xd9a47c, 0xf5d3b3], HAIR = [0x1c1410, 0x2e1f16, 0x4a3020, 0x777777, 0x0d0d0d];
const SHIRT = [0x2b3446, 0x6d7560, 0xd8d5cc, 0x7b4a3a, 0x3f5d63, 0x8c8478, 0x222222, 0xa9b6c4, 0x8a3a35];
const PANTS = [0x1e2430, 0x3a3328, 0x222222, 0x55503f];

export function makePerson(o = {}) {
  const skin = o.skin ?? pick(SKIN), shirt = o.shirt ?? pick(SHIRT), pants = o.pants ?? pick(PANTS), hair = o.hair ?? pick(HAIR);
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.95; root.add(body);
  const torso = cyl(.24, .18, .62, shirt, 0, .31, 0, body, 10); torso.scale.z = .62;
  box(.34, .14, .22, pants, 0, -.02, 0, body);
  box(.1, .2, .02, 0xf4f1ea, 0, .52, .14, body); box(.045, .28, .02, o.tie ?? pick([0x8b1e1e, 0x1d2f55, 0x111111]), 0, .42, .155, body);
  const head = new THREE.Group(); head.position.y = .66; body.add(head);
  cyl(.06, .07, .1, skin, 0, .02, 0, head, 8);
  ball(.155, skin, 0, .18, 0, head, .94, 1.08, .94);
  ball(.165, hair, 0, .23, -.025, head, .98, .9, .98);
  if (o.long ?? Math.random() < .3) box(.3, .26, .12, hair, 0, .1, -.09, head);
  for (const s of [-1, 1]) { ball(.02, 0x161210, s * .055, .2, .138, head); box(.065, .012, .012, hair, s * .055, .245, .142, head); }
  const mouth = ball(.026, 0x5a1d18, 0, .11, .136, head, 1.2, .55, .5);
  const limb = (x, y, len, r, c, end, endC, parent) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
    cyl(r, r * .85, len, c, 0, -len / 2, 0, g, 8);
    if (end === 'hand') ball(.055, endC, 0, -len - .02, 0, g, .9, 1.2, .6); else box(.13, .08, .24, endC, 0, -len, .05, g);
    return g;
  };
  const arms = [-1, 1].map(s => { const a = limb(s * .28, .57, .6, .065, shirt, 'hand', skin, body); a.rotation.z = s * .1; return a; });
  const legs = [-1, 1].map(s => limb(s * .1, -.04, .86, .085, pants, 'shoe', 0x14100e, body));
  if (o.police) {
    cyl(.17, .16, .09, 0x14171f, 0, .36, 0, head, 14); box(.22, .02, .12, 0x14171f, 0, .32, .15, head); ball(.028, 0xd9b44a, 0, .37, .17, head);
    box(.37, .07, .25, 0x111111, 0, .03, 0, body); box(.08, .09, .02, 0xd9b44a, -.12, .45, .15, body);
  }
  if (o.wear) wear(o.wear, head, body);
  root.scale.setScalar(o.scale ?? rnd(.95, 1.05));
  return { root, body, head, arms, legs, mouth, state: 'idle', vel: V(), spin: V(), t: rnd(0, 9), hp: o.hp ?? 1, police: !!o.police, mood: 0, cool: rnd(1, 2.5), scale: root.scale.x };
}

function wear(k, head, body) {
  const C = (r, h, c, x, y, z, p) => { const m = mesh(cone, c, x, y, z, p); m.scale.set(r, h, r); return m; };
  if (k === 'cat') { for (const s of [-1, 1]) { C(.075, .16, 0xf2a03d, s * .1, .4, 0, head); box(.14, .006, .006, 0x222222, s * .13, .15, .14, head); } }
  if (k === 'melon') { ball(.25, 0x2f7d32, 0, .34, -.02, head, 1, .8, 1); for (let i = 0; i < 6; i++) { const s = mesh(new THREE.TorusGeometry(.25, .012, 4, 20, Math.PI), 0x174a1c, 0, .34, -.02, head); s.rotation.y = i * .52; s.scale.y = .8; } }
  if (k === 'cone') { C(.19, .5, 0xff6a13, 0, .58, 0, head); cyl(.09, .11, .08, 0xffffff, 0, .55, 0, head); box(.42, .04, .42, 0xff6a13, 0, .33, 0, head); }
  if (k === 'pot') { cyl(.21, .21, .2, 0x9aa0a6, 0, .37, 0, head, 16); box(.3, .05, .06, 0x333333, .28, .38, 0, head); }
  if (k === 'bag') { box(.38, .42, .36, 0xc49a62, 0, .21, 0, head); for (const s of [-1, 1]) ball(.045, 0x14100e, s * .08, .24, .18, head, 1, 1.3, .3); box(.16, .025, .01, 0x14100e, 0, .12, .185, head); }
  if (k === 'tv') { box(.55, .42, .34, 0x6b4a35, 0, .24, 0, head); box(.42, .3, .02, 0x8fe0d0, -.02, .24, .175, head); for (const s of [-1, 1]) { box(.05, .07, .01, 0x123b36, s * .09, .27, .19, head); const a = cyl(.008, .008, .28, 0x333333, s * .09, .56, 0, head, 6); a.rotation.z = -s * .5; } box(.16, .025, .01, 0x123b36, -.02, .15, .19, head); }
  if (k === 'bird') { C(.06, .18, 0xf5a623, 0, .15, .23, head).rotation.x = Math.PI / 2; C(.05, .2, 0xd43a2f, 0, .45, 0, head); }
  if (k === 'broc') { for (let i = 0; i < 11; i++) ball(rnd(.1, .14), 0x3f8f3a, rnd(-.17, .17), rnd(.36, .52), rnd(-.12, .08), head); }
  if (k === 'banana') { const b = mesh(new THREE.TorusGeometry(.2, .05, 8, 16, 2.2), 0xffe14a, .1, .12, .08, head); b.rotation.set(0, Math.PI / 2, -1.1); }
  if (k === 'penguin') { ball(.34, 0x14171f, 0, .26, -.06, body, 1, 1.25, .75); ball(.27, 0xf4f4f0, 0, .22, .08, body, .9, 1.2, .55); C(.06, .15, 0xf5a623, 0, .15, .2, head).rotation.x = Math.PI / 2; }
  if (k === 'lobster') { for (const s of [-1, 1]) { ball(.13, 0xd8361f, s * .5, .35, .05, body, .9, 1.3, .6); const a = cyl(.008, .008, .4, 0xd8361f, s * .08, .55, .05, head, 6); a.rotation.z = -s * .6; } ball(.12, 0xd8361f, 0, .38, 0, head, 1.3, .8, 1.2); }
  if (k === 'dino') { ball(.3, 0x58b847, 0, .2, 0, body, 1.1, 1.3, 1); ball(.2, 0x58b847, 0, .3, -.03, head, 1.1, 1, 1.1); C(.12, .6, 0x58b847, 0, -.1, -.45, body).rotation.x = -2; for (let i = 0; i < 4; i++) C(.05, .12, 0xf2d13d, 0, .55 - i * .17, -.3, body).rotation.x = -1.3; }
}

// 姿势与动画
export function animate(p, dt) {
  p.t += dt; const [al, ar] = p.arms, [ll, lr] = p.legs, t = p.t, k = Math.min(1, dt * 12);
  const set = (j, x, z) => { j.rotation.x += (x - j.rotation.x) * k; j.rotation.z += (z - j.rotation.z) * k; };
  if (p.state === 'idle' || p.state === 'sit') {
    const sit = p.state === 'sit';
    set(ll, sit ? -1.45 : 0, 0); set(lr, sit ? -1.45 : 0, 0); set(al, sit ? -.5 : 0, -.1); set(ar, sit ? -.5 : 0, .1);
    p.body.position.y = (sit ? .58 : .95) + Math.sin(t * 2) * .008; p.head.rotation.y = Math.sin(t * .6) * .25; p.head.rotation.z = 0;
  } else if (p.state === 'angry') {
    set(ll, 0, 0); set(lr, 0, 0); set(al, -2.6 + Math.sin(t * 11) * .5, -.3); set(ar, -.3, .4); p.body.position.y = .95 + Math.abs(Math.sin(t * 7)) * .05; p.head.rotation.y = 0;
  } else if (p.state === 'hands') { // 抱头
    set(al, -2.9, .45); set(ar, -2.9, -.45); set(ll, 0, 0); set(lr, 0, 0); p.head.rotation.z = Math.sin(t * 9) * .12; p.body.position.y = .95;
  } else if (p.state === 'tpose') {
    set(al, 0, -1.57); set(ar, 0, 1.57); set(ll, 0, -.12); set(lr, 0, .12); p.body.position.y = .95;
  } else if (p.state === 'dance') {
    set(al, Math.sin(t * 9) * 1.2 - 1, -1.1); set(ar, -Math.sin(t * 9) * 1.2 - 1, 1.1); set(ll, Math.sin(t * 9) * .5, 0); set(lr, -Math.sin(t * 9) * .5, 0);
    p.body.rotation.y += dt * 7; p.body.position.y = .95 + Math.abs(Math.sin(t * 9)) * .18;
  } else if (p.state === 'walk') {
    const s = Math.sin(t * 9) * .7; set(ll, s, 0); set(lr, -s, 0); set(al, -s - .3, -.15); set(ar, s - .3, .15); p.body.position.y = .95 + Math.abs(s) * .05; p.head.rotation.set(0, 0, 0);
  } else if (p.state === 'punch') {
    set(ar, -1.7, .1); set(al, .4, -.2); set(ll, -.4, 0); set(lr, .3, 0);
  } else if (p.state === 'fly') {
    p.arms.forEach((a, i) => set(a, Math.sin(t * 17 + i * 2) * 1.4 - 1.2, (i ? 1 : -1) * 1.3));
    p.legs.forEach((a, i) => set(a, Math.sin(t * 13 + i * 3) * 1.1, (i ? 1 : -1) * .4));
  } else if (p.state === 'down') {
    set(al, -2.4, -.9); set(ar, -.6, 1.2); set(ll, -.2, -.25); set(lr, .15, .3);
  }
  if (p.state !== 'fly' && p.state !== 'down' && p.state !== 'dance') { p.body.rotation.x *= 1 - k; p.body.rotation.z *= 1 - k; p.body.rotation.y *= 1 - k; }
  p.mouth.scale.y = (p.state === 'angry' || p.state === 'fly' || p.state === 'hands' || p.state === 'tpose') ? .05 : .015;
}
