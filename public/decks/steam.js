/* Baralho Steampunk — "manilha matou manilha" (animação + trilha).
   Linha do tempo (3 s): engrenagens de latão ganham velocidade e o manômetro sobe tremendo
   (tique-taque acelerando) → 0,75 s o ponteiro bate no vermelho (bigorna + faíscas de latão) →
   1,5 s os registros estouram em jatos de vapor (apito) → 2,2 s a caldeira chega ao máximo
   (engrenagens voam, metais graves). Saída em íris, como o diafragma de uma lente. */
(function () {
  (window.OH_EN = window.OH_EN || []).push({ 'PRESSÃO MÁXIMA': 'MAXIMUM PRESSURE' });

  const BRASS = '#c08a3e', BRASS_HI = '#d9a35a', BRASS_LT = '#f1d394', BRASS_DK = '#6e4a1e';
  const COPPER = '#a85f34', VERD = '#5a9a8a', WALNUT = '#2a1c12', CREAM = '#efe2c4', OX = '#9b2228';
  const HITS = [0.75, 1.5, 2.2];

  if (window.Clash && typeof window.Clash.register === 'function') {
    window.Clash.register('steam', (H) => {
      const { TAU, rand, pick, clamp, easeOut, spawn, burst, drawRings, vignette, glow, gearPath } = H;

      // ângulo acumulado das engrenagens: velocidade sobe até a pancada e dispara no final
      const speedAt = (s) => 0.4 + 3.2 * clamp(s / 0.75, 0, 1) + (s > 2.2 ? 4 : 0) - (s > 2.6 ? (s - 2.6) * 8 : 0);

      // engrenagem com raios (o furo central e as janelas ficam vazados)
      function drawGear(ctx, R, n, fill, edge) {
        gearPath(ctx, R, R * 0.86, n);
        ctx.moveTo(R * 0.7, 0);
        ctx.arc(0, 0, R * 0.7, 0, TAU, true);
        ctx.fillStyle = fill;
        ctx.fill();
        // cubo + raios
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.22, 0, TAU);
        ctx.moveTo(R * 0.09, 0);
        ctx.arc(0, 0, R * 0.09, 0, TAU, true);
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.rotate((k / 5) * TAU);
          ctx.rect(R * 0.15, -R * 0.06, R * 0.6, R * 0.12);
          ctx.restore();
        }
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.lineWidth = Math.max(1, R * 0.025);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.2, 0, TAU);
        ctx.stroke();
      }

      // jato de vapor: muitas bolhas grandes e translúcidas saindo numa direção
      function jet(st, x, y, ang, n) {
        for (let k = 0; k < n; k++) {
          const a = ang + rand(-0.22, 0.22), sp = rand(380, 900);
          spawn(st, { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.93, g: -60, max: rand(0.7, 1.3), size: rand(14, 34), color: pick(['rgba(239, 226, 196, 0.32)', 'rgba(255, 255, 255, 0.28)', 'rgba(200, 210, 205, 0.3)']), shape: 'dot' });
        }
      }
      function sparks(st, x, y, n, sp) {
        burst(st, x, y, n, { shape: 'spark', colors: [BRASS_LT, BRASS_HI, '#fff2c8', '#ff9a3c'], speed: [sp * 0.4, sp], life: [0.35, 0.9], sizeR: [1.5, 3.5], drag: 0.95, g: 900 });
      }

      return {
        title: 'PRESSÃO MÁXIMA',
        color: BRASS_HI,
        exit: 'iris',
        hits: HITS,
        init(st) {
          st.ang = 0;
          st.needle = -2.36; // rad: -135°
          st.nv = 0;
          st.slam = null;
          st.valves = [];
          st.steam = 0;
        },
        hit(i, st, env) {
          const { cx, cy } = env;
          if (i === 0) {
            st.slam = env.s;
            st.nv = 22; // o ponteiro bate no batente
            st.rings.push({ t0: env.s, color: BRASS_HI, width: 12, speed: 0.7 });
            sparks(st, cx, cy, 70, 1300);
            env.flash('#fff1d0', 0.6);
          } else if (i === 1) {
            // os quatro registros abrem
            const { W, H } = env;
            for (const [x, y, a] of [[0, H * 0.82, -0.5], [W, H * 0.82, Math.PI + 0.5], [0, H * 0.18, 0.45], [W, H * 0.18, Math.PI - 0.45]]) {
              jet(st, x, y, a, 26);
              st.valves.push({ x, y, a, t0: env.s });
            }
            st.steam = env.s;
            st.rings.push({ t0: env.s, color: CREAM, width: 8, speed: 0.9 });
          } else {
            st.rings.push({ t0: env.s, color: BRASS_LT, width: 16, speed: 1.15 }, { t0: env.s + 0.07, color: COPPER, width: 6, speed: 0.85 });
            sparks(st, cx, cy, 90, 1600);
            burst(st, cx, cy, 30, { shape: 'glyph', glyphs: ['⚙'], colors: [BRASS, BRASS_HI, VERD, COPPER], speed: [300, 900], life: [1, 1.5], sizeR: [18, 40], g: 700, drag: 0.98 });
            for (let k = 0; k < 8; k++) jet(st, cx, cy, (k / 8) * TAU, 5);
            env.flash('#fff1d0', 0.85);
          }
        },
        bg(ctx, env, st) {
          const { W, H, s, dt } = env;
          st.ang += speedAt(s) * dt;
          const c = ctx.__steam || (ctx.__steam = {});
          const key = `${Math.round(env.cx)}|${Math.round(env.cy)}|${W}|${H}`;
          if (c.key !== key) {
            c.key = key;
            c.g = ctx.createRadialGradient(env.cx, env.cy, 0, env.cx, env.cy, env.big);
            c.g.addColorStop(0, '#5a3d22');
            c.g.addColorStop(0.55, WALNUT);
            c.g.addColorStop(1, '#0d0805');
          }
          ctx.fillStyle = c.g;
          ctx.fillRect(0, 0, W, H);
          // trem de engrenagens: vizinhas giram ao contrário, na razão dos dentes
          const u = Math.min(W, H);
          const train = [
            [W * 0.1, H * 0.22, u * 0.24, 18, 1, BRASS],
            [W * 0.1 + u * 0.36, H * 0.06, u * 0.13, 10, -1.8, VERD],
            [W * 0.92, H * 0.74, u * 0.28, 20, -1, BRASS],
            [W * 0.92 - u * 0.4, H * 0.98, u * 0.14, 11, 1.8, COPPER],
            [W * 0.9, H * 0.16, u * 0.12, 10, 1.4, BRASS_HI],
            [W * 0.06, H * 0.8, u * 0.16, 12, -1.3, COPPER],
          ];
          ctx.globalAlpha = 0.55;
          for (const [x, y, R, n, ratio, col] of train) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(st.ang * ratio);
            drawGear(ctx, R, n, col, BRASS_DK);
            ctx.restore();
          }
          ctx.globalAlpha = 1;
          // canos rebitados nas bordas
          const pw = Math.max(14, u * 0.025);
          ctx.fillStyle = COPPER;
          ctx.fillRect(0, H * 0.18 - pw / 2, W, pw);
          ctx.fillRect(0, H * 0.82 - pw / 2, W, pw);
          ctx.fillStyle = 'rgba(255, 220, 180, 0.35)';
          ctx.fillRect(0, H * 0.18 - pw * 0.3, W, pw * 0.18);
          ctx.fillRect(0, H * 0.82 - pw * 0.3, W, pw * 0.18);
          ctx.fillStyle = BRASS_DK;
          for (let x = (s * 30) % 90; x < W; x += 90) {
            ctx.fillRect(x, H * 0.18 - pw * 0.75, pw * 0.5, pw * 1.5);
            ctx.fillRect(x + 45, H * 0.82 - pw * 0.75, pw * 0.5, pw * 1.5);
          }
          // brilho de fornalha pulsando com a pressão
          const heat = clamp(s / 2.2, 0, 1);
          glow(ctx, env.cx, env.cy, env.big * 0.8, '#ff8a2a', 0.12 + 0.18 * heat + 0.05 * Math.sin(s * 22));
          vignette(ctx, env, '#000', 0.75);
        },
        fg(ctx, env, st) {
          const { cx, cy, s, dt } = env;
          const R = clamp(Math.min(env.ry * 0.78, env.rx * 0.55), 60, 170);
          // física do ponteiro: sobe tremendo até o vermelho, quica e fica cravado
          const target = s < 0.75 ? -2.36 + 3.3 * (s / 0.75) + Math.sin(s * 70) * 0.06 : 2.2 + Math.sin(s * 55) * (s > 2.2 ? 0.05 : 0.025);
          st.nv += (target - st.needle) * 260 * dt - st.nv * 14 * dt;
          st.needle = clamp(st.needle + st.nv * dt, -2.4, 2.36);
          if (st.needle >= 2.36 && st.nv > 0) st.nv *= -0.45;
          const appear = easeOut(s / 0.3);
          const fade = s > 2.55 ? clamp(1 - (s - 2.55) / 0.35, 0, 1) : 1;
          // tremor do instrumento depois da pancada
          const shake = st.slam != null ? Math.max(0, 1 - (s - st.slam) / 0.5) * 6 : 0;
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(cx + rand(-shake, shake), cy + rand(-shake, shake));
          ctx.scale(appear, appear);
          const c = ctx.__steamG || (ctx.__steamG = {});
          if (c.R !== R) {
            c.R = R;
            c.bezel = ctx.createLinearGradient(-R, -R, R, R);
            c.bezel.addColorStop(0, BRASS_LT);
            c.bezel.addColorStop(0.35, BRASS_HI);
            c.bezel.addColorStop(0.6, '#8f6128');
            c.bezel.addColorStop(0.85, BRASS_HI);
            c.bezel.addColorStop(1, BRASS_DK);
            c.face = ctx.createRadialGradient(-R * 0.2, -R * 0.25, 0, 0, 0, R);
            c.face.addColorStop(0, '#fffaf0');
            c.face.addColorStop(0.8, '#f3e8cf');
            c.face.addColorStop(1, '#cdb88c');
          }
          // caixa
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.beginPath();
          ctx.arc(R * 0.04, R * 0.07, R * 1.08, 0, TAU);
          ctx.fill();
          ctx.fillStyle = c.bezel;
          ctx.beginPath();
          ctx.arc(0, 0, R * 1.08, 0, TAU);
          ctx.fill();
          // rebites do bisel
          ctx.fillStyle = BRASS_DK;
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, R * 0.025, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = BRASS_DK;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.93, 0, TAU);
          ctx.fill();
          ctx.fillStyle = c.face;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.9, 0, TAU);
          ctx.fill();
          // faixa vermelha (78% → 100% da escala)
          const a0 = -2.36 - Math.PI / 2, span = 4.72;
          ctx.strokeStyle = OX;
          ctx.lineWidth = R * 0.09;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.72, a0 + span * 0.78, a0 + span);
          ctx.stroke();
          // escala
          ctx.strokeStyle = WALNUT;
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const a = a0 + (k / 40) * span;
            const r1 = k % 4 ? R * 0.8 : R * 0.74;
            ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
            ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          }
          ctx.lineWidth = Math.max(1, R * 0.012);
          ctx.stroke();
          ctx.fillStyle = WALNUT;
          ctx.font = `700 ${Math.round(R * 0.13)}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let k = 0; k <= 10; k += 2) {
            const a = a0 + (k / 10) * span;
            ctx.fillText(String(k * 10), Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6);
          }
          ctx.font = `${Math.round(R * 0.09)}px Georgia, serif`;
          ctx.fillText('ATM', 0, R * 0.42);
          // ponteiro
          ctx.save();
          ctx.rotate(st.needle);
          ctx.fillStyle = '#1b1712';
          ctx.beginPath();
          ctx.moveTo(-R * 0.035, R * 0.16);
          ctx.lineTo(0, -R * 0.82);
          ctx.lineTo(R * 0.035, R * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = c.bezel;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.08, 0, TAU);
          ctx.fill();
          // vidro: reflexo + rachadura depois do máximo
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = R * 0.05;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.78, -2.6, -1.75);
          ctx.stroke();
          if (s >= HITS[2]) {
            const k = easeOut((s - HITS[2]) / 0.12);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = Math.max(1, R * 0.012);
            ctx.beginPath();
            for (const [a, l] of [[-0.6, 0.85], [0.5, 0.7], [1.9, 0.8], [2.8, 0.55], [-2.1, 0.75]]) {
              const x0 = R * 0.12, y0 = -R * 0.18;
              ctx.moveTo(x0, y0);
              ctx.lineTo(x0 + Math.cos(a) * R * l * 0.5 * k, y0 + Math.sin(a) * R * l * 0.5 * k + R * 0.04);
              ctx.lineTo(x0 + Math.cos(a + 0.12) * R * l * k, y0 + Math.sin(a + 0.12) * R * l * k);
            }
            ctx.stroke();
          }
          ctx.restore();
          // luz vermelha de alarme depois da pancada
          if (st.slam != null && s < 2.6) glow(ctx, cx, cy, R * 2.2, '#ff3b2a', (0.16 + 0.12 * Math.sin(s * 18)) * fade);
          // jatos dos registros continuam soltando vapor por um tempo
          for (const v of st.valves) {
            const age = s - v.t0;
            if (age < 0.6 && Math.random() < 0.45) jet(st, v.x, v.y, v.a, 1);
          }
          drawRings(ctx, st, env);
        },
      };
    });
  }

  // ---------- trilha ----------
  if (window.Sfx && typeof window.Sfx.registerClash === 'function') {
    window.Sfx.registerClash('steam', (c, H) => {
      const { tone, makeLfo, noise, makeTail, brass, kick, crash, boom, mf } = H;
      makeTail(c, { time: 0.19, fb: 0.32, wet: 0.24, dur: 3 });
      // escape do relógio: tique-taque acelerando até a pancada
      let at = 0, gap = 0.13;
      for (let i = 0; at < 0.72; i++) {
        noise(c, { at, type: 'bandpass', freq: i % 2 ? 3200 : 4300, Q: 6, a: 0.001, d: 0.022, s: 0, peak: 0.16 });
        tone(c, { type: 'square', freq: i % 2 ? 1400 : 1900, at, a: 0.001, d: 0.012, s: 0, peak: 0.035, lp: 3500 });
        at += gap;
        gap = Math.max(0.028, gap * 0.82);
      }
      // corda de engrenagem subindo por baixo (catraca)
      tone(c, { type: 'sawtooth', freq: 55, glide: { to: 110, time: 0.72 }, a: 0.08, d: 0.1, s: 0.8, hold: 0.5, r: 0.08, peak: 0.07, lp: 500, lpQ: 4 });
      // 0,75 s — bigorna: parciais inarmônicas de metal + baque
      const anvil = (t, f, pk) => {
        for (const [m, g, d] of [[1, 1, 1.1], [2.76, 0.6, 0.7], [5.4, 0.4, 0.45], [8.93, 0.25, 0.3]]) {
          tone(c, { type: 'sine', freq: f * m, at: t, a: 0.001, d, s: 0, peak: pk * g, wet: 1 });
        }
        noise(c, { at: t, type: 'bandpass', freq: 5200, Q: 1.2, a: 0.001, d: 0.05, s: 0, peak: pk * 1.4 });
        kick(c, t, pk * 2.4);
      };
      anvil(0.75, 520, 0.11);
      // metais graves sustentando (Ré menor)
      const vib = makeLfo(c, { at: 0.75, rate: 4.8, depth: 7, ramp: 0.4, dur: 2.2 });
      brass(c, mf(38), 0.75, 0.55, 0.25, 0.06, vib);
      brass(c, mf(45), 0.75, 0.55, 0.25, 0.045, vib);
      // 1,5 s — apito a vapor (acorde que desliza e afina) + chiado dos registros
      const wv = makeLfo(c, { at: 1.5, rate: 5.5, depth: 14, ramp: 0.15, dur: 0.9 });
      for (const f of [587.3, 740, 880]) {
        tone(c, { type: 'triangle', freq: f * 0.82, glide: { to: f, time: 0.18 }, at: 1.5, a: 0.04, d: 0.05, s: 0.9, hold: 0.42, r: 0.2, peak: 0.06, lp: 2600, vib: wv, wet: 1 });
      }
      noise(c, { at: 1.48, type: 'highpass', freq: 2500, sweep: 6000, sweepTime: 0.3, a: 0.02, d: 0.1, s: 0.7, hold: 0.45, r: 0.35, peak: 0.16 });
      noise(c, { at: 1.5, type: 'bandpass', freq: 1200, Q: 0.6, a: 0.02, d: 0.2, s: 0.4, hold: 0.3, r: 0.3, peak: 0.08 });
      // pistão: bufadas ritmadas entre o apito e o máximo
      for (let i = 0; i < 5; i++) {
        const t = 1.62 + i * 0.12;
        noise(c, { at: t, type: 'lowpass', freq: 900, a: 0.004, d: 0.07, s: 0, peak: 0.1 });
        tone(c, { type: 'sine', freq: 70, at: t, a: 0.002, d: 0.08, s: 0, peak: 0.12 });
      }
      brass(c, mf(41), 1.5, 0.45, 0.2, 0.04, vib);
      // 2,2 s — pressão máxima: bigorna dupla, estrondo, acorde de metais
      anvil(2.2, 440, 0.12);
      anvil(2.32, 660, 0.06);
      boom(c, 2.2, 0.5);
      crash(c, 2.2, 0.12, 0.8);
      for (const n of [38, 45, 50, 53, 57]) brass(c, mf(n), 2.2, 0.4, 0.35, n < 46 ? 0.06 : 0.035);
      noise(c, { at: 2.2, type: 'highpass', freq: 3000, sweep: 1200, sweepTime: 0.6, a: 0.01, d: 0.2, s: 0.4, hold: 0.2, r: 0.3, peak: 0.12 });
    });
  }
})();
