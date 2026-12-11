/* Oh Hell — animação de "manilha matou manilha".
   Quando a manilha de alguém passa por cima da manilha de outro jogador, toca por 3 s uma
   animação do baralho de quem venceu: um canvas atrás da mesa (fundo), outro por cima dela
   (frente), um título e efeitos CSS na própria mesa (classes clash-on / clash-<skin> em
   #screen-game). A trilha de cada baralho fica em sfx.js (clash_<skin>); os "hits" de cada
   tema abaixo batem com os tempos fortes dessa trilha.

   API (window.Clash):
     Clash.play({ skin, winnerName, victimNames: [], mine })
     Clash.DURATION   — duração em ms
     Clash.themes     — ids com tema próprio (os outros caem no clássico) */
(function (root) {
  'use strict';

  const DURATION = 3000;
  const t = (s, v) => (root.I18N ? root.I18N.t(s, v) : s);
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const easeIn = (x) => Math.pow(clamp(x, 0, 1), 3);

  // Qualidade desta animação (de public/fx.js): multiplica as explosões de partículas, liga ou não
  // o halo dos anéis e define a resolução dos canvas. Lida no começo de cada animação.
  let Q = 1;
  const fxq = () => (root.FX ? root.FX.q : 1);

  // ---------- partículas ----------
  // p: { x, y, vx, vy, life, max, size, color, shape: dot|spark|glyph|rect|star|hex, g, drag, rot, vr, ch }
  function spawn(st, p) {
    if (st.parts.length > 160 + 420 * Q) return; // teto de partículas vivas
    st.parts.push(Object.assign({ life: 0, max: 1, size: 4, g: 0, drag: 0.985, rot: rand(0, TAU), vr: rand(-6, 6), shape: 'dot' }, p));
  }
  function burst(st, x, y, n, o) {
    n = Math.max(1, Math.round(n * (0.35 + 0.65 * Q)));
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const sp = rand(o.speed[0], o.speed[1]);
      // life: 0 por cima de o.life (o intervalo [mín, máx] vira o max): senão a idade da partícula
      // seria o próprio intervalo e ela nunca expiraria
      spawn(st, Object.assign({}, o, {
        x, y, life: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        max: rand(o.life[0], o.life[1]),
        size: rand(o.sizeR[0], o.sizeR[1]),
        color: Array.isArray(o.colors) ? pick(o.colors) : o.colors,
        ch: o.glyphs ? pick(o.glyphs) : undefined,
      }));
    }
  }
  const glyphCache = Object.create(null);
  function glyphSprite(ch, color, size) {
    const b = Math.max(8, Math.round(size / 6) * 6); // tamanhos em degraus: poucas imagens
    const key = `${ch}|${color}|${b}`;
    let c = glyphCache[key];
    if (!c) {
      const d = Math.ceil(b * 1.4);
      c = glyphCache[key] = document.createElement('canvas');
      c.width = c.height = d;
      const g = c.getContext('2d');
      g.font = `900 ${b}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = color;
      g.fillText(ch, d / 2, d / 2);
    }
    return c;
  }
  function starPath(ctx, r, points, inner) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 ? r * inner : r;
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawParts(ctx, st, dt) {
    const keep = [];
    for (const p of st.parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === 'spark') {
        // faísca soma luz (fica mais viva onde se cruza) e deixa rastro afinando
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineWidth = p.size * k;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 'glyph') {
          const spr = glyphSprite(p.ch, p.color, p.size);
          const d = p.size * 1.4;
          ctx.drawImage(spr, -d / 2, -d / 2, d, d);
        } else if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === 'star') {
          starPath(ctx, p.size, 5, 0.45);
          ctx.fill();
        } else if (p.shape === 'hex') {
          starPath(ctx, p.size, 3, 1);
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.4 + 0.6 * k), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      keep.push(p);
    }
    st.parts = keep;
    ctx.globalAlpha = 1;
  }
  // anel de choque: { t0, color, width, speed }. Três passadas: halo largo, corpo e fio claro
  // (em qualidade baixa, sem o halo largo, que é o traço mais caro).
  const RING_HI = [[3.2, 0.18, 'ring'], [1, 0.9, 'ring'], [0.3, 0.8, '#ffffff']];
  const RING_LO = [[1, 0.9, 'ring'], [0.3, 0.8, '#ffffff']];
  function drawRings(ctx, st, env) {
    for (const r of st.rings) {
      const age = env.s - r.t0;
      if (age < 0 || age > 0.9) continue;
      const k = age / 0.9;
      const rx = easeOut(k) * env.big * (r.speed || 1);
      const w = (r.width || 14) * (1 - k) + 1;
      for (const [mul, alpha, color] of Q >= 0.7 ? RING_HI : RING_LO) {
        if (color === null) continue;
        ctx.globalAlpha = (1 - k) * alpha;
        ctx.strokeStyle = color === 'ring' ? r.color : color;
        ctx.lineWidth = w * mul;
        ctx.beginPath();
        ctx.ellipse(env.cx, env.cy, rx, rx * 0.72, 0, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  function rays(ctx, env, n, ang, colorA, colorB, alpha) {
    const L = env.big * 2;
    ctx.save();
    ctx.translate(env.cx, env.cy);
    ctx.rotate(ang);
    ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 0.5) / n) * TAU;
      ctx.fillStyle = i % 2 ? colorA : colorB;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0) * L, Math.sin(a0) * L);
      ctx.lineTo(Math.cos(a1) * L, Math.sin(a1) * L);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  function vignette(ctx, env, color, alpha) {
    const key = `${color}|${Math.round(env.cx)}|${Math.round(env.cy)}`;
    const cache = ctx.__vig || (ctx.__vig = {});
    let g = cache[key];
    if (!g) {
      g = cache[key] = ctx.createRadialGradient(env.cx, env.cy, env.big * 0.2, env.cx, env.cy, env.big * 1.1);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, color);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, env.W, env.H);
    ctx.globalAlpha = 1;
  }
  const glowCache = Object.create(null);
  function glowSprite(color) {
    let c = glowCache[color];
    if (!c) {
      c = glowCache[color] = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
    return c;
  }
  function glow(ctx, x, y, r, color, alpha) {
    if (r <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  // linhas de TV: um padrão pronto e um só preenchimento (antes: um retângulo por linha)
  function scanlines(ctx, env, alpha, offset) {
    const cache = ctx.__scan || (ctx.__scan = {});
    let pat = cache[alpha];
    if (!pat) {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      const g = c.getContext('2d');
      g.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      g.fillRect(0, 0, 4, 1.5);
      pat = cache[alpha] = ctx.createPattern(c, 'repeat');
    }
    ctx.save();
    ctx.translate(0, offset || 0);
    ctx.fillStyle = pat;
    ctx.fillRect(0, -4, env.W, env.H + 8);
    ctx.restore();
  }
  function bolt(ctx, x0, y0, x1, y1, jag, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const n = 10;
    for (let i = 1; i < n; i++) {
      const k = i / n;
      ctx.lineTo(x0 + (x1 - x0) * k + rand(-jag, jag), y0 + (y1 - y0) * k + rand(-jag * 0.3, jag * 0.3));
    }
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // ---------- temas ----------
  // Cada tema: title, sub (cor), hits (s), color (cor da mesa), init(st, env), hit(i, st, env), bg(ctx, env, st), fg(ctx, env, st)
  const THEMES = {
    classic: {
      title: '♛ GOLPE REAL',
      color: '#f3b63b',
      hits: [0.62, 1.56],
      hit(i, st, env) {
        st.rings.push({ t0: env.s, color: '#ffd75a', width: 18 }, { t0: env.s + 0.08, color: '#ffffff', width: 6, speed: 0.8 });
        burst(st, env.cx, env.cy, 46, { shape: 'glyph', glyphs: ['♣', '♥', '♠', '♦'], colors: ['#ffd75a', '#ffffff', '#f3b63b', '#ff5c6c'], speed: [300, 900], life: [1, 1.8], sizeR: [18, 40], g: 500 });
        burst(st, env.cx, env.cy, 70, { shape: 'spark', colors: ['#ffd75a', '#fff3c4'], speed: [500, 1400], life: [0.4, 0.9], sizeR: [2, 4], drag: 0.95 });
        env.flash('#fff3c4', i ? 0.85 : 0.6);
      },
      bg(ctx, env) {
        ctx.fillStyle = '#0d0803';
        ctx.fillRect(0, 0, env.W, env.H);
        glow(ctx, env.cx, env.cy, env.big, '#7a5410', 0.9);
        rays(ctx, env, 24, env.s * 0.5, '#f3b63b', '#5a3a08', 0.18 + 0.12 * Math.sin(env.s * 9));
        vignette(ctx, env, '#000', 0.8);
      },
      fg(ctx, env, st) {
        drawRings(ctx, st, env);
        if (env.s > 1.56) {
          const k = easeOut((env.s - 1.56) / 0.35);
          ctx.save();
          ctx.translate(env.cx, env.cy - env.ry * 0.05);
          ctx.scale(0.4 + k * 0.8 + 0.6 * (1 - k), 0.4 + k * 0.8 + 0.6 * (1 - k));
          ctx.globalAlpha = Math.min(1, k * 1.5) * 0.9;
          ctx.font = `900 ${env.ry * 0.9}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          glow(ctx, 0, 0, env.ry * 0.7, 'rgba(243, 182, 59, 0.75)', Math.min(1, k * 1.5) * 0.9);
          ctx.fillStyle = '#ffd75a';
          ctx.fillText('♛', 0, 0);
          ctx.restore();
        }
      },
    },

    neon: {
      title: 'OVERDRIVE',
      color: '#ff3d81',
      hits: [0.5, 1.44, 1.9, 2.38],
      hit(i, st, env) {
        st.rings.push({ t0: env.s, color: i % 2 ? '#5ee7ff' : '#ff3d81', width: 10 });
        burst(st, env.cx, env.cy, 40, { shape: 'hex', colors: ['#5ee7ff', '#ff3d81', '#8b5cf6', '#ffb020'], speed: [300, 1000], life: [0.6, 1.2], sizeR: [6, 16] });
        st.glitch = 0.18;
        if (i === 0) env.flash('#ff3d81', 0.55);
      },
      bg(ctx, env, st) {
        const { W, H } = env;
        const hz = H * 0.56;
        const sky = st.sky || (st.sky = ctx.createLinearGradient(0, 0, 0, hz));
        if (!st.skyStops) {
          sky.addColorStop(0, '#05010f');
          sky.addColorStop(1, '#3a0750');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, hz);
        ctx.fillStyle = '#07010e';
        ctx.fillRect(0, hz, W, H - hz);
        // sol listrado
        const R = Math.min(W, H) * 0.3;
        const sun = st.sun || (st.sun = ctx.createLinearGradient(0, hz - R, 0, hz));
        if (!st.skyStops) {
          sun.addColorStop(0, '#ffb020');
          sun.addColorStop(1, '#ff3d81');
          st.skyStops = true;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(W / 2, hz, R, Math.PI, TAU);
        ctx.clip();
        ctx.fillStyle = sun;
        ctx.fillRect(W / 2 - R, hz - R, R * 2, R);
        ctx.fillStyle = '#2a0540';
        for (let i = 0; i < 7; i++) {
          const y = hz - R * 0.45 + i * R * 0.08 + ((env.s * 60) % (R * 0.08));
          ctx.fillRect(W / 2 - R, y, R * 2, 2 + i * 1.6);
        }
        ctx.restore();
        // grade em perspectiva
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ff3d81';
        ctx.lineWidth = 2;
        for (let i = -16; i <= 16; i++) {
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(W / 2 + i * 6, hz);
          ctx.lineTo(W / 2 + i * W * 0.14, H);
          ctx.stroke();
        }
        const off = (env.s * 1.6) % 1;
        for (let j = 0; j < 14; j++) {
          const z = (j + 1 - off) / 14;
          const y = hz + (H - hz) * Math.pow(z, 2.2);
          ctx.globalAlpha = 0.25 + z * 0.6;
          ctx.strokeStyle = j % 2 ? '#5ee7ff' : '#ff3d81';
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        ctx.restore();
      },
      fg(ctx, env, st) {
        const { cx, cy, s } = env;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const L = env.big * 1.5;
        for (let i = 0; i < 6; i++) {
          const a = s * (i % 2 ? 1.6 : -1.3) + (i * TAU) / 6;
          ctx.globalAlpha = 0.25 + 0.25 * Math.sin(s * 14 + i);
          ctx.strokeStyle = i % 2 ? '#5ee7ff' : '#ff3d81';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
          ctx.stroke();
        }
        ctx.restore();
        drawRings(ctx, st, env);
        if (st.glitch > 0) {
          st.glitch -= env.dt;
          for (let i = 0; i < 9; i++) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = pick(['#5ee7ff', '#ff3d81', '#ffffff', '#8b5cf6']);
            ctx.fillRect(rand(0, env.W), rand(0, env.H), rand(60, env.W * 0.5), rand(2, 14));
          }
          ctx.globalAlpha = 1;
        }
      },
    },

    terminal: {
      title: 'PRESENT DAY · PRESENT TIME',
      color: '#19ff6a',
      hits: [0.7, 0.74, 1.6],
      hit(i, st, env) {
        st.static = i === 2 ? 0.2 : 0.12;
        if (i === 0) {
          st.rings.push({ t0: env.s, color: '#19ff6a', width: 6 }, { t0: env.s + 0.15, color: '#b4ffcc', width: 3, speed: 0.7 });
          env.flash('#d9ffe6', 0.6);
        }
        burst(st, env.cx, env.cy, 30, { shape: 'glyph', glyphs: ['0', '1', 'ｱ', 'ﾚ', 'ｲ', 'ﾝ', '7'], colors: ['#19ff6a', '#b4ffcc'], speed: [200, 700], life: [0.8, 1.6], sizeR: [12, 22], vr: 0 });
      },
      init(st, env) {
        const fs = 16;
        st.fs = fs;
        st.cols = [];
        for (let x = 0; x < env.W; x += fs) st.cols.push({ x, y: rand(-env.H, 0), v: rand(300, 900) });
        st.wires = [];
        for (let i = 0; i < 7; i++) {
          const side = i % 4;
          const [x, y] = side === 0 ? [rand(0, env.W), 0] : side === 1 ? [env.W, rand(0, env.H)] : side === 2 ? [rand(0, env.W), env.H] : [0, rand(0, env.H)];
          st.wires.push({ x, y, bx: rand(0, env.W), by: rand(0, env.H), ph: rand(0, 1) });
        }
      },
      bg(ctx, env, st) {
        // fundo opaco: com o fogo das apostas aceso atrás, um preto translúcido deixava as chamas aparecerem
        ctx.fillStyle = '#010402';
        ctx.fillRect(0, 0, env.W, env.H);
        ctx.font = `${st.fs}px monospace`;
        ctx.textBaseline = 'top';
        const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF';
        for (const c of st.cols) {
          c.y += c.v * env.dt;
          if (c.y > env.H + 40) c.y = rand(-200, 0);
          ctx.fillStyle = '#d9ffe6';
          ctx.fillText(chars[(Math.random() * chars.length) | 0], c.x, c.y);
          ctx.fillStyle = '#19ff6a';
          ctx.globalAlpha = 0.7;
          ctx.fillText(chars[(Math.random() * chars.length) | 0], c.x, c.y - st.fs);
          ctx.globalAlpha = 1;
        }
      },
      fg(ctx, env, st) {
        const { cx, cy, s } = env;
        // fios da Wired ligando a mesa às bordas, com pulsos de dados
        ctx.lineWidth = 2;
        for (const w of st.wires) {
          ctx.strokeStyle = 'rgba(25, 255, 106, 0.35)';
          ctx.beginPath();
          ctx.moveTo(w.x, w.y);
          ctx.quadraticCurveTo(w.bx, w.by, cx, cy);
          ctx.stroke();
          const k = (s * 0.9 + w.ph) % 1;
          const q = 1 - k;
          const px = q * q * w.x + 2 * q * k * w.bx + k * k * cx;
          const py = q * q * w.y + 2 * q * k * w.by + k * k * cy;
          glow(ctx, px, py, 18, '#b4ffcc', 0.9);
        }
        drawRings(ctx, st, env);
        // olho abrindo no centro
        if (s > 0.7) {
          const open = easeOut((s - 0.7) / 0.35) * (s > 2.6 ? 1 - (s - 2.6) / 0.4 : 1);
          const w = env.rx * 0.55;
          const h = env.ry * 0.32 * Math.max(open, 0.02);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.beginPath();
          ctx.moveTo(-w, 0);
          ctx.quadraticCurveTo(0, -h * 2, w, 0);
          ctx.quadraticCurveTo(0, h * 2, -w, 0);
          ctx.closePath();
          ctx.fillStyle = 'rgba(220, 255, 230, 0.92)';
          ctx.fill();
          ctx.clip();
          const lx = Math.sin(s * 3) * w * 0.25;
          ctx.fillStyle = '#7a1a3a';
          ctx.beginPath();
          ctx.arc(lx, 0, env.ry * 0.2, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(lx, 0, env.ry * 0.09, 0, TAU);
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = '#19ff6a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx - w, cy);
          ctx.quadraticCurveTo(cx, cy - h * 2, cx + w, cy);
          ctx.quadraticCurveTo(cx, cy + h * 2, cx - w, cy);
          ctx.stroke();
        }
        // estática + linhas de varredura
        if (st.static > 0) {
          st.static -= env.dt;
          for (let i = 0; i < 14; i++) {
            ctx.fillStyle = Math.random() < 0.5 ? 'rgba(25,255,106,0.5)' : 'rgba(255,255,255,0.5)';
            ctx.fillRect(0, rand(0, env.H), env.W, rand(1, 18));
          }
        }
        scanlines(ctx, env, 0.18, (s * 40) % 4);
      },
    },

  };

  // engrenagem desenhada no canvas (n dentes, raios R/r); vai para os baralhos via HELPERS
  function gearPath(ctx, R, r, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a0 = (i * Math.PI) / n + 0.05;
      const a1 = ((i + 1) * Math.PI) / n - 0.05;
      const k = i % 2 ? r : R;
      ctx.lineTo(Math.cos(a0) * k, Math.sin(a0) * k);
      ctx.lineTo(Math.cos(a1) * k, Math.sin(a1) * k);
    }
    ctx.closePath();
  }

  // Pôquer: redemoinho psicodélico, placar FICHAS × MULT contando e cartas em leque
  THEMES.poquer = {
    title: '×MULT!',
    color: '#e2474f',
    hits: [0.55, 1.25, 1.9],
    hit(i, st, env) {
      if (i === 0) {
        st.scoreT = env.s;
        burst(st, env.cx, env.cy, 40, { shape: 'glyph', glyphs: ['♠', '♥', '♣', '♦'], colors: ['#2f7de1', '#e2474f', '#f0c040', '#f6f1e4'], speed: [300, 900], life: [0.9, 1.5], sizeR: [16, 30], g: 400 });
        env.flash('#2fa8a0', 0.4);
      } else if (i === 1) {
        st.multT = env.s;
        st.rings.push({ t0: env.s, color: '#e2474f', width: 14 });
        env.flash('#e2474f', 0.45);
      } else {
        // o total pega fogo
        st.totalT = env.s;
        st.rings.push({ t0: env.s, color: '#f0c040', width: 20, speed: 1.2 });
        burst(st, env.cx, env.cy - env.ry * 0.05, 90, { shape: 'spark', colors: ['#f0c040', '#ff6a1a', '#ffffff'], speed: [500, 1500], life: [0.4, 0.9], sizeR: [2, 4], drag: 0.95 });
        env.flash('#fff2b0', 0.75);
      }
    },
    bg(ctx, env, st) {
      const { W, H, s, cx, cy } = env;
      ctx.fillStyle = '#7a1f2b';
      ctx.fillRect(0, 0, W, H);
      // redemoinho: faixas em espiral, desenhadas uma vez numa imagem (meia resolução) e só giradas
      if (!st.swirl) {
        const R = Math.ceil(Math.hypot(W, H) * 0.6);
        const sc = 0.5;
        const c = document.createElement('canvas');
        c.width = c.height = Math.ceil(R * 2 * sc);
        const g = c.getContext('2d');
        g.scale(sc, sc);
        g.translate(R, R);
        g.lineCap = 'round';
        const bands = 8;
        for (let b = 0; b < bands; b++) {
          g.beginPath();
          for (let i = 0; i <= 60; i++) {
            const k = i / 60;
            const a = (b / bands) * TAU + k * 1.7 * TAU + Math.sin(k * 6) * 0.15;
            const r = 10 + k * env.big * 1.3;
            if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          g.strokeStyle = b % 2 ? 'rgba(47, 168, 160, 0.8)' : 'rgba(226, 71, 79, 0.85)';
          g.lineWidth = env.big * 0.16;
          g.stroke();
        }
        st.swirl = { c, R };
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s * 0.9);
      ctx.drawImage(st.swirl.c, -st.swirl.R, -st.swirl.R, st.swirl.R * 2, st.swirl.R * 2);
      ctx.restore();
      vignette(ctx, env, '#120c18', 0.85);
      // linhas de TV
      scanlines(ctx, env, 0.16, 0);
    },
    fg(ctx, env, st) {
      const { s, cx, cy, rx, ry } = env;
      drawRings(ctx, st, env);
      // cartas em leque atrás do placar
      if (s > 0.15) {
        const k = easeOut((s - 0.15) / 0.4);
        for (let i = 0; i < 5; i++) {
          const a = (i - 2) * 0.22 * k;
          ctx.save();
          ctx.translate(cx, cy + ry * 0.5);
          ctx.rotate(a);
          ctx.translate(0, -ry * 0.55 * k);
          const w = rx * 0.17;
          const h = w * 1.4;
          ctx.fillStyle = '#f6f1e4';
          ctx.strokeStyle = '#1c1d2b';
          ctx.lineWidth = 3;
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          ctx.fillStyle = ['#2f7de1', '#e2474f', '#f0c040', '#3a3550', '#e2474f'][i];
          ctx.font = `900 ${w * 0.6}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(['♣', '♥', '♦', '♠', '♥'][i], 0, 0);
          ctx.restore();
        }
      }
      // placar: FICHAS (azul) × MULT (vermelho) = total
      const box = (x, y, w, h, fill, label, value, pop) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pop, pop);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(-w / 2 + 5, -h / 2 + 6, w, h);
        ctx.fillStyle = fill;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = '#f6f1e4';
        ctx.lineWidth = 3;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = '#f6f1e4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${h * 0.22}px 'Courier New', monospace`;
        ctx.fillText(label, 0, -h * 0.26);
        ctx.font = `900 ${h * 0.46}px 'Courier New', monospace`;
        ctx.fillText(value, 0, h * 0.14);
        ctx.restore();
      };
      const bw = rx * 0.42;
      const bh = ry * 0.36;
      const by = cy - ry * 0.02;
      if (st.scoreT != null) {
        const k = clamp((s - st.scoreT) / 0.6, 0, 1);
        const pop = 1 + 0.25 * Math.max(0, 1 - (s - st.scoreT) / 0.15);
        box(cx - bw * 0.62, by, bw, bh, '#2f7de1', t('FICHAS'), String(Math.round(10 + k * 140)), pop);
      }
      if (st.multT != null) {
        const k = clamp((s - st.multT) / 0.45, 0, 1);
        const pop = 1 + 0.25 * Math.max(0, 1 - (s - st.multT) / 0.15);
        box(cx + bw * 0.62, by, bw, bh, '#e2474f', 'MULT', String(Math.round(1 + k * 12)), pop);
        ctx.save();
        ctx.fillStyle = '#f0c040';
        ctx.font = `900 ${bh * 0.55}px 'Courier New', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×', cx, by);
        ctx.restore();
      }
      if (st.totalT != null) {
        // total em chamas
        const age = s - st.totalT;
        const k = easeOut(age / 0.25);
        const ty = by + bh * 0.95;
        ctx.save();
        ctx.translate(cx, ty);
        ctx.scale(0.5 + 0.5 * k + 0.2 * Math.max(0, 1 - age / 0.2), 0.5 + 0.5 * k + 0.2 * Math.max(0, 1 - age / 0.2));
        ctx.font = `900 ${bh * 0.7}px 'Courier New', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        glow(ctx, 0, 0, bh * 0.9, 'rgba(255, 106, 26, 0.8)', 0.9);
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#1c1d2b';
        ctx.strokeText('1950', 0, 0);
        ctx.fillStyle = '#fff2b0';
        ctx.fillText('1950', 0, 0);
        ctx.restore();
        // labaredas subindo do número
        if (Math.random() < 0.9) {
          spawn(st, { x: cx + rand(-bw * 0.6, bw * 0.6), y: ty - bh * 0.2, vx: rand(-20, 20), vy: rand(-260, -140), max: rand(0.3, 0.6), size: rand(4, 9), color: pick(['#ff6a1a', '#f0c040', '#ffb030']), drag: 0.97 });
        }
      }
    },
  };

  // ---------- entrada e saída ----------
  // Entrada: o fundo se abre em círculo a partir da mesa. Saída (últimos EXIT s), por baralho:
  //   iris    — o fundo abre um buraco na mesa que cresce até sumir (Clássico)
  //   crt     — desliga como TV de tubo: achata numa linha e depois num ponto (Neon, Terminal)
  //   implode — a imagem gira e implode na mesa
  //   tear    — a tela rasga na diagonal e as bordas brilham
  //   pixel   — a imagem se desfaz em blocos de pixel, das bordas para o centro (Pôquer)
  // (implode e tear são usadas pelos baralhos de public/decks/)
  const INTRO = 0.35;
  const EXIT = 0.6;
  const EXIT_STYLE = { classic: 'iris', neon: 'crt', terminal: 'crt', poquer: 'pixel' };

  // Recorta o canvas com um círculo suave em (x, y): mode 'in' mantém só o de dentro, 'out' apaga o de dentro.
  function mask(ctx, env, x, y, r, soft, mode) {
    const g = ctx.createRadialGradient(x, y, Math.max(0, r - soft), x, y, Math.max(1, r));
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = mode === 'in' ? 'destination-in' : 'destination-out';
    ctx.fillStyle = g;
    if (mode === 'in') ctx.fillRect(0, 0, env.W, env.H);
    else ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  // Apaga uma faixa ao longo da reta que passa por (x, y) com ângulo a, de meia-largura w.
  function band(ctx, env, x, y, a, w) {
    const L = env.big * 3;
    const ux = Math.cos(a), uy = Math.sin(a);
    const nx = -uy, ny = ux;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(x - ux * L + nx * w, y - uy * L + ny * w);
    ctx.lineTo(x + ux * L + nx * w, y + uy * L + ny * w);
    ctx.lineTo(x + ux * L - nx * w, y + uy * L - ny * w);
    ctx.lineTo(x - ux * L - nx * w, y - uy * L - ny * w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function exitStart(style, theme, st, env) {
    if (style === 'iris') {
      burst(st, env.cx, env.cy, 70, { shape: 'spark', colors: [theme.color, '#ffffff'], speed: [700, 1600], life: [0.35, 0.6], sizeR: [2, 4], drag: 0.96 });
    } else if (style === 'tear') {
      // diagonal da garra (mesma inclinação dos rasgos)
      st.tearA = Math.atan2(env.ry * 1.85, env.rx * 1.6);
    } else if (style === 'pixel') {
      // blocos de pixel: cada um some num instante, das bordas para o centro (o placar sai por último)
      const size = Math.max(18, Math.round(Math.min(env.W, env.H) / 22));
      const maxD = Math.hypot(env.W, env.H) / 2;
      const mask = document.createElement('canvas');
      mask.width = env.W;
      mask.height = env.H;
      st.pix = { size, blocks: [], mask, mctx: mask.getContext('2d'), next: 0 };
      for (let y = 0; y < env.H; y += size) {
        for (let x = 0; x < env.W; x += size) {
          const d = Math.hypot(x + size / 2 - env.cx, y + size / 2 - env.cy) / maxD;
          st.pix.blocks.push({ x, y, at: clamp((1 - Math.min(d, 1)) * 0.75 + rand(0, 0.25), 0, 0.98) });
        }
      }
      st.pix.blocks.sort((a, b) => a.at - b.at);
    }
  }

  // aplica a saída: canvas (máscaras) e transformações CSS
  function exitFrame(style, theme, st, env, k, bg, fg) {
    const diag = Math.hypot(env.W, env.H);
    const origin = `${env.cx}px ${env.cy}px`;
    if (style === 'iris') {
      const r = easeIn(k) * diag;
      mask(bg.ctx, env, env.cx, env.cy, r, 160, 'out');
      fg.c.style.opacity = String(1 - k * k);
    } else if (style === 'crt') {
      const sy = k < 0.55 ? 1 - easeIn(k / 0.55) * 0.994 : 0.006;
      const sx = k < 0.55 ? 1 : 1 - easeIn((k - 0.55) / 0.45);
      const t = `scale(${sx}, ${sy})`;
      for (const c of [bg.c, fg.c]) {
        c.style.transformOrigin = origin;
        c.style.transform = t;
        c.style.filter = `brightness(${1 + k * 2.5})`;
      }
    } else if (style === 'implode') {
      const e = easeIn(k);
      const t = `scale(${Math.max(0.001, 1 - e)}) rotate(${e * 140}deg)`;
      for (const c of [bg.c, fg.c]) {
        c.style.transformOrigin = origin;
        c.style.transform = t;
        c.style.filter = `brightness(${1 + e * 1.5}) saturate(${1 + e})`;
      }
    } else if (style === 'tear') {
      const w = easeIn(k) * diag * 0.6;
      band(bg.ctx, env, env.cx, env.cy, st.tearA, w);
      band(fg.ctx, env, env.cx, env.cy, st.tearA, w);
      // bordas do rasgo em brasa verde
      const ux = Math.cos(st.tearA), uy = Math.sin(st.tearA);
      const nx = -uy, ny = ux;
      const L = env.big * 3;
      fg.ctx.save();
      fg.ctx.globalCompositeOperation = 'lighter';
      for (const sgn of [-1, 1]) {
        for (const [lw, a] of [[18, 0.25], [6, 0.8], [2, 1]]) {
          fg.ctx.globalAlpha = a * (1 - k * 0.6);
          fg.ctx.strokeStyle = lw === 2 ? '#ffffff' : theme.color;
          fg.ctx.lineWidth = lw;
          fg.ctx.beginPath();
          fg.ctx.moveTo(env.cx - ux * L + sgn * nx * w, env.cy - uy * L + sgn * ny * w);
          fg.ctx.lineTo(env.cx + ux * L + sgn * nx * w, env.cy + uy * L + sgn * ny * w);
          fg.ctx.stroke();
        }
      }
      fg.ctx.restore();
    } else if (style === 'pixel') {
      const z = st.pix.size;
      const P = st.pix;
      // só os blocos novos entram na máscara; os antigos já estão lá
      while (P.next < P.blocks.length && P.blocks[P.next].at <= k) {
        const b = P.blocks[P.next++];
        P.mctx.fillRect(b.x, b.y, z + 1, z + 1);
      }
      for (const c of [bg.ctx, fg.ctx]) {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'destination-out';
        c.drawImage(P.mask, 0, 0, c.canvas.width, c.canvas.height);
        c.restore();
      }
      // borda brilhante dos blocos que estão sumindo agora (só os da janela recente)
      fg.ctx.save();
      fg.ctx.globalCompositeOperation = 'lighter';
      for (let i = Math.max(0, P.next - 120); i < P.next; i++) {
        const b = P.blocks[i];
        const d = k - b.at;
        if (d < 0 || d > 0.08) continue;
        fg.ctx.globalAlpha = 1 - d / 0.08;
        fg.ctx.fillStyle = theme.color;
        fg.ctx.fillRect(b.x + 2, b.y + 2, z - 4, z - 4);
      }
      fg.ctx.restore();
    }
  }

  // título: cada letra entra separada (Array.from respeita acentos e kanji)
  function titleHtml(text) {
    return Array.from(text)
      .map((ch, i) => `<span class="ct-ch" style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`)
      .join('');
  }

  // ---------- execução ----------
  let current = null;

  // scale: pixels de canvas por pixel CSS (o fundo usa menos: é desfocado e fica atrás da mesa)
  // Título mais largo que a tela (celular, títulos longos como "PRESSÃO MÁXIMA"): diminui a fonte
  // até caber em 92% da largura. Mede o texto com as animações de entrada desligadas (elas
  // começam ampliadas), e religa em seguida.
  function fitTitle(title, W) {
    const el = title.querySelector('.ct-main');
    if (!el) return;
    title.classList.add('ct-measure');
    const max = W * 0.92;
    const range = document.createRange();
    range.selectNodeContents(el);
    for (let i = 0; i < 3; i++) {
      const w = range.getBoundingClientRect().width;
      if (!w || w <= max) break;
      const size = parseFloat(getComputedStyle(el).fontSize) || 0;
      if (!size) break;
      el.style.fontSize = `${Math.floor((size * max) / w)}px`;
    }
    title.classList.remove('ct-measure');
  }

  function makeCanvas(cls, dpr, W, H) {
    const c = document.createElement('canvas');
    c.className = cls;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    return { c, ctx };
  }

  function stop() {
    if (!current) return;
    current.end();
    current = null;
  }

  function play(opts) {
    opts = opts || {};
    const screen = document.getElementById('screen-game');
    const table = document.getElementById('table');
    if (!screen || !table) return;
    stop();
    const id = THEMES[opts.skin] ? opts.skin : 'classic';
    const theme = THEMES[id];
    const exitStyle = EXIT_STYLE[id] || 'iris';
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = root.innerWidth;
    const H = root.innerHeight;
    Q = fxq();
    const fxScale = (base) => (root.FX ? root.FX.scale(base) : base * Math.min(root.devicePixelRatio || 1, 1.5));
    const bg = makeCanvas('clash-canvas clash-bg', fxScale(Q >= 0.6 ? 0.5 : 0.4), W, H);
    const fg = makeCanvas('clash-canvas clash-fg', fxScale(Q >= 0.9 ? 1 : Q >= 0.6 ? 0.8 : 0.6), W, H);
    screen.insertBefore(bg.c, screen.firstChild);
    screen.appendChild(fg.c);

    const title = document.createElement('div');
    title.className = `clash-title clash-title-${id}`;
    const victims = (opts.victimNames || []).join(t(' e '));
    const mainTitle = t(theme.title);
    const sub = opts.mine
      ? t('Você matou a manilha de {victims}', { victims: esc(victims || t('alguém')) })
      : t('{who} matou a manilha de {victims}', { who: esc(opts.winnerName || ''), victims: esc(victims || t('alguém')) });
    title.innerHTML = `<div class="ct-main" data-text="${esc(mainTitle)}">${titleHtml(mainTitle)}</div>` +
      `<div class="ct-sub">${sub}</div>`;
    screen.appendChild(title);
    fitTitle(title, W);

    screen.style.setProperty('--clash-color', theme.color);
    screen.classList.add('clash-on', `clash-${id}`);

    const env = {
      W, H, s: 0, dt: 0,
      cx: W / 2, cy: H / 2, rx: 200, ry: 130, big: Math.max(W, H) * 0.7,
      flashColor: '#fff', flashA: 0,
      flash(color, a) { env.flashColor = color; env.flashA = Math.max(env.flashA, reduced ? a * 0.3 : a); },
    };
    const measure = () => {
      const r = table.getBoundingClientRect();
      env.cx = r.left + r.width / 2;
      env.cy = r.top + r.height / 2;
      env.rx = r.width / 2;
      env.ry = r.height / 2;
    };
    measure();
    const st = { parts: [], rings: [], rockets: [], bgStars: [], slashes: [], bolts: [] };
    if (theme.init) theme.init(st, env);

    const area = table.closest('.table-area') || table;
    // a cada tempo forte: tremor na área da mesa e um pulso de luz na própria mesa
    const restart = (el, cls) => {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
    };
    const impact = () => {
      if (reduced) return;
      restart(area, 'clash-shake');
      restart(table, 'clash-pulse');
    };

    const D = DURATION / 1000;
    let nextHit = 0;
    let exiting = false;
    let raf = 0;
    let last = performance.now();
    const start = last;
    // tempo dos quadros desta animação: no fim, ensina a qualidade compartilhada (public/fx.js)
    let fsum = 0;
    let fn = 0;
    function frame(now) {
      if (fn || now - start > 50) {
        fsum += (now - last) / 1000;
        fn += 1;
      }
      env.dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      env.s = (now - start) / 1000;
      if (env.s >= D) return stop();
      if (nextHit === 0 || env.s < 0.3) measure();
      while (nextHit < theme.hits.length && env.s >= theme.hits[nextHit]) {
        theme.hit(nextHit, st, env);
        impact();
        nextHit++;
      }
      const k = clamp((env.s - (D - EXIT)) / EXIT, 0, 1);
      if (k > 0 && !exiting) {
        exiting = true;
        exitStart(exitStyle, theme, st, env);
        title.classList.add('ct-out', `ct-out-${exitStyle}`);
      }

      bg.ctx.clearRect(0, 0, W, H);
      theme.bg(bg.ctx, env, st);
      // entrada: o fundo se abre em círculo a partir da mesa
      if (env.s < INTRO) {
        const r = easeOut(env.s / INTRO) * Math.hypot(W, H) * 1.05 + 1;
        mask(bg.ctx, env, env.cx, env.cy, r, Math.min(220, r), 'in');
      }
      fg.ctx.clearRect(0, 0, W, H);
      theme.fg(fg.ctx, env, st);
      drawParts(fg.ctx, st, env.dt);
      // clarão radial saindo da mesa
      if (env.flashA > 0.01) {
        const g = fg.ctx.createRadialGradient(env.cx, env.cy, 0, env.cx, env.cy, env.big);
        g.addColorStop(0, env.flashColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        fg.ctx.save();
        fg.ctx.globalAlpha = env.flashA;
        fg.ctx.fillStyle = g;
        fg.ctx.fillRect(0, 0, W, H);
        fg.ctx.globalAlpha = env.flashA * 0.35;
        fg.ctx.fillStyle = env.flashColor;
        fg.ctx.fillRect(0, 0, W, H);
        fg.ctx.restore();
        env.flashA *= Math.pow(0.002, env.dt);
      }
      if (exiting) exitFrame(exitStyle, theme, st, env, k, bg, fg);
      raf = requestAnimationFrame(frame);
    }
    current = {
      end() {
        cancelAnimationFrame(raf);
        if (fn > 10 && root.FX) root.FX.learn(fsum / fn);
        bg.c.remove();
        fg.c.remove();
        title.remove();
        area.classList.remove('clash-shake');
        table.classList.remove('clash-pulse');
        screen.classList.remove('clash-on', `clash-${id}`);
        screen.style.removeProperty('--clash-color');
      },
    };
    raf = requestAnimationFrame(frame);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Baralhos que trazem a própria animação (public/decks/<id>.js) registram aqui. A fábrica recebe
  // as mesmas ferramentas que os temas acima usam e devolve { title, color, hits, hit, bg, fg, exit }
  // (exit: iris | crt | implode | tear | pixel, a saída da animação).
  const HELPERS = { TAU, DURATION, rand, pick, clamp, easeOut, easeIn, spawn, burst, glyphSprite, starPath, drawParts, drawRings, rays, vignette, glowSprite, glow, scanlines, bolt, gearPath };
  const themeIds = Object.keys(THEMES);
  function register(id, factory) {
    const theme = factory(HELPERS);
    THEMES[id] = theme;
    if (theme.exit) EXIT_STYLE[id] = theme.exit;
    if (!themeIds.includes(id)) themeIds.push(id);
  }

  root.Clash = { play, stop, register, DURATION, themes: themeIds };
})(window);
