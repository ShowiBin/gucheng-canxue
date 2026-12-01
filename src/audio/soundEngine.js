/**
 * 100% Procedural Web Audio Synthesizer & Ming Atmospheric Score
 * Synthesizes gunfire, black powder booms, saber slashes/parries, armor clangs,
 * footsteps, UI brush clicks, plus D Yu pentatonic (D, F, G, A, C) Guqin & wind score.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.sfxVolume = 0.78;
    this.musicVolume = 0.42;

    this._windNode = null;
    this._musicTimer = 0;
    this._drumTimer = 0;
    this._bossIntensity = false;
    this._startedMusic = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      // Shared 2-second white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this._startedMusic) {
      this._startWindAmbience();
      this._startedMusic = true;
    }
    return this.ctx;
  }

  setVolumes(sfx, music, muted) {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.muted = muted;
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : 1;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.musicGain) this.musicGain.gain.value = music;
  }

  setBossIntensity(active) {
    this._bossIntensity = active;
  }

  _startWindAmbience() {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.08;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start();
    this._windNode = { src, filter, gain };
  }

  _playNoiseBurst(duration, filterType, freqStart, freqEnd, gainVal, dest = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest || this.sfxGain);
    src.start(now);
    src.stop(now + duration);
  }

  _playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.25, dest = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  playGuqinNote(freq) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.1, now + 2.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.9);
    osc2.stop(now + 2.9);
  }

  playWarDrum() {
    this._playTone(105, 42, 0.45, 'sine', 0.16, this.musicGain);
    this._playNoiseBurst(0.14, 'lowpass', 260, 80, 0.07, this.musicGain);
  }

  updateMusic(dt) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._musicTimer -= dt;
    if (this._musicTimer <= 0) {
      // D Yu pentatonic: D3, F3, G3, A3, C4, D4, F4, G4, A4
      const scale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0];
      const idx = Math.floor(Math.random() * scale.length);
      this.playGuqinNote(scale[idx]);
      this._musicTimer = this._bossIntensity ? 1.4 + Math.random() * 1.4 : 2.3 + Math.random() * 2.5;
    }

    if (this._bossIntensity) {
      this._drumTimer -= dt;
      if (this._drumTimer <= 0) {
        this.playWarDrum();
        this._drumTimer = 0.85;
      }
    }
  }

  playWeaponFire(slot) {
    if (slot === 0) {
      // 鲁密鸟铳: sharp matchlock snap + black-powder crack
      this._playNoiseBurst(0.32, 'lowpass', 2200, 180, 0.52);
      this._playTone(170, 46, 0.24, 'sawtooth', 0.34);
    } else if (slot === 1) {
      // 三眼铳: booming heavy scatter blast
      this._playNoiseBurst(0.46, 'lowpass', 1800, 110, 0.72);
      this._playTone(135, 34, 0.36, 'triangle', 0.5);
    } else if (slot === 2) {
      // 红夷抬枪: thunderous heavy wall-gun boom
      this._playNoiseBurst(0.55, 'lowpass', 1600, 90, 0.78);
      this._playTone(115, 28, 0.42, 'sawtooth', 0.56);
    } else if (slot === 3) {
      // 诸葛连弩: taut wood-snap twang
      this._playTone(460, 180, 0.11, 'triangle', 0.24);
      this._playNoiseBurst(0.08, 'bandpass', 1800, 700, 0.18);
    } else if (slot === 4) {
      // 绣春刀: crisp steel air whoosh
      this._playNoiseBurst(0.18, 'bandpass', 1600, 480, 0.32);
    } else if (slot === 5) {
      // 震天雷 throw whoosh
      this._playNoiseBurst(0.15, 'bandpass', 900, 320, 0.22);
    }
  }

  playCannonBlast() {
    this._playNoiseBurst(0.95, 'lowpass', 1400, 65, 0.95);
    this._playTone(95, 24, 0.75, 'sawtooth', 0.65);
  }

  playExplosion() {
    this._playNoiseBurst(0.75, 'lowpass', 1600, 75, 0.88);
    this._playTone(115, 28, 0.55, 'sine', 0.55);
  }

  playArmorClang() {
    this._playTone(1180, 780, 0.18, 'square', 0.22);
    this._playTone(1920, 1460, 0.14, 'triangle', 0.18);
  }

  playParrySuccess() {
    this._playTone(1480, 1120, 0.38, 'sine', 0.34);
    this._playTone(2240, 1820, 0.32, 'triangle', 0.25);
  }

  playHeadshot() {
    this._playTone(1650, 1280, 0.15, 'sine', 0.24);
  }

  playReloadClick() {
    this._playNoiseBurst(0.06, 'highpass', 1400, 900, 0.15);
    this._playTone(420, 320, 0.06, 'triangle', 0.12);
  }

  playFootstep() {
    // Snow crunch
    this._playNoiseBurst(0.09, 'bandpass', 950, 420, 0.08);
  }

  playObjectiveGong() {
    this._playTone(220, 196, 1.35, 'sine', 0.28);
    this._playTone(330, 310, 0.95, 'triangle', 0.14);
  }

  playUiClick() {
    this._playTone(580, 420, 0.05, 'sine', 0.1);
  }
}
