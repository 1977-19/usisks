import * as THREE from 'three';
import { V, rnd, pick, clamp, box, cyl, mat, mesh } from './util.js';
import { CASES, STORY, PROTEST, CHEER, LIGHT, YELL, TITLES } from './data.js';
import { sfx, unlock, toggleMusic, setFast, haptic } from './audio.js';
import { makePerson, animate } from './people.js';
import { buildCourt, buildBench, buildCorridor, chair, crack, M } from './world.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a0e08);
const camera = new THREE.PerspectiveCamera(75, 1, .1, 90); camera.rotation.order = 'YXZ';
const vm = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(75, 1, .03, 30); // 第一人称双手
for (const s of [scene, vm]) {
  s.add(new THREE.HemisphereLight(0xfff1d8, 0x4a2a1c, 1.75));
  const d = new THREE.DirectionalLight(0xffe2b8, 1.25); d.position.set(3, 6, 4); s.add(d);
}
const stage = document.getElementById('stage');
const SW = () => stage.clientWidth, SH = () => stage.clientHeight, srect = () => stage.getBoundingClientRect();
function resize() {
  const w = SW(), h = SH(); renderer.setSize(w, h, false);
  // 保证竖屏横向视野，横屏/平板不至于过窄
  const fov = clamp(2 * Math.atan(Math.tan(23 * Math.PI / 180) / (w / h)) * 180 / Math.PI, 55, 84);
  for (const c of [camera, vmCam]) { c.aspect = w / h; c.fov = fov; c.updateProjectionMatrix(); }
}
addEventListener('resize', resize); resize();

const { court, doors, dock } = buildCourt(scene), bench = buildBench(scene), hall = buildCorridor(scene);

/* ---------- 双手与木槌 ---------- */
const skinM = mat(0xeec39c), sleeveM = mat(0x17151a);
function makeArm(side) {
  const g = new THREE.Group(); vm.add(g);
  const sleeve = cyl(.075, .11, 1, sleeveM, 0, 0, 0, g, 14), cuff = cyl(.072, .075, .07, mat(0xf2efe8), 0, 0, 0, g, 14);
  const hand = new THREE.Group(); g.add(hand);
  const palm = box(.11, .045, .12, skinM, 0, 0, -.02, hand);
  for (let i = 0; i < 4; i++) { const f = cyl(.014, .013, .1, skinM, -.04 + i * .027, -.008, -.115, hand, 8); f.rotation.x = Math.PI / 2 - .25; }
  const th = cyl(.017, .016, .09, skinM, -side * .07, -.01, -.04, hand, 8); th.rotation.set(Math.PI / 2, 0, side * .7);
  let gavel;
  if (side > 0) {
    gavel = new THREE.Group(); hand.add(gavel); gavel.position.set(0, .02, -.06);
    cyl(.018, .022, .36, M.wood2, 0, .11, 0, gavel, 10);
    const hd = new THREE.Group(); hd.position.y = .31; gavel.add(hd); hd.rotation.x = Math.PI / 2;
    cyl(.062, .062, .17, M.wood, 0, 0, 0, hd, 16); for (const y of [-.07, .07]) cyl(.067, .067, .025, 0xc9a24a, 0, y, 0, hd, 16);
  }
  const rest = V(side * .27, side > 0 ? -.53 : -.56, -1.04), shoulder = V(side * .5, -.82, -.5), pos = rest.clone(); hand.scale.setScalar(.74); cuff.scale.set(.78, 1, .78); sleeve.scale.set(.8, 1, .8);
  return { side, g, sleeve, cuff, hand, gavel, rest, shoulder, pos, target: null, t: 0, dur: .3, swing: 0 };
}
const armL = makeArm(-1), armR = makeArm(1), UP = V(0, 1, 0);
function reach(a, point, dur) { a.target = point; a.t = 0; a.dur = dur; }
function updateArm(a, dt, bob) {
  let k = 0;
  if (a.target) { a.t += dt / a.dur; k = Math.sin(clamp(a.t, 0, 1) * Math.PI); if (a.t >= 1) a.target = null; }
  a.pos.copy(a.rest); if (a.target) a.pos.lerp(a.target, k);
  a.pos.y += bob * (a.side > 0 ? 1 : .7);
  const dir = a.pos.clone().sub(a.shoulder), len = dir.length(); dir.normalize();
  a.sleeve.position.copy(a.shoulder).addScaledVector(dir, (len - .09) / 2); a.sleeve.scale.y = len - .06; a.sleeve.quaternion.setFromUnitVectors(UP, dir);
  a.cuff.position.copy(a.pos).addScaledVector(dir, -.065); a.cuff.quaternion.copy(a.sleeve.quaternion);
  a.hand.position.copy(a.pos); a.hand.quaternion.setFromUnitVectors(V(0, 0, -1), dir.lerp(V(0, .1, -1), .5).normalize());
  if (a.gavel) { a.swing = Math.max(0, a.swing - dt * 3.6); a.gavel.visible = !G.thrown; a.gavel.rotation.set(-.45 - Math.sin(a.swing * Math.PI) * 1.4, 0, -.5); }
}

/* ---------- 全局状态 ---------- */
const G = { phase: 'bench', years: 0, judged: 0, anger: 0, ko: 0, door: 0, time: 75, yaw: 0, pitch: -.33, pos: V(0, 2.5, 4.05), shake: 0, busy: 0, cur: null, deck: [], thrown: null, dash: 0, dashDir: V(), atk: 0, inv: 0, koDoor: 0, goto: null, paused: false, over: false, bossDead: false };
const people = [], crowd = [], chairs = [], debris = [], decals = [], timers = [];
const after = (s, fn) => timers.push({ s, fn });

function addPerson(o, x, y, z, parent = court) {
  const p = makePerson(o); p.root.position.set(x, y, z); p.parent = parent; p.floor = y; parent.add(p.root); people.push(p); return p;
}
// 旁听席
for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
  const x = sx * (1.6 + i * .86 + rnd(-.07, .07)), y = .18 * (row + 1), z = -7.2 - row * 1.4;
  const c = chair(); c.position.set(x, y, z - .08); court.add(c); chairs.push({ g: c, vel: V(), spin: V(), live: false, floor: y, parent: court });
  if (Math.random() < .84) { const p = addPerson({}, x, y, z); p.state = 'sit'; p.audience = true; crowd.push(p); }
}
for (const sx of [-1, 1]) { const p = addPerson({ police: true, shirt: 0xc9d6e4, pants: 0x1a2030, hp: 3 }, sx * 5.9, 0, -5); p.guard = true; }
for (const sx of [-1, 1]) { const p = addPerson({ shirt: 0x14131a }, sx * 4.7, 0, -2.2); p.root.rotation.y = -sx * 1.5; p.state = 'sit'; p.audience = true; crowd.push(p); }

/* ---------- HUD ---------- */
const bubbles = [];
function say(text, who, tone = 0, life = 2.6) {
  const el = document.createElement('div'); el.className = 'bub t' + tone; el.textContent = text; $('bubbles').append(el);
  bubbles.push({ el, who, life, dy: rnd(-14, 14), x: rnd(.15, .85), y: rnd(.33, .42) });
  if (bubbles.length > 9) bubbles.shift().el.remove();
}
function banner(a, b = '', s = 1.6) { const el = $('banner'); el.innerHTML = `<b>${a}</b><span>${b}</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); el.style.animationDuration = s + 's'; }
function hud() {
  $('count').textContent = G.phase === 'bench' || G.phase === 'walk' ? `已判 ${G.judged} 件` : `打倒 ${G.ko}`;
  const fight = G.phase === 'brawl' || G.phase === 'door' || G.phase === 'hall';
  $('fight').hidden = !fight; $('time').textContent = Math.ceil(G.time);
  $('doorbar').textContent = G.phase === 'hall' ? (G.boss && !G.bossDead ? '院长 ' + '█'.repeat(Math.ceil(G.boss.hp / 2)) : '') : '门 ' + '●'.repeat(G.door) + '○'.repeat(5 - G.door);
  $('sub').textContent = G.phase === 'brawl' ? '想打谁就打谁！' : G.phase === 'door' ? '去走廊' : G.bossDead ? '冲向出口！' : '打倒院长，逃出法院';
  const armed = G.ko >= 3; $('throw').classList.toggle('lock', !armed); $('throw').querySelector('span').textContent = armed ? '投掷' : `还差${3 - G.ko}人`;
  $('dodge').hidden = !fight; $('leave').hidden = G.phase !== 'bench';
}

/* ---------- 审判 ---------- */
const defendantAt = () => V(0, .12, -3.45);
function nextCase() {
  if (G.phase !== 'bench' && G.phase !== 'walk') return;
  if (!G.deck.length) G.deck = [...CASES].sort(() => Math.random() - .5);
  if (!G.told) { G.told = 1; G.deck.push(...[...STORY].reverse()); }
  const c = G.deck.pop(); G.cur = c;
  if (G.def) { court.remove(G.def.root); people.splice(people.indexOf(G.def), 1); }
  const d = addPerson({ wear: c.wear, scale: 1.14, shirt: pick([0xdfe8ef, 0x5b7fb0, 0xc7662f, 0xd9d2c0]), hp: 1 }, 0, .12, -3.45); G.def = d; d.defendant = true; d.enter = 1;
  d.root.position.x = -3; d.state = 'walk'; d.root.rotation.y = Math.PI / 2;
  G.busy = .75;
}
function showCase() { const c = G.cur, el = $('case'); if (!c) return; el.innerHTML = `<b>${c.c}</b><span>${c.r}</span>`; el.hidden = G.phase !== 'bench'; sfx.blip(); }
function verdict(val) {
  if (G.busy > 0 || !G.cur || (G.phase !== 'bench')) return;
  const c = G.cur, [lo, hi] = c.fair; G.cur = null; G.busy = 9; G.judged++; $('case').hidden = true;
  const judge = val < lo ? -1 : val > hi ? 1 : 0;
  const word = val === 999 ? '死刑' : val === 0 ? '无罪' : `监禁${val}年`;
  const v = $('verdict'); v.className = 'hud ' + (val === 999 ? 'red' : val === 0 ? 'green' : judge ? 'pink' : 'gold');
  v.innerHTML = `<i>${c.t}，</i><b>${word}</b><em>${judge > 0 ? '太重了！' : judge < 0 ? '太轻了！' : '判得好！'}</em>${c.next ? `<u>后续：${c.next}</u>` : ''}`; v.hidden = false; void v.offsetWidth; v.classList.add('show');
  sfx.gavel(); G.shake = .35;
  if (c.snap) { const gone = crowd.filter((p, i) => i % 2); after(.6, () => { for (const p of gone) p.root.visible = false; sfx.gasp(); }); after(3.6, () => { for (const p of gone) p.root.visible = true; }); }
  const d = G.def;
  d.state = val === 999 ? 'tpose' : val === 0 ? 'dance' : judge > 0 ? 'hands' : judge < 0 ? 'dance' : 'idle';
  if (val === 999) after(1, () => { if (d.defendant) { launch(d, V(rnd(-1.5, 1.5), 8, rnd(-2, 0)), true); sfx.squeak(); } });
  if (judge) { G.anger = Math.min(10, G.anger + (val === 999 || judge > 0 ? 2 : 1.5)); after(.35, () => { sfx.gasp(); sfx.boo(); }); }
  else { G.anger = Math.max(0, G.anger - 2); after(.35, sfx.cheer); }
  const level = clamp(Math.floor(G.anger / 2.6), 0, 3), n = judge ? 3 + level : 4;
  for (let i = 0; i < n; i++) after(.3 + i * .22, () => {
    const who = pick(crowd.filter(p => p.state !== 'fly' && p.state !== 'down')); if (!who) return;
    const line = !judge ? pick(CHEER) : i === 0 ? `哈？${c.t.slice(0, -1)}就判${word}？` : judge < 0 && i < 3 ? pick(LIGHT) : pick(PROTEST[Math.max(0, level - (i % 2))]);
    say(line, who, judge ? level : 4);
  });
  for (const p of crowd) if (p.state === 'sit' || p.state === 'angry') p.state = (G.anger >= 3.5 && judge && Math.random() < G.anger / 10) || (!judge && Math.random() < .3) ? 'angry' : 'sit';
  hud();
  after(c.next ? 4 : 2.5, () => {
    v.hidden = true;
    if (G.phase !== 'bench' && G.phase !== 'walk') return;
    if (G.anger >= 10) { startBrawl('群众暴动！'); return; }
    if (d.state !== 'fly' && d.state !== 'down') { d.state = 'walk'; d.leave = 1; d.defendant = false; d.root.rotation.y = -Math.PI / 2; G.def = null; after(1.6, () => removePerson(d)); }
    nextCase();
  });
}
function removePerson(p) { p.parent.remove(p.root); const i = people.indexOf(p); if (i >= 0) people.splice(i, 1); if (G.def === p) G.def = null; }

function pressButton(b) {
  const id = b.userData.id; if (G.phase !== 'bench' || G.paused) return false;
  if (G.busy > 0) return false;
  const p = camera.worldToLocal(b.getWorldPosition(V()).add(V(0, .13, .03)));
  reach(armR, p, .26); b.userData.press = 1; ring(b.position);
  if (id === 'plus' || id === 'minus') { G.years = clamp(G.years + (id === 'plus' ? 5 : -5), 0, 995); bench.setYears(G.years); G.ticks = (G.ticks || 0) + 1; sfx.tick(G.ticks); spawnBits(b.getWorldPosition(V()).add(V(0, .15, 0)), 3, .5); }
  else { armR.swing = 1; after(.1, () => verdict(id === 'free' ? 0 : id === 'death' ? 999 : G.years)); spawnBits(b.getWorldPosition(V()).add(V(0, .15, 0)), 8, 1); }
  return true;
}
const rings = [];
function ring(pos) {
  const m = mesh(new THREE.RingGeometry(.13, .15, 32), new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, depthWrite: false, side: THREE.DoubleSide }), pos.x, 1.6, pos.z, scene);
  m.rotation.x = -Math.PI / 2; rings.push({ m, t: 0 });
}
const bitGeo = new THREE.BoxGeometry(.03, .012, .09), sheetGeo = new THREE.PlaneGeometry(.22, .3);
function spawnBits(at, n, power, paper) {
  for (let i = 0; i < n; i++) {
    const m = mesh(paper ? sheetGeo : bitGeo, paper ? mat(0xf2ead6, { side: THREE.DoubleSide }) : M.wood2, at.x, at.y, at.z, scene);
    debris.push({ m, vel: V(rnd(-2, 2) * power, rnd(1, 4) * power, rnd(-2, 2) * power), spin: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life: rnd(.8, paper ? 2.5 : 1.4), paper });
  }
  while (debris.length > 90) scene.remove(debris.shift().m);
}

/* ---------- 离席与开打 ---------- */
function leaveBench() {
  if (G.phase !== 'bench') return; G.phase = 'walk'; G.walkT = 0;
  G.pos.set(0, 1.7, .95); G.pitch = -.08; G.yaw = 0; $('case').hidden = true;
  banner('离席', '点一下人就过去打（会开打）', 2); hud();
}
function backToBench() { G.phase = 'bench'; G.pos.set(0, 2.5, 4.05); G.yaw = 0; G.pitch = -.33; G.goto = null; if (G.cur && !G.def?.enter) $('case').hidden = false; hud(); }
function startBrawl(title = '开打！') {
  if (G.phase === 'brawl') return;
  const fromBench = G.phase === 'bench'; G.phase = 'brawl'; G.time = 75; G.cur = null; $('case').hidden = true; $('verdict').hidden = true;
  if (fromBench) { G.pos.set(0, 1.7, .95); G.pitch = -.1; G.yaw = 0; }
  banner(title, '木槌就是正义'); setFast(true); sfx.whistle(); G.shake = .5;
  for (const p of people) if (p.audience) { p.state = 'angry'; p.cool = rnd(.5, 14); }
  if (G.def) G.def.cool = 2;
  after(4, () => spawnPolice(court, -12)); hud();
}
function spawnPolice(parent, z) {
  if (G.over || (G.phase !== 'brawl' && parent === court)) return;
  if (people.filter(p => p.police && p.state !== 'down' && p.parent === parent).length < 4) {
    const p = addPerson({ police: true, shirt: 0xc9d6e4, pants: 0x1a2030, hp: 2 }, parent === court ? pick([-4.3, 4.3]) : rnd(-1.5, 1.5), 0, z, parent); p.chase = true; sfx.whistle();
  }
  if (parent === court) after(7, () => spawnPolice(parent, z));
}

function launch(p, v, quiet) {
  p.state = 'fly'; p.vel.copy(v); p.spin.set(rnd(-9, 9), rnd(-6, 6), rnd(-9, 9)); p.chase = false; p.defendant = false; p.hitBy = 0; p.enter = p.leave = 0;
  if (!quiet && Math.random() < .55) say(pick(YELL), p, 0, 1.4);
}
function hurtPerson(p, from, power = 1) {
  if (p.state === 'fly' || p.state === 'down') return false;
  const dir = p.root.getWorldPosition(V()).sub(from).setY(0).normalize();
  const at = p.root.getWorldPosition(V()); at.y += 1.2;
  spawnBits(at, 5, 1); sfx.hit(); G.shake = Math.max(G.shake, .22); flashHit();
  if (--p.hp > 0) { p.root.position.addScaledVector(dir, .5); p.cool = 1; say(p === G.boss ? pick(['放肆！', '我是院长！', '扣你绩效！', '你这很不city！']) : '你袭警！', p, 2, 1.2); hud(); return true; }
  launch(p, dir.multiplyScalar(rnd(6, 9) * power).setY(rnd(3.5, 6) * power));
  G.ko++; if (G.ko === 3) after(.3, () => banner('木槌觉醒！', '现在可以投掷了'));
  if (p === G.boss) { G.bossDead = true; hall.gate.visible = false; banner('院长下班了！', '出口开了'); sfx.cheer(); G.shake = 1; }
  if (G.phase === 'brawl' && ++G.koDoor % 5 === 0) doorHit();
  hud(); return true;
}
function flashHit() { const f = $('hitfx'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function doorHit() {
  if (G.phase !== 'brawl') return;
  G.door = Math.min(5, G.door + 1); sfx.crash(); doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * .12; after(.15, () => { if (G.phase === 'brawl') d.rotation.y = 0; }); });
  if (G.door === 3) banner('有人在撞门', '', 1.2);
  if (G.door >= 5) { G.phase = 'door'; G.time = Math.max(G.time, 25); banner('门被撞开了！', '去走廊', 2.4); G.shake = .9; spawnBits(V(0, 1.5, -12.5), 30, 1.4); spawnBits(V(0, 2, -12.5), 20, 1, true); doors[0].rotation.y = 1.9; doors[1].rotation.y = -1.9; }
  hud();
}
function enterHall() {
  G.phase = 'hall'; G.pos.set(100, 1.7, 0); G.yaw = 0; G.goto = null; G.time += 40;
  court.visible = false; bench.g.visible = false; hall.g.visible = true;
  for (let i = 0; i < 16; i++) { const p = addPerson({}, rnd(-2.2, 2.2), 0, -7 - i * 1.55, hall.g); p.chase = true; p.state = 'angry'; }
  for (let i = 0; i < 3; i++) { const p = addPerson({ police: true, shirt: 0xc9d6e4, pants: 0x1a2030, hp: 2 }, rnd(-2, 2), 0, -13 - i * 7, hall.g); p.chase = true; }
  G.boss = addPerson({ scale: 1.9, hp: 14, shirt: 0x14131a, pants: 0x14131a, tie: 0xc9a24a, hair: 0xdddddd, wear: 'pot' }, 0, 0, -31, hall.g); G.boss.chase = true;
  banner('走廊', '院长堵在门口', 2); hud();
}
function swing() {
  if (G.atk > 0 || G.paused || G.over) return;
  if (G.phase === 'bench') { pressButton(bench.buttons[3]); G.atk = .3; return; }
  G.atk = .34; armR.swing = 1; reach(armR, V(.02, -.16, -1.05), .3); sfx.whoosh();
  after(.12, () => {
    const eye = G.pos, fwd = V(-Math.sin(G.yaw), 0, -Math.cos(G.yaw)); let hits = 0;
    for (const p of [...people]) {
      if (!p.parent.visible || p.state === 'fly' || p.state === 'down') continue;
      const d = p.root.getWorldPosition(V()).sub(eye).setY(0), l = d.length();
      if (l < (p === G.boss ? 2.9 : 2.3) && d.normalize().dot(fwd) > .45) { if (G.phase === 'walk') startBrawl(); hurtPerson(p, eye); if (++hits >= 3) break; }
    }
    for (const c of chairs) if (c.parent.visible && !c.live) { const d = c.g.getWorldPosition(V()).sub(eye).setY(0); if (d.length() < 2 && d.normalize().dot(fwd) > .4) { kick(c, fwd); sfx.crash(); } }
    if (!hits) { const at = V().copy(eye).addScaledVector(fwd, 1.5); at.y = .02; if (Math.random() < .25 && G.phase !== 'walk') addCrack(at.sub(court.visible ? V() : hall.g.position), V(0, 1, 0), 1, court.visible ? court : hall.g); }
  });
}
function kick(c, dir) { c.live = true; c.vel.set(dir.x * rnd(3, 6), rnd(3, 5), dir.z * rnd(3, 6)); c.spin.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)); }
function addCrack(pos, n, size, parent) { decals.push(crack(parent, pos, n, size)); while (decals.length > 22) { const d = decals.shift(); d.parent.remove(d); d.geometry.dispose(); d.material.dispose(); } }
function throwGavel() {
  if (G.thrown || G.ko < 3 || G.phase === 'bench') return;
  const g = armR.gavel.clone(true); g.visible = true; g.scale.setScalar(2.2);
  const dir = V(0, 0, -1).applyQuaternion(camera.quaternion);
  g.position.copy(camera.position).addScaledVector(dir, .8); scene.add(g);
  G.thrown = { g, dir, t: 0 }; sfx.whoosh(); if (G.phase === 'walk') startBrawl();
}
function dodge() {
  if (G.dash > -.5 || G.phase === 'bench') return; G.dash = .18; sfx.whoosh();
  const m = stick.len > .1 ? V(stick.x, 0, stick.y) : V(0, 0, 1); G.dashDir.copy(m.normalize().applyAxisAngle(UP, G.yaw));
}

/* ---------- 输入 ---------- */
const stick = { id: null, x: 0, y: 0, len: 0, cx: 0, cy: 0 }, look = { id: null, x: 0, y: 0, moved: 0 };
let hold = null; const ray = new THREE.Raycaster();
function stickMove(e) {
  let dx = (e.clientX - stick.cx) / 45, dy = (e.clientY - stick.cy) / 45; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  stick.x = dx; stick.y = dy; stick.len = Math.min(1, l); $('knob').style.transform = `translate(${dx * 30}px,${dy * 30}px)`;
}
$('stick').addEventListener('pointerdown', e => { e.preventDefault(); unlock(); stick.id = e.pointerId; const r = $('stick').getBoundingClientRect(); stick.cx = r.x + r.width / 2; stick.cy = r.y + r.height / 2; $('stick').setPointerCapture(e.pointerId); stickMove(e); });
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) stickMove(e); });
for (const ev of ['pointerup', 'pointercancel']) $('stick').addEventListener(ev, e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = stick.len = 0; $('knob').style.transform = ''; });
const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); unlock(); fn(); });
tap('hammer', swing); tap('throw', throwGavel); tap('dodge', dodge);
tap('help', () => { $('helpbox').hidden = false; G.paused = true; });
tap('helpok', () => { $('helpbox').hidden = true; G.paused = false; });
tap('music', () => { $('music').classList.toggle('off', !toggleMusic()); });
tap('start', () => { $('title').hidden = true; G.paused = false; sfx.gavel(); nextCase(); });
tap('again', () => location.reload());

function cast(e) { ray.setFromCamera({ x: (e.clientX - srect().left) / SW() * 2 - 1, y: -(e.clientY - srect().top) / SH() * 2 + 1 }, camera); }
// 按屏幕距离判定，手指点偏一点也算
function nearButton(e) {
  let best = null, bd = 40;
  for (const b of bench.buttons) { const s = b.getWorldPosition(V()).add(V(0, .1, 0)).project(camera); const d = Math.hypot((s.x + 1) / 2 * SW() - (e.clientX - srect().left), (1 - s.y) / 2 * SH() - (e.clientY - srect().top)); if (d < bd) { bd = d; best = b; } }
  return best;
}
$('c').addEventListener('pointerdown', e => {
  e.preventDefault(); unlock(); if (G.paused) return;
  if (G.phase === 'bench') {
    cast(e); if (ray.intersectObject(bench.close).length) { finish('闭庭', '本庭宣布：下班！'); return; }
    const b = nearButton(e);
    if (b && pressButton(b)) { G.ticks = 0; if (b.userData.id === 'plus' || b.userData.id === 'minus') hold = { b, id: e.pointerId, t: .36, every: .2 }; return; }
  }
  if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 });
});
$('c').addEventListener('pointermove', e => {
  if (e.pointerId !== look.id) return; const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
  if (G.phase !== 'bench') { G.yaw += dx * .0065; G.pitch = clamp(G.pitch + dy * .004, -.8, .5); G.goto = null; }
});
for (const ev of ['pointerup', 'pointercancel']) $('c').addEventListener(ev, e => {
  if (hold?.id === e.pointerId) hold = null;
  if (e.pointerId !== look.id) return; look.id = null;
  if (ev === 'pointerup' && look.moved < 10 && G.phase !== 'bench') {
    cast(e); let best = null, bd = 1e9;
    for (const p of people) { if (!p.parent.visible || p.state === 'fly' || p.state === 'down') continue; const c = p.root.getWorldPosition(V()); c.y += 1.1; const d = ray.ray.distanceToPoint(c), far = c.distanceTo(camera.position); if (d < .55 * p.scale && far < bd) { bd = far; best = p; } }
    if (best) G.goto = best; else swing();
  }
});
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
const keys = {}; addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'Space') swing(); }); addEventListener('keyup', e => keys[e.code] = 0);

/* ---------- 结算 ---------- */
function finish(title, sub) {
  if (G.over) return; G.over = true; setFast(false); sfx[G.bossDead ? 'cheer' : 'sad']();
  const score = G.judged + G.ko; let rank = TITLES[0][1]; for (const [n, t] of TITLES) if (score >= n) rank = t;
  $('endt').textContent = title; $('ends').textContent = sub;
  $('stats').innerHTML = `<p>审理案件 <b>${G.judged}</b> 件</p><p>累计刑期 <b>${G.years}</b> 年</p><p>物理说服 <b>${G.ko}</b> 人</p><p>荣获称号<br><b class="rank">${rank}</b></p>`;
  $('end').hidden = false; G.paused = true;
}

/* ---------- 主循环 ---------- */
function updatePeople(dt) {
  const eye = G.pos, fighting = G.phase === 'brawl' || G.phase === 'door' || G.phase === 'hall';
  G.inv -= dt; let winding = people.filter(p => p.state === 'punch').length;
  const up = people.filter(p => p.parent.visible && p.state !== 'fly' && p.state !== 'down' && p.state !== 'sit' && !p.enter && !p.leave);
  if (fighting) for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) { // 互相推开，避免叠成一团
    const a = up[i].root.position, b = up[j].root.position, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d > .001 && d < .6) { const k = (.6 - d) / d * .5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }
  for (const p of [...people]) {
    if (!p.parent.visible) continue;
    const r = p.root.position, off = p.parent.position;
    if (p.enter) { r.x = Math.min(0, r.x + dt * 4.2); if (r.x >= 0) { p.enter = 0; p.state = 'idle'; p.root.rotation.y = 0; showCase(); } }
    if (p.leave) r.x += dt * 3.2;
    if (p.state === 'fly') {
      p.vel.y -= 13 * dt; r.addScaledVector(p.vel, dt);
      p.body.rotation.x += p.spin.x * dt; p.body.rotation.z += p.spin.z * dt; p.body.rotation.y += p.spin.y * dt;
      const inHall = p.parent === hall.g, W = inHall ? 2.8 : 6.7, back = inHall ? -34.4 : -12.7, sp = Math.hypot(p.vel.x, p.vel.z);
      if (Math.abs(r.x) > W) { const s = Math.sign(r.x); r.x = s * W; if (sp > 3.5) { addCrack(V(s * (W + .16), r.y + 1, r.z), V(-s, 0, 0), 1.6, p.parent); sfx.crash(); } p.vel.x *= -.3; }
      if (r.z < back) { r.z = back; if (sp > 3.5) { addCrack(V(r.x, r.y + 1, back - .06), V(0, 0, 1), 1.6, p.parent); if (p.parent === court && Math.abs(r.x) < 2.2) doorHit(); else sfx.crash(); } p.vel.z *= -.3; }
      // 撞飞别人
      if (sp > 4) for (const q of people) if (q !== p && q !== G.boss && q.parent === p.parent && q.state !== 'fly' && q.state !== 'down' && !q.defendant && q.root.position.distanceTo(r) < .7 && fighting) hurtPerson(q, r.clone().add(off), .7);
      for (const c of chairs) if (!c.live && c.parent === p.parent && sp > 3 && c.g.position.distanceTo(r) < .75) kick(c, p.vel.clone().normalize());
      const floor = p.floor > .15 && r.z < -6.6 ? p.floor : 0;
      if (r.y <= floor && p.vel.y < 0) {
        r.y = floor;
        if (p.vel.y < -4) { p.vel.y *= -.35; p.vel.x *= .6; p.vel.z *= .6; sfx.hit(); if (fighting && Math.random() < .5) addCrack(V(r.x, floor + .012, r.z), V(0, 1, 0), 1.3, p.parent); }
        else { p.state = 'down'; p.deadT = 0; }
      }
    } else if (p.state === 'down') {
      p.deadT += dt; const k = Math.min(1, dt * 8);
      p.body.rotation.x += (-Math.PI / 2 - p.body.rotation.x) * k; p.body.rotation.z *= 1 - k; p.body.position.y += (.16 - p.body.position.y) * k;
      if (p.deadT > 9 && !p.audience) removePerson(p);
    } else if (fighting && !p.enter && !p.leave) {
      const to = V(eye.x - off.x - r.x, 0, eye.z - off.z - r.z), dist = to.length();
      p.cool -= dt;
      // 保持距离，别贴到镜头上
      const near = 1.15 * p.scale;
      if (dist < near && dist > .001 && !p.defendant) { const k = (near - dist) / dist; if (p === G.boss) { G.pos.x -= to.x * k; G.pos.z += -to.z * k; } else { r.x -= to.x * k; r.z -= to.z * k; } }
      const aggressive = p.chase || (p.guard && dist < 7) || p.cool < 0 && !p.guard;
      if (p.state === 'punch') {
        p.wind -= dt; if (p.ringM) p.ringM.position.set(r.x, .03, r.z);
        if (p.wind <= 0) {
          if (dist < 1.75 * p.scale && G.dash <= 0 && G.inv <= 0) { G.inv = 1.5; G.time -= p === G.boss ? 4 : p.police ? 3 : 2; G.shake = .5; sfx.hurt(); $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); hud(); }
          p.state = 'angry'; p.cool = rnd(1.2, 2.4); if (p.ringM) { p.ringM.visible = false; }
        }
      } else if (aggressive && dist < 1.35 * p.scale) {
        p.root.rotation.y = Math.atan2(to.x, to.z);
        if (p.cool < .5 && winding < 2 && G.inv <= .4) { winding++; p.state = 'punch'; p.wind = .75; if (!p.ringM) { p.ringM = mesh(new THREE.RingGeometry(.55, .65, 28), new THREE.MeshBasicMaterial({ color: p.police ? 0xffffff : 0xe0382a, transparent: true, opacity: .85, side: THREE.DoubleSide }), 0, .03, 0, p.parent); p.ringM.rotation.x = -Math.PI / 2; } p.ringM.visible = true; }
        else p.state = 'angry';
      } else if (aggressive && dist < 14) {
        p.state = 'walk'; p.root.rotation.y = Math.atan2(to.x, to.z);
        r.addScaledVector(to.normalize(), dt * (p === G.boss ? 1.1 : p.police ? 2 : 1.3));
        r.y += (0 - r.y) * Math.min(1, dt * 3);
      } else if (p.state === 'walk') p.state = 'angry';
    }
    if (p.ringM && (p.state !== 'punch')) p.ringM.visible = false;
    animate(p, dt);
  }
}

function update(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; if ((t.s -= dt) <= 0) { timers.splice(i, 1); t.fn(); } }
  G.busy -= dt; G.atk -= dt; G.dash -= dt;
  if (hold && G.phase === 'bench' && (hold.t -= dt) <= 0) { pressButton(hold.b); hold.every = Math.max(.065, hold.every * .84); hold.t = hold.every; }
  // 移动
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const mx = stick.x + kx, my = stick.y + ky; let moving = 0;
  if (G.phase === 'bench') { if (my < -.75 && G.busy <= 0) leaveBench(); }
  else {
    const mv = V(mx, 0, my);
    if (mv.lengthSq() > .02) { G.goto = null; mv.clampLength(0, 1).applyAxisAngle(UP, G.yaw); G.pos.addScaledVector(mv, dt * 4.2); moving = 1; }
    else if (G.goto) {
      const p = G.goto; if (!p.parent.visible || p.state === 'fly' || p.state === 'down' || !people.includes(p)) G.goto = null;
      else {
        const d = p.root.getWorldPosition(V()).sub(G.pos).setY(0), l = d.length(), want = Math.atan2(-d.x, -d.z);
        G.yaw += Math.atan2(Math.sin(want - G.yaw), Math.cos(want - G.yaw)) * Math.min(1, dt * 10); G.pitch += (-.12 - G.pitch) * dt * 6;
        if (l > 1.6) { G.pos.addScaledVector(d.normalize(), dt * 6); moving = 1; } else { G.goto = null; swing(); }
      }
    }
    if (G.dash > 0) G.pos.addScaledVector(G.dashDir, dt * 11);
    if (G.phase === 'hall') { G.pos.x = clamp(G.pos.x, 97.6, 102.4); G.pos.z = clamp(G.pos.z, G.bossDead ? -36 : -33.6, .3); if (G.pos.z < -34.8) finish('成功出逃', '法院追不上一个抽象的人'); }
    else {
      G.pos.x = clamp(G.pos.x, -6.4, 6.4);
      const atDoor = G.phase === 'door' && Math.abs(G.pos.x) < 1;
      G.pos.z = clamp(G.pos.z, atDoor ? -14 : -12.2, G.phase === 'walk' && Math.abs(G.pos.x) < 2 ? 1.6 : 1.15);
      if (atDoor && G.pos.z < -12.9) enterHall();
      if (G.phase === 'walk') { G.walkT += dt; if (G.walkT > .6 && G.pos.z > 1.4 && my > .5) backToBench(); }
    }
    for (const c of chairs) if (!c.live && c.parent.visible && G.dash > 0 && c.g.position.distanceTo(V(G.pos.x, c.floor, G.pos.z)) < .8) kick(c, G.dashDir);
  }
  if ((G.phase === 'brawl' || G.phase === 'door' || G.phase === 'hall') && !G.over) {
    G.time -= dt; if (G.time <= 0) { G.time = 0; finish('你被法警按住了', '本庭判你：抽象一辈子'); }
    if (G.phase === 'brawl' && G.time < 30 && G.door < 5 && (G.autoDoor = (G.autoDoor || 0) + dt) > 4) { G.autoDoor = 0; doorHit(); }
    $('time').textContent = Math.ceil(G.time);
  }
  updatePeople(dt);
  // 飞行木槌
  if (G.thrown) {
    const th = G.thrown; th.t += dt; th.g.rotation.x -= dt * 22; th.g.rotation.y += dt * 3;
    if (th.t < .55) th.g.position.addScaledVector(th.dir, dt * 17);
    else th.g.position.add(camera.position.clone().sub(th.g.position).normalize().multiplyScalar(dt * 22));
    for (const p of [...people]) if (p.parent.visible && p.state !== 'fly' && p.state !== 'down' && p.hitBy !== th) { const c = p.root.getWorldPosition(V()); c.y += 1.1 * p.scale; if (c.distanceTo(th.g.position) < .85 * p.scale) { p.hitBy = th; hurtPerson(p, G.pos); } }
    if (th.t > .7 && th.g.position.distanceTo(camera.position) < 1 || th.t > 3) { scene.remove(th.g); G.thrown = null; }
  }
  for (const c of chairs) if (c.live) {
    c.vel.y -= 13 * dt; c.g.position.addScaledVector(c.vel, dt); c.g.rotation.x += c.spin.x * dt; c.g.rotation.z += c.spin.z * dt;
    c.g.position.x = clamp(c.g.position.x, -6.6, 6.6); c.g.position.z = Math.max(c.g.position.z, -12.6);
    if (c.g.position.y < .25 && c.vel.y < 0) { c.g.position.y = .25; if (c.vel.y < -3) { c.vel.y *= -.4; c.vel.x *= .6; c.vel.z *= .6; } else { c.live = 'done'; c.g.rotation.x = Math.PI / 2; } }
    if (c.live === 'done') c.live = 0, c.floor = 0;
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.life -= dt; d.vel.y -= (d.paper ? 4 : 12) * dt; if (d.paper) d.vel.multiplyScalar(1 - dt * 1.5);
    d.m.position.addScaledVector(d.vel, dt); d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt;
    if (d.life <= 0) { scene.remove(d.m); debris.splice(i, 1); }
  }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt * 2.6; r.m.scale.setScalar(1 + r.t * 2.2); r.m.material.opacity = .8 * (1 - r.t); if (r.t >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); } }
  for (const b of bench.buttons) { const u = b.userData; u.press = Math.max(0, u.press - dt * 6); u.top.position.y = -.045 * u.press; }
  // 相机
  G.shake = Math.max(0, G.shake - dt * 1.6); G.bob = (G.bob || 0) + dt * (moving ? 11 : 2);
  camera.position.copy(G.pos); camera.position.y += moving ? Math.sin(G.bob) * .045 : 0;
  camera.position.x += rnd(-.04, .04) * G.shake; camera.position.y += rnd(-.04, .04) * G.shake;
  camera.rotation.set(G.pitch, G.yaw, rnd(-.02, .02) * G.shake); camera.updateMatrixWorld();
  const bob = Math.sin(G.bob) * (moving ? .025 : .006);
  updateArm(armL, dt, bob); updateArm(armR, dt, bob);
}

function place(el, pos, dy = 0) {
  const s = pos.project(camera); const ok = s.z < 1;
  el.style.display = ok ? '' : 'none';
  if (!ok) return;
  const hw = el.offsetWidth / 2 + 6;
  el.style.left = clamp((s.x + 1) / 2 * SW(), hw, SW() - hw) + 'px';
  el.style.top = clamp((1 - s.y) / 2 * SH() + dy, 110, SH() * .7) + 'px';
}
function overlay(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.life -= dt;
    if (b.life <= 0) { b.el.remove(); bubbles.splice(i, 1); continue; }
    if (b.who?.root.parent && b.who.parent.visible) { const p = b.who.root.getWorldPosition(V()); p.y += 1.9 * b.who.scale; place(b.el, p, b.dy); }
    else b.el.style.display = 'none';
  }
  const c = $('case'); if (!c.hidden) place(c, V(0, 2.95, -3.45));
  const arrow = $('arrow'); arrow.hidden = !(G.phase === 'door' || G.phase === 'hall' && G.bossDead);
  if (!arrow.hidden) {
    const t = G.phase === 'door' ? V(0, 2, -13) : V(100, 2, -35), rel = camera.worldToLocal(t.clone());
    if (rel.z < 0 && Math.abs(rel.x / rel.z) < .35) { arrow.textContent = '▼'; place(arrow, t, -40); } else { arrow.textContent = rel.x < 0 ? '◀' : '▶'; arrow.style.display = ''; arrow.style.left = (rel.x < 0 ? 28 : SW() - 28) + 'px'; arrow.style.top = '45%'; }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!G.paused) update(dt); else camera.rotation.set(G.pitch, G.yaw, 0), camera.position.copy(G.pos), camera.updateMatrixWorld(), updateArm(armL, 0, 0), updateArm(armR, 0, 0);
  overlay(G.paused ? 0 : dt);
  renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vm, vmCam);
  requestAnimationFrame(frame);
}
G.paused = true; hud(); requestAnimationFrame(frame);
window.__game = { G, people, bench, camera, verdict, leaveBench, startBrawl, swing, doorHit, enterHall, hurtPerson, finish, step(s) { for (let i = 0; i < s * 30; i++) if (!G.paused) update(1 / 30), overlay(1 / 30); } };
