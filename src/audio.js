let ctx, master, noiseBuf, bgmTimer, step = 0, musicOn = true, fast = false;
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  bgm();
}
function tone(f, dur, type = 'sine', vol = 0.3, to, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
function noise(dur, freq, vol = 0.3, type = 'lowpass', delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.4, dur);
}
export function haptic(k) { try { window.webkit.messageHandlers.haptic.postMessage(k); } catch (e) { try { navigator.vibrate?.(k === 'heavy' ? 40 : 12); } catch (_) {} } }
export const sfx = {
  gavel() { tone(190, .18, 'triangle', .9, 70); noise(.07, 2500, .6); tone(170, .2, 'triangle', .6, 60, .16); noise(.06, 2000, .4, 'lowpass', .16); haptic('heavy'); },
  tick(n) { tone(420 + Math.min(n, 40) * 22, .07, 'square', .14); noise(.04, 1800, .25); haptic('light'); },
  whoosh() { noise(.18, 900, .35, 'bandpass'); },
  hit() { tone(140, .16, 'sine', .9, 45); noise(.12, 900, .7); haptic('medium'); },
  crash() { noise(.45, 1400, .6); tone(80, .35, 'sawtooth', .35, 30); haptic('heavy'); },
  gasp() { noise(.7, 700, .35, 'bandpass'); tone(260, .5, 'sawtooth', .05, 420); },
  cheer() { for (let i = 0; i < 4; i++) tone([523, 659, 784, 1047][i], .25, 'triangle', .25, null, i * .09); noise(.9, 2200, .18, 'highpass'); },
  boo() { tone(220, .6, 'sawtooth', .12, 150); tone(196, .7, 'sawtooth', .12, 130, .08); },
  sad() { [392, 370, 349, 262].forEach((f, i) => tone(f, i === 3 ? .7 : .22, 'sawtooth', .14, null, i * .22)); },
  blip() { for (let i = 0; i < 7; i++) tone(300 + Math.random() * 500, .05, 'square', .07, null, i * .065); },
  squeak() { tone(700 + Math.random() * 600, .18, 'square', .1, 200); },
  whistle() { tone(2100, .15, 'square', .08); tone(2100, .3, 'square', .08, null, .2); },
  hurt() { tone(110, .25, 'square', .35, 60); haptic('heavy'); },
};
const BASS = [110, 0, 165, 0, 131, 0, 147, 165], LEAD = [440, 523, 0, 659, 587, 0, 523, 494, 440, 0, 330, 0, 392, 440, 0, 0];
function bgm() {
  clearTimeout(bgmTimer);
  if (musicOn && ctx && !document.hidden) {
    const b = BASS[step % 8]; if (b) tone(b, .22, 'triangle', .13);
    const l = LEAD[step % 16]; if (l) tone(l * (fast ? 1.122 : 1), .12, 'square', .035);
    if (fast) { if (step % 2 === 0) tone(90, .1, 'sine', .35, 40); else noise(.05, 5000, .08, 'highpass'); }
    step++;
  }
  bgmTimer = setTimeout(bgm, fast ? 150 : 270);
}
export function toggleMusic() { musicOn = !musicOn; return musicOn; }
export function setFast(v) { fast = v; }
