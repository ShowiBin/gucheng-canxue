/**
 * 《孤城残雪》 Procedural D-Yu Pentatonic Guofeng Ensemble
 * Instruments: 古筝 (Guzheng), 古琴 (Guqin), 洞箫 (Xiao), 琵琶 (Pipa & 轮指), 二胡 (Erhu), 堂鼓/战鼓 + 青铜铜锣
 * Modes:
 *   - menu / calm : 《孤城残雪》 (74 BPM, Xiao + Erhu over Guzheng arpeggios & Guqin bass)
 *   - combat      : 《关山戍雪》 (96 BPM, Pipa + Erhu heroic frontier march + war drum pattern)
 *   - boss        : 《十面铁骑 · 孤忠绝唱》 (118 BPM, urgent war drums + Pipa tremolo + full tragic chorus)
 */
window.installMingAudioScore = function (G) {
  if (!G || G.__mingScoreInstalled) return;
  G.__mingScoreInstalled = true;

  let ctx = null;
  let master = null;
  let dryBus = null;
  let wetBus = null;
  let noiseBuf = null;
  let started = false;
  let wasBoss = false;

  // D Yu Pentatonic note dictionary (D3..A5)
  const N = {
    D3: 146.83, F3: 174.61, G3: 196.00, A3: 220.00, C4: 261.63,
    D4: 293.66, F4: 349.23, G4: 392.00, A4: 440.00, C5: 523.25,
    D5: 587.33, F5: 698.46, G5: 783.99, A5: 880.00,
  };

  function getSliderGain() {
    const sl = document.getElementById("s-vol");
    const v = sl ? parseFloat(sl.value) : 70;
    return (Number.isFinite(v) ? v / 100 : 0.7) * 0.28;
  }

  function ensureAudio() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = getSliderGain();
    master.connect(ctx.destination);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.86;
    dryBus.connect(master);

    // Dual-tap warm frontier courtyard delay reverb
    wetBus = ctx.createGain();
    wetBus.gain.value = 0.28;
    const lpWet = ctx.createBiquadFilter();
    lpWet.type = "lowpass";
    lpWet.frequency.value = 2100;
    const d1 = ctx.createDelay(1.0);
    const d2 = ctx.createDelay(1.0);
    d1.delayTime.value = 0.27;
    d2.delayTime.value = 0.41;
    const fb1 = ctx.createGain();
    const fb2 = ctx.createGain();
    fb1.gain.value = 0.32;
    fb2.gain.value = 0.26;

    wetBus.connect(lpWet);
    lpWet.connect(d1);
    lpWet.connect(d2);
    d1.connect(fb1); fb1.connect(d2);
    d2.connect(fb2); fb2.connect(d1);
    d1.connect(master);
    d2.connect(master);

    // Shared white noise buffer for wind bed, Xiao breath & nail plucks
    const sr = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, sr * 2, sr);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

    // Cold winter gate wind bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = "bandpass";
    windBp.frequency.value = 340;
    windBp.Q.value = 3.2;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    windSrc.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    started = true;
    return true;
  }

  function routeOut(node) {
    node.connect(dryBus);
    node.connect(wetBus);
  }

  // 1) 古筝 Guzheng: crisp nail pluck + shimmering harmonic decay + pitch bend
  function playGuzheng(freq, vol = 0.17, slideFrom = 0) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const f0 = slideFrom || freq;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const o3 = ctx.createOscillator();
    o1.type = "triangle";
    o2.type = "sine";
    o3.type = "sine";
    o1.frequency.setValueAtTime(f0, now);
    o2.frequency.setValueAtTime(f0 * 2, now);
    o3.frequency.setValueAtTime(f0 * 3, now);
    if (slideFrom) {
      o1.frequency.exponentialRampToValueAtTime(freq, now + 0.11);
      o2.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.11);
      o3.frequency.exponentialRampToValueAtTime(freq * 3, now + 0.11);
    }

    const g1 = ctx.createGain(); g1.gain.value = 0.72;
    const g2 = ctx.createGain(); g2.gain.value = 0.34;
    const g3 = ctx.createGain(); g3.gain.value = 0.12;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(Math.min(5400, freq * 6.5), now);
    filt.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 2.1);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 2.45);

    o1.connect(g1); g1.connect(filt);
    o2.connect(g2); g2.connect(filt);
    o3.connect(g3); g3.connect(filt);
    filt.connect(env);
    routeOut(env);

    // Fingernail transient
    if (noiseBuf) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuf;
      const nBp = ctx.createBiquadFilter();
      nBp.type = "bandpass";
      nBp.frequency.value = Math.min(4800, freq * 5);
      nBp.Q.value = 3.0;
      const nG = ctx.createGain();
      nG.gain.setValueAtTime(vol * 0.28, now);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      nSrc.connect(nBp); nBp.connect(nG); nG.connect(dryBus);
      nSrc.start(now); nSrc.stop(now + 0.04);
    }

    for (const o of [o1, o2, o3]) {
      o.start(now);
      o.stop(now + 2.55);
    }
  }

  function playGuzhengArpeggio(freqs, stepSec = 0.055, vol = 0.11) {
    freqs.forEach((f, idx) => {
      setTimeout(() => playGuzheng(f, vol, idx === freqs.length - 1 ? f * 0.91 : 0), idx * stepSec * 1000);
    });
  }

  // 2) 古琴 Guqin: deep silk-string bass with subtle pitch glide
  function playGuqin(freq, vol = 0.19) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = "triangle";
    o2.type = "sine";
    o1.frequency.setValueAtTime(freq * 1.03, now);
    o1.frequency.exponentialRampToValueAtTime(freq, now + 0.16);
    o2.frequency.setValueAtTime(freq * 2, now);

    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(freq * 3.8, now);
    filt.frequency.exponentialRampToValueAtTime(freq * 1.05, now + 2.9);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);

    o1.connect(filt); o2.connect(filt); filt.connect(env);
    routeOut(env);
    o1.start(now); o2.start(now);
    o1.stop(now + 3.5); o2.stop(now + 3.5);
  }

  // 3) 洞箫 Xiao: bamboo air breath + warm fundamental + expressive vibrato
  function playXiao(freq, dur = 1.6, vol = 0.14) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = "sine";
    o2.type = "triangle";
    o1.frequency.setValueAtTime(freq * 0.96, now);
    o1.frequency.exponentialRampToValueAtTime(freq, now + 0.18);
    o2.frequency.setValueAtTime(freq * 2, now);

    const vib = ctx.createOscillator();
    const vibG = ctx.createGain();
    vib.frequency.value = 5.2;
    vibG.gain.value = freq * 0.011;
    vib.connect(vibG);
    vibG.connect(o1.frequency);

    const g1 = ctx.createGain(); g1.gain.value = 0.85;
    const g2 = ctx.createGain(); g2.gain.value = 0.14;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(0.24, dur * 0.25));
    env.gain.setValueAtTime(vol * 0.88, now + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    o1.connect(g1); g1.connect(env);
    o2.connect(g2); g2.connect(env);
    routeOut(env);

    // Chiff / bamboo breath air
    if (noiseBuf) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuf;
      nSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freq * 2.05;
      bp.Q.value = 9.5;
      const nEnv = ctx.createGain();
      nEnv.gain.setValueAtTime(0.001, now);
      nEnv.gain.linearRampToValueAtTime(vol * 0.22, now + 0.16);
      nEnv.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      nSrc.connect(bp); bp.connect(nEnv); routeOut(nEnv);
      nSrc.start(now); nSrc.stop(now + dur + 0.05);
    }

    o1.start(now); o2.start(now); vib.start(now);
    o1.stop(now + dur + 0.05); o2.stop(now + dur + 0.05); vib.stop(now + dur + 0.05);
  }

  // 4) 二胡 Erhu: warm bowed formant body + smooth portamento + vibrato
  function playErhu(freq, dur = 1.2, vol = 0.125, slideFrom = 0) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    const startF = slideFrom || freq * 0.94;
    o.frequency.setValueAtTime(startF, now);
    o.frequency.exponentialRampToValueAtTime(freq, now + 0.16);

    const vib = ctx.createOscillator();
    const vibG = ctx.createGain();
    vib.frequency.value = 5.6;
    vibG.gain.value = freq * 0.015;
    vib.connect(vibG);
    vibG.connect(o.frequency);

    // Dual bamboo resonator formants
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass"; f1.frequency.value = 950; f1.Q.value = 2.4;
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass"; f2.frequency.value = 2250; f2.Q.value = 3.2;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2800;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(0.18, dur * 0.22));
    env.gain.setValueAtTime(vol * 0.9, now + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    o.connect(f1); o.connect(f2);
    f1.connect(lp); f2.connect(lp);
    lp.connect(env);
    routeOut(env);
    o.start(now); vib.start(now);
    o.stop(now + dur + 0.05); vib.stop(now + dur + 0.05);
  }

  // 5) 琵琶 Pipa & 轮指 (crisp plucked lute)
  function playPipa(freq, vol = 0.16) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(freq * 1.02, now);
    o.frequency.exponentialRampToValueAtTime(freq, now + 0.03);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(Math.min(4200, freq * 3.1), now);
    bp.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);

    o.connect(bp); bp.connect(env);
    routeOut(env);
    o.start(now); o.stop(now + 0.68);
  }

  function playPipaTremolo(freq, count = 4, vol = 0.12) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => playPipa(freq, vol * (i === 0 ? 1.15 : 0.85)), i * 58);
    }
  }

  // 6) 边关堂鼓 + 鼓边 + 青铜大锣
  function playWarDrum(vol = 0.24) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(112, now);
    o.frequency.exponentialRampToValueAtTime(40, now + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    o.connect(g); g.connect(master);
    o.start(now); o.stop(now + 0.46);
  }

  function playDrumRim(vol = 0.11) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(480, now);
    o.frequency.exponentialRampToValueAtTime(190, now + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g); g.connect(dryBus);
    o.start(now); o.stop(now + 0.065);
  }

  function playBronzeGong(vol = 0.22) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    for (const ratio of [1.0, 1.41, 1.73, 2.23, 2.83]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = 130.8 * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol / (ratio * 1.3), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.8 / Math.sqrt(ratio));
      o.connect(g); routeOut(g);
      o.start(now); o.stop(now + 3.0);
    }
  }

  // Composed 16-step phrases in D-Yu pentatonic scale
  const THEME_CALM = [
    // 《孤城残雪》 Slow melancholy theme
    { lead: "xiao", f: N.A4, dur: 1.5, bass: N.D3, arp: [N.D4, N.F4, N.A4, N.D5] },
    null,
    { lead: "xiao", f: N.G4, dur: 1.0, gq: N.A3 },
    { lead: "xiao", f: N.F4, dur: 1.2 },
    { lead: "erhu", f: N.D4, dur: 1.6, slide: N.F4, bass: N.G3 },
    null,
    { lead: "guzheng", f: N.C4, dur: 0.9 },
    { lead: "guzheng", f: N.D4, dur: 1.0, arp: [N.G3, N.A3, N.D4, N.F4] },
    { lead: "erhu", f: N.F4, dur: 1.4, bass: N.F3 },
    null,
    { lead: "erhu", f: N.A4, dur: 1.2, slide: N.G4 },
    { lead: "xiao", f: N.C5, dur: 1.1 },
    { lead: "xiao", f: N.D5, dur: 1.8, bass: N.A3, arp: [N.A3, N.D4, N.F4, N.A4] },
    null,
    { lead: "guzheng", f: N.A4, dur: 1.0 },
    { lead: "guzheng", f: N.G4, dur: 1.2 },
  ];

  const THEME_COMBAT = [
    // 《关山戍雪》 Heroic 16-beat frontier march (Pipa + Erhu + War Drum)
    { drum: "hit", pipa: N.D4, bass: N.D3, erhu: N.A4, edur: 0.7 },
    { pipa: N.F4 },
    { drum: "rim", pipa: N.A4, trem: true },
    { pipa: N.G4 },
    { drum: "hit", erhu: N.D5, edur: 0.85, slide: N.A4, bass: N.F3 },
    { pipa: N.C5 },
    { drum: "hit", erhu: N.A4, edur: 0.65 },
    { drum: "rim", pipa: N.G4 },
    { drum: "hit", pipa: N.F4, bass: N.G3, arp: [N.G3, N.C4, N.F4, N.G4] },
    { pipa: N.G4 },
    { drum: "rim", erhu: N.A4, edur: 0.75, tremFreq: N.A4 },
    { pipa: N.C5 },
    { drum: "hit", erhu: N.F4, edur: 0.9, slide: N.G4, bass: N.A3 },
    { drum: "hit", pipa: N.D4 },
    { drum: "rim", erhu: N.D4, edur: 0.9 },
    { pipa: N.A3 },
  ];

  const THEME_BOSS = [
    // 《十面铁骑 · 孤忠绝唱》 Urgent heroic clash
    { drum: "hit", tremFreq: N.D5, bass: N.D3, xiao: N.D5, xdur: 0.6 },
    { drum: "rim", pipa: N.C5 },
    { drum: "hit", erhu: N.A4, edur: 0.55, slide: N.G4 },
    { drum: "rim", pipa: N.G4 },
    { drum: "hit", tremFreq: N.F4, bass: N.F3, arp: [N.D4, N.F4, N.A4, N.D5] },
    { drum: "rim", pipa: N.G4 },
    { drum: "hit", erhu: N.A4, edur: 0.6, pipa: N.C5 },
    { drum: "hit", erhu: N.D5, edur: 0.7 },
    { drum: "hit", tremFreq: N.C5, bass: N.G3, xiao: N.A4, xdur: 0.6 },
    { drum: "rim", pipa: N.A4 },
    { drum: "hit", erhu: N.G4, edur: 0.55 },
    { drum: "rim", pipa: N.F4 },
    { drum: "hit", tremFreq: N.A4, bass: N.A3, erhu: N.D4, edur: 0.75 },
    { drum: "hit", pipa: N.F4 },
    { drum: "hit", pipa: N.G4 },
    { drum: "rim", pipa: N.A4 },
  ];

  function getMusicMode() {
    const bossOn = !!(G.enemies && G.enemies.bossActive && G.enemies.bossActive());
    if (bossOn) return "boss";
    const playing = !!(G.game && G.game.state === "playing");
    if (!playing) return "menu";
    const alerted = (G.enemies && G.enemies.list && G.enemies.list.some((e) => e && e.alive && e.mode === "engage"));
    return alerted ? "combat" : "patrol";
  }

  function getTrackTitle(mode) {
    if (mode === "boss") return "《十面铁骑 · 孤忠绝唱》";
    if (mode === "combat") return "《关山戍雪 · 战鼓急奏》";
    return "《孤城残雪 · 琴箫寒夜》";
  }

  let stepIdx = 0;
  let stepAcc = 0;

  function playStep(mode, idx) {
    const phrase = mode === "boss" ? THEME_BOSS : mode === "combat" ? THEME_COMBAT : THEME_CALM;
    const ev = phrase[idx % phrase.length];
    if (!ev) return;

    if (mode === "menu" || mode === "patrol") {
      if (ev.bass) playGuqin(ev.bass, 0.17);
      if (ev.arp) playGuzhengArpeggio(ev.arp, 0.06, 0.095);
      if (ev.gq) playGuqin(ev.gq, 0.14);
      if (ev.lead === "xiao") playXiao(ev.f, ev.dur || 1.3, 0.13);
      else if (ev.lead === "erhu") playErhu(ev.f, ev.dur || 1.3, 0.11, ev.slide || 0);
      else if (ev.lead === "guzheng") playGuzheng(ev.f, 0.15);
    } else {
      if (ev.drum === "hit") playWarDrum(mode === "boss" ? 0.25 : 0.19);
      else if (ev.drum === "rim") playDrumRim(mode === "boss" ? 0.13 : 0.095);
      if (ev.bass) playGuqin(ev.bass, 0.16);
      if (ev.arp) playGuzhengArpeggio(ev.arp, 0.04, 0.09);
      if (ev.tremFreq) playPipaTremolo(ev.tremFreq, mode === "boss" ? 4 : 3, 0.12);
      else if (ev.pipa) playPipa(ev.pipa, ev.trem ? 0.15 : 0.12);
      if (ev.erhu) playErhu(ev.erhu, ev.edur || 0.7, 0.115, ev.slide || 0);
      if (ev.xiao) playXiao(ev.xiao, ev.xdur || 0.65, 0.12);
    }
  }

  window.addEventListener("pointerdown", ensureAudio, { once: true });
  window.addEventListener("keydown", ensureAudio, { once: true });

  document.addEventListener("input", (e) => {
    if (e.target && e.target.id === "s-vol" && master) {
      master.gain.value = getSliderGain();
    }
  });

  if (G.events && typeof G.events.on === "function") {
    G.events.on("objective:done", () => playBronzeGong(0.18));
  }

  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    if (!started || !ctx || ctx.state !== "running") return;

    const mode = getMusicMode();
    if (mode === "boss" && !wasBoss) {
      wasBoss = true;
      playBronzeGong(0.24);
    } else if (mode !== "boss") {
      wasBoss = false;
    }

    const stepSec = mode === "boss" ? 0.255 : mode === "combat" ? 0.315 : mode === "patrol" ? 0.52 : 0.62;
    stepAcc += dt;
    if (stepAcc >= stepSec) {
      stepAcc %= stepSec;
      playStep(mode, stepIdx++);
    }
  }
  requestAnimationFrame(tick);

  window.__mingMusic = {
    getMode: getMusicMode,
    getTrackTitle: () => getTrackTitle(getMusicMode()),
    playGong: () => playBronzeGong(0.22),
    isStarted: () => started,
  };
};
