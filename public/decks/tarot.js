/* Tarô — "manilha matou manilha" (Clash.register) e a trilha (Sfx.registerClash).
   Animação (3 s): capela à luz de velas; um círculo de sigilos se desenha atrás da mesa, a carta
   do Arcano X (a Roda da Fortuna) desce girando no ar e vira de frente em 0,7 s (sino), a roda
   gira e desacelera, e em 1,6 s um selo de cera vermelha carimba a carta: DESTINO SELADO.
   Folhas de ouro caem a cada golpe. Trilha: órgão e coro em Ré menor → Si bemol → Ré maior,
   glissando de harpa e sinos de igreja nos dois golpes. */
(function () {
  'use strict';
  const W = window;
  (W.OH_EN = W.OH_EN || []).push({ 'DESTINO SELADO': 'FATE IS SEALED' });

  const GOLD = '#e8c76a', GOLD2 = '#b8923e', GOLD3 = '#f6e3a1', VIO = '#3b1d4a', VIO2 = '#24102e', VIO3 = '#4e2862';
  const PARCH = '#f1e6c8', RED = '#9b2a1f', WAX = '#8e1b1b';
  const SERIF = "'Palatino Linotype', Palatino, 'Times New Roman', Times, serif";
  const SIGILS = ['☉', '☽', '♄', '♃', '♂', '♀', '☿', '✶', '♁', '☊', '✦', '☋'];

  // título em serifa de manuscrito, folha de ouro sobre violeta
  if (typeof document !== 'undefined' && document.head && !document.getElementById('oh-tarot-clash-css')) {
    const el = document.createElement('style');
    el.id = 'oh-tarot-clash-css';
    el.textContent =
      `.clash-title-tarot .ct-main{font-family:${SERIF};font-weight:700;letter-spacing:.16em;color:${GOLD3};` +
      `-webkit-text-stroke:1px ${GOLD2};text-shadow:0 0 16px rgba(232,199,106,.75),0 0 46px ${VIO3},0 6px 0 rgba(20,6,26,.7)}` +
      `.clash-title-tarot .ct-sub{font-family:${SERIF};letter-spacing:.06em}`;
    document.head.appendChild(el);
  }

  // ---------- sprites (desenhados uma vez por tamanho) ----------
  const cache = Object.create(null);
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function mandorla(g, k) {
    const x0 = 34 + k, x1 = 166 - k;
    g.beginPath();
    g.moveTo(x0, 104);
    g.bezierCurveTo(x0, 70 + k, 64 + k * 0.4, 44 + k, 100, 26 + k * 1.3);
    g.bezierCurveTo(136 - k * 0.4, 44 + k, x1, 70 + k, x1, 104);
    g.lineTo(x1, 176);
    g.bezierCurveTo(x1, 210 - k, 136 - k * 0.4, 236 - k, 100, 254 - k * 1.3);
    g.bezierCurveTo(64 + k * 0.4, 236 - k, x0, 210 - k, x0, 176);
    g.closePath();
  }
  function star(g, cx, cy, r, n, inner) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / n;
      const rr = i % 2 ? r * inner : r;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
  }

  // Carta em coordenadas 200x280 (as mesmas do SVG), escalada para h pixels.
  function cardSprite(h, front) {
    const key = `card|${front ? 'f' : 'b'}|${h}`;
    if (cache[key]) return cache[key];
    const w = Math.round(h * (200 / 280));
    const c = canvas(w, h);
    const g = c.getContext('2d');
    g.scale(w / 200, h / 280);
    rrect(g, 2, 2, 196, 276, 16);
    g.fillStyle = PARCH;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = GOLD2;
    g.stroke();
    if (!front) {
      rrect(g, 12, 12, 176, 256, 11);
      const bg = g.createRadialGradient(100, 140, 10, 100, 140, 170);
      bg.addColorStop(0, VIO3);
      bg.addColorStop(0.6, VIO);
      bg.addColorStop(1, VIO2);
      g.fillStyle = bg;
      g.fill();
      g.fillStyle = GOLD;
      let seed = 3;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) g.fillRect(16 + rnd() * 166, 16 + rnd() * 246, 1.4, 1.4);
      mandorla(g, 0);
      g.lineWidth = 2.4;
      g.strokeStyle = GOLD;
      g.stroke();
      mandorla(g, 7);
      g.lineWidth = 0.9;
      g.strokeStyle = RED;
      g.stroke();
      star(g, 100, 68, 24, 8, 0.45);
      g.fillStyle = GOLD;
      g.fill();
      g.beginPath();
      g.arc(100, 212, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = VIO;
      g.beginPath();
      g.arc(106, 208, 12, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(100, 140, 34, 0, Math.PI * 2);
      g.fillStyle = VIO2;
      g.fill();
      g.lineWidth = 2.6;
      g.strokeStyle = GOLD;
      g.stroke();
      g.font = `700 22px ${SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = GOLD3;
      g.fillText('OH', 100, 141);
    } else {
      const bg = g.createRadialGradient(100, 130, 10, 100, 140, 180);
      bg.addColorStop(0, '#fbf4e1');
      bg.addColorStop(1, '#dcc796');
      rrect(g, 12, 12, 176, 256, 11);
      g.fillStyle = bg;
      g.fill();
      rrect(g, 16, 16, 168, 248, 9);
      g.lineWidth = 1.8;
      g.strokeStyle = GOLD2;
      g.stroke();
      rrect(g, 20, 20, 160, 240, 7);
      g.lineWidth = 0.9;
      g.strokeStyle = RED;
      g.stroke();
      // cartela do número (X) e faixa com o nome
      g.fillStyle = VIO;
      rrect(g, 76, 26, 48, 26, 4);
      g.fill();
      g.strokeStyle = GOLD;
      g.lineWidth = 1.4;
      g.stroke();
      g.font = `700 20px ${SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = GOLD3;
      g.fillText('X', 100, 40);
      g.fillStyle = VIO;
      g.beginPath();
      g.moveTo(30, 226);
      g.lineTo(170, 226);
      g.lineTo(162, 239);
      g.lineTo(170, 252);
      g.lineTo(30, 252);
      g.lineTo(38, 239);
      g.closePath();
      g.fill();
      g.stroke();
      g.font = `700 15px ${SERIF}`;
      g.fillStyle = GOLD3;
      g.fillText('FORTUNA', 100, 240);
      // céu atrás da roda: raios suaves
      g.save();
      g.translate(100, 132);
      g.fillStyle = 'rgba(184, 146, 62, 0.18)';
      for (let i = 0; i < 16; i++) {
        g.rotate(Math.PI / 8);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-7, -80);
        g.lineTo(7, -80);
        g.closePath();
        g.fill();
      }
      g.restore();
      // cantos: estrelinhas de ouro
      g.fillStyle = GOLD;
      for (const [x, y] of [[32, 36], [168, 36], [32, 210], [168, 210]]) {
        star(g, x, y, 6, 4, 0.3);
        g.fill();
      }
    }
    return (cache[key] = c);
  }

  // A Roda da Fortuna (gira por cima da frente da carta). Diâmetro d pixels.
  function wheelSprite(d) {
    const key = `wheel|${d}`;
    if (cache[key]) return cache[key];
    const c = canvas(d, d);
    const g = c.getContext('2d');
    g.translate(d / 2, d / 2);
    g.scale(d / 120, d / 120);
    const TAU = Math.PI * 2;
    g.lineCap = 'round';
    g.strokeStyle = GOLD2;
    g.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      g.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
      g.stroke();
    }
    g.lineWidth = 6;
    g.strokeStyle = GOLD;
    g.beginPath();
    g.arc(0, 0, 48, 0, TAU);
    g.stroke();
    g.lineWidth = 1.4;
    g.strokeStyle = RED;
    g.beginPath();
    g.arc(0, 0, 41, 0, TAU);
    g.stroke();
    g.strokeStyle = GOLD2;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, 53, 0, TAU);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.fillStyle = i % 2 ? RED : GOLD3;
      g.beginPath();
      g.arc(Math.cos(a) * 48, Math.sin(a) * 48, 4.4, 0, TAU);
      g.fill();
      g.strokeStyle = GOLD2;
      g.stroke();
    }
    g.fillStyle = RED;
    g.beginPath();
    g.arc(0, 0, 11, 0, TAU);
    g.fill();
    g.strokeStyle = GOLD;
    g.lineWidth = 2.4;
    g.stroke();
    g.fillStyle = GOLD3;
    star(g, 0, 0, 7, 8, 0.45);
    g.fill();
    return (cache[key] = c);
  }

  // Selo de cera vermelha com estrela em relevo. Diâmetro d pixels.
  function sealSprite(d) {
    const key = `seal|${d}`;
    if (cache[key]) return cache[key];
    const c = canvas(d, d);
    const g = c.getContext('2d');
    g.translate(d / 2, d / 2);
    g.scale(d / 200, d / 200);
    const TAU = Math.PI * 2;
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      const r = 86 + 5 * Math.sin(a * 7) + 3 * Math.sin(a * 13 + 1);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    const wax = g.createRadialGradient(-24, -28, 8, 0, 0, 96);
    wax.addColorStop(0, '#d0453a');
    wax.addColorStop(0.55, WAX);
    wax.addColorStop(1, '#4a0a0c');
    g.fillStyle = wax;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 4, 6, 0.6)';
    g.beginPath();
    g.arc(0, 0, 62, 0, TAU);
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255, 170, 150, 0.35)';
    g.beginPath();
    g.arc(-1, -1, 60, Math.PI * 0.9, Math.PI * 1.7);
    g.stroke();
    star(g, 2, 3, 44, 8, 0.42);
    g.fillStyle = 'rgba(40, 4, 6, 0.55)';
    g.fill();
    star(g, 0, 0, 44, 8, 0.42);
    g.fillStyle = GOLD;
    g.fill();
    g.beginPath();
    g.arc(0, 0, 12, 0, TAU);
    g.fillStyle = WAX;
    g.fill();
    g.strokeStyle = GOLD3;
    g.lineWidth = 2;
    g.stroke();
    return (cache[key] = c);
  }

  function theme(H) {
    const { TAU, rand, clamp, easeOut, easeIn, burst, glyphSprite, drawRings, rays, vignette, glow } = H;
    const LAND = 0.7, SEAL = 1.6;

    function flakes(st, x, y, n, sp) {
      burst(st, x, y, n, { shape: 'rect', colors: [GOLD, GOLD3, GOLD2, '#fff2c4'], speed: sp, life: [1.2, 2.2], sizeR: [6, 13], g: 220, drag: 0.965 });
    }

    // círculo de sigilos que se desenha (traço revelado por tracejado)
    function sigil(ctx, env, st) {
      const s = env.s;
      const R = Math.max(env.rx * 1.08, env.ry * 1.35);
      const k1 = easeOut(clamp((s - 0.05) / 1.0, 0, 1));
      const k2 = easeOut(clamp((s - 0.35) / 1.1, 0, 1));
      if (k1 <= 0) return;
      ctx.save();
      ctx.translate(env.cx, env.cy);
      ctx.rotate(s * 0.12);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = GOLD;
      ctx.globalAlpha = 0.32 + 0.45 * st.pulse;
      for (const [r, lw] of [[R, 2.6], [R * 0.9, 1.2], [R * 0.62, 1.4]]) {
        const L = TAU * r;
        ctx.setLineDash([L * k1, L]);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU);
        ctx.stroke();
      }
      // heptagrama {7/3}
      const r7 = R * 0.9;
      const L7 = 7 * 2 * r7 * Math.sin((3 * Math.PI) / 7);
      ctx.setLineDash([L7 * k2, L7]);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const a = -Math.PI / 2 + ((i * 3) % 7) * (TAU / 7);
        if (i) ctx.lineTo(Math.cos(a) * r7, Math.sin(a) * r7);
        else ctx.moveTo(Math.cos(a) * r7, Math.sin(a) * r7);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // sigilos no anel, um por um
      const gs = Math.max(14, R * 0.08);
      for (let i = 0; i < 12; i++) {
        if (i / 12 > k1) break;
        const a = -Math.PI / 2 + (i / 12) * TAU + TAU / 24;
        const spr = glyphSprite(SIGILS[i], GOLD3, gs);
        const d = gs * 1.4;
        ctx.save();
        ctx.translate(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
        ctx.rotate(a + Math.PI / 2);
        ctx.drawImage(spr, -d / 2, -d / 2, d, d);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    return {
      title: 'DESTINO SELADO',
      color: GOLD,
      hits: [LAND, SEAL],
      exit: 'implode',
      init(st, env) {
        st.pulse = 0;
        st.candles = [];
        for (let i = 0; i < 10; i++) {
          st.candles.push({ a: (i / 10) * TAU + rand(-0.15, 0.15), r: rand(1.25, 1.5), ph: rand(0, TAU), sz: rand(0.75, 1.15) });
        }
        st.leaf = [];
        for (let i = 0; i < 36; i++) {
          st.leaf.push({ x: Math.random(), y: Math.random(), v: rand(0.03, 0.08), rot: rand(0, TAU), vr: rand(-2, 2), sz: rand(3, 7), sw: rand(0, TAU) });
        }
        // tamanho da carta: proporcional à mesa, em degraus (poucos sprites)
        st.ch = Math.round(clamp(Math.min(env.ry * 1.55, env.H * 0.5), 150, 460) / 20) * 20;
        st.cw = Math.round(st.ch * (200 / 280));
        st.back = cardSprite(st.ch, false);
        st.front = cardSprite(st.ch, true);
        st.wheelD = Math.round(st.cw * 0.58);
        st.wheel = wheelSprite(st.wheelD);
        st.sealD = Math.round(st.cw * 0.5);
        st.seal = sealSprite(st.sealD);
      },
      hit(i, st, env) {
        st.pulse = 1;
        if (i === 0) {
          st.rings.push({ t0: env.s, color: GOLD, width: 16 }, { t0: env.s + 0.07, color: VIO3, width: 8, speed: 0.75 });
          flakes(st, env.cx, env.cy, 70, [250, 800]);
          burst(st, env.cx, env.cy, 16, { shape: 'glyph', glyphs: SIGILS, colors: [GOLD3, GOLD], speed: [180, 520], life: [1, 1.6], sizeR: [18, 32], drag: 0.96 });
          burst(st, env.cx, env.cy, 50, { shape: 'spark', colors: [GOLD3, '#ffffff'], speed: [500, 1300], life: [0.35, 0.7], sizeR: [2, 3.5], drag: 0.95 });
          env.flash(GOLD3, 0.55);
        } else {
          const sy = env.cy + st.ch * 0.2;
          st.rings.push({ t0: env.s, color: '#c0392b', width: 20, speed: 0.9 }, { t0: env.s + 0.06, color: GOLD, width: 10, speed: 1.2 });
          flakes(st, env.cx, sy, 90, [300, 1000]);
          burst(st, env.cx, sy, 26, { shape: 'dot', colors: [WAX, '#c0392b', '#5a0d10'], speed: [200, 600], life: [0.5, 1], sizeR: [3, 7], g: 600 });
          env.flash('#ffe6b0', 0.45);
        }
      },
      bg(ctx, env, st) {
        const { W: w, H: h, cx, cy, s } = env;
        st.pulse = Math.max(0, st.pulse - env.dt * 1.4);
        ctx.fillStyle = '#0b0510';
        ctx.fillRect(0, 0, w, h);
        glow(ctx, cx, cy, env.big * 1.1, VIO, 0.95);
        rays(ctx, env, 14, s * 0.18, GOLD, VIO2, 0.05 + 0.1 * st.pulse);
        sigil(ctx, env, st);
        // velas ao redor
        const fl = Math.max(10, env.ry * 0.07);
        for (const cd of st.candles) {
          const x = cx + Math.cos(cd.a) * env.rx * cd.r;
          const y = cy + Math.sin(cd.a) * env.ry * cd.r * 1.15;
          const f = 0.75 + 0.15 * Math.sin(s * 13 + cd.ph) + 0.1 * Math.sin(s * 31 + cd.ph * 2);
          const z = fl * cd.sz;
          glow(ctx, x, y - z, z * 7, '#ff9a3c', 0.32 * f);
          ctx.fillStyle = '#e9dcbc';
          ctx.fillRect(x - z * 0.32, y - z * 0.2, z * 0.64, z * 2.4);
          ctx.fillStyle = '#ffd88a';
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.ellipse(x, y - z * 0.75, z * 0.22 * f, z * 0.55 * f, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fff6dc';
          ctx.beginPath();
          ctx.ellipse(x, y - z * 0.6, z * 0.09, z * 0.22, 0, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        vignette(ctx, env, '#000', 0.85);
      },
      fg(ctx, env, st) {
        const { cx, cy, s, W: w, H: h } = env;
        // folhas de ouro flutuando no ar
        ctx.fillStyle = GOLD;
        for (const p of st.leaf) {
          p.y += p.v * env.dt;
          p.rot += p.vr * env.dt;
          if (p.y > 1.05) p.y -= 1.1;
          ctx.save();
          ctx.translate(p.x * w + Math.sin(s * 1.5 + p.sw) * 12, p.y * h);
          ctx.rotate(p.rot);
          ctx.globalAlpha = 0.35 + 0.25 * Math.sin(s * 4 + p.sw);
          ctx.fillRect(-p.sz / 2, -p.sz / 4, p.sz, p.sz / 2);
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // a carta: desce girando e vira de frente ao pousar
        const k = clamp((s - 0.05) / (LAND - 0.05), 0, 1);
        const e = easeOut(k);
        const y0 = -st.ch;
        let y = y0 + (cy - y0) * e;
        if (s > LAND) y += Math.sin((s - LAND) * 3) * st.ch * 0.012;
        const phi = (1 - e) * Math.PI * 3;
        const sx = Math.cos(phi);
        const sc = 0.72 + 0.28 * e;
        const a = Math.min(1, k * 5);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, cx, y, st.ch * (0.85 + 0.25 * st.pulse), 'rgba(232, 199, 106, 0.8)', a * (0.35 + 0.45 * st.pulse));
        ctx.restore();
        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate((1 - e) * 0.45);
        ctx.scale(sc * Math.max(Math.abs(sx), 0.02), sc);
        ctx.globalAlpha = a;
        const front = sx >= 0;
        ctx.drawImage(front ? st.front : st.back, -st.cw / 2, -st.ch / 2, st.cw, st.ch);
        if (front) {
          const t = Math.max(0, s - LAND);
          const rot = s < LAND ? s * 2 : LAND * 2 + 9 * (1 - Math.exp(-t * 1.6));
          ctx.save();
          ctx.translate(0, (-8 / 280) * st.ch);
          ctx.rotate(rot);
          ctx.drawImage(st.wheel, -st.wheelD / 2, -st.wheelD / 2, st.wheelD, st.wheelD);
          ctx.restore();
        }
        // selo de cera: cai e carimba em SEAL
        if (s > SEAL - 0.16) {
          const ks = clamp((s - (SEAL - 0.16)) / 0.16, 0, 1);
          const ss = 2.3 - 1.3 * easeIn(ks) + (s > SEAL ? 0.06 * Math.exp(-(s - SEAL) * 12) : 0);
          const d = st.sealD * ss;
          ctx.globalAlpha = a * Math.min(1, ks * 1.5);
          ctx.drawImage(st.seal, -d / 2, st.ch * 0.2 - d / 2, d, d);
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        drawRings(ctx, st, env);
      },
    };
  }

  if (W.Clash && typeof W.Clash.register === 'function') W.Clash.register('tarot', theme);

  // ---------- trilha ----------
  function sound(c, H) {
    const { tone, makeLfo, noise, makeTail, boom, mf } = H;
    makeTail(c, { time: 0.31, fb: 0.52, wet: 0.36, dur: 3.2 });
    const vib = makeLfo(c, { at: 0, rate: 4.6, depth: 7, ramp: 0.8, dur: 3.1 });

    // órgão (fundamental + oitava + quinta) e coro ("aah" em serra filtrada com vibrato)
    function pad(notes, at, hold, peak) {
      for (const n of notes) {
        tone(c, { type: 'sine', freq: mf(n), at, a: 0.12, d: 0.1, s: 0.9, hold, r: 0.55, peak, wet: 1 });
        tone(c, { type: 'sine', freq: mf(n + 12), at, a: 0.12, d: 0.1, s: 0.9, hold, r: 0.5, peak: peak * 0.38, wet: 1 });
        tone(c, { type: 'triangle', freq: mf(n + 19), at, a: 0.15, d: 0.1, s: 0.8, hold, r: 0.45, peak: peak * 0.14 });
        tone(c, { type: 'sawtooth', freq: mf(n + 12), at, detune: n % 2 ? 8 : -8, a: 0.35, d: 0.2, s: 0.85, hold, r: 0.6, peak: peak * 0.32, lp: 1100, lpQ: 1.2, wet: 1, vib });
      }
    }
    pad([50, 57, 62, 65, 69], 0, 0.5, 0.032); // Ré menor
    pad([46, 53, 58, 62, 65], 0.68, 0.72, 0.032); // Si bemol
    pad([38, 50, 57, 62, 66, 69, 74], 1.58, 0.85, 0.03); // Ré maior (terça de picardia)

    // harpa: glissando em Ré menor na entrada e em Ré maior depois do selo
    const pluck = (n, at, pk) => {
      tone(c, { type: 'triangle', freq: mf(n), at, a: 0.002, d: 0.6, s: 0, peak: pk, wet: 1 });
      tone(c, { type: 'sine', freq: mf(n + 12), at, a: 0.002, d: 0.22, s: 0, peak: pk * 0.3 });
    };
    [62, 65, 69, 72, 74, 77, 81, 84, 86, 89].forEach((n, i) => pluck(n, 0.06 + i * 0.055, 0.05 + i * 0.003));
    [62, 66, 69, 74, 78, 81, 86, 90].forEach((n, i) => pluck(n, 1.72 + i * 0.05, 0.045));

    // sino de igreja: parciais inarmônicas (hum, fundamental, terça menor, quinta, nominal...)
    function bell(at, f, pk) {
      const parts = [[0.5, 0.7, 2.6], [1, 1, 2.2], [1.19, 0.5, 1.7], [1.5, 0.35, 1.3], [2, 0.55, 1.2], [2.51, 0.25, 0.9], [3.01, 0.18, 0.7], [4.16, 0.1, 0.45]];
      for (const [m, amp, dec] of parts) tone(c, { type: 'sine', freq: f * m, at, a: 0.002, d: dec, s: 0, peak: pk * amp, wet: 1 });
      noise(c, { at, type: 'bandpass', freq: f * 5, Q: 2, a: 0.001, d: 0.05, s: 0, peak: pk * 0.8 });
    }
    bell(0.7, mf(57), 0.12);
    boom(c, 0.7, 0.22);
    bell(1.6, mf(50), 0.15);
    bell(1.6, mf(62), 0.05);
    boom(c, 1.6, 0.32);
    // pedal grave do órgão no fecho
    tone(c, { type: 'sine', freq: mf(26), at: 1.6, a: 0.08, d: 0.1, s: 0.9, hold: 0.8, r: 0.5, peak: 0.08 });
  }

  if (W.Sfx && typeof W.Sfx.registerClash === 'function') W.Sfx.registerClash('tarot', sound);
})();
