// 자연 소리 믹서 — 전부 Web Audio로 합성 (음원 파일·비용 없음)
let ctx, master; const ch = {};
export const LAYERS = [
  { id: 'stream', name: '💧 계곡물' }, { id: 'wind', name: '🍃 숲 바람' }, { id: 'fire', name: '🔥 장작불' },
  { id: 'birds', name: '🐦 산새' }, { id: 'rain', name: '🌧️ 빗소리' }, { id: 'night', name: '🦗 풀벌레' },
];
function noise() { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3; } const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }
function lfo(param, rate, depth, base) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); param.value = base; o.start(); }
function make(id) {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  if (id === 'stream') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; lfo(f.frequency, 0.3, 300, 900); n.connect(f); f.connect(g); }
  if (id === 'wind') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; lfo(f.frequency, 0.07, 250, 420); const a = ctx.createGain(); lfo(a.gain, 0.11, 0.35, 0.6); n.connect(f); f.connect(a); a.connect(g); }
  if (id === 'rain') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; n.connect(f); f.connect(g); }
  if (id === 'fire') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; const a = ctx.createGain(); a.gain.value = 0.5; n.connect(f); f.connect(a); a.connect(g);
    const crack = () => { if (!ch.fire) return; const s = noise(), hp = ctx.createBiquadFilter(), e = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 2000 + Math.random() * 3000; s.connect(hp); hp.connect(e); e.connect(g); const t = ctx.currentTime; e.gain.setValueAtTime(0.8 * Math.random(), t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.04 + Math.random() * 0.05); s.stop(t + 0.12); setTimeout(crack, 60 + Math.random() * 400); }; setTimeout(crack, 200); }
  if (id === 'birds') { const chirp = () => { if (!ch.birds) return; const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'sine'; o.connect(e); e.connect(g); const t = ctx.currentTime, f0 = 2200 + Math.random() * 2200, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const s = t + i * 0.12; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f0 * (1.3 + Math.random() * 0.4), s + 0.07); e.gain.setValueAtTime(0, s); e.gain.linearRampToValueAtTime(0.25, s + 0.01); e.gain.linearRampToValueAtTime(0, s + 0.09); } o.start(t); o.stop(t + n * 0.12 + 0.1); setTimeout(chirp, 800 + Math.random() * 3500); }; setTimeout(chirp, 300); }
  if (id === 'night') { const o = ctx.createOscillator(), e = ctx.createGain(), am = ctx.createGain(); o.frequency.value = 4400; lfo(am.gain, 18, 0.5, 0.5); const env2 = ctx.createGain(); lfo(env2.gain, 0.4, 0.5, 0.5); o.connect(am); am.connect(env2); env2.connect(e); e.gain.value = 0.06; e.connect(g); o.start(); }
  ch[id] = g; return g;
}
export function setLayer(id, v) {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  const g = ch[id] || make(id); g.gain.setTargetAtTime(v * (id === 'night' ? 1 : 0.5), ctx.currentTime, 0.3);
}
export const volumes = {};
