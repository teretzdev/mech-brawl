// Tiny WebAudio synth: arcade punches, blasts and UI blips.
export class AudioKit {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  init() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    return this.enabled;
  }

  _tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol = 0.3, filterFreq = 900, type = 'lowpass') {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  punch(heavy = false) {
    this.init();
    this._noise(heavy ? 0.22 : 0.12, heavy ? 0.5 : 0.3, heavy ? 500 : 1100);
    this._tone(heavy ? 70 : 130, heavy ? 0.22 : 0.12, 'sine', heavy ? 0.5 : 0.3, -40);
  }

  metalHit() {
    this.init();
    this._tone(880, 0.09, 'square', 0.09, -300);
    this._noise(0.05, 0.14, 3200, 'highpass');
  }

  whoosh() {
    this.init();
    this._noise(0.13, 0.13, 1600, 'bandpass');
  }

  blast() {
    this.init();
    this._noise(0.4, 0.35, 700);
    this._tone(180, 0.35, 'sawtooth', 0.18, -120);
  }

  beep(freq = 660, dur = 0.1, vol = 0.22) {
    this.init();
    this._tone(freq, dur, 'square', vol);
  }

  ui() {
    this.init();
    this._tone(520, 0.06, 'square', 0.09);
    this._tone(780, 0.05, 'square', 0.06);
  }

  hurt() {
    this.init();
    this._tone(180, 0.18, 'sawtooth', 0.2, -80);
  }

  ko() {
    this.init();
    this._tone(220, 0.9, 'sawtooth', 0.25, -160);
    this._tone(110, 1.2, 'sine', 0.3, -50);
    this._noise(0.6, 0.25, 600);
  }
}
