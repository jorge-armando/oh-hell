/* Baralho Nórdico — "manilha matou manilha" (animação + trilha).
   Linha do tempo (3 s): noite de ardósia com cortinas de aurora ondulando e neve; a trompa de
   guerra soa → 0,6 s, 1,35 s e 2,1 s: raios de Thor caem na mesa, cada um acendendo um terço do
   anel de runas em volta dela, com brasas subindo e trovão. Saída em rasgo (o céu se parte). */
(function () {
  (window.OH_EN = window.OH_EN || []).push({ 'FÚRIA DE THOR': "THOR'S FURY" });

  const TEAL = '#7fd1c7', AUR_G = '#5fe0a0', AUR_V = '#9a7fe0', BONE = '#e9e4d8', SLATE = '#16222b';
  const HITS = [0.6, 1.35, 2.1];

  // Runas do futhark antigo (mesmos traços do verso), caixa 6x10. Sem sowilo/tiwaz/algiz/othala.
  const RUNES = [
    'M1 0V10M1 3L5 0M1 6.5L5 3.5', 'M1 10V0L5 3.5V10', 'M1 0V10M1 2.5L4.5 5L1 7.5', 'M1 0V10M1 0L5 3M1 4L5 7',
    'M1 10V0L4.5 2.5L1 5L5 10', 'M5 0L1 5L5 10', 'M0 0L6 10M6 0L0 10', 'M1 10V0L4.5 2.5L1 5',
    'M1 0V10M5 0V10M1 3.5L5 6.5', 'M3 0V10M0.5 3.5L5.5 6.5', 'M1 0V10M1 0L5 2.5L1 5L5 7.5L1 10', 'M1 10V0L3 3L5 0V10',
  ];
  // "M1 0V10L5 3" → [[[1,0],[1,10],[5,3]]] (só M, L, V, H e Z absolutos)
  function parseRune(d) {
    const out = [];
    let cur = null, x = 0, y = 0;
    const re = /([MLVHZ])([^MLVHZ]*)/g;
    let m;
    while ((m = re.exec(d))) {
      const n = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
      if (m[1] === 'M') { x = n[0]; y = n[1]; cur = [[x, y]]; out.push(cur); }
      else if (m[1] === 'L') { x = n[0]; y = n[1]; cur.push([x, y]); }
      else if (m[1] === 'V') { y = n[0]; cur.push([x, y]); }
      else if (m[1] === 'H') { x = n[0]; cur.push([x, y]); }
      else if (m[1] === 'Z') cur.push(cur[0].slice());
    }
    return out;
  }
  const RUNE_LINES = RUNES.map(parseRune);

  if (window.Clash && typeof window.Clash.register === 'function') {
    window.Clash.register('norse', (H) => {
      const { TAU, rand, clamp, easeOut, burst, drawRings, vignette, glow, bolt } = H;

      function runePath(ctx, k, size) {
        const sc = size / 10;
        ctx.beginPath();
        for (const line of RUNE_LINES[k % RUNE_LINES.length]) {
          line.forEach(([px, py], j) => {
            const X = (px - 3) * sc, Y = (py - 5) * sc;
            if (j) ctx.lineTo(X, Y);
            else ctx.moveTo(X, Y);
          });
        }
      }

      // raio com halo: passada larga em azul-mar + núcleo branco, e um galho
      function strike(ctx, b, env, a) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const jag = env.W * 0.035;
        ctx.globalAlpha = a * 0.35;
        bolt(ctx, b.x0, b.y0, b.x1, b.y1, jag, TEAL, 16);
        ctx.globalAlpha = a;
        bolt(ctx, b.x0, b.y0, b.x1, b.y1, jag, '#f4fffd', 3.2);
        const mx = (b.x0 + b.x1) / 2 + b.bx, my = (b.y0 + b.y1) / 2;
        ctx.globalAlpha = a * 0.7;
        bolt(ctx, mx, my, mx + b.bx * 2.2, my + (b.y1 - b.y0) * 0.35, jag * 0.6, '#d8fff8', 1.6);
        ctx.restore();
      }

      return {
        title: 'FÚRIA DE THOR',
        color: TEAL,
        exit: 'tear',
        hits: HITS,
        init(st) {
          st.snow = null;
          st.strikes = [];
          st.boost = 0;
          st.lit = []; // instante em que cada runa acendeu
        },
        hit(i, st, env) {
          const { cx, cy, rx, ry, W } = env;
          const targets = i === 0 ? [[cx - rx * 0.55, cy]] : i === 1 ? [[cx + rx * 0.55, cy]] : [[cx, cy], [cx - rx * 0.85, cy + ry * 0.2], [cx + rx * 0.85, cy - ry * 0.1]];
          for (const [x, y] of targets) {
            st.strikes.push({ x0: x + rand(-W * 0.12, W * 0.12), y0: -20, x1: x, y1: y, t0: env.s, bx: rand(-1, 1) * W * 0.05 });
            burst(st, x, y, i === 2 ? 40 : 55, { shape: 'spark', colors: ['#ffffff', TEAL, '#ffb26b', '#ff7a3a'], speed: [300, 1200], life: [0.4, 1], sizeR: [1.5, 3.5], drag: 0.94, g: -120 });
          }
          // brasas subindo
          burst(st, cx, cy, 40, { shape: 'dot', colors: ['#ff8a3a', '#ffb26b', '#ff5a2a'], speed: [80, 420], life: [1, 1.8], sizeR: [1.5, 3.5], drag: 0.97, g: -260 });
          // um terço do anel de runas acende
          for (let k = i * 4; k < i * 4 + 4; k++) st.lit[k] = env.s + (k - i * 4) * 0.05;
          st.rings.push({ t0: env.s, color: TEAL, width: i === 2 ? 18 : 12, speed: i === 2 ? 1.1 : 0.75 });
          if (i === 2) st.rings.push({ t0: env.s + 0.08, color: AUR_V, width: 8, speed: 0.9 });
          st.boost = 1;
          env.flash('#e8fbff', i === 2 ? 0.95 : 0.75);
        },
        bg(ctx, env, st) {
          const { W, H, s, dt } = env;
          const c = ctx.__norse || (ctx.__norse = {});
          const key = `${W}|${H}`;
          if (c.key !== key) {
            c.key = key;
            c.sky = ctx.createLinearGradient(0, 0, 0, H);
            c.sky.addColorStop(0, '#04080b');
            c.sky.addColorStop(0.55, SLATE);
            c.sky.addColorStop(1, '#0b1318');
            // cortinas da aurora: [base y, altura, amplitude, fase, velocidade, cor]
            c.curt = [[0.16, 0.34, 0.05, 0, 0.9, AUR_G], [0.26, 0.3, 0.04, 2.1, -0.7, TEAL], [0.1, 0.26, 0.035, 4, 0.5, AUR_V]].map(([b, h, a, ph, sp, col]) => {
              const y0 = H * b, hh = H * h;
              const g = ctx.createLinearGradient(0, y0 - H * a, 0, y0 + hh);
              g.addColorStop(0, 'rgba(0,0,0,0)');
              g.addColorStop(0.18, col);
              g.addColorStop(1, 'rgba(0,0,0,0)');
              return { y0, hh, amp: H * a, ph, sp, g };
            });
            // fiordes (dois planos), pontos fixos
            let seed = 5;
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            c.mts = [0.72, 0.8].map((base) => {
              const pts = [];
              for (let x = 0; x <= W + 60; x += 60 + rnd() * 70) pts.push([x, H * (base - rnd() * 0.12)]);
              return pts;
            });
          }
          ctx.fillStyle = c.sky;
          ctx.fillRect(0, 0, W, H);
          // aurora: cada cortina é uma faixa ondulante somando luz
          st.boost = Math.max(0, st.boost - dt * 1.6);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const step = Math.max(24, W / 36);
          for (const cu of c.curt) {
            ctx.globalAlpha = 0.42 + 0.35 * st.boost;
            ctx.fillStyle = cu.g;
            ctx.beginPath();
            const top = (x) => cu.y0 + Math.sin(x * 0.006 + s * cu.sp * 2 + cu.ph) * cu.amp + Math.sin(x * 0.017 - s * 1.3 + cu.ph) * cu.amp * 0.35;
            ctx.moveTo(0, top(0));
            for (let x = step; x <= W + step; x += step) ctx.lineTo(x, top(x));
            for (let x = W + step; x >= 0; x -= step) ctx.lineTo(x, top(x) + cu.hh * (0.75 + 0.25 * Math.sin(x * 0.01 + s + cu.ph)));
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
          // montanhas
          const cols = ['#1d2d38', '#0a1116'];
          c.mts.forEach((pts, k) => {
            ctx.fillStyle = cols[k];
            ctx.beginPath();
            ctx.moveTo(0, H);
            for (const [x, y] of pts) ctx.lineTo(x, y);
            ctx.lineTo(W, H);
            ctx.closePath();
            ctx.fill();
          });
          // relâmpago ilumina o céu
          if (st.boost > 0.6) {
            ctx.globalAlpha = (st.boost - 0.6) * 0.5;
            ctx.fillStyle = '#cfeff0';
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
          }
          vignette(ctx, env, '#000', 0.7);
        },
        fg(ctx, env, st) {
          const { W, H, cx, cy, rx, ry, s, dt } = env;
          // neve (um único fillRect por floco)
          if (!st.snow) {
            st.snow = [];
            for (let k = 0; k < 110; k++) st.snow.push({ x: rand(0, W), y: rand(-H, H), v: rand(40, 110), r: rand(1, 3), ph: rand(0, TAU) });
          }
          ctx.fillStyle = BONE;
          for (const f of st.snow) {
            f.y += f.v * dt;
            f.x += Math.sin(s * 1.5 + f.ph) * 20 * dt - 18 * dt;
            if (f.y > H) { f.y = -5; f.x = rand(0, W + 60); }
            ctx.globalAlpha = 0.35 + f.r * 0.15;
            ctx.fillRect(f.x, f.y, f.r, f.r);
          }
          ctx.globalAlpha = 1;
          // anel de runas em volta da mesa
          const n = 12, size = clamp(Math.min(rx, ry) * 0.26, 22, 54);
          const fade = s > 2.6 ? clamp(1 - (s - 2.6) / 0.35, 0, 1) : 1;
          const appear = easeOut(s / 0.4);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU - Math.PI / 2 + s * 0.08;
            const x = cx + Math.cos(a) * (rx * 1.08 + size * 0.4), y = cy + Math.sin(a) * (ry * 1.12 + size * 0.4);
            const t0 = st.lit[k];
            const age = t0 != null ? s - t0 : -1;
            const on = age >= 0;
            const flare = on ? Math.max(0, 1 - age / 0.5) : 0;
            if (on) glow(ctx, x, y, size * (1.4 + flare * 1.6), 'rgba(127, 209, 199, 0.9)', (0.35 + 0.6 * flare) * fade);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(1 + flare * 0.35, 1 + flare * 0.35);
            runePath(ctx, k, size);
            ctx.globalAlpha = (on ? 1 : 0.28) * fade * appear;
            ctx.strokeStyle = on ? (flare > 0.3 ? '#ffffff' : TEAL) : BONE;
            ctx.lineWidth = Math.max(2, size * 0.11);
            ctx.stroke();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
          // raios
          const keep = [];
          for (const b of st.strikes) {
            const age = s - b.t0;
            if (age > 0.4) continue;
            keep.push(b);
            // pisca duas vezes antes de sumir
            const a = (1 - age / 0.4) * (age < 0.06 || (age > 0.11 && age < 0.2) ? 1 : 0.35);
            strike(ctx, b, env, a);
            glow(ctx, b.x1, b.y1, Math.min(W, H) * 0.18, 'rgba(200, 255, 248, 0.9)', a * 0.7);
          }
          st.strikes = keep;
          drawRings(ctx, st, env);
        },
      };
    });
  }

  // ---------- trilha ----------
  if (window.Sfx && typeof window.Sfx.registerClash === 'function') {
    window.Sfx.registerClash('norse', (c, H) => {
      const { tone, makeLfo, noise, makeTail, brass, crash, boom, mf } = H;
      makeTail(c, { time: 0.28, fb: 0.4, wet: 0.3, dur: 3 });
      // trompa de guerra: sobe de baixo até a nota e segura (Fá + quinta)
      const hv = makeLfo(c, { at: 0.2, rate: 4.2, depth: 9, ramp: 0.3, dur: 1 });
      for (const [n, pk] of [[41, 0.1], [48, 0.045]]) {
        tone(c, { type: 'sawtooth', freq: mf(n) * 0.8, glide: { to: mf(n), time: 0.22 }, a: 0.1, d: 0.1, s: 0.85, hold: 0.55, r: 0.35, peak: pk, lp: 950, lpQ: 1.5, vib: hv, wet: 1 });
        tone(c, { type: 'sine', freq: mf(n) * 0.8, glide: { to: mf(n), time: 0.22 }, a: 0.1, d: 0.1, s: 0.85, hold: 0.55, r: 0.35, peak: pk * 0.8 });
      }
      noise(c, { type: 'bandpass', freq: 700, Q: 1.5, a: 0.08, d: 0.1, s: 0.5, hold: 0.5, r: 0.3, peak: 0.04 });
      // canto de garganta: bordão grave com filtro ressonante + harmônicos altos cantando por cima
      const f0 = mf(29);
      tone(c, { type: 'sawtooth', freq: f0, a: 0.4, d: 0.2, s: 0.9, hold: 2.1, r: 0.3, peak: 0.07, lp: 520, lpQ: 9 });
      tone(c, { type: 'sawtooth', freq: f0 * 2, detune: 6, a: 0.5, d: 0.2, s: 0.8, hold: 1.9, r: 0.3, peak: 0.025, lp: 700, lpQ: 6 });
      const ov = [8, 9, 10, 9, 12, 10];
      ov.forEach((h, k) => tone(c, { type: 'sine', freq: f0 * h, at: 0.35 + k * 0.4, a: 0.12, d: 0.1, s: 0.8, hold: 0.22, r: 0.15, peak: 0.022, wet: 1 }));
      // tambores de moldura
      const drum = (t, pk) => {
        tone(c, { type: 'sine', freq: 120, glide: { to: 52, time: 0.14 }, at: t, a: 0.002, d: 0.4, s: 0, peak: pk });
        noise(c, { at: t, type: 'lowpass', freq: 420, a: 0.002, d: 0.09, s: 0, peak: pk * 0.5 });
      };
      for (const [t, pk] of [[0.3, 0.3], [0.6, 0.55], [0.9, 0.3], [1.05, 0.35], [1.35, 0.55], [1.65, 0.3], [1.8, 0.32], [1.95, 0.36], [2.1, 0.6], [2.4, 0.35], [2.55, 0.3]]) drum(t, pk);
      // trovão em cada raio: estalo seco + ronco descendo
      HITS.forEach((t, i) => {
        const big = i === 2 ? 1.3 : 1;
        noise(c, { at: t, type: 'highpass', freq: 1800, a: 0.001, d: 0.07, s: 0, peak: 0.3 * big });
        noise(c, { at: t + 0.02, type: 'bandpass', freq: 3200, Q: 0.7, a: 0.001, d: 0.12, s: 0, peak: 0.18 * big });
        noise(c, { at: t + 0.03, type: 'lowpass', freq: 1100, sweep: 90, sweepTime: 1, a: 0.02, d: 0.25, s: 0.5, hold: 0.25, r: 0.7, peak: 0.28 * big });
        boom(c, t, 0.4 * big);
      });
      // fecho: trompas em acorde (Fá menor aberto) + prato
      const fv = makeLfo(c, { at: 2.1, rate: 4.5, depth: 8, ramp: 0.25, dur: 0.9 });
      for (const [n, pk] of [[41, 0.06], [48, 0.045], [53, 0.035], [56, 0.03]]) brass(c, mf(n), 2.1, 0.45, 0.35, pk, fv);
      crash(c, 2.1, 0.14, 1);
    });
  }
})();
