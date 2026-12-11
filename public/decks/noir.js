/* Efeitos do baralho Noir: "manilha matou manilha" vira a cena final de um filme policial dos
   anos 1940. Fundo: noite de chuva sobre a cidade; os relâmpagos acendem o céu e revelam os
   prédios e dois detetives de fedora (só a brasa dos cigarros aparece no escuro); a luz da rua
   passa pela persiana em faixas que varrem a tela. Frente: chuva mais perto, fumaça subindo,
   tarjas de cinema, granulação e tremida do projetor. Saída em íris, como nos filmes antigos.
   Trilha: chuva, trovão, contrabaixo acústico, vassourinha na caixa e um trompete com surdina;
   os hits batem com os trovões e o acorde final. */
(function (root) {
  'use strict';

  (root.OH_EN = root.OH_EN || []).push({ 'CASO ENCERRADO': 'CASE CLOSED' });

  const HITS = [0.55, 1.4, 2.15];
  const RED = '#9e1b1b';

  // título: serifa de letreiro de cinema, branco prateado com sombra dura
  try {
    const d = root.document;
    if (d && d.head && !d.getElementById('oh-noir-clash-css')) {
      const el = d.createElement('style');
      el.id = 'oh-noir-clash-css';
      el.textContent =
        ".clash-title-noir .ct-main { font-family: Georgia, 'Times New Roman', serif; font-weight: 700; letter-spacing: 0.16em; color: #f1f1ee; -webkit-text-stroke: 0; text-shadow: 0 0 1px #000, 4px 4px 0 #000, 0 0 26px rgba(255, 255, 255, 0.3); }" +
        ".clash-title-noir .ct-sub { font-family: 'Courier New', Courier, monospace; letter-spacing: 0.08em; text-shadow: 0 2px 4px #000; }";
      d.head.appendChild(el);
    }
  } catch (e) { /* sem DOM */ }

  if (root.Clash && root.Clash.register) {
    root.Clash.register('noir', (H) => {
      const { TAU, rand, clamp, easeOut, spawn, burst, drawRings, vignette, glow, bolt } = H;
      const q = () => (root.FX && typeof root.FX.q === 'number' ? root.FX.q : 1);

      // detetive de sobretudo e fedora, em pé, com base em (x, y) e altura h
      function figure(ctx, x, y, h, dir) {
        const w = h * 0.36;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.beginPath();
        // sobretudo
        ctx.moveTo(-w * 0.55, 0);
        ctx.lineTo(-w * 0.5, -h * 0.55);
        ctx.quadraticCurveTo(-w * 0.52, -h * 0.74, -w * 0.3, -h * 0.78);
        ctx.lineTo(-w * 0.12, -h * 0.82);
        ctx.lineTo(w * 0.12, -h * 0.82);
        ctx.lineTo(w * 0.3, -h * 0.78);
        ctx.quadraticCurveTo(w * 0.52, -h * 0.74, w * 0.5, -h * 0.55);
        ctx.lineTo(w * 0.55, 0);
        ctx.closePath();
        // cabeça
        ctx.moveTo(w * 0.13, -h * 0.86);
        ctx.ellipse(0, -h * 0.865, w * 0.13, h * 0.055, 0, 0, TAU);
        ctx.fill();
        // fedora: aba e copa
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.91, w * 0.3, h * 0.014, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-w * 0.16, -h * 0.91);
        ctx.lineTo(-w * 0.14, -h * 0.97);
        ctx.quadraticCurveTo(0, -h * 0.95, w * 0.14, -h * 0.97);
        ctx.lineTo(w * 0.16, -h * 0.91);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // grão de filme: um ruído pequeno guardado e repetido com deslocamento aleatório
      function grain(ctx, env) {
        let pat = ctx.__noirGrain;
        if (!pat) {
          const c = root.document.createElement('canvas');
          c.width = c.height = 96;
          const g = c.getContext('2d');
          const img = g.createImageData(96, 96);
          for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.random() < 0.5 ? 0 : 255;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = Math.random() < 0.35 ? Math.floor(Math.random() * 60) : 0;
          }
          g.putImageData(img, 0, 0);
          pat = ctx.__noirGrain = ctx.createPattern(c, 'repeat');
        }
        ctx.save();
        ctx.translate(-rand(0, 96), -rand(0, 96));
        ctx.fillStyle = pat;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(0, 0, env.W + 96, env.H + 96);
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      function makeRain(n, W, H, len, sp) {
        const out = [];
        for (let i = 0; i < n; i++) out.push({ x: rand(-0.1 * W, 1.1 * W), y: rand(-H, H), l: rand(len[0], len[1]), v: rand(sp[0], sp[1]) });
        return out;
      }
      // chuva: um traçado só para todas as gotas
      function drawRain(ctx, env, drops, color, width) {
        const { W, H, dt } = env;
        const slant = 0.18;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const d of drops) {
          d.y += d.v * dt;
          d.x -= d.v * slant * dt;
          if (d.y - d.l > H) {
            d.y = rand(-80, -10);
            d.x = rand(-0.1 * W, 1.2 * W);
          }
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.l * slant, d.y - d.l);
        }
        ctx.stroke();
      }

      function strike(st, env, k) {
        st.L = Math.max(st.L, k);
        st.boltT = env.s;
        st.boltX = rand(0.15, 0.85) * env.W;
      }

      return {
        title: 'CASO ENCERRADO',
        color: '#d9d9d6',
        hits: HITS,
        exit: 'iris',
        init(st, env) {
          const Q = q();
          const { W, H } = env;
          st.L = 0;
          st.boltT = -9;
          st.rainBg = makeRain(Math.round(70 + 110 * Q), W, H, [14, 30], [900, 1300]);
          st.rainFg = makeRain(Math.round(18 + 30 * Q), W, H, [40, 80], [1500, 2100]);
          // prédios da cidade (larguras e alturas fixas para a animação inteira)
          st.city = [];
          for (let x = -10; x < W + 10;) {
            const w = rand(0.05, 0.11) * W;
            st.city.push({ x, w, h: rand(0.12, 0.34) * H, ant: Math.random() < 0.25 });
            x += w + rand(0, 0.01) * W;
          }
          st.sweepT = -9;
        },
        hit(i, st, env) {
          const { cx, cy } = env;
          if (i === 0) {
            // trovão: o relâmpago revela a cidade e os dois detetives
            strike(st, env, 1);
            st.rings.push({ t0: env.s, color: '#e8e8e6', width: 10, speed: 0.8 });
            env.flash('#ffffff', 0.55);
          } else if (i === 1) {
            // a luz da rua varre a tela pelas frestas da persiana; fio vermelho
            st.sweepT = env.s;
            strike(st, env, 0.6);
            st.rings.push({ t0: env.s, color: RED, width: 6, speed: 0.7 });
            burst(st, cx, cy, 30, { shape: 'spark', colors: ['#ffffff', '#cfcfcf'], speed: [400, 1000], life: [0.3, 0.6], sizeR: [1.5, 3], drag: 0.95 });
            env.flash('#d9d9d6', 0.3);
          } else {
            // caso encerrado: relâmpago duplo e papéis do dossiê voando
            strike(st, env, 1);
            st.boltT2 = env.s + 0.08;
            st.boltX2 = rand(0.15, 0.85) * env.W;
            st.rings.push({ t0: env.s, color: '#ffffff', width: 16, speed: 1.15 });
            burst(st, cx, cy, 40, { shape: 'rect', colors: ['#eeede8', '#d9d7d0', '#bdbdbd'], speed: [250, 900], life: [1, 1.6], sizeR: [10, 18], g: 500, drag: 0.94 });
            burst(st, cx, cy, 70, { shape: 'spark', colors: ['#ffffff', '#cfcfcf'], speed: [500, 1500], life: [0.35, 0.8], sizeR: [2, 3.5], drag: 0.95 });
            env.flash('#ffffff', 0.85);
          }
        },
        bg(ctx, env, st) {
          const { W, H, s, dt } = env;
          // céu de chuva
          if (!st.sky || st.skyH !== H) {
            st.skyH = H;
            st.sky = ctx.createLinearGradient(0, 0, 0, H);
            st.sky.addColorStop(0, '#22252a');
            st.sky.addColorStop(0.6, '#121315');
            st.sky.addColorStop(1, '#060607');
          }
          ctx.fillStyle = st.sky;
          ctx.fillRect(0, 0, W, H);
          // relâmpago: o céu acende (tremendo) e decai
          const L = st.L * (0.75 + Math.random() * 0.25);
          if (L > 0.02) {
            ctx.globalAlpha = L * 0.85;
            ctx.fillStyle = '#d8dde4';
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
          }
          for (const [t0, x] of [[st.boltT, st.boltX], [st.boltT2, st.boltX2]]) {
            if (t0 == null) continue;
            const age = s - t0;
            if (age >= 0 && age < 0.16 && Math.random() < 0.8) {
              ctx.lineCap = 'round';
              bolt(ctx, x, -10, x + rand(-0.12, 0.12) * W, H * 0.62, W * 0.035, 'rgba(255, 255, 255, 0.95)', 3);
              bolt(ctx, x, -10, x + rand(-0.2, 0.2) * W, H * 0.4, W * 0.025, 'rgba(255, 255, 255, 0.5)', 1.5);
            }
          }
          // cidade e detetives: quase invisíveis no escuro, recortados no clarão
          const shade = Math.round(16 - 12 * clamp(L, 0, 1));
          ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 1})`;
          ctx.beginPath();
          for (const b of st.city) {
            ctx.rect(b.x, H - b.h, b.w, b.h);
            if (b.ant) ctx.rect(b.x + b.w * 0.45, H - b.h - H * 0.04, b.w * 0.06, H * 0.04);
          }
          ctx.fill();
          // janelas acesas (poucas, amareladas e fracas)
          ctx.fillStyle = 'rgba(230, 210, 150, 0.22)';
          for (let i = 0; i < st.city.length; i += 2) {
            const b = st.city[i];
            ctx.fillRect(b.x + b.w * 0.2, H - b.h * 0.7, b.w * 0.14, b.h * 0.06);
            ctx.fillRect(b.x + b.w * 0.6, H - b.h * 0.45, b.w * 0.14, b.h * 0.06);
          }
          const fh = H * 0.46;
          const figs = [[W * 0.14, 1], [W * 0.86, -1]];
          const fs = Math.max(0, shade - 4);
          ctx.fillStyle = `rgb(${fs}, ${fs}, ${fs})`;
          for (const [x, dir] of figs) figure(ctx, x, H + 4, fh, dir);
          // brasa dos cigarros, sempre acesa
          for (const [x, dir] of figs) {
            const ex = x + dir * fh * 0.36 * 0.2, ey = H + 4 - fh * 0.85;
            const pulse = 0.7 + 0.3 * Math.sin(s * 5 + x);
            glow(ctx, ex, ey, fh * 0.035, 'rgba(255, 90, 42, 0.9)', 0.8 * pulse);
            // fumaça subindo
            ctx.strokeStyle = 'rgba(210, 210, 210, 0.18)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let j = 0; j <= 18; j++) {
              const yy = ey - j * fh * 0.03;
              const xx = ex + Math.sin(j * 0.55 - s * 2.4 + x) * (2 + j * 1.6) + j * dir * 0.8;
              if (j) ctx.lineTo(xx, yy);
              else ctx.moveTo(xx, yy);
            }
            ctx.stroke();
          }
          drawRain(ctx, env, st.rainBg, 'rgba(200, 206, 216, 0.28)', 1);
          // persiana: faixas de luz inclinadas atravessando a tela devagar (e rápido no 2º hit)
          const slow = -0.3 + (s / 3) * 1.6;
          const fast = st.sweepT > 0 ? -0.4 + ((s - st.sweepT) / 0.9) * 1.8 : -9;
          for (const [p, a] of [[slow, 0.07], [fast, 0.16]]) {
            if (p < -0.6 || p > 1.6) continue;
            const gap = H * 0.085;
            ctx.save();
            ctx.translate(p * W, H * 0.45);
            ctx.rotate(-0.32);
            for (let i = -6; i <= 6; i++) {
              ctx.globalAlpha = a * (1 - Math.abs(i) / 7);
              ctx.fillStyle = '#f2f0e6';
              ctx.fillRect(-W * 0.32, i * gap, W * 0.64, gap * 0.5);
            }
            ctx.restore();
          }
          ctx.globalAlpha = 1;
          vignette(ctx, env, '#000000', 0.9);
          st.L *= Math.pow(0.004, dt);
        },
        fg(ctx, env, st) {
          const { W, H, s } = env;
          drawRings(ctx, st, env);
          drawRain(ctx, env, st.rainFg, 'rgba(225, 230, 238, 0.35)', 1.6);
          // respingos no chão
          if (Math.random() < 0.6) {
            spawn(st, { x: rand(0, W), y: H - rand(0, H * 0.05), vx: rand(-60, 60), vy: rand(-180, -60), g: 900, drag: 0.98, max: rand(0.25, 0.45), size: rand(1, 2.2), color: 'rgba(220, 225, 235, 0.6)', shape: 'dot' });
          }
          // tarjas de cinema
          const e = easeOut(s / 0.35);
          const bh = Math.max(22, H * 0.06) * e;
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, W, bh);
          ctx.fillRect(0, H - bh, W, bh);
          // granulação e tremida de luz do projetor
          grain(ctx, env);
          ctx.fillStyle = `rgba(0, 0, 0, ${(Math.random() * 0.07).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
          // risco vertical de película, de vez em quando
          if (Math.random() < 0.3) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.fillRect(rand(0, W), 0, rand(1, 2), H);
          }
        },
      };
    });
  }

  // ---- trilha: chuva, trovão, contrabaixo, vassourinha e trompete com surdina (Dó menor) ----
  if (root.Sfx && root.Sfx.registerClash) {
    root.Sfx.registerClash('noir', (c, H) => {
      const { tone, noise, makeTail, makeLfo, chord, boom, crash, mf } = H;
      makeTail(c, { time: 0.29, fb: 0.38, wet: 0.3, dur: 3.3 });
      // chuva contínua
      noise(c, { at: 0, type: 'bandpass', freq: 5200, Q: 0.4, a: 0.25, d: 0.1, s: 0.9, hold: 2.3, r: 0.5, peak: 0.07 });
      noise(c, { at: 0, type: 'lowpass', freq: 500, a: 0.3, d: 0.1, s: 0.8, hold: 2.2, r: 0.5, peak: 0.05 });
      // trovões nos hits (estalo + ronco)
      for (const [at, k] of [[HITS[0], 1], [HITS[1], 0.55], [HITS[2], 1]]) {
        noise(c, { at, type: 'highpass', freq: 2500, a: 0.001, d: 0.09, s: 0, peak: 0.22 * k });
        boom(c, at, 0.5 * k);
        noise(c, { at: at + 0.03, type: 'lowpass', freq: 480, sweep: 90, sweepTime: 1.3, a: 0.03, d: 0.25, s: 0.5, hold: 0.35, r: 0.9, peak: 0.28 * k });
      }
      // contrabaixo acústico andando (semínima = 0,4 s)
      const beat = 0.4;
      const walk = [36, 39, 41, 42, 43, 46, 43, 36];
      for (let i = 0; i < walk.length; i++) {
        const at = i * beat * 0.95;
        tone(c, { type: 'triangle', freq: mf(walk[i]), at, a: 0.005, d: 0.42, s: 0, peak: 0.24, lp: 650 });
        tone(c, { type: 'sine', freq: mf(walk[i]), at, a: 0.005, d: 0.5, s: 0, peak: 0.15 });
        // vassourinha: arrastada em cada tempo, batida no 2 e no 4
        noise(c, { at, type: 'bandpass', freq: 3600, Q: 0.6, a: 0.05, d: 0.2, s: 0, peak: 0.05 });
        if (i % 2) noise(c, { at, type: 'bandpass', freq: 2100, Q: 0.8, a: 0.002, d: 0.11, s: 0, peak: 0.09 });
      }
      // trompete com surdina: dente-de-serra bem filtrado (anasalado) e vibrato
      const vib = makeLfo(c, { at: 0.75, rate: 5.2, depth: 16, ramp: 0.4, dur: 2.3 });
      const line = [[67, 0.75, 0.16], [70, 0.95, 0.16], [72, 1.15, 0.36], [75, 1.62, 0.12], [74, 1.78, 0.12], [72, 1.93, 0.14], [67, HITS[2], 0.62]];
      for (const [n, at, hold] of line) {
        tone(c, { type: 'sawtooth', freq: mf(n) * 0.985, glide: { to: mf(n), time: 0.06 }, at, a: 0.03, d: 0.08, s: 0.75, hold, r: 0.18, peak: 0.07, lp: 1250, lpQ: 5, wet: 1, vib });
        tone(c, { type: 'sine', freq: mf(n), at, a: 0.03, d: 0.08, s: 0.75, hold, r: 0.18, peak: 0.04, wet: 1, vib });
      }
      // piano: acorde de Dó menor 9 no 2º hit e Dó menor (com 7ª maior) no final
      chord(c, [mf(48), mf(55), mf(58), mf(62), mf(63)], HITS[1], 0.5, 0.025);
      chord(c, [mf(36), mf(48), mf(55), mf(59), mf(62), mf(63)], HITS[2], 0.9, 0.025);
      crash(c, HITS[2], 0.08, 1.3);
    });
  }
})(window);
