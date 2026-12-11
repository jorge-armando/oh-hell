/* Egito — "manilha matou manilha" (Clash.register) e a trilha (Sfx.registerClash).
   Animação (3 s): tempestade de areia sobre o deserto ao entardecer; o disco de Rá sobe atrás
   das pirâmides e, no golpe do gongo (0,9 s), explode em raios, o disco solar alado aparece
   sobre a mesa e hieróglifos de ouro voam com a poeira dourada: IRA DE RÁ.
   Trilha: drone, alaúde (oud) subindo na escala Hijaz, rufar de tambor de moldura, gongo grave
   no impacto e uma melodia de ney (flauta de cana) em Ré Hijaz sobre o ritmo maqsum. */
(function () {
  'use strict';
  const W = window;
  (W.OH_EN = W.OH_EN || []).push({ 'IRA DE RÁ': 'WRATH OF RA' });

  const LAPIS = '#14306b', LAPIS2 = '#0c1f4a', GOLD = '#e3b94a', GOLD2 = '#b08a32', GOLD3 = '#f7dc8a';
  const SAND = '#f2e3b8', TURQ = '#2fa59a', TERRA = '#b4502e';
  const SERIF = "'Times New Roman', Times, 'Liberation Serif', serif";

  if (typeof document !== 'undefined' && document.head && !document.getElementById('oh-egito-clash-css')) {
    const el = document.createElement('style');
    el.id = 'oh-egito-clash-css';
    el.textContent =
      `.clash-title-egito .ct-main{font-family:${SERIF};font-weight:700;letter-spacing:.18em;color:${GOLD3};` +
      `-webkit-text-stroke:1px ${LAPIS};text-shadow:0 0 18px rgba(227,185,74,.8),0 0 50px ${TERRA},0 6px 0 rgba(12,31,74,.8)}` +
      `.clash-title-egito .ct-sub{font-family:${SERIF};letter-spacing:.06em}`;
    document.head.appendChild(el);
  }

  // ---------- sprites ----------
  const cache = Object.create(null);
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Hieróglifos desenhados à mão numa caixa -10..10 (sem depender de fonte).
  const GLYPHS = [
    function ankh(g) {
      g.beginPath();
      g.ellipse(0, -5.5, 3.4, 4.4, 0, 0, Math.PI * 2);
      g.moveTo(-6.5, 0);
      g.lineTo(6.5, 0);
      g.moveTo(0, -1);
      g.lineTo(0, 9.5);
      g.stroke();
    },
    function eye(g) {
      g.beginPath();
      g.moveTo(-8, -1);
      g.quadraticCurveTo(0, -9, 8, -1);
      g.quadraticCurveTo(0, 5, -8, -1);
      g.moveTo(-8, -6.5);
      g.quadraticCurveTo(0, -12, 8, -7);
      g.moveTo(-3, 3);
      g.lineTo(-5, 9);
      g.moveTo(1, 3.5);
      g.quadraticCurveTo(3, 9, 7, 8);
      g.stroke();
      g.beginPath();
      g.arc(0, -2, 2.2, 0, Math.PI * 2);
      g.fill();
    },
    function feather(g) {
      g.beginPath();
      g.moveTo(0, 9.5);
      g.lineTo(0, -9);
      g.moveTo(0, -9);
      g.quadraticCurveTo(6, -4, 3, 6);
      g.moveTo(0, -5);
      g.lineTo(3.5, -3);
      g.moveTo(0, -1);
      g.lineTo(4, 1);
      g.stroke();
    },
    function scarab(g) {
      g.beginPath();
      g.ellipse(0, 2, 4.2, 5.8, 0, 0, Math.PI * 2);
      g.moveTo(-4.2, 0);
      g.lineTo(4.2, 0);
      g.moveTo(0, 0);
      g.lineTo(0, 7.8);
      g.moveTo(-2.6, -4);
      g.arc(0, -4.5, 2.6, Math.PI, 0);
      for (const sg of [-1, 1]) {
        g.moveTo(sg * 3.8, -1);
        g.lineTo(sg * 8, -4);
        g.moveTo(sg * 4, 3);
        g.lineTo(sg * 8.5, 3);
        g.moveTo(sg * 3.6, 6);
        g.lineTo(sg * 7.5, 9);
      }
      g.stroke();
    },
    function water(g) {
      g.beginPath();
      for (const y of [-4, 1, 6]) {
        g.moveTo(-9, y);
        for (let i = 0; i < 6; i++) g.lineTo(-9 + (i + 1) * 3, y + (i % 2 ? 0 : -2.5));
      }
      g.stroke();
    },
    function djed(g) {
      g.beginPath();
      g.moveTo(-2.5, 9.5);
      g.lineTo(-2.5, -8);
      g.moveTo(2.5, 9.5);
      g.lineTo(2.5, -8);
      for (const y of [-8, -5, -2]) {
        g.moveTo(-6, y);
        g.lineTo(6, y);
      }
      g.moveTo(-5, 9.5);
      g.lineTo(5, 9.5);
      g.stroke();
    },
    function sun(g) {
      g.beginPath();
      g.arc(0, 0, 5.5, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 1.8, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(-5, 5.5);
      g.quadraticCurveTo(-9, 9, -6, 9.5);
      g.moveTo(5, 5.5);
      g.quadraticCurveTo(9, 9, 6, 9.5);
      g.stroke();
    },
    function bird(g) {
      g.beginPath();
      g.moveTo(-7, 9);
      g.lineTo(-2, 2);
      g.quadraticCurveTo(-3, -6, 3, -8);
      g.quadraticCurveTo(6, -8, 7, -5);
      g.lineTo(4, -4);
      g.quadraticCurveTo(5, 2, 1, 5);
      g.lineTo(3, 9.5);
      g.moveTo(-2, 2);
      g.lineTo(1, 5);
      g.stroke();
    },
  ];
  function glyphSprites(px) {
    const key = `gl|${px}`;
    if (cache[key]) return cache[key];
    const arr = GLYPHS.map((fn) => {
      const c = canvas(px, px);
      const g = c.getContext('2d');
      g.translate(px / 2, px / 2);
      g.scale(px / 24, px / 24);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // contorno escuro e traço de ouro por cima
      g.strokeStyle = 'rgba(40, 22, 6, 0.75)';
      g.fillStyle = 'rgba(40, 22, 6, 0.75)';
      g.lineWidth = 3.6;
      fn(g);
      g.strokeStyle = GOLD3;
      g.fillStyle = GOLD3;
      g.lineWidth = 1.7;
      fn(g);
      return c;
    });
    return (cache[key] = arr);
  }

  // Disco solar alado (largura w pixels; proporção 4:1).
  function wingedSun(w) {
    const key = `ws|${w}`;
    if (cache[key]) return cache[key];
    const h = Math.round(w / 4);
    const c = canvas(w, h);
    const g = c.getContext('2d');
    g.scale(w / 400, h / 100);
    const rows = [
      [GOLD, [196, 44, 160, 28, 100, 22, 30, 30], [34, 42, 100, 36, 160, 40, 196, 56]],
      [TURQ, [196, 56, 160, 40, 100, 36, 34, 42], [40, 54, 100, 50, 160, 54, 196, 66]],
      [LAPIS, [196, 66, 160, 54, 100, 50, 40, 54], [52, 70, 108, 64, 162, 66, 196, 76]],
    ];
    for (const side of [1, -1]) {
      g.save();
      if (side < 0) {
        g.translate(400, 0);
        g.scale(-1, 1);
      }
      for (const [col, top, bot] of rows) {
        g.beginPath();
        g.moveTo(top[0], top[1]);
        g.bezierCurveTo(top[2], top[3], top[4], top[5], top[6], top[7]);
        g.lineTo(bot[0], bot[1]);
        g.bezierCurveTo(bot[2], bot[3], bot[4], bot[5], bot[6], bot[7]);
        g.closePath();
        g.fillStyle = col;
        g.fill();
        g.strokeStyle = GOLD2;
        g.lineWidth = 1.2;
        g.stroke();
      }
      // penas
      g.strokeStyle = 'rgba(12, 31, 74, 0.55)';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let x = 46; x < 190; x += 9) {
        const t = (x - 40) / 156;
        g.moveTo(x, 34 - t * 6 + (1 - t) * 4);
        g.lineTo(x + 3, 70 - (1 - t) * 4);
      }
      g.stroke();
      g.restore();
    }
    // uraei (serpentes) e o disco
    g.strokeStyle = GOLD;
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(180, 78);
    g.quadraticCurveTo(170, 60, 180, 50);
    g.quadraticCurveTo(186, 56, 182, 62);
    g.moveTo(220, 78);
    g.quadraticCurveTo(230, 60, 220, 50);
    g.quadraticCurveTo(214, 56, 218, 62);
    g.stroke();
    const disk = g.createRadialGradient(194, 42, 2, 200, 50, 22);
    disk.addColorStop(0, '#e2704a');
    disk.addColorStop(1, TERRA);
    g.fillStyle = disk;
    g.beginPath();
    g.arc(200, 50, 20, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = GOLD3;
    g.lineWidth = 3.5;
    g.stroke();
    return (cache[key] = c);
  }

  function theme(H) {
    const { TAU, rand, clamp, easeOut, burst, drawRings, rays, vignette, glow } = H;
    const GONG = 0.9;

    function flyGlyphs(st, env, n, sp) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU);
        const v = rand(sp[0], sp[1]);
        st.hiero.push({
          x: env.cx, y: env.cy, vx: Math.cos(a) * v + 120, vy: Math.sin(a) * v * 0.75,
          rot: rand(-0.5, 0.5), vr: rand(-1.5, 1.5), life: 0, max: rand(1.1, 1.8),
          size: rand(0.7, 1.2), k: Math.floor(rand(0, GLYPHS.length)),
        });
      }
    }

    return {
      title: 'IRA DE RÁ',
      color: GOLD,
      hits: [GONG, 1.65, 2.2],
      exit: 'iris',
      init(st, env) {
        st.flare = 0;
        st.hiero = [];
        st.sand = [];
        for (let i = 0; i < 240; i++) {
          st.sand.push({ x: Math.random(), y: Math.random(), v: rand(0.25, 0.8), len: rand(8, 34), a: rand(0.15, 0.55), w: rand(0, TAU) });
        }
        const px = Math.round(clamp(env.ry * 0.28, 34, 80) / 8) * 8;
        st.glyphs = glyphSprites(px);
        st.gpx = px;
        st.wsW = Math.round(clamp(Math.min(env.rx * 1.7, env.W * 0.9), 260, 900) / 40) * 40;
        st.ws = wingedSun(st.wsW);
      },
      hit(i, st, env) {
        if (i === 0) {
          st.flare = 1;
          st.rings.push({ t0: env.s, color: GOLD, width: 22, speed: 1.15 }, { t0: env.s + 0.08, color: TURQ, width: 8, speed: 0.8 });
          burst(st, env.cx, env.cy, 110, { shape: 'dot', colors: [GOLD, GOLD3, '#d9a440', SAND], speed: [200, 900], life: [0.8, 1.6], sizeR: [2, 5], g: 60, drag: 0.97 });
          burst(st, env.cx, env.cy, 60, { shape: 'spark', colors: [GOLD3, '#ffffff'], speed: [600, 1500], life: [0.35, 0.7], sizeR: [2, 4], drag: 0.95 });
          flyGlyphs(st, env, 18, [260, 700]);
          env.flash('#ffe2a0', 0.7);
        } else if (i === 1) {
          st.flare = Math.max(st.flare, 0.5);
          st.rings.push({ t0: env.s, color: TURQ, width: 10, speed: 0.7 });
          burst(st, env.cx, env.cy, 40, { shape: 'dot', colors: [GOLD, SAND], speed: [200, 600], life: [0.6, 1.1], sizeR: [2, 4], g: 60 });
          flyGlyphs(st, env, 8, [220, 520]);
        } else {
          st.flare = Math.max(st.flare, 0.8);
          st.rings.push({ t0: env.s, color: GOLD3, width: 16, speed: 1 }, { t0: env.s + 0.06, color: TERRA, width: 8, speed: 0.75 });
          burst(st, env.cx, env.cy, 60, { shape: 'dot', colors: [GOLD, GOLD3, TERRA], speed: [250, 800], life: [0.7, 1.2], sizeR: [2, 5], g: 60 });
          flyGlyphs(st, env, 12, [260, 640]);
          env.flash('#ffd78a', 0.35);
        }
      },
      bg(ctx, env, st) {
        const { W: w, H: h, cx, cy, s } = env;
        st.flare = Math.max(0, st.flare - env.dt * 0.9);
        const hz = Math.round(Math.min(h * 0.68, cy + env.ry * 0.75));
        // céu: lápis-lazúli no alto, brasa no horizonte
        if (!st.sky || st.skyH !== hz) {
          st.skyH = hz;
          st.sky = ctx.createLinearGradient(0, 0, 0, hz);
          st.sky.addColorStop(0, '#071330');
          st.sky.addColorStop(0.45, LAPIS);
          st.sky.addColorStop(0.8, '#7a3a2a');
          st.sky.addColorStop(1, '#e09a3e');
          st.ground = ctx.createLinearGradient(0, hz, 0, h);
          st.ground.addColorStop(0, '#c8893c');
          st.ground.addColorStop(1, '#5a3414');
        }
        ctx.fillStyle = st.sky;
        ctx.fillRect(0, 0, w, hz);
        ctx.fillStyle = st.ground;
        ctx.fillRect(0, hz, w, h - hz);
        // o sol de Rá sobe atrás das pirâmides
        const R = Math.min(w, h) * 0.13;
        const ks = easeOut(clamp(s / GONG, 0, 1));
        const sx = cx, sy = hz + R * 1.1 - (hz + R * 1.1 - (cy - env.ry * 0.55)) * ks;
        glow(ctx, sx, sy, R * (5 + 2 * st.flare), '#ff9a3c', 0.55 + 0.3 * st.flare);
        if (s > GONG * 0.6) rays(ctx, { cx: sx, cy: sy, big: env.big }, 20, s * 0.25, GOLD3, '#e08a3a', (0.08 + 0.22 * st.flare) * clamp((s - GONG * 0.6) / 0.3, 0, 1));
        glow(ctx, sx, sy, R * 2.2, '#ffe2a0', 0.8);
        ctx.fillStyle = '#ffd77a';
        ctx.beginPath();
        ctx.arc(sx, sy, R, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff3cf';
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.72, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        // pirâmides (face iluminada e face na sombra)
        for (const [px, pw, ph] of [[-0.3, 0.26, 0.2], [0.25, 0.2, 0.15], [0.42, 0.11, 0.08]]) {
          const bx = cx + px * w, half = pw * w * 0.5, top = hz - ph * h;
          ctx.fillStyle = '#b06a2c';
          ctx.beginPath();
          ctx.moveTo(bx, top);
          ctx.lineTo(bx - half, hz);
          ctx.lineTo(bx, hz);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#5e3416';
          ctx.beginPath();
          ctx.moveTo(bx, top);
          ctx.lineTo(bx + half, hz);
          ctx.lineTo(bx, hz);
          ctx.closePath();
          ctx.fill();
        }
        // duna em primeiro plano
        ctx.fillStyle = '#8a5524';
        ctx.beginPath();
        ctx.moveTo(0, hz + h * 0.06);
        ctx.quadraticCurveTo(w * 0.3, hz - h * 0.02, w * 0.6, hz + h * 0.05);
        ctx.quadraticCurveTo(w * 0.85, hz + h * 0.1, w, hz + h * 0.03);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
        // tempestade de areia: riscos levados pelo vento + névoa
        const gust = 0.6 + 0.4 * Math.sin(s * 2.3) + 0.6 * st.flare;
        ctx.fillStyle = '#f0c987';
        for (const p of st.sand) {
          p.x += p.v * env.dt * (0.8 + gust);
          if (p.x > 1.05) {
            p.x -= 1.1;
            p.y = Math.random();
          }
          ctx.globalAlpha = p.a;
          ctx.fillRect(p.x * w, p.y * h + Math.sin(s * 3 + p.w) * 6, p.len * (0.6 + gust * 0.5), 1.6);
        }
        ctx.globalAlpha = 0.12 + 0.08 * Math.sin(s * 1.7) + 0.1 * st.flare;
        ctx.fillStyle = '#d9a35a';
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
        vignette(ctx, env, '#1a0c02', 0.75);
      },
      fg(ctx, env, st) {
        const { cx, cy, s, W: w, H: h } = env;
        // poeira dourada no vento (leve, por cima da mesa)
        ctx.fillStyle = GOLD3;
        for (let i = 0; i < 60; i++) {
          const p = st.sand[i];
          ctx.globalAlpha = p.a * 0.5;
          ctx.fillRect(((p.x * 1.7 + 0.3) % 1) * w, ((p.y + i * 0.013) % 1) * h, 2, 2);
        }
        ctx.globalAlpha = 1;
        // disco solar alado sobre a mesa depois do gongo
        if (s > GONG) {
          const k = easeOut((s - GONG) / 0.45);
          const sc = 0.55 + 0.45 * k;
          const ww = st.wsW * sc, hh = ww / 4;
          const y = cy - env.ry * 0.95;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, cx, y, ww * 0.35, 'rgba(255, 200, 110, 0.85)', k * (0.4 + 0.4 * st.flare));
          ctx.restore();
          ctx.globalAlpha = Math.min(1, k * 1.4) * (s > 2.2 ? 1 - 0.3 * clamp((s - 2.2) / 0.4, 0, 1) : 1);
          ctx.drawImage(st.ws, cx - ww / 2, y - hh / 2, ww, hh);
          ctx.globalAlpha = 1;
        }
        // hieróglifos voando
        const keep = [];
        const px = st.gpx;
        for (const g of st.hiero) {
          g.life += env.dt;
          if (g.life >= g.max) continue;
          g.vx *= 0.985;
          g.vy *= 0.985;
          g.x += g.vx * env.dt;
          g.y += g.vy * env.dt;
          g.rot += g.vr * env.dt;
          const k = 1 - g.life / g.max;
          const d = px * g.size * (1 + 0.3 * (1 - k));
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.rot);
          ctx.globalAlpha = Math.min(1, k * 1.8);
          ctx.drawImage(st.glyphs[g.k], -d / 2, -d / 2, d, d);
          ctx.restore();
          keep.push(g);
        }
        st.hiero = keep;
        ctx.globalAlpha = 1;
        drawRings(ctx, st, env);
      },
    };
  }

  if (W.Clash && typeof W.Clash.register === 'function') W.Clash.register('egito', theme);

  // ---------- trilha: Ré Hijaz (Ré, Mi♭, Fá♯, Sol, Lá, Si♭, Dó) ----------
  function sound(c, H) {
    const { tone, makeLfo, noise, makeTail, boom, mf } = H;
    makeTail(c, { time: 0.22, fb: 0.42, wet: 0.3, dur: 3.1 });

    // vento da tempestade
    noise(c, { type: 'bandpass', freq: 420, sweep: 1500, sweepTime: 0.9, Q: 1.4, a: 0.45, d: 0.2, s: 0.7, hold: 1.5, r: 0.8, peak: 0.07 });
    noise(c, { at: 0.9, type: 'highpass', freq: 2500, a: 0.05, d: 0.6, s: 0.3, hold: 0.8, r: 0.6, peak: 0.04 });
    // drone (Ré e Lá graves)
    tone(c, { type: 'sawtooth', freq: mf(38), a: 0.35, d: 0.2, s: 0.85, hold: 2.1, r: 0.5, peak: 0.05, lp: 480, lpQ: 2 });
    tone(c, { type: 'sawtooth', freq: mf(45), detune: 6, a: 0.45, d: 0.2, s: 0.8, hold: 2, r: 0.5, peak: 0.03, lp: 600 });

    // tambor de moldura: dum (grave), tek (borda) e platinelas
    const dum = (at, pk) => {
      tone(c, { type: 'sine', freq: 118, glide: { to: 58, time: 0.13 }, at, a: 0.002, d: 0.34, s: 0, peak: pk });
      noise(c, { at, type: 'lowpass', freq: 600, a: 0.001, d: 0.05, s: 0, peak: pk * 0.35 });
    };
    const tek = (at, pk) => {
      noise(c, { at, type: 'bandpass', freq: 3200, Q: 1.6, a: 0.001, d: 0.05, s: 0, peak: pk });
      tone(c, { type: 'triangle', freq: 430, at, a: 0.001, d: 0.03, s: 0, peak: pk * 0.3 });
      noise(c, { at: at + 0.005, type: 'highpass', freq: 7000, a: 0.001, d: 0.11, s: 0, peak: pk * 0.35 });
    };
    // rufar crescendo até o gongo
    for (let i = 0; i < 13; i++) tek(0.04 + i * 0.064, 0.035 + i * 0.011);

    // oud subindo a escala (palhetada dupla, como trêmolo)
    const oud = (n, at, pk) => {
      tone(c, { type: 'sawtooth', freq: mf(n), at, a: 0.002, d: 0.32, s: 0, peak: pk, lp: 1700, lpQ: 2 });
      tone(c, { type: 'triangle', freq: mf(n + 12), at, a: 0.002, d: 0.14, s: 0, peak: pk * 0.35 });
    };
    [50, 51, 54, 55, 57, 58, 60, 62].forEach((n, i) => {
      oud(n, 0.08 + i * 0.095, 0.06);
      oud(n, 0.08 + i * 0.095 + 0.047, 0.035);
    });

    // gongo: parciais inarmônicas com leve queda de afinação + lavagem de ruído
    function gong(at, f, pk, len) {
      const parts = [[1, 1, 1], [1.52, 0.6, 0.8], [2.03, 0.5, 0.65], [2.71, 0.35, 0.5], [3.32, 0.25, 0.4], [4.18, 0.15, 0.3]];
      for (const [m, amp, dl] of parts) {
        tone(c, { type: 'sine', freq: f * m, glide: { to: f * m * 0.985, time: len }, at, a: 0.004, d: len * dl, s: 0, peak: pk * amp, wet: 1 });
      }
      noise(c, { at, type: 'lowpass', freq: 1400, sweep: 220, sweepTime: len * 0.6, a: 0.004, d: len * 0.55, s: 0, peak: pk * 0.8, wet: 1 });
    }
    gong(0.9, 70, 0.16, 2.2);
    boom(c, 0.9, 0.38);

    // maqsum (D T . T D . T .) depois do gongo
    const pat = ['D', 'T', '', 'T', 'D', '', 'T', ''];
    const step = 0.125;
    for (let i = 0; i < 14; i++) {
      const at = 0.9 + step + i * step;
      const k = pat[i % 8];
      if (k === 'D') dum(at, 0.3);
      else if (k === 'T') tek(at, 0.1);
    }

    // ney: seno soprado com vibrato, ataque deslizando para a nota e sopro filtrado
    function ney(n, at, len) {
      const vib = makeLfo(c, { at, rate: 5.4, depth: 14, ramp: Math.max(0.08, len * 0.5), dur: len + 0.35 });
      const f = mf(n);
      tone(c, { type: 'sine', freq: f * 0.97, glide: { to: f, time: 0.06 }, at, a: 0.04, d: 0.1, s: 0.8, hold: len, r: 0.12, peak: 0.075, wet: 1, vib });
      tone(c, { type: 'triangle', freq: f * 2, at, a: 0.05, d: 0.1, s: 0.6, hold: len, r: 0.1, peak: 0.012, vib });
      noise(c, { at, type: 'bandpass', freq: f * 2, Q: 6, a: 0.03, d: 0.1, s: 0.5, hold: len, r: 0.1, peak: 0.03 });
    }
    const mel = [[74, 0.98, 0.26], [72, 1.3, 0.09], [70, 1.43, 0.09], [69, 1.56, 0.3], [70, 1.92, 0.07], [69, 2.03, 0.07], [67, 2.14, 0.07], [66, 2.25, 0.13], [63, 2.42, 0.09], [62, 2.55, 0.38]];
    for (const [n, at, len] of mel) ney(n, at, len);

    // acento final
    dum(2.2, 0.4);
    gong(2.2, 105, 0.06, 0.9);
  }

  if (W.Sfx && typeof W.Sfx.registerClash === 'function') W.Sfx.registerClash('egito', sound);
})();
