export function createAudio(settings) {
  let ctx, motor, volume, brakes;
  function oscillator(type) {
    const o = ctx.createOscillator(),
      v = ctx.createGain();
    o.type = type;
    v.gain.value = 0;
    o.connect(v).connect(ctx.destination);
    o.start();
    return { o, v };
  }
  function start() {
    if (!settings.audio || !window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      const engine = oscillator('triangle');
      motor = engine.o;
      volume = engine.v.gain;
      brakes = oscillator('sawtooth');
      brakes.o.frequency.value = 810;
    }
    ctx.resume();
  }
  function update(g) {
    if (!ctx) return;
    const active = settings.audio && g?.status === 'RACING';
    const k = (g?.p.v || 0) * 3.6,
      gear = Math.min(6, Math.floor(k / 49)),
      rpm = Math.min(0.995, 0.108 + (k - gear * 49) * 0.016) * 8000;
    motor.frequency.setTargetAtTime(32 + rpm / 39, ctx.currentTime, 0.055);
    volume.setTargetAtTime(active ? 0.045 + k * 0.00011 : 0, ctx.currentTime, 0.04);
    brakes.v.gain.setTargetAtTime(active && g.p.braking && k > 5 ? 0.012 : 0, ctx.currentTime, 0.04);
  }
  function event(name) {
    if (!ctx || !settings.audio) return;
    const notes = {
      beep: [440],
      go: [880],
      impact: [97, 53],
      coin: [1150],
      pass: [660],
      finish: [440, 554, 659, 880],
    }[name];
    notes.forEach((freq, i) => {
      const { o, v } = oscillator(name === 'impact' ? 'sawtooth' : 'sine');
      const t = ctx.currentTime + i * 0.115;
      o.frequency.value = freq;
      o.frequency.exponentialRampToValueAtTime(freq * 0.85, t + 0.23);
      v.gain.setValueAtTime(0.1, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.stop(t + 0.3);
    });
  }
  return { start, update, event };
}
