/* Efeitos sonoros do Oh Hell — síntese pura com Web Audio API.
   Sem arquivos de áudio, sem URLs externas. Carregar antes do app.js.

   API (window.Sfx):
     Sfx.unlock()                 — cria/retoma o AudioContext (chamar no primeiro gesto do usuário)
     Sfx.play(name, opts?)        — toca um som; opts: { delay (s), pitch (mult.), volume (0..1) }
     Sfx.setMuted(bool) / Sfx.isMuted() / Sfx.toggle()  — mudo persistido em localStorage ('oh_muted')
     Sfx.names                    — lista dos nomes disponíveis

   Nomes: click, join, leave, ready, skin, start, deal, flip, yourTurn, bet, play,
          trickWin, trickTake, tie, roundEnd, lifeLost, eliminated, win, lose, error

   Cadeia: som → master (GainNode ~0.45) → DynamicsCompressor (suave) → destination. */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'oh_muted';
  const MASTER_GAIN = 0.45;
  const DEBOUNCE_MS = 30;
  const NO_DEBOUNCE = { deal: true, play: true };
  const PENDING_TTL_MS = 300; // sons pedidos enquanto o contexto ainda retoma
  const LONG_TTL_MS = 1000; // trilhas longas (clash_*) ainda valem a pena um pouco atrasadas
  const SILENT = 0.0001; // alvo das rampas exponenciais (nunca 0)

  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let unavailable = false;
  let resuming = false;
  let muted = readMuted();
  const lastPlayed = Object.create(null);
  const pending = [];

  // ---------- util ----------
  function readMuted() {
    try { return root.localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
  }
  function writeMuted(v) {
    try { root.localStorage.setItem(STORAGE_KEY, v ? '1' : '0'); } catch (e) { /* sem storage */ }
  }
  function nowMs() {
    try { if (root.performance && typeof root.performance.now === 'function') return root.performance.now(); } catch (e) { /* ignora */ }
    return Date.now();
  }
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
  function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }
  function clampFreq(f) {
    const nyq = ((ctx && ctx.sampleRate) || 44100) * 0.45;
    return clamp(f, 20, nyq);
  }
  function disposer(nodes) {
    return function () {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n) continue;
        try { n.disconnect(); } catch (e) { /* já desconectado */ }
      }
    };
  }

  // ---------- contexto ----------
  function getCtor() {
    try { return root.AudioContext || root.webkitAudioContext || null; } catch (e) { return null; }
  }

  function ensureContext() {
    if (ctx) return ctx;
    if (unavailable) return null;
    const Ctor = getCtor();
    if (!Ctor) { unavailable = true; return null; }
    let ac;
    try { ac = new Ctor(); } catch (e) { unavailable = true; return null; }
    try {
      const comp = ac.createDynamicsCompressor();
      setParam(comp.threshold, -18);
      setParam(comp.knee, 20);
      setParam(comp.ratio, 3);
      setParam(comp.attack, 0.005);
      setParam(comp.release, 0.2);
      const m = ac.createGain();
      setParam(m.gain, muted ? 0 : MASTER_GAIN);
      m.connect(comp);
      comp.connect(ac.destination);
      master = m;
    } catch (e) {
      // sem compressor: liga o master direto na saída
      try {
        const m = ac.createGain();
        setParam(m.gain, muted ? 0 : MASTER_GAIN);
        m.connect(ac.destination);
        master = m;
      } catch (e2) { unavailable = true; return null; }
    }
    try {
      const sr = ac.sampleRate || 44100;
      const buf = ac.createBuffer(1, Math.floor(sr * 1.5), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noiseBuffer = buf;
    } catch (e) { noiseBuffer = null; }
    ctx = ac;
    return ctx;
  }

  function setParam(p, v) {
    if (!p) return;
    try { p.value = v; } catch (e) { /* ignora */ }
  }

  function isRunning() {
    return !ctx.state || ctx.state === 'running';
  }

  // fromGesture: chamado dentro de um toque/tecla. Aí sempre tenta de novo, mesmo com um resume
  // anterior pendente: fora de gesto o Safari pode deixar a promessa de resume() pendurada para
  // sempre, e sem isso o áudio nunca mais voltaria.
  function tryResume(fromGesture) {
    if (!ctx || typeof ctx.resume !== 'function') return;
    if (isRunning()) { flushPending(); return; }
    if (resuming && !fromGesture) return;
    resuming = true;
    let p;
    try { p = ctx.resume(); } catch (e) { resuming = false; return; }
    if (p && typeof p.then === 'function') {
      p.then(
        () => { resuming = false; flushPending(); },
        () => { resuming = false; }
      );
    } else {
      resuming = false;
      flushPending();
    }
  }

  function queue(def, delay, pitch, vol, ttl) {
    pending.push({ def, delay, pitch, vol, at: nowMs(), ttl: ttl || PENDING_TTL_MS });
    while (pending.length > 8) pending.shift();
  }

  function flushPending() {
    if (!ctx || !isRunning()) return;
    const items = pending.splice(0, pending.length);
    const t = nowMs();
    for (const it of items) {
      if (t - it.at > it.ttl) continue;
      try { schedule(it.def, it.delay, it.pitch, it.vol); } catch (e) { /* nunca lança */ }
    }
  }

  // ---------- blocos de síntese ----------
  // Envelope ADSR no AudioParam de ganho. Sempre parte de 0 e volta a 0.
  // a: ataque, d: decaimento até s*peak, s: nível de sustain (0..1), hold: duração do sustain, r: release.
  // Com s = 0 o som é percussivo: ataque e decaimento exponencial até o silêncio.
  function envelope(g, t, peak, a, d, s, hold, r) {
    const p = g.gain;
    peak = Math.max(peak, SILENT * 2);
    a = Math.max(num(a, 0.005), 0.001);
    d = Math.max(num(d, 0), 0);
    s = clamp(num(s, 0), 0, 1);
    hold = Math.max(num(hold, 0), 0);
    r = Math.max(num(r, 0.02), 0.004);
    const tA = t + a;
    setParam(p, 0);
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, tA);
    let end;
    if (s <= 0) {
      const tD = tA + Math.max(d, 0.004);
      p.exponentialRampToValueAtTime(SILENT, tD);
      end = tD + 0.004;
    } else {
      const sus = Math.max(peak * s, SILENT);
      const tD = tA + d;
      if (d > 0) p.exponentialRampToValueAtTime(sus, tD);
      const tH = tD + hold;
      p.setValueAtTime(sus, tH);
      const tR = tH + r;
      p.exponentialRampToValueAtTime(SILENT, tR);
      end = tR + 0.004;
    }
    p.linearRampToValueAtTime(0, end);
    return end;
  }

  // Oscilador → (lowpass) → ganho → master (+ cauda opcional).
  // o: { type, freq, at, glide:{to,time}, detune, a, d, s, hold, r, peak, lp, lpQ, wet, vib (nó de makeLfo) }
  function tone(c, o) {
    const t = c.t + (o.at || 0);
    const osc = ctx.createOscillator();
    try { osc.type = o.type || 'sine'; } catch (e) { /* tipo não suportado */ }
    const f0 = clampFreq(o.freq * c.p);
    osc.frequency.setValueAtTime(f0, t);
    if (o.glide) {
      osc.frequency.exponentialRampToValueAtTime(clampFreq(o.glide.to * c.p), t + Math.max(o.glide.time, 0.001));
    }
    if (o.detune && osc.detune) setParam(osc.detune, o.detune);

    const g = ctx.createGain();
    const end = envelope(g, t, (o.peak || 0.2) * c.v, o.a, o.d, o.s, o.hold, o.r);

    let head = osc;
    let filt = null;
    if (o.lp) {
      filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      setParam(filt.frequency, clampFreq(o.lp * Math.sqrt(c.p)));
      setParam(filt.Q, o.lpQ || 0.7);
      osc.connect(filt);
      head = filt;
    }
    head.connect(g);
    g.connect(master);
    if (o.wet && c.tail) g.connect(c.tail);

    // vibrato: o.vib é um nó de LFO compartilhado (ver makeLfo), ligado ao detune em cents
    if (o.vib && osc.detune) {
      try { o.vib.connect(osc.detune); } catch (e) { /* sem vibrato */ }
    }

    // distorção (o.drive): WaveShaper entre o filtro e o ganho
    let shaper = null;
    if (o.drive) {
      try {
        shaper = ctx.createWaveShaper();
        shaper.curve = driveCurve(o.drive);
        head.disconnect();
        head.connect(shaper);
        shaper.connect(g);
      } catch (e) { shaper = null; }
    }

    osc.onended = disposer([osc, filt, shaper, g]);
    osc.start(t);
    osc.stop(end + 0.05);
    return end;
  }

  // LFO compartilhado para vibrato. Devolve o GainNode (profundidade em cents) a ligar em osc.detune.
  // o: { at, rate, depth, ramp, dur }
  function makeLfo(c, o) {
    try {
      const t = c.t + (o.at || 0);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(o.rate || 5.5, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(o.depth || 8, t + (o.ramp || 0.3));
      lfo.connect(g);
      lfo.onended = disposer([lfo, g]);
      lfo.start(t);
      lfo.stop(t + (o.dur || 1));
      return g;
    } catch (e) {
      return null;
    }
  }

  // Ruído branco → biquad → ganho → master (+ cauda opcional).
  // o: { at, type, freq, Q, sweep, sweepTime, a, d, s, hold, r, peak, wet }
  function noise(c, o) {
    if (!noiseBuffer) return c.t;
    const t = c.t + (o.at || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(clampFreq(o.freq * c.p), t);
    if (o.sweep) {
      f.frequency.exponentialRampToValueAtTime(clampFreq(o.sweep * c.p), t + Math.max(o.sweepTime || 0.05, 0.001));
    }
    setParam(f.Q, o.Q || 1);
    const g = ctx.createGain();
    const end = envelope(g, t, (o.peak || 0.2) * c.v, o.a, o.d, o.s, o.hold, o.r);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    if (o.wet && c.tail) g.connect(c.tail);
    src.onended = disposer([src, f, g]);
    // começa num ponto aleatório do buffer para cada disparo soar um pouco diferente
    const offset = Math.random() * Math.max((noiseBuffer.duration || 1.5) - (end - t) - 0.1, 0);
    src.start(t, offset);
    src.stop(end + 0.05);
    return end;
  }

  // Cauda curta de delay com feedback (para sinos e fanfarra). Define c.tail.
  // o: { time, fb, wet, dur }
  function makeTail(c, o) {
    try {
      const inp = ctx.createGain();
      setParam(inp.gain, o.wet || 0.22);
      const d = ctx.createDelay(1.0);
      setParam(d.delayTime, o.time || 0.18);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      setParam(lp.frequency, 3200);
      setParam(lp.Q, 0.5);
      const fb = ctx.createGain();
      setParam(fb.gain, clamp(o.fb || 0.3, 0, 0.6));
      inp.connect(d);
      d.connect(lp);
      lp.connect(fb);
      fb.connect(d);
      lp.connect(master);
      c.tail = inp;
      const life = (c.t - ctx.currentTime) + (o.dur || 1) + (o.time || 0.18) * 8;
      setTimeout(disposer([inp, d, lp, fb]), Math.ceil(life * 1000) + 100);
    } catch (e) {
      c.tail = null;
    }
  }

  // Acorde de triângulos levemente desafinados (+ seno de corpo), com lowpass.
  function chord(c, freqs, at, len, peak, extra) {
    extra = extra || {};
    for (let i = 0; i < freqs.length; i++) {
      const det = (i % 2 ? 1 : -1) * (4 + i);
      tone(c, Object.assign({
        type: 'triangle', freq: freqs[i], at, detune: det,
        a: 0.012, d: 0.06, s: 0.75, hold: len * 0.55, r: len * 0.45,
        peak, lp: 3200, wet: 1,
      }, extra));
      tone(c, Object.assign({
        type: 'sine', freq: freqs[i], at,
        a: 0.012, d: 0.06, s: 0.75, hold: len * 0.55, r: len * 0.45,
        peak: peak * 0.55, wet: 1,
      }, extra));
    }
  }

  // Voz "metal" para a fanfarra: dente-de-serra filtrada + seno.
  function brass(c, f, at, hold, r, peak, vib) {
    tone(c, { type: 'sawtooth', freq: f, at, a: 0.02, d: 0.08, s: 0.8, hold, r, peak, lp: 2200, lpQ: 0.9, wet: 1, vib });
    tone(c, { type: 'sine', freq: f, at, a: 0.02, d: 0.08, s: 0.8, hold, r, peak: peak * 0.7, wet: 1, vib });
  }

  const driveCurves = Object.create(null);
  function driveCurve(k) {
    if (driveCurves[k]) return driveCurves[k];
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    driveCurves[k] = curve;
    return curve;
  }

  // bateria sintetizada (para as trilhas de "manilha matou manilha")
  function kick(c, at, peak) {
    peak = peak || 0.5;
    tone(c, { type: 'sine', freq: 160, glide: { to: 42, time: 0.14 }, at, a: 0.002, d: 0.32, s: 0, peak });
    noise(c, { at, type: 'lowpass', freq: 1800, a: 0.001, d: 0.025, s: 0, peak: peak * 0.35 });
  }
  function snare(c, at, peak) {
    peak = peak || 0.3;
    noise(c, { at, type: 'bandpass', freq: 2200, Q: 0.7, a: 0.001, d: 0.16, s: 0, peak });
    tone(c, { type: 'triangle', freq: 200, glide: { to: 150, time: 0.06 }, at, a: 0.001, d: 0.08, s: 0, peak: peak * 0.7 });
  }
  function hat(c, at, peak) {
    noise(c, { at, type: 'highpass', freq: 8000, a: 0.001, d: 0.035, s: 0, peak: peak || 0.1 });
  }
  function crash(c, at, peak, len) {
    noise(c, { at, type: 'highpass', freq: 4500, a: 0.002, d: len || 1.4, s: 0, peak: peak || 0.22, wet: 1 });
    noise(c, { at, type: 'bandpass', freq: 9000, Q: 0.5, a: 0.002, d: (len || 1.4) * 0.7, s: 0, peak: (peak || 0.22) * 0.6 });
  }
  function boom(c, at, peak) {
    peak = peak || 0.6;
    tone(c, { type: 'sine', freq: 95, glide: { to: 30, time: 0.9 }, at, a: 0.003, d: 1.1, s: 0, peak });
    noise(c, { at, type: 'lowpass', freq: 600, sweep: 80, sweepTime: 0.8, a: 0.003, d: 0.9, s: 0, peak: peak * 0.6 });
  }
  // nota MIDI → Hz
  function mf(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  // ---------- biblioteca de sons ----------
  // Cada função recebe c = { t: instante de início, p: multiplicador de pitch, v: multiplicador de volume }.
  const SOUNDS = {
    // tique de UI, ~40 ms, suave
    click(c) {
      tone(c, { type: 'sine', freq: 1500, glide: { to: 900, time: 0.03 }, a: 0.002, d: 0.035, s: 0, peak: 0.28 });
      tone(c, { type: 'triangle', freq: 3000, a: 0.001, d: 0.012, s: 0, peak: 0.07 });
    },

    // dois blips subindo
    join(c) {
      tone(c, { type: 'triangle', freq: 659.25, a: 0.005, d: 0.09, s: 0, peak: 0.22, lp: 5000 });
      tone(c, { type: 'triangle', freq: 880, at: 0.09, a: 0.005, d: 0.15, s: 0, peak: 0.22, lp: 5000 });
      tone(c, { type: 'sine', freq: 1760, at: 0.09, a: 0.005, d: 0.1, s: 0, peak: 0.05 });
    },

    // blip caindo
    leave(c) {
      tone(c, { type: 'triangle', freq: 740, glide: { to: 440, time: 0.16 }, a: 0.006, d: 0.2, s: 0, peak: 0.22, lp: 4000 });
      tone(c, { type: 'sine', freq: 370, glide: { to: 220, time: 0.16 }, a: 0.006, d: 0.18, s: 0, peak: 0.09 });
    },

    // "plink" curto de confirmação
    ready(c) {
      tone(c, { type: 'sine', freq: 880, glide: { to: 1046.5, time: 0.02 }, a: 0.003, d: 0.22, s: 0, peak: 0.26 });
      tone(c, { type: 'sine', freq: 2093, a: 0.002, d: 0.08, s: 0, peak: 0.06 });
      tone(c, { type: 'triangle', freq: 523.25, a: 0.003, d: 0.12, s: 0, peak: 0.08 });
    },

    // tique de virar carta (skin): ruído curto + clique
    skin(c) {
      noise(c, { type: 'highpass', freq: 2500, Q: 0.7, a: 0.002, d: 0.03, s: 0, peak: 0.25 });
      tone(c, { type: 'triangle', freq: 2200, glide: { to: 1400, time: 0.02 }, a: 0.001, d: 0.025, s: 0, peak: 0.14 });
    },

    // arpejo brilhante de 3 notas subindo, ~0.5 s
    start(c) {
      makeTail(c, { time: 0.16, fb: 0.25, wet: 0.2, dur: 0.6 });
      const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
      for (let i = 0; i < notes.length; i++) {
        const at = i * 0.12;
        const d = i === 2 ? 0.28 : 0.16;
        tone(c, { type: 'square', freq: notes[i], at, a: 0.005, d, s: 0, peak: 0.11, lp: 2800, wet: 1 });
        tone(c, { type: 'triangle', freq: notes[i] * 2, at, a: 0.005, d: d * 0.8, s: 0, peak: 0.06, wet: 1 });
      }
      tone(c, { type: 'sine', freq: 783.99, at: 0.24, detune: 7, a: 0.01, d: 0.3, s: 0, peak: 0.08, wet: 1 });
    },

    // swish de carta: ruído band-pass ~90 ms com varredura descendente, variação aleatória
    deal(c) {
      const r = rnd(0.85, 1.15);
      const dur = rnd(0.08, 0.105);
      noise(c, {
        type: 'bandpass', freq: 3200 * r, sweep: 900 * r, sweepTime: dur, Q: 1.1,
        a: 0.015, d: 0, s: 1, hold: 0.012, r: dur - 0.03, peak: 0.32 * rnd(0.85, 1),
      });
    },

    // "thwip" suave
    flip(c) {
      noise(c, { type: 'bandpass', freq: 1600, sweep: 500, sweepTime: 0.06, Q: 1.3, a: 0.005, d: 0.06, s: 0, peak: 0.22 });
      tone(c, { type: 'sine', freq: 520, glide: { to: 180, time: 0.05 }, a: 0.003, d: 0.06, s: 0, peak: 0.16 });
    },

    // notificação quente de 2 tons (E5 → A5), agradável
    yourTurn(c) {
      makeTail(c, { time: 0.22, fb: 0.28, wet: 0.22, dur: 0.9 });
      const ding = (f, at) => {
        tone(c, { type: 'sine', freq: f, at, a: 0.008, d: 0.5, s: 0, peak: 0.22, wet: 1 });
        tone(c, { type: 'sine', freq: f * 2, at, a: 0.005, d: 0.18, s: 0, peak: 0.045, wet: 1 });
        tone(c, { type: 'triangle', freq: f / 2, at, a: 0.01, d: 0.3, s: 0, peak: 0.05, lp: 1200 });
      };
      ding(659.25, 0);
      ding(880, 0.16);
    },

    // pop / bolha
    bet(c) {
      tone(c, { type: 'sine', freq: 380, glide: { to: 1150, time: 0.045 }, a: 0.003, d: 0.065, s: 0, peak: 0.26 });
      tone(c, { type: 'sine', freq: 190, a: 0.002, d: 0.03, s: 0, peak: 0.08 });
    },

    // carta batendo no feltro: estalo de ruído + "thump" grave
    play(c) {
      const r = rnd(0.95, 1.05);
      noise(c, { type: 'bandpass', freq: 1900 * r, Q: 0.7, a: 0.001, d: 0.045, s: 0, peak: 0.42 });
      noise(c, { type: 'highpass', freq: 5000, Q: 0.7, a: 0.001, d: 0.012, s: 0, peak: 0.2 });
      tone(c, { type: 'sine', freq: 160 * r, glide: { to: 55, time: 0.09 }, a: 0.002, d: 0.13, s: 0, peak: 0.6 });
      tone(c, { type: 'triangle', freq: 320 * r, glide: { to: 110, time: 0.05 }, a: 0.001, d: 0.05, s: 0, peak: 0.18, lp: 900 });
    },

    // sino em arpejo maior (C5 E5 G5 C6), ~0.65 s
    trickWin(c) {
      makeTail(c, { time: 0.19, fb: 0.3, wet: 0.24, dur: 0.9 });
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        const at = i * 0.085;
        const last = i === notes.length - 1;
        tone(c, { type: 'sine', freq: notes[i], at, detune: i % 2 ? 4 : -4, a: 0.004, d: last ? 0.4 : 0.3, s: 0, peak: 0.2, wet: 1 });
        tone(c, { type: 'triangle', freq: notes[i] * 2, at, a: 0.004, d: 0.14, s: 0, peak: 0.035, wet: 1 });
      }
      // colchão suave por baixo
      tone(c, { type: 'triangle', freq: 261.63, a: 0.05, d: 0, s: 1, hold: 0.3, r: 0.25, peak: 0.045, lp: 1500 });
      tone(c, { type: 'triangle', freq: 329.63, detune: 5, a: 0.05, d: 0, s: 1, hold: 0.3, r: 0.25, peak: 0.04, lp: 1500 });
    },

    // "tuk" neutro + tom médio curto (outro jogador levou a vaza)
    trickTake(c) {
      noise(c, { type: 'lowpass', freq: 700, Q: 0.8, a: 0.001, d: 0.035, s: 0, peak: 0.3 });
      tone(c, { type: 'sine', freq: 210, glide: { to: 110, time: 0.04 }, a: 0.002, d: 0.06, s: 0, peak: 0.3 });
      tone(c, { type: 'triangle', freq: 440, at: 0.05, a: 0.01, d: 0.16, s: 0, peak: 0.14, lp: 2500 });
    },

    // oscilação dissonante: dois tons desafinados batendo, ~0.5 s
    tie(c) {
      const vib = makeLfo(c, { rate: 6, depth: 25, ramp: 0.1, dur: 0.6 });
      tone(c, { type: 'triangle', freq: 440, a: 0.02, d: 0.05, s: 0.8, hold: 0.28, r: 0.15, peak: 0.16, lp: 2500, vib });
      tone(c, { type: 'triangle', freq: 455, a: 0.02, d: 0.05, s: 0.8, hold: 0.28, r: 0.15, peak: 0.16, lp: 2500, vib });
      tone(c, { type: 'sine', freq: 311.13, a: 0.03, d: 0.05, s: 0.8, hold: 0.25, r: 0.15, peak: 0.08 }); // trítono abaixo
    },

    // jingle de dois acordes (F → C), ~0.85 s
    roundEnd(c) {
      makeTail(c, { time: 0.2, fb: 0.22, wet: 0.18, dur: 1.0 });
      chord(c, [349.23, 440, 523.25, 698.46], 0, 0.34, 0.085);   // F4 A4 C5 F5
      chord(c, [329.63, 392, 523.25, 659.25], 0.38, 0.5, 0.085); // E4 G4 C5 E5
    },

    // coração rachando: estalo de ruído e depois tom menor descendente
    lifeLost(c) {
      noise(c, { type: 'bandpass', freq: 2200, Q: 0.6, a: 0.001, d: 0.06, s: 0, peak: 0.5 });
      noise(c, { type: 'highpass', freq: 4000, Q: 0.7, a: 0.001, d: 0.02, s: 0, peak: 0.3 });
      tone(c, { type: 'sawtooth', freq: 523.25, at: 0.05, a: 0.01, d: 0.05, s: 0.7, hold: 0.1, r: 0.08, peak: 0.1, lp: 1800 });
      tone(c, { type: 'sine', freq: 523.25, at: 0.05, a: 0.01, d: 0.05, s: 0.7, hold: 0.1, r: 0.08, peak: 0.1 });
      tone(c, { type: 'sawtooth', freq: 440, glide: { to: 415.3, time: 0.45 }, at: 0.24, a: 0.01, d: 0.08, s: 0.6, hold: 0.15, r: 0.3, peak: 0.1, lp: 1500 });
      tone(c, { type: 'sine', freq: 440, glide: { to: 415.3, time: 0.45 }, at: 0.24, a: 0.01, d: 0.08, s: 0.6, hold: 0.15, r: 0.3, peak: 0.1 });
    },

    // linha triste de 4 notas descendo (E5 D5 C5 A4), ~1.3 s
    eliminated(c) {
      const notes = [659.25, 587.33, 523.25, 440];
      for (let i = 0; i < notes.length; i++) {
        const at = i * 0.25;
        const last = i === notes.length - 1;
        const hold = last ? 0.25 : 0.12;
        const r = last ? 0.35 : 0.12;
        tone(c, { type: 'triangle', freq: notes[i], at, a: 0.02, d: 0.05, s: 0.8, hold, r, peak: 0.14, lp: 2500 });
        tone(c, { type: 'sine', freq: notes[i], at, detune: -6, a: 0.02, d: 0.05, s: 0.8, hold, r, peak: 0.1 });
        tone(c, { type: 'sine', freq: notes[i] / 2, at, a: 0.03, d: 0.05, s: 0.8, hold, r, peak: 0.05 });
      }
    },

    // fanfarra triunfante, ~2.4 s: acordes com vibrato e acorde final sustentado
    win(c) {
      makeTail(c, { time: 0.21, fb: 0.3, wet: 0.2, dur: 2.6 });
      const vib = makeLfo(c, { at: 0.95, rate: 5.5, depth: 10, ramp: 0.4, dur: 1.55 });
      const stab = (freqs, at, hold, r, peak) => {
        for (let i = 0; i < freqs.length; i++) brass(c, freqs[i], at, hold, r, peak);
      };
      stab([261.63, 329.63, 392, 523.25], 0.0, 0.07, 0.07, 0.07);  // C
      stab([261.63, 329.63, 392, 523.25], 0.17, 0.07, 0.07, 0.07); // C
      stab([349.23, 440, 523.25, 698.46], 0.34, 0.12, 0.09, 0.07); // F
      stab([392, 493.88, 587.33, 783.99], 0.58, 0.22, 0.1, 0.07);  // G
      // melodia por cima
      const mel = [[523.25, 0.0, 0.07], [659.25, 0.17, 0.07], [783.99, 0.34, 0.12], [1046.5, 0.58, 0.22]];
      for (const [f, at, hold] of mel) {
        tone(c, { type: 'triangle', freq: f, at, a: 0.01, d: 0.05, s: 0.85, hold, r: 0.08, peak: 0.13, lp: 4000, wet: 1 });
      }
      // acorde final sustentado (C maior, aberto) com vibrato
      const fin = [261.63, 329.63, 392, 523.25, 659.25, 1046.5];
      for (let i = 0; i < fin.length; i++) {
        brass(c, fin[i], 0.95, 0.9, 0.4, i === fin.length - 1 ? 0.09 : 0.065, vib);
      }
      tone(c, { type: 'sine', freq: 130.81, at: 0.95, a: 0.04, d: 0.1, s: 0.8, hold: 0.9, r: 0.4, peak: 0.12 }); // C3 de base
    },

    // resolução grave e suave, ~1 s
    lose(c) {
      tone(c, { type: 'triangle', freq: 293.66, a: 0.02, d: 0.1, s: 0.7, hold: 0.25, r: 0.15, peak: 0.13, lp: 1400 }); // D4
      tone(c, { type: 'triangle', freq: 349.23, detune: 5, a: 0.02, d: 0.1, s: 0.7, hold: 0.25, r: 0.15, peak: 0.12, lp: 1400 }); // F4
      tone(c, { type: 'triangle', freq: 220, at: 0.42, a: 0.03, d: 0.1, s: 0.7, hold: 0.3, r: 0.3, peak: 0.13, lp: 1200 }); // A3
      tone(c, { type: 'triangle', freq: 261.63, at: 0.42, detune: -5, a: 0.03, d: 0.1, s: 0.7, hold: 0.3, r: 0.3, peak: 0.1, lp: 1200 }); // C4
      tone(c, { type: 'sine', freq: 110, at: 0.42, a: 0.04, d: 0.1, s: 0.7, hold: 0.3, r: 0.3, peak: 0.12 }); // A2
    },

    // buzz curto
    error(c) {
      tone(c, { type: 'square', freq: 110, a: 0.004, d: 0.02, s: 0.8, hold: 0.09, r: 0.04, peak: 0.16, lp: 1000 });
      tone(c, { type: 'square', freq: 113.5, a: 0.004, d: 0.02, s: 0.8, hold: 0.09, r: 0.04, peak: 0.12, lp: 1000 });
      tone(c, { type: 'sawtooth', freq: 220, a: 0.004, d: 0.02, s: 0.8, hold: 0.09, r: 0.04, peak: 0.06, lp: 1200 });
    },
  };

  // ---------- trilhas de "manilha matou manilha" (~3 s, uma por baralho) ----------
  Object.assign(SOUNDS, {
    // Clássico: rufar de tímpano + fanfarra real em Dó maior + prato
    clash_classic(c) {
      makeTail(c, { time: 0.21, fb: 0.32, wet: 0.25, dur: 3 });
      const vib = makeLfo(c, { at: 1.6, rate: 5.2, depth: 9, ramp: 0.4, dur: 1.6 });
      for (let i = 0; i < 14; i++) {
        tone(c, { type: 'sine', freq: 98, at: i * 0.045, a: 0.002, d: 0.09, s: 0, peak: 0.08 + i * 0.012 });
      }
      boom(c, 0.62, 0.45);
      crash(c, 0.62, 0.2, 1.6);
      const fan = [[67, 0.62, 0.1], [72, 0.8, 0.1], [76, 0.98, 0.1], [79, 1.16, 0.22], [76, 1.42, 0.08], [79, 1.56, 0.9]];
      for (const [n, at, hold] of fan) {
        brass(c, mf(n), at, hold, 0.12, 0.08);
        brass(c, mf(n - 12), at, hold, 0.12, 0.06);
      }
      for (const n of [48, 55, 60, 64, 67, 72]) brass(c, mf(n), 1.56, 0.95, 0.5, 0.05, vib);
      kick(c, 1.56, 0.5);
      crash(c, 1.56, 0.24, 1.4);
      for (const at of [0.8, 0.98, 1.16]) snare(c, at, 0.18);
    },

    // Neon: synthwave — laser, arpejo em lá menor, baixo serrilhado e bumbo 4x4
    clash_neon(c) {
      makeTail(c, { time: 0.234, fb: 0.38, wet: 0.3, dur: 3 });
      tone(c, { type: 'sawtooth', freq: 3200, glide: { to: 120, time: 0.45 }, a: 0.003, d: 0.1, s: 0.6, hold: 0.3, r: 0.1, peak: 0.1, lp: 5000, wet: 1 });
      tone(c, { type: 'square', freq: 90, glide: { to: 2400, time: 0.5 }, at: 0.05, a: 0.003, d: 0.1, s: 0.5, hold: 0.35, r: 0.1, peak: 0.05, lp: 4000 });
      const beat = 0.234;
      const arp = [57, 60, 64, 69, 72, 69, 64, 60];
      const roots = [45, 45, 41, 41, 43, 43];
      for (let b = 0; b < 12; b++) {
        const at = 0.5 + b * beat;
        if (b % 2 === 0) kick(c, at, 0.5);
        else snare(c, at, 0.16);
        hat(c, at + beat / 2, 0.08);
        tone(c, { type: 'sawtooth', freq: mf(roots[b >> 1] - 12), at, a: 0.004, d: 0.12, s: 0.5, hold: 0.06, r: 0.06, peak: 0.13, lp: 700, lpQ: 4 });
        for (let k = 0; k < 2; k++) {
          const n = arp[(b * 2 + k) % arp.length] + (roots[b >> 1] - 45);
          tone(c, { type: 'square', freq: mf(n + 12), at: at + k * beat / 2, a: 0.002, d: 0.09, s: 0, peak: 0.055, lp: 3500, wet: 1 });
        }
      }
      for (const n of [57, 64, 69, 72, 76]) tone(c, { type: 'sawtooth', freq: mf(n), at: 0.5, detune: n % 2 ? 9 : -9, a: 0.3, d: 0.3, s: 0.7, hold: 1.8, r: 0.4, peak: 0.035, lp: 2400, wet: 1 });
      crash(c, 0.5, 0.18, 1.5);
    },

    // Terminal: zumbido da rede — drone grave, ruído de rede, blips de dados e um sino estranho
    clash_terminal(c) {
      makeTail(c, { time: 0.33, fb: 0.5, wet: 0.35, dur: 3 });
      const vib = makeLfo(c, { at: 0, rate: 0.7, depth: 25, ramp: 0.5, dur: 3 });
      tone(c, { type: 'sawtooth', freq: 55, a: 0.4, d: 0.2, s: 0.9, hold: 1.9, r: 0.5, peak: 0.14, lp: 300, lpQ: 6, vib });
      tone(c, { type: 'sawtooth', freq: 55.6, a: 0.4, d: 0.2, s: 0.9, hold: 1.9, r: 0.5, peak: 0.12, lp: 420, lpQ: 4 });
      tone(c, { type: 'sine', freq: 110, a: 0.6, d: 0.2, s: 0.8, hold: 1.7, r: 0.5, peak: 0.1 });
      tone(c, { type: 'sine', freq: 60, a: 0.01, d: 0.1, s: 0.9, hold: 2.4, r: 0.3, peak: 0.05, drive: 30 }); // zumbido da tomada
      noise(c, { type: 'bandpass', freq: 1200, sweep: 5200, sweepTime: 2.5, Q: 3, a: 0.3, d: 0.1, s: 0.8, hold: 1.8, r: 0.4, peak: 0.08 });
      for (let i = 0; i < 26; i++) {
        const at = 0.15 + Math.random() * 2.5;
        tone(c, { type: 'square', freq: 400 + Math.floor(Math.random() * 12) * 180, at, a: 0.001, d: 0.03, s: 0.6, hold: 0.02, r: 0.01, peak: 0.035 });
      }
      // estalo de glitch
      for (const at of [0.7, 0.74, 0.78, 1.6, 1.62]) noise(c, { at, type: 'highpass', freq: 3000, a: 0.001, d: 0.02, s: 0, peak: 0.25 });
      boom(c, 0.7, 0.4);
      for (const [n, at] of [[81, 0.7], [88, 1.0], [86, 1.6], [93, 1.9]]) {
        tone(c, { type: 'sine', freq: mf(n), at, a: 0.003, d: 1.2, s: 0, peak: 0.07, wet: 1 });
        tone(c, { type: 'sine', freq: mf(n) * 2.76, at, a: 0.003, d: 0.4, s: 0, peak: 0.025, wet: 1 });
      }
    },

  });

  // Pôquer: groove de sintetizador (baixo + órgão), fichas contando em bipes que sobem,
  // pancadas do mult e o total pegando fogo com acorde final
  SOUNDS.clash_poquer = function (c) {
    makeTail(c, { time: 0.2, fb: 0.3, wet: 0.22, dur: 3 });
    const beat = 0.2;
    // baixo funk em Ré menor
    const bass = [38, 38, 50, 38, 41, 43, 45, 38, 38, 50, 38, 41, 45, 43, 41, 40];
    for (let i = 0; i < bass.length; i++) {
      tone(c, { type: 'square', freq: mf(bass[i]), at: i * beat * 0.9, a: 0.004, d: 0.1, s: 0.4, hold: 0.04, r: 0.05, peak: 0.09, lp: 700, lpQ: 3 });
      if (i % 2 === 0) kick(c, i * beat * 0.9, 0.35);
      else hat(c, i * beat * 0.9, 0.06);
    }
    // órgão
    for (const [notes, at] of [[[62, 65, 69], 0], [[60, 64, 67], 0.72], [[62, 65, 69], 1.44]]) {
      for (const n of notes) tone(c, { type: 'triangle', freq: mf(n + 12), at, a: 0.02, d: 0.1, s: 0.6, hold: 0.4, r: 0.15, peak: 0.035, wet: 1 });
    }
    // fichas contando (0,55 s → 1,15 s): bipes subindo
    for (let i = 0; i < 12; i++) {
      tone(c, { type: 'square', freq: 700 + i * 70, at: 0.55 + i * 0.05, a: 0.001, d: 0.035, s: 0, peak: 0.05, lp: 4000 });
    }
    // mult: pancadas graves com brilho
    for (let i = 0; i < 4; i++) {
      tone(c, { type: 'sawtooth', freq: 160 + i * 40, at: 1.25 + i * 0.1, a: 0.002, d: 0.09, s: 0, peak: 0.1, lp: 1600 });
    }
    noise(c, { at: 1.25, type: 'bandpass', freq: 1800, Q: 1, a: 0.002, d: 0.1, s: 0, peak: 0.2 });
    // total pegando fogo: fwoosh + acorde de Ré maior
    noise(c, { at: 1.85, type: 'lowpass', freq: 300, sweep: 5000, sweepTime: 0.25, a: 0.02, d: 0.1, s: 0.5, hold: 0.25, r: 0.4, peak: 0.3 });
    boom(c, 1.9, 0.5);
    for (const n of [50, 62, 66, 69, 74, 78]) tone(c, { type: 'sawtooth', freq: mf(n), at: 1.9, a: 0.01, d: 0.1, s: 0.8, hold: 0.6, r: 0.4, peak: 0.045, lp: 2600, wet: 1 });
    crash(c, 1.9, 0.18, 1);
  };

  // ---------- fundo pegando fogo (public/heat.js) ----------
  Object.assign(SOUNDS, {
    // diferença 2: fogo acendendo (sopro subindo + estalos)
    heat_fire(c) {
      noise(c, { type: 'lowpass', freq: 300, sweep: 2400, sweepTime: 0.6, a: 0.15, d: 0.2, s: 0.5, hold: 0.3, r: 0.4, peak: 0.25 });
      for (let i = 0; i < 10; i++) noise(c, { at: 0.2 + Math.random() * 1, type: 'highpass', freq: 3000, a: 0.001, d: 0.02, s: 0, peak: 0.18 });
    },
    // diferença 3: labareda grande, estrondo grave e estalos
    heat_blaze(c) {
      boom(c, 0, 0.5);
      noise(c, { type: 'lowpass', freq: 200, sweep: 3500, sweepTime: 0.8, a: 0.1, d: 0.2, s: 0.7, hold: 0.6, r: 0.6, peak: 0.35 });
      for (let i = 0; i < 22; i++) noise(c, { at: 0.1 + Math.random() * 1.5, type: 'highpass', freq: 2500, a: 0.001, d: 0.025, s: 0, peak: 0.22 });
    },
    // diferença 4+: sirene antiaérea subindo e descendo + explosão nuclear
    heat_nuke(c) {
      const vib = makeLfo(c, { at: 0, rate: 6, depth: 12, ramp: 0.2, dur: 2.6 });
      for (const [f, det] of [[420, 0], [423, 8]]) {
        tone(c, { type: 'sawtooth', freq: f, glide: { to: f * 1.9, time: 0.9 }, a: 0.15, d: 0.1, s: 0.9, hold: 1.4, r: 0.6, peak: 0.06, lp: 1800, detune: det, vib });
      }
      tone(c, { type: 'sine', freq: 800, at: 1.1, glide: { to: 420, time: 1.2 }, a: 0.05, d: 0.1, s: 0.8, hold: 0.9, r: 0.4, peak: 0.08 });
      boom(c, 0.05, 0.85);
      boom(c, 0.4, 0.6);
      noise(c, { at: 0.05, type: 'lowpass', freq: 1800, sweep: 60, sweepTime: 2.4, a: 0.01, d: 0.3, s: 0.6, hold: 1, r: 1.2, peak: 0.45 });
    },
    // a cada nova detonação do cogumelo (só o estrondo)
    heat_boom(c) {
      boom(c, 0, 0.6);
      noise(c, { type: 'lowpass', freq: 1200, sweep: 60, sweepTime: 1.6, a: 0.01, d: 0.2, s: 0.5, hold: 0.5, r: 0.9, peak: 0.3 });
    },
  });

  function schedule(def, delay, pitch, vol) {
    const c = { t: ctx.currentTime + delay, p: pitch, v: vol, tail: null };
    def(c);
  }

  // ---------- API pública ----------
  // contexto fechado (o navegador pode fechar após erro de dispositivo): descarta e cria outro
  function freshContext() {
    if (ctx && ctx.state === 'closed') {
      ctx = null;
      master = null;
      noiseBuffer = null;
    }
    return ensureContext();
  }

  // Chamar dentro de um gesto do usuário (toque, clique, tecla), quantas vezes for preciso.
  function unlock() {
    try {
      const ac = freshContext();
      if (!ac) return;
      // iOS: tocar um buffer mudo dentro do gesto libera o áudio de vez
      if (!isRunning()) {
        try {
          const src = ac.createBufferSource();
          src.buffer = ac.createBuffer(1, 1, ac.sampleRate || 44100);
          src.connect(ac.destination);
          src.onended = disposer([src]);
          src.start(0);
        } catch (e) { /* ignora */ }
      }
      tryResume(true);
    } catch (e) { /* nunca lança */ }
  }

  function play(name, opts) {
    try {
      if (muted || unavailable) return;
      const def = SOUNDS[name];
      if (typeof def !== 'function') return;
      if (!opts || typeof opts !== 'object') opts = {};
      const vol = num(opts.volume, 1);
      if (!(vol > 0)) return;
      const delay = clamp(num(opts.delay, 0), 0, 30);
      const pitch = clamp(num(opts.pitch, 1), 0.25, 4);
      if (!NO_DEBOUNCE[name]) {
        const n = nowMs();
        const prev = lastPlayed[name];
        if (prev !== undefined && n - prev < DEBOUNCE_MS) return;
        lastPlayed[name] = n;
      }
      const ac = freshContext();
      if (!ac) return;
      if (!isRunning()) {
        queue(def, delay, pitch, Math.min(vol, 2), name.indexOf('clash_') === 0 ? LONG_TTL_MS : 0);
        tryResume();
        return;
      }
      schedule(def, delay, pitch, Math.min(vol, 2));
    } catch (e) { /* nunca lança */ }
  }

  function setMuted(m) {
    muted = !!m;
    writeMuted(muted);
    if (muted) pending.length = 0;
    if (ctx && master) {
      try {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, t, 0.015);
      } catch (e) { setParam(master.gain, muted ? 0 : MASTER_GAIN); }
    }
    return muted;
  }

  function isMuted() { return muted; }
  function toggle() { return setMuted(!muted); }

  // Trilha da animação de manilha matou manilha de um baralho que traz os próprios efeitos
  // (public/decks/<id>.js): fn(c, H) com as mesmas ferramentas de síntese das trilhas acima.
  const HELPERS = { tone, makeLfo, noise, makeTail, chord, brass, kick, snare, hat, crash, boom, mf, rnd };
  function registerClash(id, fn) {
    SOUNDS[`clash_${id}`] = (c) => fn(c, HELPERS);
  }

  root.Sfx = {
    unlock,
    play,
    setMuted,
    isMuted,
    toggle,
    registerClash,
    names: Object.keys(SOUNDS),
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
