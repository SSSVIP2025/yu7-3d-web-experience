export class DriveAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.engine = null;
    this.engineSub = null;
    this.engineGain = null;
    this.tireGain = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('yu7-drift-muted') === '1'; } catch { /* optional */ }
  }

  async init() {
    if (this.context) {
      if (this.context.state === 'suspended') await this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    this.context = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(ctx.destination);

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 780;
    engineFilter.Q.value = 1.6;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine = ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 55;
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 28;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;
    this.engine.connect(engineFilter);
    this.engineSub.connect(subGain).connect(engineFilter);
    engineFilter.connect(this.engineGain).connect(this.master);
    this.engine.start();
    this.engineSub.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 1073741823.5 - 1) * 0.7;
    }
    const tire = ctx.createBufferSource();
    tire.buffer = noiseBuffer;
    tire.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1350;
    tireFilter.Q.value = 0.65;
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    tire.connect(tireFilter).connect(this.tireGain).connect(this.master);
    tire.start();
    await ctx.resume();
  }

  update(rpm, speed, slip, active) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const hz = 36 + rpm / 60 * 2.7;
    this.engine.frequency.setTargetAtTime(hz, now, 0.035);
    this.engineSub.frequency.setTargetAtTime(hz * 0.5, now, 0.045);
    this.engineGain.gain.setTargetAtTime(active ? 0.035 + Math.min(speed / 45, 1) * 0.045 : 0.012, now, 0.07);
    this.tireGain.gain.setTargetAtTime(active ? Math.min(Math.max(slip - 5, 0) / 32, 1) * Math.min(speed / 12, 1) * 0.16 : 0, now, 0.035);
  }

  collision(strength = 1) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + Math.min(strength, 15) * 5, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain.gain.setValueAtTime(Math.min(0.28, 0.05 + strength * 0.018), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  checkpoint() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    [440, 660].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.20);
      osc.connect(gain).connect(this.master);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.22);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    });
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.context.currentTime, 0.025);
    try { localStorage.setItem('yu7-drift-muted', this.muted ? '1' : '0'); } catch { /* optional */ }
    return this.muted;
  }
}
