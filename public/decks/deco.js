/* Efeitos do baralho Art Déco: "manilha matou manilha" vira o grand finale de um salão dos anos
   1920. Fundo: laca preta, raios de sol dourados girando devagar, molduras em degrau (zigurate)
   abrindo como um túnel e quatro leques de corista abrindo nos cantos. Frente: frisos em degrau
   descendo no alto e subindo embaixo, bolhas de champanhe, brilhos e, no fim, a estrela de ouro.
   Trilha: swing de big band (contrabaixo andando, prato de condução, golpes de metais e o
   acorde final com o prato). Os hits batem com os golpes de metais (semínima = 0,375 s). */
(function (root) {
  'use strict';

  (root.OH_EN = root.OH_EN || []).push({ 'GRANDE FINALE': 'GRAND FINALE' });

  const GOLD = '#d4af37', CHAMP = '#f7e7b4', PALE = '#fff6d8', EMER = '#1c7a5c', INK = '#0b0b0d';
  const BEAT = 0.375;
  const HITS = [BEAT, BEAT * 3, BEAT * 5];

  // título: serifa clássica, ouro champanhe, letras bem espaçadas
  try {
    const d = root.document;
    if (d && d.head && !d.getElementById('oh-deco-clash-css')) {
      const el = d.createElement('style');
      el.id = 'oh-deco-clash-css';
      el.textContent =
        ".clash-title-deco .ct-main { font-family: Georgia, 'Times New Roman', serif; font-weight: 700; letter-spacing: 0.2em; color: #f7e7b4; -webkit-text-stroke: 1px #8a6d1c; text-shadow: 0 0 16px rgba(212, 175, 55, 0.65), 0 0 42px rgba(212, 175, 55, 0.35), 0 5px 0 #000; }" +
        '.clash-title-deco .ct-sub { letter-spacing: 0.12em; text-transform: uppercase; font-size: clamp(0.8rem, 1.7vw, 1.1rem); }';
      d.head.appendChild(el);
    }
  } catch (e) { /* sem DOM */ }

  if (root.Clash && root.Clash.register) {
    root.Clash.register('deco', (H) => {
      const { TAU, rand, pick, clamp, easeOut, spawn, burst, drawRings, rays, vignette, glow, starPath } = H;
      const SPARKS = [GOLD, CHAMP, PALE, '#e8c766'];

      // retângulo com cantos em degrau, centrado na origem
      function stepRect(ctx, hw, hh, s, n) {
        const q = [[0, -hh], [hw - n * s, -hh]];
        for (let k = 0; k < n; k++) {
          const x = hw - (n - k) * s;
          q.push([x, -hh + (k + 1) * s], [x + s, -hh + (k + 1) * s]);
        }
        q.push([hw, 0]);
        ctx.beginPath();
        let first = true;
        const put = (x, y) => {
          if (first) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          first = false;
        };
        for (const [x, y] of q) put(x, y);
        for (let i = q.length - 1; i >= 0; i--) put(q[i][0], -q[i][1]);
        for (const [x, y] of q) put(-x, -y);
        for (let i = q.length - 1; i >= 0; i--) put(-q[i][0], q[i][1]);
        ctx.closePath();
      }

      // leque de corista: gomos alternando ouro e laca, com arcos e varetas
      function fan(ctx, x, y, R, mid, spread, ribs, alpha) {
        const a0 = mid - spread / 2;
        const da = spread / ribs;
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        for (let i = 0; i < ribs; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, a0 + i * da, a0 + (i + 1) * da);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? 'rgba(212, 175, 55, 0.55)' : 'rgba(20, 18, 14, 0.85)';
          ctx.fill();
        }
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= ribs; i++) {
          const a = a0 + i * da;
          ctx.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2);
          ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
        }
        for (const k of [0.45, 0.75, 1]) {
          ctx.moveTo(Math.cos(a0) * R * k, Math.sin(a0) * R * k);
          ctx.arc(0, 0, R * k, a0, a0 + spread);
        }
        ctx.stroke();
        ctx.fillStyle = EMER;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.2, a0, a0 + spread);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      // friso em degrau (topo da tela); o de baixo é o mesmo espelhado
      const WF = [1, 0.62, 0.4, 0.24, 0.1];
      const HS = [0.4, 0.55, 0.7, 0.85, 1];
      function frieze(ctx, W, h) {
        const cx = W / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W, 0);
        for (let j = 0; j < 5; j++) {
          ctx.lineTo(cx + (WF[j] * W) / 2, HS[j] * h);
          if (j < 4) ctx.lineTo(cx + (WF[j + 1] * W) / 2, HS[j] * h);
        }
        for (let j = 4; j >= 0; j--) {
          if (j < 4) ctx.lineTo(cx - (WF[j + 1] * W) / 2, HS[j] * h);
          ctx.lineTo(cx - (WF[j] * W) / 2, HS[j] * h);
        }
        ctx.closePath();
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.stroke();
        // fio fino paralelo
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, HS[0] * h - 6);
        ctx.lineTo(W, HS[0] * h - 6);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      return {
        title: 'GRANDE FINALE',
        color: GOLD,
        hits: HITS,
        exit: 'implode',
        init(st) {
          st.glints = [];
          for (let i = 0; i < 26; i++) st.glints.push({ x: Math.random(), y: Math.random(), ph: rand(0, TAU), sp: rand(2.5, 6), sz: rand(5, 12) });
          st.fanT = null;
          st.finaleT = null;
        },
        hit(i, st, env) {
          const { cx, cy, W } = env;
          if (i === 0) {
            // primeiro golpe de metais: os leques abrem e o ouro estoura
            st.fanT = env.s;
            st.rings.push({ t0: env.s, color: GOLD, width: 12 });
            burst(st, cx, cy, 60, { shape: 'star', colors: SPARKS, speed: [200, 800], life: [0.7, 1.3], sizeR: [3, 7], drag: 0.93 });
            env.flash(CHAMP, 0.5);
          } else if (i === 1) {
            // segundo golpe: chuva de confete dourado, preto e esmeralda
            st.rings.push({ t0: env.s, color: CHAMP, width: 9, speed: 0.8 });
            const n = 46;
            for (let k = 0; k < n; k++) {
              spawn(st, { x: rand(0, W), y: rand(-40, -5), vx: rand(-60, 60), vy: rand(80, 260), g: 380, drag: 0.98, max: rand(1.4, 2.2), size: rand(7, 13), color: pick([GOLD, GOLD, CHAMP, INK, EMER]), shape: 'rect', vr: rand(-9, 9) });
            }
            burst(st, cx, cy, 40, { shape: 'spark', colors: SPARKS, speed: [400, 1100], life: [0.35, 0.7], sizeR: [2, 3.5], drag: 0.95 });
            env.flash(GOLD, 0.35);
          } else {
            // acorde final: a estrela de ouro
            st.finaleT = env.s;
            st.rings.push({ t0: env.s, color: GOLD, width: 18, speed: 1.2 });
            st.rings.push({ t0: env.s + 0.12, color: PALE, width: 8, speed: 0.9 });
            burst(st, cx, cy, 110, { shape: 'spark', colors: SPARKS, speed: [500, 1600], life: [0.4, 0.9], sizeR: [2, 4], drag: 0.95 });
            burst(st, cx, cy, 36, { shape: 'star', colors: [GOLD, PALE], speed: [150, 600], life: [0.9, 1.4], sizeR: [4, 9], g: 120, drag: 0.94 });
            env.flash(PALE, 0.8);
          }
        },
        bg(ctx, env, st) {
          const { W, H, s, cx, cy, big } = env;
          // laca preta com um calor dourado no centro (gradiente guardado por posição)
          const key = `${Math.round(cx)}|${Math.round(cy)}`;
          if (!st.bgG || st.bgKey !== key) {
            st.bgKey = key;
            st.bgG = ctx.createRadialGradient(cx, cy, 0, cx, cy, big);
            st.bgG.addColorStop(0, '#2a2210');
            st.bgG.addColorStop(0.45, '#121109');
            st.bgG.addColorStop(1, INK);
          }
          ctx.fillStyle = st.bgG;
          ctx.fillRect(0, 0, W, H);
          // raios de sol girando devagar; pulsam a cada golpe
          let pulse = 0;
          for (const h of HITS) if (s >= h) pulse = Math.max(pulse, 1 - (s - h) / 0.5);
          rays(ctx, env, 36, s * 0.12, 'rgba(212, 175, 55, 0.9)', 'rgba(0, 0, 0, 0)', 0.13 + 0.14 * clamp(pulse, 0, 1));
          // túnel de molduras em degrau
          ctx.save();
          ctx.translate(cx, cy);
          ctx.strokeStyle = GOLD;
          for (let k = 0; k < 5; k++) {
            const p = (s * 0.22 + k / 5) % 1;
            const hw = 12 + p * W * 0.75;
            ctx.globalAlpha = 0.4 * (1 - p) * Math.min(1, p * 5);
            ctx.lineWidth = 1 + p * 3;
            stepRect(ctx, hw, hw * 0.62, hw * 0.05, 3);
            ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
          // leques de corista nos quatro cantos
          const open = st.fanT == null ? 0 : easeOut((s - st.fanT) / 0.45);
          const spread = (Math.PI / 2) * (0.1 + 0.9 * open);
          const R = Math.min(W, H) * 0.42;
          const sway = Math.sin(s * 3) * 0.04 * open;
          fan(ctx, 0, H, R, -Math.PI / 4 + sway, spread, 12, 0.85);
          fan(ctx, W, H, R, (-3 * Math.PI) / 4 - sway, spread, 12, 0.85);
          fan(ctx, 0, 0, R * 0.8, Math.PI / 4 - sway, spread, 10, 0.7);
          fan(ctx, W, 0, R * 0.8, (3 * Math.PI) / 4 + sway, spread, 10, 0.7);
          vignette(ctx, env, '#000000', 0.75);
        },
        fg(ctx, env, st) {
          const { W, H, s, cx, cy, rx, ry, dt } = env;
          drawRings(ctx, st, env);
          // estrela de ouro do acorde final
          if (st.finaleT != null) {
            const age = s - st.finaleT;
            if (age < 0.7) {
              const k = easeOut(age / 0.35);
              const fade = 1 - clamp((age - 0.25) / 0.45, 0, 1);
              glow(ctx, cx, cy, Math.max(rx, ry) * (0.6 + k), 'rgba(212, 175, 55, 0.9)', 0.5 * fade);
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(age * 0.6);
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.55 * fade;
              starPath(ctx, Math.max(rx, ry) * 0.9 * k, 16, 0.32);
              ctx.fillStyle = CHAMP;
              ctx.fill();
              ctx.restore();
              ctx.globalAlpha = 1;
            }
          }
          // bolhas de champanhe subindo
          // (poucas, e param quando já há muita partícula viva, para não roubar o lugar das explosões)
          const n = dt > 0 && st.parts.length < 200 ? 1 + (Math.random() < 0.6 ? 1 : 0) : 0;
          for (let k = 0; k < n; k++) {
            spawn(st, { x: rand(0, W), y: H + 6, vx: rand(-12, 12), vy: rand(-240, -110), g: -60, drag: 0.995, max: rand(1.1, 1.9), size: rand(1.5, 3.8), color: 'rgba(247, 231, 180, 0.75)', shape: 'dot', vr: 0 });
          }
          // brilhos de quatro pontas piscando
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = PALE;
          for (const g of st.glints) {
            const a = Math.pow(Math.max(0, Math.sin(s * g.sp + g.ph)), 6);
            if (a < 0.05) continue;
            const x = g.x * W, y = g.y * H, r = g.sz * (0.6 + 0.4 * a);
            ctx.globalAlpha = a * 0.9;
            ctx.beginPath();
            ctx.moveTo(x, y - r);
            ctx.lineTo(x + r * 0.16, y);
            ctx.lineTo(x, y + r);
            ctx.lineTo(x - r * 0.16, y);
            ctx.closePath();
            ctx.moveTo(x - r, y);
            ctx.lineTo(x, y + r * 0.16);
            ctx.lineTo(x + r, y);
            ctx.lineTo(x, y - r * 0.16);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
          // frisos em degrau entrando por cima e por baixo
          const e = easeOut(s / 0.4);
          const h = Math.max(34, H * 0.075);
          ctx.save();
          ctx.translate(0, -(1 - e) * h);
          frieze(ctx, W, h);
          ctx.restore();
          ctx.save();
          ctx.translate(0, H + (1 - e) * h);
          ctx.scale(1, -1);
          frieze(ctx, W, h);
          ctx.restore();
        },
      };
    });
  }

  // ---- trilha: swing de big band em Si bemol ----
  if (root.Sfx && root.Sfx.registerClash) {
    root.Sfx.registerClash('deco', (c, H) => {
      const { tone, noise, makeTail, makeLfo, brass, kick, snare, crash, mf } = H;
      makeTail(c, { time: 0.19, fb: 0.28, wet: 0.24, dur: 3.2 });
      const b = BEAT;
      // contrabaixo andando (pizzicato)
      const walk = [34, 38, 41, 43, 44, 45, 46, 41];
      for (let i = 0; i < walk.length; i++) {
        tone(c, { type: 'triangle', freq: mf(walk[i]), at: i * b, a: 0.004, d: 0.3, s: 0, peak: 0.26, lp: 900 });
        tone(c, { type: 'sine', freq: mf(walk[i]), at: i * b, a: 0.004, d: 0.36, s: 0, peak: 0.16 });
      }
      // prato de condução em suingue: "tin, tin-ga tin" + bumbo bem leve em cada tempo
      for (let i = 0; i < 8; i++) {
        const at = i * b;
        noise(c, { at, type: 'bandpass', freq: 7200, Q: 1.6, a: 0.001, d: 0.22, s: 0, peak: 0.055 });
        if (i % 2) noise(c, { at: at + (b * 2) / 3, type: 'bandpass', freq: 7200, Q: 1.6, a: 0.001, d: 0.12, s: 0, peak: 0.035 });
        kick(c, at, 0.12);
        // chimbal fechado no 2 e no 4
        if (i % 2) noise(c, { at, type: 'highpass', freq: 6000, a: 0.001, d: 0.05, s: 0, peak: 0.06 });
      }
      // golpe 1 (Si bemol 6): metais + prato
      const stab = (notes, at, hold, peak) => {
        for (const n of notes) brass(c, mf(n), at, hold, 0.1, peak);
      };
      stab([58, 62, 65, 67, 70], HITS[0], 0.12, 0.04);
      crash(c, HITS[0], 0.13, 1);
      kick(c, HITS[0], 0.4);
      // golpe 2: anacruse suingada e Mi bemol 9
      stab([60, 63, 67, 70], HITS[1] - b / 3, 0.05, 0.03);
      stab([63, 67, 70, 73, 77], HITS[1], 0.14, 0.04);
      snare(c, HITS[1], 0.2);
      // virada de caixa para o final
      for (const [at, p] of [[HITS[2] - b, 0.1], [HITS[2] - (b * 2) / 3, 0.13], [HITS[2] - b / 3, 0.17]]) snare(c, at, p);
      // acorde final (Si bemol 6/9) com vibrato largo, trompete agudo e prato
      const vib = makeLfo(c, { at: HITS[2] + 0.15, rate: 5.8, depth: 14, ramp: 0.35, dur: 1.3 });
      for (const n of [46, 58, 62, 65, 67, 72]) brass(c, mf(n), HITS[2], 0.62, 0.45, 0.035, vib);
      const shake = makeLfo(c, { at: HITS[2] + 0.08, rate: 7.5, depth: 38, ramp: 0.2, dur: 1.2 });
      brass(c, mf(82), HITS[2], 0.55, 0.4, 0.03, shake);
      tone(c, { type: 'sine', freq: mf(34), at: HITS[2], a: 0.005, d: 0.9, s: 0, peak: 0.3 });
      kick(c, HITS[2], 0.55);
      crash(c, HITS[2], 0.22, 1.6);
      // "button" final: golpe curto e bumbo
      stab([58, 62, 65, 70], 2.62, 0.04, 0.035);
      tone(c, { type: 'triangle', freq: mf(34), at: 2.62, a: 0.004, d: 0.25, s: 0, peak: 0.25, lp: 900 });
      kick(c, 2.62, 0.4);
    });
  }
})(window);
