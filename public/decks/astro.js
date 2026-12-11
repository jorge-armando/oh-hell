/* Efeitos do baralho Constelações: "manilha matou manilha" como uma supernova num atlas celeste.
   Animação (3 s): mergulho em dobra por um campo de estrelas, nebulosas e órbitas em volta da mesa;
   uma estrela se contrai sugando luz e explode em supernova (0,9 s); uma constelação se desenha
   sozinha em volta da mesa, estrela por estrela, e se acende inteira (1,65 s); um último pulso
   dourado (2,3 s) e tudo implode. Trilha: pad cintilante e arpejo lídio, sub grave na explosão
   e sinos a cada estrela da constelação. */
(function () {
  (window.OH_EN = window.OH_EN || []).push({ SUPERNOVA: 'SUPERNOVA' });

  const NIGHT = '#050a1c', SILVER = '#cfd8ff', ICE = '#8fd6ff', ROSE = '#ff9bb3', GOLD = '#f2cf6b', LAV = '#c4b5ff';
  const HITS = [0.9, 1.65, 2.3];
  // constelação: 7 estrelas que aparecem de 1,0 s a 1,6 s (a trilha toca um sino em cada uma)
  const C_T0 = 1.0, C_T1 = 1.6, C_N = 7;

  if (window.Clash) {
    window.Clash.register('astro', (H) => {
      const { TAU, rand, pick, clamp, easeOut, easeIn, spawn, burst, drawRings, rays, vignette, glow } = H;

      // velocidade do mergulho: dobra rápida no começo, quase parada depois da explosão
      const speedAt = (s) => (s < 0.9 ? 2.2 - 1.4 * easeOut(s / 0.9) : 0.18 + 0.5 * Math.max(0, 1 - (s - 0.9) / 0.4));

      function sparkle(ctx, x, y, r) {
        const k = r * 0.2;
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + k, y - k);
        ctx.lineTo(x + r, y);
        ctx.lineTo(x + k, y + k);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - k, y + k);
        ctx.lineTo(x - r, y);
        ctx.lineTo(x - k, y - k);
        ctx.closePath();
      }

      return {
        title: 'SUPERNOVA',
        color: '#8fa8ff',
        hits: HITS,
        exit: 'implode',
        init(st, env) {
          st.stars = [];
          for (let i = 0; i < 260; i++) st.stars.push({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.05, 1), c: i % 9 === 0 ? pick([ICE, ROSE, GOLD, LAV]) : SILVER });
          st.nebulae = [
            { x: 0.18, y: 0.28, r: 0.55, c: 'rgba(120, 80, 220, 0.55)' },
            { x: 0.84, y: 0.72, r: 0.6, c: 'rgba(60, 110, 230, 0.5)' },
            { x: 0.7, y: 0.18, r: 0.35, c: 'rgba(230, 110, 160, 0.35)' },
          ];
          st.orbits = [
            { k: 1.22, sp: 0.9, ph: rand(0, TAU), c: ICE, r: 4 },
            { k: 1.45, sp: -0.6, ph: rand(0, TAU), c: GOLD, r: 5 },
            { k: 1.7, sp: 0.42, ph: rand(0, TAU), c: ROSE, r: 3.5 },
          ];
          st.infall = [];
          st.dist = 0;
          // estrelas da constelação em volta da mesa (formato fixo, com um pouco de acaso)
          const base = [[-1.25, -0.25], [-0.95, -0.95], [-0.25, -1.2], [0.45, -1.05], [1.15, -0.55], [1.3, 0.35], [0.85, 1.05]];
          st.cons = base.map(([a, b]) => ({ u: a + rand(-0.06, 0.06), v: b + rand(-0.06, 0.06), m: rand(0.8, 1.3) }));
        },
        hit(i, st, env) {
          const { cx, cy } = env;
          if (i === 0) {
            st.novaT = env.s;
            st.rings.push({ t0: env.s, color: '#ffffff', width: 22, speed: 1.2 }, { t0: env.s + 0.06, color: ICE, width: 12 }, { t0: env.s + 0.14, color: ROSE, width: 8, speed: 0.75 });
            burst(st, cx, cy, 120, { shape: 'spark', colors: [ICE, ROSE, GOLD, LAV, '#ffffff'], speed: [400, 1500], life: [0.6, 1.3], sizeR: [2, 4.5], drag: 0.965 });
            burst(st, cx, cy, 36, { shape: 'star', colors: [GOLD, '#ffffff', ICE], speed: [200, 700], life: [1, 1.8], sizeR: [4, 9], drag: 0.97 });
            env.flash('#eef2ff', 0.9);
          } else if (i === 1) {
            // a constelação acende inteira
            st.consLit = env.s;
            for (const p of st.cpts || []) burst(st, p[0], p[1], 10, { shape: 'spark', colors: [SILVER, '#ffffff'], speed: [150, 450], life: [0.3, 0.6], sizeR: [1.5, 3], drag: 0.94 });
            st.rings.push({ t0: env.s, color: LAV, width: 8, speed: 0.8 });
            env.flash(SILVER, 0.3);
          } else {
            st.rings.push({ t0: env.s, color: GOLD, width: 16, speed: 1.05 }, { t0: env.s + 0.08, color: '#ffffff', width: 5, speed: 0.8 });
            burst(st, cx, cy, 40, { shape: 'star', colors: [GOLD, '#fff3cf'], speed: [250, 900], life: [0.9, 1.5], sizeR: [5, 11], drag: 0.96 });
            burst(st, cx, cy, 50, { shape: 'spark', colors: [GOLD, '#ffffff'], speed: [500, 1300], life: [0.4, 0.8], sizeR: [2, 3.5], drag: 0.95 });
            env.flash('#fff3cf', 0.5);
          }
        },
        bg(ctx, env, st) {
          const { W, H: Hh, cx, cy, s, dt } = env;
          ctx.fillStyle = NIGHT;
          ctx.fillRect(0, 0, W, Hh);
          // nebulosas (sprites de brilho, baratas)
          const M = Math.max(W, Hh);
          for (const n of st.nebulae) glow(ctx, n.x * W + Math.sin(s * 0.4 + n.r) * 20, n.y * Hh, n.r * M, n.c, 0.8);
          // campo de estrelas em perspectiva: rastros na dobra, pontos quando desacelera
          const v = speedAt(s);
          const F = M * 0.5;
          const streak = v > 0.5;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let g = 0; g < 3; g++) {
            ctx.beginPath();
            ctx.strokeStyle = g === 2 ? '#ffffff' : SILVER;
            ctx.fillStyle = ctx.strokeStyle;
            ctx.globalAlpha = 0.35 + g * 0.3;
            ctx.lineWidth = 0.8 + g * 0.8;
            for (let i = g; i < st.stars.length; i += 3) {
              const p = st.stars[i];
              p.z -= v * dt * 0.45;
              if (p.z <= 0.03) {
                p.z += 1;
                p.x = rand(-1, 1);
                p.y = rand(-1, 1);
              }
              const k = F / (p.z * M);
              const x = cx + p.x * k * M * 0.5, y = cy + p.y * k * M * 0.5;
              if (x < -20 || x > W + 20 || y < -20 || y > Hh + 20) continue;
              if (streak) {
                const k0 = F / ((p.z + v * 0.05) * M);
                ctx.moveTo(cx + p.x * k0 * M * 0.5, cy + p.y * k0 * M * 0.5);
                ctx.lineTo(x, y);
              } else {
                const r = (0.6 + g * 0.5) * (1.4 - p.z);
                ctx.moveTo(x + r, y);
                ctx.arc(x, y, r, 0, TAU);
              }
            }
            if (streak) ctx.stroke();
            else ctx.fill();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
          // órbitas em volta da mesa, com planetas
          ctx.lineWidth = 1.2;
          for (const o of st.orbits) {
            const rx = env.rx * o.k, ry = env.ry * o.k * 0.92;
            ctx.strokeStyle = SILVER;
            ctx.globalAlpha = 0.18;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
            ctx.stroke();
            const a = o.ph + s * o.sp * 1.6;
            const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
            glow(ctx, px, py, o.r * 5, o.c, 0.5);
            ctx.globalAlpha = 1;
            ctx.fillStyle = o.c;
            ctx.beginPath();
            ctx.arc(px, py, o.r, 0, TAU);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          // escala do astrolábio girando devagar
          const R = Math.max(env.rx, env.ry) * 1.95;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(s * 0.08);
          ctx.strokeStyle = GOLD;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, R, 0, TAU);
          for (let i = 0; i < 120; i++) {
            const a = (i / 120) * TAU, L = i % 10 ? 6 : 16;
            ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
            ctx.lineTo(Math.cos(a) * (R - L), Math.sin(a) * (R - L));
          }
          ctx.stroke();
          ctx.restore();
          ctx.globalAlpha = 1;
          // clarão da supernova e raios
          if (st.novaT != null) {
            const age = s - st.novaT;
            const k = clamp(age / 1.4, 0, 1);
            glow(ctx, cx, cy, env.big * (0.3 + 0.9 * easeOut(k)), 'rgba(200, 215, 255, 0.9)', (1 - k) * 0.9);
            glow(ctx, cx, cy, env.big * (0.2 + 0.5 * easeOut(k)), 'rgba(255, 170, 200, 0.8)', (1 - k) * 0.6);
            rays(ctx, env, 28, s * 0.25, 'rgba(207, 216, 255, 0.5)', 'rgba(143, 168, 255, 0.15)', 0.25 * (1 - k * 0.7));
          }
          vignette(ctx, env, '#02040c', 0.75);
        },
        fg(ctx, env, st) {
          const { cx, cy, s, dt } = env;
          // antes da explosão: estrela se contraindo e sugando luz
          if (s < 0.9) {
            const k = s / 0.9;
            if (Math.random() < 0.9) {
              for (let n = 0; n < 2; n++) {
                const a = rand(0, TAU), d = env.big * rand(0.35, 0.7);
                st.infall.push({ a, d, d0: d, t: 0, c: pick([ICE, LAV, SILVER, ROSE]) });
              }
            }
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            ctx.lineWidth = 2;
            const keep = [];
            for (const p of st.infall) {
              p.t += dt;
              const prev = p.d;
              p.d *= Math.pow(0.02, dt * (1 + k));
              p.a += dt * 1.4;
              if (p.d < 6) continue;
              ctx.strokeStyle = p.c;
              ctx.globalAlpha = clamp(p.t * 3, 0, 1) * 0.8;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(p.a - dt * 1.4) * prev, cy + Math.sin(p.a - dt * 1.4) * prev);
              ctx.lineTo(cx + Math.cos(p.a) * p.d, cy + Math.sin(p.a) * p.d);
              ctx.stroke();
              keep.push(p);
            }
            st.infall = keep;
            const pulse = 1 + 0.15 * Math.sin(s * (20 + 40 * k));
            const r = env.ry * (0.55 - 0.4 * easeIn(k)) * pulse;
            glow(ctx, cx, cy, r * 2.4, 'rgba(160, 185, 255, 0.9)', 0.5 + 0.5 * k);
            glow(ctx, cx, cy, r, 'rgba(255, 255, 255, 1)', 0.8);
            ctx.restore();
            ctx.globalAlpha = 1;
          } else if (st.infall.length) {
            st.infall = [];
          }
          drawRings(ctx, st, env);
          // constelação se desenhando em volta da mesa
          if (s > C_T0 - 0.05) {
            const pts = st.cons.map((p) => [cx + p.u * env.rx, cy + p.v * env.ry]);
            st.cpts = pts;
            const prog = clamp((s - C_T0) / (C_T1 - C_T0), 0, 1) * (C_N - 1);
            const lit = st.consLit != null ? Math.max(0, 1 - (s - st.consLit) / 0.6) : 0;
            const fade = s > 2.55 ? Math.max(0, 1 - (s - 2.55) / 0.3) : 1;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = SILVER;
            ctx.lineWidth = 1.6 + lit * 2;
            ctx.globalAlpha = (0.55 + 0.45 * lit) * fade;
            ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < C_N; i++) {
              const seg = clamp(prog - (i - 1), 0, 1);
              if (seg <= 0) break;
              const a = pts[i - 1], b = pts[i];
              ctx.lineTo(a[0] + (b[0] - a[0]) * seg, a[1] + (b[1] - a[1]) * seg);
            }
            ctx.stroke();
            // estrelas: aparecem quando a linha chega
            for (let i = 0; i < C_N; i++) {
              const age = s - (C_T0 + (i * (C_T1 - C_T0)) / (C_N - 1));
              if (age < 0) continue;
              const [x, y] = pts[i];
              const pop = 1 + 1.4 * Math.max(0, 1 - age / 0.25) + lit * 0.8;
              const r = 7 * st.cons[i].m * pop;
              glow(ctx, x, y, r * 3.2, 'rgba(190, 205, 255, 0.9)', 0.7 * fade);
              ctx.globalAlpha = fade;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              sparkle(ctx, x, y, r);
              ctx.fill();
            }
            ctx.restore();
            ctx.globalAlpha = 1;
          }
          // estrela-guia dourada no centro depois do último pulso
          if (s > HITS[2]) {
            const k = easeOut((s - HITS[2]) / 0.3);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((1 - k) * 1.2);
            ctx.scale(k, k);
            ctx.globalAlpha = 0.9;
            glow(ctx, 0, 0, env.ry * 0.9, 'rgba(242, 207, 107, 0.8)', 0.85);
            ctx.globalAlpha = 0.95;
            ctx.fillStyle = GOLD;
            ctx.beginPath();
            sparkle(ctx, 0, 0, env.ry * 0.5);
            ctx.fill();
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = '#fff3cf';
            ctx.beginPath();
            sparkle(ctx, 0, 0, env.ry * 0.28);
            ctx.fill();
            ctx.restore();
            ctx.globalAlpha = 1;
          }
          // poeira estelar lenta depois da explosão
          if (s > 1 && Math.random() < 0.5) {
            spawn(st, { x: rand(0, env.W), y: rand(0, env.H), vx: rand(-20, 20), vy: rand(-20, 20), max: rand(0.6, 1.2), size: rand(2, 4), color: pick([SILVER, LAV, ICE]), shape: 'star', vr: 0.5, drag: 1 });
          }
        },
      };
    });
  }

  if (window.Sfx && window.Sfx.registerClash) {
    window.Sfx.registerClash('astro', (c, A) => {
      const { tone, makeLfo, noise, makeTail, boom, mf } = A;
      makeTail(c, { time: 0.31, fb: 0.5, wet: 0.36, dur: 3 });
      // sino: seno com parcial inarmônico (2,76) e brilho curto
      const bell = (n, at, peak, len) => {
        const f = mf(n);
        tone(c, { type: 'sine', freq: f, at, a: 0.003, d: len || 1.4, s: 0, peak, wet: 1 });
        tone(c, { type: 'sine', freq: f * 2.76, at, a: 0.002, d: (len || 1.4) * 0.35, s: 0, peak: peak * 0.35, wet: 1 });
        tone(c, { type: 'sine', freq: f * 5.4, at, a: 0.001, d: 0.12, s: 0, peak: peak * 0.12, wet: 1 });
      };
      // pad cintilante em Ré lídio (Ré, Lá, Mi, Fá#, Sol#)
      const vib = makeLfo(c, { at: 0, rate: 0.35, depth: 9, ramp: 1, dur: 3 });
      for (const n of [50, 57, 64, 66, 68, 73]) {
        tone(c, { type: 'triangle', freq: mf(n), detune: n % 2 ? 7 : -7, a: 0.6, d: 0.3, s: 0.8, hold: 1.7, r: 0.4, peak: 0.032, lp: 2400, wet: 1, vib });
        tone(c, { type: 'sine', freq: mf(n + 12), a: 0.9, d: 0.2, s: 0.7, hold: 1.5, r: 0.4, peak: 0.016, wet: 1, vib });
      }
      // subida: ruído agudo e seno em glissando até a explosão
      noise(c, { type: 'highpass', freq: 1500, sweep: 9000, sweepTime: 0.85, a: 0.7, d: 0.02, s: 0.8, hold: 0.1, r: 0.03, peak: 0.08 });
      tone(c, { type: 'sine', freq: 180, glide: { to: 1500, time: 0.86 }, a: 0.5, d: 0.05, s: 0.8, hold: 0.25, r: 0.04, peak: 0.05 });
      // arpejo lídio acelerando até a explosão
      const arp = [74, 78, 81, 85, 86, 90, 93, 97];
      let at = 0.05;
      for (let i = 0; i < 12; i++) {
        tone(c, { type: 'sine', freq: mf(arp[i % arp.length]), at, a: 0.003, d: 0.35, s: 0, peak: 0.045, wet: 1 });
        at += 0.1 - i * 0.0045;
      }
      // 0,9 s: supernova — sub profundo, estrondo e acorde de sinos
      boom(c, 0.9, 0.7);
      tone(c, { type: 'sine', freq: 55, glide: { to: 27, time: 1.6 }, at: 0.9, a: 0.005, d: 0.3, s: 0.6, hold: 0.4, r: 1.2, peak: 0.4 });
      noise(c, { at: 0.9, type: 'lowpass', freq: 7000, sweep: 180, sweepTime: 1.4, a: 0.004, d: 0.3, s: 0.5, hold: 0.3, r: 0.9, peak: 0.24 });
      noise(c, { at: 0.9, type: 'highpass', freq: 6000, a: 0.005, d: 1.5, s: 0, peak: 0.06, wet: 1 });
      for (const n of [74, 81, 86, 90]) bell(n, 0.9, 0.05, 2);
      // constelação: um sino por estrela (mesmos tempos da animação), pentatônica subindo
      const notes = [81, 83, 85, 88, 90, 93, 95];
      for (let i = 0; i < C_N; i++) bell(notes[i], C_T0 + (i * (C_T1 - C_T0)) / (C_N - 1), 0.05, 1.1);
      // 1,65 s: a constelação acende
      for (const n of [86, 90, 93, 98]) bell(n, 1.65, 0.035, 1.3);
      tone(c, { type: 'sine', freq: 41.2, at: 1.65, a: 0.01, d: 0.6, s: 0, peak: 0.2 });
      // 2,3 s: último pulso dourado
      tone(c, { type: 'sine', freq: 73.4, glide: { to: 36.7, time: 0.7 }, at: 2.3, a: 0.004, d: 0.8, s: 0, peak: 0.45 });
      noise(c, { at: 2.3, type: 'lowpass', freq: 2500, sweep: 120, sweepTime: 0.6, a: 0.003, d: 0.6, s: 0, peak: 0.16 });
      for (const n of [62, 69, 74, 78, 81, 86]) bell(n, 2.3, 0.04, 1.2);
    });
  }
})();
