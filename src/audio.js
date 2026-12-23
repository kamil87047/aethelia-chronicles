// Procedural Web Audio sound engine for Aethelia: Chronicles of the Titan
// Synthesizes crisp JRPG combat SFX, ambient highland wind, and landmark chimes.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.muted = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);
      this.initialized = true;
      this._startAmbient();
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _startAmbient() {
    if (!this.ctx) return;
    // Soft highland breeze (filtered pink-ish noise) + distant airy fifth pad
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.9;

    // Gentle wind swell LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.12;
    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    noise.start();

    // Very faint warm horizon drone (D3 + A3)
    [146.83, 220.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.022 : 0.015;
      osc.connect(g);
      g.connect(this.master);
      osc.start();
    });
  }

  _noiseBurst(duration, filterFreq, Q, gainVal, freqEnd = filterFreq * 0.4) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const size = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), now + duration);
    filter.Q.value = Q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration);
  }

  playSlash(pitch = 1.0) {
    if (!this.ctx || this.muted) return;
    this._noiseBurst(0.16, 1750 * pitch, 2.2, 0.25, 360 * pitch);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(140 * pitch, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playHit(isCrit = false, isBonus = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Low thump
    const osc = this.ctx.createOscillator();
    osc.type = isCrit ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isCrit ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isCrit ? 0.34 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);

    // Metallic ring for positional/crit
    if (isCrit || isBonus) {
      const ring = this.ctx.createOscillator();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(isCrit ? 1320 : 980, now);
      ring.frequency.exponentialRampToValueAtTime(isCrit ? 880 : 660, now + 0.22);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.16, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ring.connect(rg);
      rg.connect(this.master);
      ring.start(now);
      ring.stop(now + 0.25);
    }
  }

  playArt(type = 'slash') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (type === 'heal') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + i * 0.06);
        g.gain.linearRampToValueAtTime(0.14, now + i * 0.06 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.55);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.58);
      });
      return;
    }
    if (type === 'nova') {
      // Dramatic Aegis Nova chord + boom
      this._noiseBurst(0.5, 900, 1.1, 0.35, 160);
      [293.66, 440, 587.33, 880].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.8, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.7);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.78);
      });
      return;
    }
    if (type === 'break') {
      this.playSlash(1.25);
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.25);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.29);
      return;
    }
    if (type === 'topple') {
      this._noiseBurst(0.32, 620, 0.9, 0.36, 95);
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.38);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.44);
      return;
    }
    this.playSlash(1.08);
  }

  playLock() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playJump() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playLandmark() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Sweeping JRPG discovery harp chord (Dmaj9)
    [293.66, 369.99, 440.0, 554.37, 659.25, 880.0].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      const t = now + i * 0.09;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  playLevelUp() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      const t = now + i * 0.08;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  playPlayerHurt() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }
}

export const sound = new SoundEngine();
