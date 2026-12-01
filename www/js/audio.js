/* =============================================================================
 * audio.js — Tamamen prosedürel ses (Web Audio API). Harici dosya yok.
 * Her çağın silahları farklı tınıdadır:
 *   1000: yay gerilimi, top gümbürtüsü, rün çanı, kızgın yağ cızırtısı, güneş pırıltısı
 *   2000: makineli takırtı, füze vınlaması, kriyo tıslaması, alev kükremesi, lazer uğultusu
 *   3000: plazma "pew", foton şarjı, graviton dalgalanması, ark vızıltısı, prizma akoru
 * Android WebView'da AudioContext ilk dokunuşta unlock() ile başlatılır.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD;
  let ctx = null, master = null, noiseBuf = null;
  let muted = TD.Store.get('muted', false);
  let fireGain = null, fireFilter = null, beamGain = null, beamOsc = null, beamOsc2 = null, beamFilter = null;
  let era = 0;
  const MASTER_VOL = 0.55;
  const lastPlay = Object.create(null);
  const loopState = { f: -1, l: -1, r: -1 };
  const BEAM = [
    { t1: 'sine', t2: 'triangle', base: 520, step: 60, ratio: 1.5, lp: 3200 },     // güneş aynası
    { t1: 'sawtooth', t2: 'square', base: 150, step: 40, ratio: 1.505, lp: 900 },   // taktik lazer
    { t1: 'sine', t2: 'sine', base: 330, step: 45, ratio: 1.26, lp: 2600 },         // kuantum prizma
  ];
  const FIRE = [
    { f: 2600, q: 1.4, vol: 0.05 },   // kızgın yağ cızırtısı
    { f: 520, q: 0.7, vol: 0.06 },    // alev püskürtücü
    { f: 1300, q: 7, vol: 0.07 },     // termal ark vızıltısı
  ];

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; return false; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOL;
    master.connect(comp); comp.connect(ctx.destination);

    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const fsrc = ctx.createBufferSource(); fsrc.buffer = noiseBuf; fsrc.loop = true;
    fireFilter = ctx.createBiquadFilter(); fireFilter.type = 'bandpass';
    fireGain = ctx.createGain(); fireGain.gain.value = 0;
    fsrc.connect(fireFilter); fireFilter.connect(fireGain); fireGain.connect(master); fsrc.start();

    beamOsc = ctx.createOscillator(); beamOsc2 = ctx.createOscillator();
    beamFilter = ctx.createBiquadFilter(); beamFilter.type = 'lowpass'; beamFilter.Q.value = 4;
    beamGain = ctx.createGain(); beamGain.gain.value = 0;
    beamOsc.connect(beamFilter); beamOsc2.connect(beamFilter); beamFilter.connect(beamGain); beamGain.connect(master);
    beamOsc.start(); beamOsc2.start();
    applyEra();
    return true;
  }

  function applyEra() {
    if (!ctx) return;
    const B = BEAM[era], F = FIRE[era];
    beamOsc.type = B.t1; beamOsc2.type = B.t2;
    beamOsc.frequency.value = B.base; beamOsc2.frequency.value = B.base * B.ratio;
    beamFilter.frequency.value = B.lp;
    fireFilter.frequency.value = F.f; fireFilter.Q.value = F.q;
    loopState.f = loopState.l = loopState.r = -1;
  }

  function gate(key, ms) {
    const t = performance.now();
    if (lastPlay[key] && t - lastPlay[key] < ms) return false;
    lastPlay[key] = t;
    return true;
  }

  function tone(type, f0, f1, dur, vol, delay, attack) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, ftype, f0, f1, q, delay, attack) {
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = q || 1;
    const g = ctx.createGain();
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); }
    else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  const SFX = {
    shot(e) {
      if (e === 0) { if (!gate('bow', 70)) return; tone('triangle', 260, 120, 0.09, 0.05); noise(0.12, 0.08, 'bandpass', 1800, 600, 1.5); }
      else if (e === 1) { if (!gate('mg', 55)) return; noise(0.045, 0.16, 'highpass', 2500, 0, 0.8); tone('square', 520, 180, 0.05, 0.03); }
      else { if (!gate('plasma', 60)) return; tone('sine', 1500, 260, 0.12, 0.06); tone('square', 760, 190, 0.08, 0.018); }
    },
    launch(e) {
      if (e === 0) { if (!gate('cannon', 120)) return; noise(0.5, 0.35, 'lowpass', 900, 80, 0.8); tone('sine', 90, 40, 0.35, 0.3); }
      else if (e === 1) { if (!gate('rocket', 90)) return; noise(0.4, 0.18, 'bandpass', 500, 2200, 1.2); tone('sawtooth', 160, 90, 0.3, 0.035); }
      else { if (!gate('torp', 110)) return; tone('sine', 280, 1300, 0.3, 0.07); noise(0.3, 0.08, 'bandpass', 3000, 1200, 4); }
    },
    boom(e) {
      if (!gate('boom', 70)) return;
      if (e === 0) { noise(0.6, 0.32, 'lowpass', 1100, 70, 0.7); tone('sine', 120, 35, 0.4, 0.26); noise(0.2, 0.08, 'highpass', 3000, 1500); }
      else if (e === 1) { noise(0.55, 0.33, 'lowpass', 1400, 60, 0.7); tone('sine', 140, 35, 0.35, 0.26); }
      else { tone('sine', 900, 60, 0.5, 0.16); noise(0.5, 0.22, 'lowpass', 2400, 80, 0.8); tone('triangle', 2400, 3600, 0.2, 0.03); }
    },
    bigBoom() { if (!gate('bigboom', 200)) return; noise(1.4, 0.6, 'lowpass', 1800, 60, 0.7); tone('sine', 110, 30, 1.0, 0.5); },
    slow(e) {
      if (!gate('slow', 260)) return;
      if (e === 0) { tone('triangle', 880, 880, 0.35, 0.03); tone('triangle', 1320, 1320, 0.4, 0.02, 0.04); }
      else if (e === 1) { noise(0.35, 0.06, 'highpass', 5000, 2500, 0.8); tone('square', 1800, 900, 0.05, 0.015); }
      else { tone('sine', 140, 60, 0.45, 0.07); tone('sine', 210, 90, 0.45, 0.03); }
    },
    ricochet(e) { if (!gate('rico', 110)) return; tone('triangle', e === 0 ? 1800 : 2600, e === 0 ? 2400 : 3800, 0.07, 0.025); },
    death(e) {
      if (!gate('death', 45)) return;
      if (e === 0) tone('square', 300, 90, 0.12, 0.03);
      else if (e === 1) { noise(0.08, 0.06, 'lowpass', 600, 200); tone('square', 220, 80, 0.08, 0.02); }
      else tone('square', 1200, 200, 0.09, 0.025);
    },
    execute() { if (!gate('exec', 120)) return; tone('sawtooth', 900, 60, 0.35, 0.07); noise(0.25, 0.14, 'highpass', 1200, 300); },
    coin() { if (!gate('coin', 70)) return; tone('square', 1320, 0, 0.06, 0.022); tone('square', 1760, 0, 0.09, 0.022, 0.055); },
    leak() { if (!gate('leak', 150)) return; tone('sawtooth', 180, 55, 0.5, 0.13); noise(0.3, 0.12, 'lowpass', 600, 100); },
    build(e) {
      if (e === 0) { noise(0.06, 0.2, 'bandpass', 900, 0, 3); noise(0.06, 0.18, 'bandpass', 700, 0, 3, 0.09); }
      else if (e === 1) { tone('square', 220, 180, 0.08, 0.05); noise(0.1, 0.12, 'highpass', 3000, 1500, 1, 0.06); }
      else { tone('sine', 400, 900, 0.15, 0.06); tone('sine', 600, 1300, 0.18, 0.05, 0.07); }
    },
    upgrade() { const n = [523, 659, 784, 1047]; for (let i = 0; i < n.length; i++) tone('triangle', n[i], n[i], 0.12, 0.055, i * 0.06); },
    sell() { tone('square', 880, 330, 0.18, 0.04); tone('square', 1320, 0, 0.05, 0.03, 0.12); },
    click() { if (!gate('click', 40)) return; tone('sine', 1100, 800, 0.04, 0.04); },
    error() { if (!gate('err', 120)) return; tone('square', 180, 140, 0.15, 0.05); },
    buy() { tone('triangle', 660, 660, 0.1, 0.06); tone('triangle', 990, 990, 0.14, 0.06, 0.08); tone('triangle', 1320, 1320, 0.2, 0.05, 0.16); },
    unlock() { const n = [392, 523, 659, 784, 1047]; for (let i = 0; i < n.length; i++) tone('triangle', n[i], n[i], 0.25, 0.06, i * 0.09); },
    rebirth() { const n = [262, 330, 392, 523, 659, 784, 1047, 1319]; for (let i = 0; i < n.length; i++) tone('sine', n[i], n[i] * 1.01, 0.5, 0.06, i * 0.08); noise(1.2, 0.08, 'bandpass', 600, 4000, 2); },
    wave(e) {
      if (e === 0) { tone('sawtooth', 196, 196, 0.6, 0.05, 0, 0.08); tone('sawtooth', 294, 294, 0.6, 0.04, 0.25, 0.08); }
      else if (e === 1) { tone('sine', 500, 900, 0.5, 0.05); tone('sine', 900, 500, 0.5, 0.05, 0.5); }
      else { const n = [440, 554, 659, 880]; for (let i = 0; i < n.length; i++) tone('square', n[i], n[i], 0.12, 0.025, i * 0.07); }
    },
    boss(e) {
      if (e === 0) { noise(1.6, 0.25, 'lowpass', 700, 120, 2, 0, 0.3); tone('sawtooth', 70, 45, 1.6, 0.12, 0, 0.3); }
      else if (e === 1) { for (let i = 0; i < 10; i++) noise(0.08, 0.12, 'lowpass', 400, 150, 1, i * 0.11); tone('sawtooth', 60, 55, 1.2, 0.08); }
      else { tone('sawtooth', 55, 50, 2.2, 0.14); tone('sawtooth', 82, 70, 2.2, 0.09, 0.1); noise(2.0, 0.07, 'lowpass', 300, 80); }
    },
    ability(e) {
      if (e === 0) { noise(0.9, 0.3, 'lowpass', 900, 150, 1.5, 0, 0.1); tone('sawtooth', 110, 60, 0.9, 0.12); }
      else if (e === 1) { for (let i = 0; i < 6; i++) noise(0.07, 0.1, 'bandpass', 2000 + i * 300, 0, 6, i * 0.06); }
      else { tone('sine', 120, 2400, 0.5, 0.11); noise(0.6, 0.12, 'bandpass', 3000, 300, 2); }
    },
    support(e) {
      if (e === 0) { for (let i = 0; i < 6; i++) noise(0.25, 0.05, 'bandpass', 2400 - i * 200, 900, 2, i * 0.08); }
      else if (e === 1) { noise(1.4, 0.22, 'bandpass', 300, 1800, 1.2, 0, 0.6); tone('sawtooth', 120, 60, 1.3, 0.05, 0, 0.5); }
      else { tone('sine', 200, 1600, 1.5, 0.08, 0, 0.3); tone('sine', 300, 2400, 1.5, 0.04, 0, 0.3); }
    },
    supportHit(e) {
      if (e === 0) { for (let i = 0; i < 8; i++) noise(0.05, 0.12, 'bandpass', 900 + Math.random() * 600, 0, 3, i * 0.03); }
      else if (e === 1) { noise(1.0, 0.5, 'lowpass', 1600, 60, 0.7); tone('sine', 100, 30, 0.8, 0.4); }
      else { noise(1.2, 0.5, 'lowpass', 3000, 60, 0.7); tone('sine', 1400, 50, 0.9, 0.25); }
    },
    shieldBreak() { tone('square', 1600, 200, 0.4, 0.05); noise(0.3, 0.1, 'highpass', 3000, 800); },
    victory() { const n = [523, 659, 784, 1047, 1319]; for (let i = 0; i < n.length; i++) tone('triangle', n[i], n[i], 0.3, 0.07, i * 0.12); },
    defeat() { const n = [392, 330, 262, 196]; for (let i = 0; i < n.length; i++) tone('sawtooth', n[i], n[i] * 0.98, 0.4, 0.06, i * 0.22); },
  };

  TD.Audio = {
    unlock() {
      if (!init()) return;
      if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
    },
    play(name, arg) {
      if (!ctx || muted || ctx.state !== 'running') return;
      const fn = SFX[name];
      if (fn) { try { fn(arg == null ? era : arg); } catch (e) { /* yok say */ } }
    },
    setEra(e) { era = e | 0; applyEra(); },
    setLoops(fire, beam, ramp) {
      if (!ctx) return;
      const r = Math.round(ramp * 4) / 4;
      if (fire === loopState.f && beam === loopState.l && r === loopState.r) return;
      loopState.f = fire; loopState.l = beam; loopState.r = r;
      const t = ctx.currentTime, B = BEAM[era], F = FIRE[era];
      fireGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.2, fire * F.vol), t, 0.08);
      beamGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.1, beam * 0.035), t, 0.06);
      const f = B.base + r * B.step;
      beamOsc.frequency.setTargetAtTime(f, t, 0.1);
      beamOsc2.frequency.setTargetAtTime(f * B.ratio, t, 0.1);
      beamFilter.frequency.setTargetAtTime(B.lp * (0.6 + r * 0.08), t, 0.1);
    },
    get muted() { return muted; },
    setMuted(m) {
      muted = !!m;
      TD.Store.set('muted', muted);
      loopState.f = loopState.l = loopState.r = -1;
      if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER_VOL, ctx.currentTime, 0.02);
    },
    suspend() { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } },
    resume() { if (ctx && ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } },
  };
})();
