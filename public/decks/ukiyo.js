/* Efeitos do baralho Ukiyo-e: "manilha matou manilha" como uma gravura de Hokusai ganhando vida.
   Animação (3 s): céu em bokashi azul, sol vermelho, Fuji ao longe e mar em escamas; a grande onda
   cresce da esquerda e quebra sobre a mesa (0,7 s) num borrifo de espuma, uma pincelada de sumi
   corta o céu atrás do título, uma de vermelhão sublinha (1,55 s) e o selo hanko carimba a mesa
   (2,2 s) enquanto pétalas de cerejeira caem. Trilha: glissando de koto, onda, taikô nos impactos,
   frase de shakuhachi e koto na escala in (Ré, Mi♭, Sol, Lá, Si♭). */
(function () {
  (window.OH_EN = window.OH_EN || []).push({ 'MAR REVOLTO': 'ROUGH SEAS' });

  const BLUE = '#1f3b5a', BLUE2 = '#2f5679', BLUE3 = '#6f93b3', DEEP = '#132639';
  const WASHI = '#f3ead6', RED = '#c8402e', SUMI = '#1d1b19';
  const HITS = [0.7, 1.55, 2.2];

  if (window.Clash) {
    window.Clash.register('ukiyo', (H) => {
      const { TAU, rand, pick, clamp, easeOut, easeIn, spawn, burst, drawRings, vignette } = H;

      // gradiente guardado por canvas (fundo e frente são canvas diferentes)
      function cached(ctx, key, make) {
        const c = ctx.__uk || (ctx.__uk = {});
        return c[key] || (c[key] = make());
      }

      // garra de espuma (o mesmo desenho do verso da carta), em coordenadas de tela
      function claw(ctx, x, y, a, s) {
        const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
        const w = s * 0.32;
        ctx.moveTo(x + px * w, y + py * w);
        ctx.quadraticCurveTo(x + dx * s * 0.75 + px * w * 1.6, y + dy * s * 0.75 + py * w * 1.6, x + dx * s + px * s * 0.5, y + dy * s + py * s * 0.5);
        ctx.quadraticCurveTo(x + dx * s * 0.55 + px * w * 0.1, y + dy * s * 0.55 + py * w * 0.1, x - px * w, y - py * w);
        ctx.closePath();
      }

      const bz = (a, b, c, d, t) => {
        const u = 1 - t;
        return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      };
      const bzd = (a, b, c, d, t) => {
        const u = 1 - t;
        return 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c);
      };

      // Estado da grande onda no instante s: posição da crista, altura, enrolamento e opacidade.
      function waveAt(env) {
        const { W, H: Hh, s } = env;
        if (s < 0.05 || s > 1.25) return null;
        const k = clamp((s - 0.05) / 0.65, 0, 1);
        let x = -0.25 * W + 0.72 * W * (0.35 * k + 0.65 * k * k);
        let top = Hh * (0.9 - 0.68 * easeOut(k));
        let curl = 1, alpha = 0.94;
        if (s > 0.7) {
          const c = clamp((s - 0.7) / 0.55, 0, 1);
          x += W * 0.18 * easeOut(c);
          top += (Hh * 1.02 - top) * easeIn(c * 1.1);
          curl = 1 - easeOut(c);
          alpha = 0.94 * (1 - c * c);
        }
        const R = (Hh - top) * 0.36 + 20;
        return { x, top, R, curl, alpha };
      }

      // contorno do corpo da onda; devolve os pontos de controle da crista (para as garras)
      function wavePath(ctx, env, w) {
        const { W, H: Hh } = env;
        const { x, top, R, curl } = w;
        const sea = Hh * 0.9;
        const lipX = x + R * (0.75 + 0.45 * curl);
        const lipY = top + R * (1.25 - 0.6 * curl);
        const crest = [x, top, x + R * 0.6, top - R * 0.02 * curl, lipX + R * 0.15, lipY - R * 0.6, lipX, lipY];
        ctx.beginPath();
        ctx.moveTo(x - W * 1.4, Hh + 20);
        ctx.lineTo(x - W * 1.4, sea);
        ctx.bezierCurveTo(x - W * 0.45, sea, x - R * 1.1, top + R * 0.2, x, top);
        ctx.bezierCurveTo(crest[2], crest[3], crest[4], crest[5], lipX, lipY);
        // gancho da crista voltando para dentro
        ctx.bezierCurveTo(lipX - R * 0.05, lipY + R * 0.3, lipX - R * 0.5, lipY + R * 0.3, lipX - R * 0.42, lipY + R * 0.02);
        // barriga da onda descendo até o mar à frente
        ctx.bezierCurveTo(x + R * 0.05, lipY + R * 0.1, x + R * 0.15, sea - R * 0.2, x + R * 1.6, sea + R * 0.05);
        ctx.lineTo(W + 40, sea + R * 0.05);
        ctx.lineTo(W + 40, Hh + 20);
        ctx.closePath();
        return crest;
      }

      // pincelada de sumi: faixa afinando nas pontas, com fios secos na cauda
      function brush(ctx, b, s) {
        const k = easeOut((s - b.t0) / b.dur);
        if (k <= 0) return;
        const len = b.L * k;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.a);
        ctx.globalAlpha = b.alpha * (s > 2.55 ? Math.max(0, 1 - (s - 2.55) / 0.3) : 1);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        const N = 18;
        for (let i = 0; i <= N; i++) {
          const u = i / N, xx = u * len;
          const th = b.w * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) * (1 + 0.12 * Math.sin(u * 9 + b.seed));
          ctx.lineTo(xx, -th / 2 + b.wob * Math.sin(u * 5 + b.seed));
        }
        for (let i = N; i >= 0; i--) {
          const u = i / N, xx = u * len;
          const th = b.w * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) * (1 + 0.12 * Math.cos(u * 7 + b.seed));
          ctx.lineTo(xx, th / 2 + b.wob * Math.sin(u * 5 + b.seed));
        }
        ctx.closePath();
        ctx.fill();
        // fios secos (o pincel abrindo no fim do traço)
        ctx.strokeStyle = b.color;
        ctx.lineCap = 'round';
        for (const f of b.fibers) {
          ctx.lineWidth = f.w;
          ctx.beginPath();
          ctx.moveTo(len * f.u0, f.y);
          ctx.lineTo(len * Math.min(1.04, f.u1), f.y + f.dy);
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      function makeBrush(env, o) {
        const fibers = [];
        for (let i = 0; i < 9; i++) {
          fibers.push({ u0: rand(0.55, 0.8), u1: rand(0.9, 1.06), y: rand(-o.w * 0.45, o.w * 0.45), dy: rand(-4, 4), w: rand(1, 3.2) });
        }
        return Object.assign({ fibers, seed: rand(0, 6), wob: o.w * 0.08, alpha: 0.9 }, o);
      }

      return {
        title: 'MAR REVOLTO',
        color: RED,
        hits: HITS,
        exit: 'iris',
        init(st, env) {
          st.brushes = [];
          st.petals = [];
          st.clouds = [];
          for (let i = 0; i < 4; i++) {
            st.clouds.push({ x: rand(-0.2, 0.8), y: 0.12 + i * 0.09 + rand(-0.02, 0.02), w: rand(0.25, 0.42), v: rand(0.012, 0.03) * (i % 2 ? 1 : -1) });
          }
          for (let i = 0; i < 46; i++) {
            st.petals.push({
              t0: rand(0.8, 2.3), x: rand(-0.1, 1), y: rand(-0.25, -0.02),
              vx: rand(50, 140), vy: rand(70, 150), sw: rand(1.5, 3.5), ph: rand(0, TAU),
              rot: rand(0, TAU), vr: rand(-3, 3), size: rand(5, 10), color: pick(['#f6c1cc', '#fbdde3', '#efa7b6']),
            });
          }
          st.waveDone = false;
        },
        hit(i, st, env) {
          const { cx, cy, W, H: Hh } = env;
          if (i === 0) {
            // a onda quebra: borrifo de espuma ao longo da crista + pincelada de sumi atrás do título
            const lip = st.lip || [cx, cy];
            for (let k = 0; k < 5; k++) {
              burst(st, lip[0] - k * env.rx * 0.18, lip[1] + k * 18, 22, { shape: 'dot', colors: [WASHI, '#ffffff', '#dfe8f0'], speed: [120, 820], life: [0.7, 1.4], sizeR: [3, 9], g: 900, drag: 0.975 });
            }
            burst(st, cx, cy, 30, { shape: 'dot', colors: [WASHI, BLUE3], speed: [200, 700], life: [0.5, 1], sizeR: [2, 5], g: 600 });
            st.rings.push({ t0: env.s, color: WASHI, width: 12, speed: 0.8 });
            st.brushes.push(makeBrush(env, { t0: env.s + 0.04, dur: 0.32, x: W * 0.12, y: Hh * 0.22, a: -0.025, L: W * 0.76, w: Math.max(70, Hh * 0.13), color: SUMI }));
            env.flash(WASHI, 0.55);
          } else if (i === 1) {
            // traço de vermelhão sublinhando o título + pétalas
            st.brushes.push(makeBrush(env, { t0: env.s, dur: 0.26, x: W * 0.24, y: Hh * 0.22 + Math.max(48, Hh * 0.085), a: 0.02, L: W * 0.52, w: Math.max(12, Hh * 0.022), color: RED, alpha: 0.95 }));
            st.rings.push({ t0: env.s, color: BLUE3, width: 8, speed: 0.7 });
            burst(st, cx, cy, 26, { shape: 'dot', colors: ['#f6c1cc', '#fbdde3'], speed: [150, 600], life: [0.8, 1.4], sizeR: [3, 6], g: 120 });
          } else {
            // selo hanko carimbando a mesa
            st.sealT = env.s;
            st.rings.push({ t0: env.s, color: RED, width: 16, speed: 0.9 }, { t0: env.s + 0.07, color: WASHI, width: 6, speed: 0.7 });
            burst(st, cx, cy, 40, { shape: 'rect', colors: ['#f6c1cc', '#fbdde3', '#efa7b6'], speed: [200, 800], life: [1, 1.7], sizeR: [6, 11], g: 260, drag: 0.96 });
            env.flash('#fff4e6', 0.45);
          }
        },
        bg(ctx, env, st) {
          const { W, H: Hh, s } = env;
          const sky = cached(ctx, `sky${Hh}`, () => {
            const g = ctx.createLinearGradient(0, 0, 0, Hh);
            g.addColorStop(0, BLUE);
            g.addColorStop(0.22, '#7f98ad');
            g.addColorStop(0.5, WASHI);
            g.addColorStop(1, '#e6d8b8');
            return g;
          });
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, W, Hh);
          // sol vermelho subindo
          const R = Math.min(W, Hh) * 0.15;
          ctx.fillStyle = RED;
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.arc(W * 0.8, Hh * (0.44 - 0.08 * easeOut(s / 2)), R, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          // faixas de nuvem (kasumi) deslizando
          ctx.fillStyle = WASHI;
          ctx.strokeStyle = 'rgba(150, 125, 80, 0.55)';
          ctx.lineWidth = 1.5;
          const bh = Math.max(14, Hh * 0.028);
          for (const c of st.clouds) {
            const x = (c.x + c.v * s) * W, y = c.y * Hh, w = c.w * W;
            ctx.globalAlpha = 0.92;
            ctx.beginPath();
            ctx.moveTo(x + bh / 2, y);
            ctx.lineTo(x + w - bh / 2, y);
            ctx.arc(x + w - bh / 2, y + bh / 2, bh / 2, -Math.PI / 2, Math.PI / 2);
            ctx.lineTo(x + bh / 2, y + bh);
            ctx.arc(x + bh / 2, y + bh / 2, bh / 2, Math.PI / 2, Math.PI * 1.5);
            ctx.fill();
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // Fuji ao longe
          const hz = Hh * 0.7;
          const fx = W * 0.8, fw = Math.min(W, Hh) * 0.34, fh = fw * 0.42;
          ctx.fillStyle = BLUE2;
          ctx.beginPath();
          ctx.moveTo(fx - fw, hz);
          ctx.quadraticCurveTo(fx - fw * 0.35, hz - fh * 0.55, fx - fw * 0.1, hz - fh);
          ctx.lineTo(fx + fw * 0.1, hz - fh);
          ctx.quadraticCurveTo(fx + fw * 0.35, hz - fh * 0.55, fx + fw, hz);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = WASHI;
          ctx.beginPath();
          ctx.moveTo(fx - fw * 0.26, hz - fh * 0.68);
          ctx.lineTo(fx - fw * 0.1, hz - fh);
          ctx.lineTo(fx + fw * 0.1, hz - fh);
          ctx.lineTo(fx + fw * 0.26, hz - fh * 0.68);
          ctx.lineTo(fx + fw * 0.14, hz - fh * 0.74);
          ctx.lineTo(fx + fw * 0.04, hz - fh * 0.66);
          ctx.lineTo(fx - fw * 0.06, hz - fh * 0.76);
          ctx.lineTo(fx - fw * 0.16, hz - fh * 0.67);
          ctx.closePath();
          ctx.fill();
          // mar em escamas (seigaiha) rolando
          const sea = cached(ctx, `sea${Hh}`, () => {
            const g = ctx.createLinearGradient(0, hz, 0, Hh);
            g.addColorStop(0, BLUE3);
            g.addColorStop(1, BLUE);
            return g;
          });
          ctx.fillStyle = sea;
          ctx.fillRect(0, hz, W, Hh - hz);
          const r = Math.max(16, W / 34);
          ctx.strokeStyle = WASHI;
          ctx.lineWidth = 1.6;
          for (let row = 0, y = hz + r * 0.6; y < Hh + r; row++, y += r * 0.55) {
            const off = ((s * (40 + row * 12)) % (r * 2)) + (row % 2 ? r : 0);
            ctx.globalAlpha = 0.18 + 0.05 * row;
            ctx.beginPath();
            for (let x = -2 * r + off; x < W + 2 * r; x += r * 2) {
              ctx.moveTo(x + r, y);
              ctx.arc(x, y, r, 0, Math.PI, true);
              ctx.moveTo(x + r * 0.55, y);
              ctx.arc(x, y, r * 0.55, 0, Math.PI, true);
            }
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          vignette(ctx, env, 'rgba(19, 38, 57, 1)', 0.45);
        },
        fg(ctx, env, st) {
          const { s } = env;
          // pinceladas atrás do título
          for (const b of st.brushes) brush(ctx, b, s);
          // a grande onda
          const w = waveAt(env);
          if (w && w.alpha > 0.01) {
            const grad = cached(ctx, `wave${env.H}`, () => {
              const g = ctx.createLinearGradient(0, env.H * 0.15, 0, env.H);
              g.addColorStop(0, BLUE2);
              g.addColorStop(1, DEEP);
              return g;
            });
            ctx.save();
            ctx.globalAlpha = w.alpha;
            const c = wavePath(ctx, env, w);
            ctx.fillStyle = grad;
            ctx.fill();
            // veios da onda, presos ao corpo
            ctx.save();
            ctx.clip();
            ctx.strokeStyle = BLUE3;
            ctx.globalAlpha = w.alpha * 0.5;
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 1; i <= 6; i++) {
              const o = i * w.R * 0.16;
              ctx.moveTo(w.x - env.W * 0.6, env.H * 0.9 + o);
              ctx.bezierCurveTo(w.x - env.W * 0.3, env.H * 0.9 + o, w.x - w.R * 1.1 + o * 0.4, w.top + w.R * 0.2 + o, w.x + o * 0.3, w.top + o * 0.9);
              ctx.quadraticCurveTo(w.x + w.R * 0.6, w.top + o * 0.6, w.x + w.R * 0.9 - o * 0.2, w.top + w.R * 0.5 + o * 0.7);
            }
            ctx.stroke();
            ctx.restore();
            // espuma: orla clara na frente e garras na crista
            ctx.globalAlpha = w.alpha;
            ctx.strokeStyle = WASHI;
            ctx.lineWidth = Math.max(3, w.R * 0.05);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(w.x - env.W * 0.45, env.H * 0.9);
            ctx.bezierCurveTo(w.x - env.W * 0.2, env.H * 0.9, w.x - w.R * 1.1, w.top + w.R * 0.2, w.x, w.top);
            ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
            ctx.stroke();
            ctx.fillStyle = WASHI;
            ctx.strokeStyle = BLUE;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            const pts = [w.x, c[2], c[4], c[6]], ptsY = [w.top, c[3], c[5], c[7]];
            const n = 11;
            for (let i = 0; i < n; i++) {
              const t = 0.25 + (0.75 * i) / (n - 1);
              const px = bz(pts[0], pts[1], pts[2], pts[3], t), py = bz(ptsY[0], ptsY[1], ptsY[2], ptsY[3], t);
              const tx = bzd(pts[0], pts[1], pts[2], pts[3], t), ty = bzd(ptsY[0], ptsY[1], ptsY[2], ptsY[3], t);
              const L = Math.hypot(tx, ty) || 1;
              const a = Math.atan2(-tx / L * 0.75 + ty / L * 0.9, tx / L * 0.9 + ty / L * 0.75);
              claw(ctx, px, py, a, w.R * (0.16 + (i % 2) * 0.06));
            }
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            st.lip = [c[6], c[7]];
            // borrifo contínuo saindo da crista
            if (Math.random() < 0.8) {
              spawn(st, { x: c[6] + rand(-w.R * 0.3, w.R * 0.1), y: c[7] - rand(0, w.R * 0.5), vx: rand(80, 320), vy: rand(-260, -60), g: 700, drag: 0.98, max: rand(0.5, 0.9), size: rand(2, 5), color: pick([WASHI, '#ffffff']), shape: 'dot' });
            }
          }
          drawRings(ctx, st, env);
          // selo hanko
          if (st.sealT != null) {
            const age = s - st.sealT;
            const k = easeOut(age / 0.16);
            const sc = 1.9 - 0.9 * k;
            const fade = s > 2.62 ? Math.max(0, 1 - (s - 2.62) / 0.3) : 1;
            const S = Math.min(env.rx, env.ry) * 0.62;
            ctx.save();
            ctx.translate(env.cx, env.cy);
            ctx.rotate(-0.08);
            ctx.scale(sc, sc);
            ctx.globalAlpha = Math.min(1, age / 0.08) * 0.92 * fade;
            ctx.fillStyle = RED;
            ctx.fillRect(-S / 2, -S / 2, S, S);
            ctx.strokeStyle = WASHI;
            ctx.lineWidth = Math.max(3, S * 0.035);
            ctx.strokeRect(-S * 0.4, -S * 0.4, S * 0.8, S * 0.8);
            ctx.font = `700 ${S * 0.42}px Georgia, 'Times New Roman', serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = WASHI;
            ctx.fillText('OH', 0, S * 0.03);
            ctx.restore();
            ctx.globalAlpha = 1;
          }
          // pétalas de cerejeira
          for (const p of st.petals) {
            const age = s - p.t0;
            if (age < 0) continue;
            const x = p.x * env.W + p.vx * age + Math.sin(age * p.sw + p.ph) * 26;
            const y = p.y * env.H + p.vy * age;
            if (y > env.H + 20 || x > env.W + 20) continue;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(p.rot + p.vr * age);
            ctx.scale(1, 0.55 + 0.45 * Math.sin(age * 4 + p.ph));
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        },
      };
    });
  }

  if (window.Sfx && window.Sfx.registerClash) {
    window.Sfx.registerClash('ukiyo', (c, A) => {
      const { tone, makeLfo, noise, makeTail, boom, mf } = A;
      makeTail(c, { time: 0.26, fb: 0.4, wet: 0.3, dur: 3 });
      // koto: pinçada brilhante com leve queda de afinação e ataque de unha
      const koto = (n, at, peak) => {
        const f = mf(n);
        tone(c, { type: 'triangle', freq: f * 1.012, glide: { to: f, time: 0.05 }, at, a: 0.002, d: 0.9, s: 0, peak, wet: 1 });
        tone(c, { type: 'sawtooth', freq: f, at, a: 0.002, d: 0.22, s: 0, peak: peak * 0.35, lp: 2600, wet: 1 });
        tone(c, { type: 'sine', freq: f * 2, at, a: 0.002, d: 0.35, s: 0, peak: peak * 0.25, wet: 1 });
        noise(c, { at, type: 'bandpass', freq: Math.min(f * 4, 9000), Q: 3, a: 0.001, d: 0.02, s: 0, peak: peak * 0.4 });
      };
      // taikô: membrana grave com batida de baqueta
      const taiko = (at, peak) => {
        tone(c, { type: 'sine', freq: 120, glide: { to: 52, time: 0.22 }, at, a: 0.002, d: 0.55, s: 0, peak });
        tone(c, { type: 'triangle', freq: 210, glide: { to: 90, time: 0.08 }, at, a: 0.001, d: 0.12, s: 0, peak: peak * 0.4 });
        noise(c, { at, type: 'lowpass', freq: 900, a: 0.001, d: 0.08, s: 0, peak: peak * 0.5 });
      };
      // "ka": batida na borda do taikô
      const ka = (at, peak) => {
        tone(c, { type: 'triangle', freq: 1150, at, a: 0.001, d: 0.04, s: 0, peak });
        noise(c, { at, type: 'bandpass', freq: 3200, Q: 2, a: 0.001, d: 0.025, s: 0, peak: peak * 0.8 });
      };
      // shakuhachi: seno soprado com sopro de ruído, entrando de baixo (meri) e vibrato
      const shaku = (n, at, hold, peak, vib) => {
        const f = mf(n);
        tone(c, { type: 'sine', freq: f * 0.95, glide: { to: f, time: 0.12 }, at, a: 0.09, d: 0.1, s: 0.85, hold, r: 0.25, peak, wet: 1, vib });
        tone(c, { type: 'triangle', freq: f * 2, at, a: 0.12, d: 0.1, s: 0.6, hold, r: 0.2, peak: peak * 0.12, lp: 2000, wet: 1, vib });
        noise(c, { at, type: 'bandpass', freq: f * 2, Q: 4, a: 0.05, d: 0.1, s: 0.6, hold, r: 0.2, peak: peak * 0.45, wet: 1 });
        noise(c, { at, type: 'highpass', freq: 5000, a: 0.03, d: 0.15, s: 0, peak: peak * 0.3 });
      };

      // a onda chegando: ruído subindo até a quebra
      noise(c, { type: 'lowpass', freq: 250, sweep: 2600, sweepTime: 0.68, Q: 1.5, a: 0.55, d: 0.05, s: 0.9, hold: 0.05, r: 0.05, peak: 0.22 });
      // glissando de koto (escala in em Ré)
      [62, 63, 67, 69, 70, 74, 75, 79, 81].forEach((n, i) => koto(n, 0.08 + i * 0.055, 0.07));
      // 0,7 s: a onda quebra
      taiko(0.7, 0.6);
      boom(c, 0.7, 0.35);
      noise(c, { at: 0.7, type: 'lowpass', freq: 6000, sweep: 300, sweepTime: 1.1, a: 0.005, d: 0.2, s: 0.5, hold: 0.25, r: 0.7, peak: 0.3 });
      noise(c, { at: 0.72, type: 'highpass', freq: 3500, a: 0.01, d: 0.9, s: 0, peak: 0.08, wet: 1 });
      koto(50, 0.7, 0.12);
      koto(57, 0.7, 0.08);
      // frase de shakuhachi
      const vib = makeLfo(c, { at: 0.95, rate: 5, depth: 14, ramp: 0.35, dur: 2.1 });
      shaku(69, 0.88, 0.3, 0.09, vib);
      shaku(67, 1.3, 0.18, 0.08, vib);
      ka(1.05, 0.08);
      ka(1.3, 0.08);
      // 1,55 s: taikô e acorde de koto
      taiko(1.55, 0.5);
      [62, 69, 74].forEach((n, i) => koto(n, 1.55 + i * 0.025, 0.08));
      [74, 75, 79, 81, 82].forEach((n, i) => koto(n, 1.72 + i * 0.09, 0.065));
      ka(1.9, 0.08);
      ka(2.02, 0.06);
      // 2,2 s: o selo — taikô duplo, koto arpejado e shakuhachi longo em Ré
      taiko(2.2, 0.65);
      taiko(2.33, 0.35);
      boom(c, 2.2, 0.28);
      [50, 62, 67, 69, 74, 79].forEach((n, i) => koto(n, 2.2 + i * 0.03, 0.075));
      shaku(74, 2.24, 0.45, 0.085, vib);
    });
  }
})();
