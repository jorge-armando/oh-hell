/* Oh Hell — fundo que pega fogo conforme as apostas.
   Depois que todos apostam, olha a diferença entre a soma das apostas e o número de cartas:
     0 ou 1 → fundo normal (quase preto)
     2      → brasa: chamas baixas no pé da tela, fagulhas e brilho laranja
     3      → incêndio: chamas altas, fumaça, céu em brasa
     4+     → fim do mundo: cogumelo atômico, meteoros, cinzas, lava, sirene e tremor
   Desenha num canvas atrás da mesa (em meia resolução: fogo borrado fica mais bonito e é leve).

   API (window.Heat):
     Heat.set(level, info)  — level 0..4; info: { sum, cards, diff } para o aviso do topo
     Heat.level             — nível atual */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  // tradução (public/i18n.js); `t` já é o relógio da animação
  const tr = (s, v) => (root.I18N ? root.I18N.t(s, v) : s);
  // resolução interna do canvas (cai junto com a qualidade em aparelho fraco)
  const RES_HI = 0.5;
  const RES_LO = 0.32;
  let RES = RES_HI;
  // Qualidade automática (0,2..1): multiplica chamas, fagulhas, cinzas e meteoros e o detalhe do
  // cogumelo. A cada 0,4 s olha o tempo médio dos quadros: muito lento cai 40% de uma vez, lento
  // cai um pouco, folgado sobe devagar. Em celular (toque) já começa no meio.
  // parte da qualidade compartilhada (public/fx.js), que já sabe se o aparelho é fraco
  let quality = root.FX ? root.FX.q : 1;
  let perfSum = 0;
  let perfN = 0;
  const MAX_PARTS = 700; // teto de partículas vivas (vezes a qualidade)
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  // por nível: chamas por segundo, altura da chama (fração da tela), fagulhas, brilho do céu
  const CFG = {
    2: { flames: 70, rise: [0.08, 0.2], size: [10, 22], embers: 14, glow: 0.28, glowH: 0.4, smoke: 0 },
    3: { flames: 260, rise: [0.25, 0.6], size: [16, 40], embers: 45, glow: 0.55, glowH: 0.85, smoke: 10 },
    4: { flames: 300, rise: [0.3, 0.7], size: [18, 46], embers: 70, glow: 0.8, glowH: 1, smoke: 14 },
  };

  let canvas = null;
  let ctx = null;
  let badge = null;
  let W = 0;
  let H = 0;
  let level = 0;
  let alpha = 0; // opacidade geral (entra e sai suave)
  let raf = 0;
  let last = 0;
  let t = 0;
  let parts = []; // chamas, fumaça, fagulhas, cinzas, detritos
  let nuke = null; // ciclo do cogumelo atômico
  let cracks = [];
  const acc = { flame: 0, ember: 0, smoke: 0, ash: 0, meteor: 0 };
  let sprites = null;

  // sprite redondo com degradê (desenhado uma vez, reaproveitado milhares de vezes)
  function sprite(stops) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  function makeSprites() {
    return {
      hot: sprite([[0, 'rgba(255,255,230,1)'], [0.3, 'rgba(255,220,120,0.9)'], [1, 'rgba(255,140,0,0)']]),
      fire: sprite([[0, 'rgba(255,190,60,0.95)'], [0.45, 'rgba(255,90,0,0.6)'], [1, 'rgba(200,30,0,0)']]),
      red: sprite([[0, 'rgba(230,50,10,0.7)'], [0.5, 'rgba(150,20,0,0.35)'], [1, 'rgba(80,0,0,0)']]),
      smoke: sprite([[0, 'rgba(40,30,28,0.55)'], [0.6, 'rgba(30,22,20,0.3)'], [1, 'rgba(20,15,15,0)']]),
      nukeCore: sprite([[0, 'rgba(255,255,220,1)'], [0.25, 'rgba(255,200,90,0.95)'], [0.6, 'rgba(255,90,20,0.6)'], [1, 'rgba(120,20,0,0)']]),
      nukeSmoke: sprite([[0, 'rgba(160,80,40,0.8)'], [0.5, 'rgba(90,45,30,0.55)'], [1, 'rgba(40,20,15,0)']]),
    };
  }

  function ensure() {
    if (canvas) return true;
    const screen = document.getElementById('screen-game');
    if (!screen) return false;
    canvas = document.createElement('canvas');
    canvas.className = 'heat-canvas';
    // logo depois do ambiente: atrás da mesa, do HUD e da animação de manilha matou manilha
    const amb = screen.querySelector('.ambient');
    if (amb && amb.nextSibling) screen.insertBefore(canvas, amb.nextSibling);
    else screen.insertBefore(canvas, screen.firstChild);
    ctx = canvas.getContext('2d');
    // aviso na linha do HUD, ao lado de rodada/cartas/apostas (fora da mesa e dos crachás)
    badge = document.createElement('div');
    badge.className = 'heat-badge hidden';
    (screen.querySelector('.hud-left') || screen).appendChild(badge);
    sprites = makeSprites();
    resize();
    root.addEventListener('resize', resize);
    return true;
  }

  function resize() {
    if (!canvas) return;
    W = Math.max(1, Math.round(root.innerWidth * RES));
    H = Math.max(1, Math.round(root.innerHeight * RES));
    canvas.width = W;
    canvas.height = H;
    // rachaduras de lava no chão (apocalipse)
    cracks = [];
    for (let i = 0; i < 7; i++) {
      const pts = [];
      let x = rand(0, W);
      let y = H;
      const n = 6 + Math.floor(rand(0, 5));
      for (let k = 0; k < n; k++) {
        pts.push([x, y]);
        x += rand(-W * 0.06, W * 0.06);
        y -= rand(H * 0.012, H * 0.035);
      }
      cracks.push({ pts, ph: rand(0, TAU) });
    }
    crackLayer = null; // redesenha na próxima vez
  }

  // ---------- partículas ----------
  function spawnFlame(cfg) {
    const life = rand(0.6, 1.3);
    const rise = rand(cfg.rise[0], cfg.rise[1]) * H;
    parts.push({ k: 'flame', x: rand(-0.05, 1.05) * W, y: H + 6, vx: rand(-8, 8), vy: -rise / life, life: 0, max: life, size: rand(cfg.size[0], cfg.size[1]) * RES * 2, seed: rand(0, TAU) });
  }
  function spawnEmber() {
    parts.push({ k: 'ember', x: rand(0, W), y: H + 4, vx: rand(-15, 15), vy: -rand(40, 120), life: 0, max: rand(1.5, 3.5), size: rand(0.8, 2), seed: rand(0, TAU) });
  }
  function spawnSmoke() {
    parts.push({ k: 'smoke', x: rand(-0.1, 1.1) * W, y: rand(-0.05, 0.25) * H, vx: rand(5, 20), vy: rand(-6, 4), life: 0, max: rand(3, 6), size: rand(40, 90), seed: 0 });
  }
  function spawnAsh() {
    parts.push({ k: 'ash', x: rand(0, W), y: -5, vx: rand(-10, 10), vy: rand(15, 40), life: 0, max: rand(4, 8), size: rand(0.8, 1.8), seed: rand(0, TAU) });
  }
  function spawnMeteor() {
    const x = rand(0.1, 1.1) * W;
    parts.push({ k: 'meteor', x, y: -10, vx: -rand(60, 160), vy: rand(200, 320), life: 0, max: 3, size: rand(2, 4), seed: 0 });
  }
  function boom(x, y, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const v = rand(speed * 0.3, speed);
      parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: rand(0.4, 0.9), size: rand(1, 2.5), seed: 0 });
    }
  }

  function step(dt) {
    const cfg = CFG[level];
    if (cfg) {
      // não passa do teto de partículas vivas
      const room = parts.length < MAX_PARTS * quality;
      acc.flame += room ? cfg.flames * quality * dt : 0;
      acc.ember += room ? cfg.embers * quality * dt : 0;
      acc.smoke += cfg.smoke * dt * 0.1;
      while (acc.flame >= 1) { spawnFlame(cfg); acc.flame -= 1; }
      while (acc.ember >= 1) { spawnEmber(); acc.ember -= 1; }
      while (acc.smoke >= 1) { spawnSmoke(); acc.smoke -= 1; }
      if (level >= 4) {
        acc.ash += room ? 40 * quality * dt : 0;
        acc.meteor += 2.4 * Math.max(0.5, quality) * dt;
        while (acc.ash >= 1) { spawnAsh(); acc.ash -= 1; }
        while (acc.meteor >= 1) { spawnMeteor(); acc.meteor -= 1; }
      }
    }
    const keep = [];
    for (const p of parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      if (p.k === 'flame') {
        p.x += (p.vx + Math.sin(t * 4 + p.seed) * 14) * dt;
        p.y += p.vy * dt;
      } else if (p.k === 'ember') {
        p.x += (p.vx + Math.sin(t * 3 + p.seed) * 20) * dt;
        p.y += p.vy * dt;
      } else if (p.k === 'ash') {
        p.x += (p.vx + Math.sin(t * 1.5 + p.seed) * 12) * dt;
        p.y += p.vy * dt;
      } else if (p.k === 'meteor') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > H * rand(0.75, 0.98)) {
          boom(p.x, p.y, 18, 160);
          continue;
        }
      } else if (p.k === 'spark') {
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      keep.push(p);
    }
    parts = keep;
  }

  // ---------- desenho ----------
  function drawSky(cfg) {
    // brilho de baixo para cima
    const g = ctx.createLinearGradient(0, H, 0, H * (1 - cfg.glowH));
    const pulse = 0.9 + 0.1 * Math.sin(t * 2.2);
    g.addColorStop(0, `rgba(255, 90, 0, ${cfg.glow * pulse})`);
    g.addColorStop(0.5, `rgba(180, 30, 0, ${cfg.glow * 0.45 * pulse})`);
    g.addColorStop(1, 'rgba(60, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (level >= 3) {
      // fumaça escura no topo
      const s = ctx.createLinearGradient(0, 0, 0, H * 0.45);
      s.addColorStop(0, `rgba(10, 6, 6, ${level >= 4 ? 0.5 : 0.65})`);
      s.addColorStop(1, 'rgba(10, 6, 6, 0)');
      ctx.fillStyle = s;
      ctx.fillRect(0, 0, W, H);
    }
    if (level >= 4) {
      // céu de fim do mundo pulsando
      ctx.fillStyle = `rgba(120, 10, 0, ${0.22 + 0.08 * Math.sin(t * 1.3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Contínuo: o cogumelo sobe uma vez quando o nível chega a 4 e fica lá, girando e pulsando,
  // enquanto durar o apocalipse. Detonações extras estouram em pontos do horizonte de tempos em
  // tempos (clarão, onda de choque e tremor), sem reiniciar o cogumelo.
  function drawNuke() {
    if (!nuke) nuke = { t0: t, next: t, waves: [] };
    const nt = t - nuke.t0;
    const cx = W * 0.5;
    const ground = H * 0.97;
    const fade = 1;
    if (t >= nuke.next) {
      const first = !nuke.waves.length && nt < 0.1;
      const x = first ? cx : W * rand(0.08, 0.92);
      nuke.waves.push({ t0: t, x });
      nuke.next = t + rand(3.5, 6.5);
      nuke.flash = first ? 1 : 0.55;
      shakeTable();
      boom(x, ground - 10, first ? 60 : 35, first ? 420 : 300);
      if (!first && root.Sfx) {
        try { root.Sfx.play('heat_boom'); } catch (e) { /* sem som */ }
      }
    }
    // respira: o chapéu cresce e encolhe um pouco o tempo todo depois de subir
    const breathe = 1 + 0.05 * Math.sin(t * 0.9);
    const rise = easeOut(nt / 2.6);
    const capY = ground - H * 0.86 * rise + Math.sin(t * 0.7) * H * 0.015; // sobe até o topo: o chapéu aparece acima da mesa
    const capR = W * (0.08 + 0.26 * easeOut(nt / 3.2)) * breathe; // mais largo que a mesa
    ctx.save();
    ctx.globalAlpha = fade;
    // ondas de choque no chão (uma por detonação)
    nuke.waves = nuke.waves.filter((wv) => t - wv.t0 < 2);
    for (const wv of nuke.waves) {
      const k = (t - wv.t0) / 2;
      ctx.strokeStyle = `rgba(255, 220, 160, ${0.7 * (1 - k)})`;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.ellipse(wv.x, ground, W * 0.9 * easeOut(k), H * 0.12 * easeOut(k), 0, 0, TAU);
      ctx.stroke();
    }
    // tronco: uma coluna só (caminho afunilado com degradê) e bolas de fogo subindo por dentro.
    // Bem mais leve que desenhar dezenas de nuvens (era o que mais pesava no celular).
    if (ground - capY > 4) {
      const sw = capR * 0.3;
      const mid = (capY + ground) / 2;
      const g = ctx.createLinearGradient(0, capY, 0, ground);
      g.addColorStop(0, 'rgba(140, 70, 40, 0.92)');
      g.addColorStop(1, 'rgba(70, 35, 22, 0.88)');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - sw * 0.75, capY);
      ctx.quadraticCurveTo(cx - sw * 0.45 + Math.sin(t * 2) * 3, mid, cx - sw * 1.5, ground);
      ctx.lineTo(cx + sw * 1.5, ground);
      ctx.quadraticCurveTo(cx + sw * 0.45 + Math.sin(t * 2 + 1) * 3, mid, cx + sw * 0.75, capY);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.6;
      const balls = Math.max(4, Math.round(10 * quality));
      for (let i = 0; i < balls; i++) {
        const y = ground - ((i / balls + t * 0.35) % 1) * (ground - capY);
        const s = sw * (1.5 - 0.5 * ((ground - y) / (ground - capY)));
        ctx.drawImage(sprites.fire, cx - s, y - s, s * 2, s * 2);
      }
      ctx.globalAlpha = fade;
    }
    // chapéu: anel de bolas girando (fumaça por fora, fogo por dentro)
    const puffs = Math.max(8, Math.round(16 * quality));
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * TAU + t * 0.6;
      const rx = capR * (0.75 + 0.1 * Math.sin(i * 1.7));
      const px = cx + Math.cos(a) * rx;
      const py = capY + Math.sin(a) * rx * 0.35;
      const r = capR * 0.55;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sprites.nukeSmoke, px - r, py - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'lighter';
    const core = capR * 1.3 * (0.9 + 0.1 * Math.sin(t * 6));
    ctx.drawImage(sprites.nukeCore, cx - core, capY - core * 0.6, core * 2, core * 1.2);
    ctx.drawImage(sprites.fire, cx - capR * 1.6, capY - capR * 0.5, capR * 3.2, capR);
    ctx.restore();
    // clarão branco da detonação
    if (nuke.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 245, 220, ${nuke.flash})`;
      ctx.fillRect(0, 0, W, H);
      nuke.flash *= 0.9;
    }
  }

  // As rachaduras não se mexem: são desenhadas uma vez numa imagem guardada (em resize) e a cada
  // quadro só pulsam (uma cópia só, em vez de 21 traços).
  let crackLayer = null;
  function renderCracks() {
    crackLayer = document.createElement('canvas');
    crackLayer.width = W;
    crackLayer.height = H;
    const c = crackLayer.getContext('2d');
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const cr of cracks) {
      for (const [lw, col] of [[7, 'rgba(255, 60, 0, 0.25)'], [2.5, 'rgba(255, 150, 30, 0.8)'], [1, 'rgba(255, 240, 180, 1)']]) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        cr.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
    }
  }
  function drawCracks() {
    if (!crackLayer) renderCracks();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2);
    ctx.drawImage(crackLayer, 0, 0);
    ctx.restore();
  }

  function drawSiren() {
    // luz vermelha de sirene varrendo de um lado para o outro
    const a = (Math.sin(t * 4) + 1) / 2;
    const x = W * a;
    const g = ctx.createRadialGradient(x, H * 0.1, 0, x, H * 0.1, W * 0.6);
    g.addColorStop(0, 'rgba(255, 0, 0, 0.28)');
    g.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawParts() {
    // fumaça primeiro (escurece), depois o fogo somando luz
    for (const p of parts) {
      if (p.k !== 'smoke') continue;
      const k = p.life / p.max;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
      const s = p.size * (0.7 + k * 0.6);
      ctx.drawImage(sprites.smoke, p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const k = p.life / p.max;
      if (p.k === 'flame') {
        // cresce rápido, encolhe subindo; branco → laranja → vermelho
        const s = p.size * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) * 0.85);
        const spr = k < 0.25 ? sprites.hot : k < 0.6 ? sprites.fire : sprites.red;
        ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        ctx.drawImage(spr, p.x - s, p.y - s * 1.3, s * 2, s * 2.6);
      } else if (p.k === 'ember' || p.k === 'spark') {
        ctx.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(t * 20 + p.seed));
        ctx.fillStyle = k < 0.4 ? '#fff2b0' : '#ff8a2a';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      } else if (p.k === 'meteor') {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255, 150, 40, 0.7)';
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.25, p.y - p.vy * 0.25);
        ctx.stroke();
        const s = p.size * 5;
        ctx.drawImage(sprites.hot, p.x - s, p.y - s, s * 2, s * 2);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of parts) {
      if (p.k !== 'ash') continue;
      ctx.globalAlpha = 0.5 * (1 - p.life / p.max);
      ctx.fillStyle = '#9a8f88';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function shakeTable() {
    const area = document.querySelector('#screen-game .table-area');
    if (!area || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    area.classList.remove('heat-quake');
    void area.offsetWidth;
    area.classList.add('heat-quake');
  }

  function frame(now) {
    const raw = (now - last) / 1000;
    const dt = Math.min(raw, 0.05);
    // qualidade automática
    perfSum += raw;
    perfN += 1;
    if (perfSum >= 0.4) {
      const avg = perfSum / perfN;
      const before = quality;
      if (avg > 0.034) quality = Math.max(0.2, quality * 0.6);
      else if (avg > 0.022) quality = Math.max(0.2, quality - 0.1);
      else if (avg < 0.018) quality = Math.min(1, quality + 0.05);
      perfSum = 0;
      perfN = 0;
      // resolução acompanha: abaixo de 0,6 de qualidade o canvas fica menor (menos pixels para pintar)
      const res = quality < 0.6 ? RES_LO : RES_HI;
      if (res !== RES) {
        const k = res / RES;
        RES = res;
        for (const p of parts) {
          p.x *= k;
          p.y *= k;
          p.vx *= k;
          p.vy *= k;
          p.size *= k;
        }
        resize();
        last = performance.now();
      }
      if (before !== quality && root.__heatDebug) root.__heatDebug(quality, RES);
      if (root.FX) root.FX.learn(avg);
    }
    last = now;
    t += dt;
    // entra e sai suave; quando zera, para de desenhar
    alpha = clamp(alpha + (level ? 1 : -1) * dt * 1.5, 0, 1);
    canvas.style.opacity = String(alpha);
    step(dt);
    ctx.clearRect(0, 0, W, H);
    const cfg = CFG[level] || CFG[2];
    drawSky(cfg);
    if (level >= 4) {
      drawSiren();
      drawNuke();
      drawCracks();
    }
    drawParts();
    if (!level && alpha <= 0) {
      raf = 0;
      parts = [];
      nuke = null;
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  let badgeState = null; // último aviso mostrado (redesenhado quando o idioma muda)
  function renderBadge() {
    if (!badge) return;
    if (!badgeState) {
      badge.className = 'heat-badge hidden';
      return;
    }
    const { next, info } = badgeState;
    const fire = next >= 4 ? '☢️' : next >= 3 ? '🔥🔥' : '🔥';
    const bets = info.cards === 1
      ? tr(' Apostas <b>{sum}</b> em <b>{cards}</b> carta ·', { sum: info.sum, cards: info.cards })
      : tr(' Apostas <b>{sum}</b> em <b>{cards}</b> cartas ·', { sum: info.sum, cards: info.cards });
    badge.innerHTML = `${fire}<span class="hb-long">${bets}</span> ${tr('diferença <b>{diff}</b>', { diff: info.diff })}`;
    badge.className = `heat-badge lvl-${next}`;
  }
  if (root.I18N) root.I18N.onChange(renderBadge);

  function set(next, info) {
    next = next >= 4 ? 4 : next >= 2 ? next : 0;
    if (!ensure()) return;
    const screen = document.getElementById('screen-game');
    // aviso do topo
    badgeState = next && info ? { next, info } : null;
    renderBadge();
    if (next === level) return;
    const rising = next > level;
    level = next;
    for (const l of [2, 3, 4]) screen.classList.toggle(`heat-${l}`, level === l);
    screen.classList.toggle('heat-on', level > 0);
    if (level < 4) nuke = null;
    if (rising && root.Sfx) {
      try { root.Sfx.play(level >= 4 ? 'heat_nuke' : level >= 3 ? 'heat_blaze' : 'heat_fire'); } catch (e) { /* sem som */ }
    }
    if (level && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  root.Heat = {
    set,
    get level() {
      return level;
    },
    get quality() {
      return quality;
    },
  };
})(window);
