/* Cartas em SVG do Oh Hell.
   Letras viraram numeros: 10 = Dama, 11 = Valete, 12 = Rei, 1 = As.
   Cores, emblema e verso vem da skin escolhida (skins.js + skins/<id>.js). */
window.Cards = (() => {
  const NAMES = { paus: 'paus', copas: 'copas', espadas: 'espadas', ouros: 'ouros' };
  const FONT = "Fredoka, Nunito, 'Segoe UI', system-ui, sans-serif";
  const SK = window.SKINS;
  const t = (s, v) => (window.I18N ? window.I18N.t(s, v) : s);

  // Simbolos desenhados em uma caixa 100x100
  const SHAPES = {
    copas:
      '<path d="M50 90C22 68 4 48 8 28c3-14 20-21 33-11 4 3 7 6 9 10 2-4 5-7 9-10 13-10 30-3 33 11 4 20-14 40-42 62z"/>',
    ouros:
      '<path d="M50 4c9 19 23 34 42 46-19 12-33 27-42 46C41 77 27 62 8 50 27 38 41 23 50 4z"/>',
    espadas:
      '<path d="M50 4C30 28 8 42 8 60c0 14 11 24 24 24 7 0 13-3 18-8 5 5 11 8 18 8 13 0 24-10 24-24 0-18-22-32-42-56z"/>' +
      '<path d="M45 72c0 11-4 18-12 24h34c-8-6-12-13-12-24-3 2-7 2-10 0z"/>',
    paus:
      '<circle cx="50" cy="28" r="19"/><circle cx="28" cy="58" r="19"/><circle cx="72" cy="58" r="19"/>' +
      '<path d="M44 56c2 16-2 30-11 40h34c-9-10-13-24-11-40-4 3-8 3-12 0z"/>',
  };

  function skinOf(id) {
    return (SK && SK.byId[id]) || SK.byId[SK.DEFAULT];
  }

  function artOf(id) {
    const A = window.SKIN_ART;
    return (A && A[id]) || null;
  }

  // Tema da frente: classico < catalogo < arte dedicada
  function faceTheme(skin) {
    const art = artOf(skin.id);
    return Object.assign({}, SK.CLASSIC_FACE, skin.face || {}, (art && art.face) || {});
  }

  // outline: cor do contorno (deixa numero e naipe legiveis sobre fundos temáticos)
  function shape(suit, cx, cy, size, color, opacity, outline) {
    const op = opacity != null ? ` opacity="${opacity}"` : '';
    const st = outline ? ` stroke="${outline}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"` : '';
    return (
      `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 100})" fill="${color}"${op}${st}>` +
      SHAPES[suit] +
      '</g>'
    );
  }

  function index(card, color, font, outline) {
    const st = outline ? ` stroke="${outline}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"` : '';
    return (
      `<text x="40" y="60" text-anchor="middle" font-family="${font}" font-size="50" font-weight="700" fill="${color}"${st}>${card.rank}</text>` +
      shape(card.suit, 40, 86, 30, color, null, outline)
    );
  }

  // Frente da carta. opts.manilha destaca em dourado; opts.skin escolhe o tema.
  function face(card, opts = {}) {
    const skin = skinOf(opts.skin);
    const f = faceTheme(skin);
    const color = f.suits[card.suit] || '#222';
    const manilha = !!opts.manilha;
    const border = manilha ? '#e6b53c' : f.border;
    const sw = manilha ? 7 : 2.5;
    const font = f.font || FONT;
    const outline = f.outline === false || !f.background ? null : f.outlineColor || f.paper;
    const label = manilha
      ? t('{rank} de {suit} (manilha)', { rank: card.rank, suit: t(NAMES[card.suit]) })
      : t('{rank} de {suit}', { rank: card.rank, suit: t(NAMES[card.suit]) });
    const emblem = f.emblem ? `<g transform="translate(85 20) scale(0.75)">${f.emblem}</g>` : '';
    return (
      `<svg class="card-svg${manilha ? ' is-manilha' : ''}" viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">` +
      `<rect x="3" y="3" width="194" height="274" rx="18" fill="${f.paper}" stroke="${border}" stroke-width="${sw}"/>` +
      (f.background || '') +
      `<rect x="13" y="13" width="174" height="254" rx="12" fill="none" stroke="${color}" stroke-opacity="${f.innerOpacity}" stroke-width="2"/>` +
      shape(card.suit, 100, 146, 150, color, f.watermark) +
      (f.glow ? shape(card.suit, 100, 146, 118, color, 0.22) : '') +
      shape(card.suit, 100, 146, 92, color, null, outline) +
      index(card, color, font, outline) +
      `<g transform="rotate(180 100 140)">${index(card, color, font, outline)}</g>` +
      emblem +
      (emblem && !manilha ? `<g transform="rotate(180 100 140)">${emblem}</g>` : '') +
      (f.frame || '') +
      (manilha
        ? `<rect x="56" y="240" width="88" height="22" rx="11" fill="#e6b53c"/>` +
          `<text x="100" y="256" text-anchor="middle" font-family="${FONT}" font-size="13" font-weight="700" fill="#4a3300" letter-spacing="1">MANILHA</text>`
        : '') +
      '</svg>'
    );
  }

  // ---------- padroes genericos do verso (dentro do retangulo interno) ----------
  const X0 = 14, Y0 = 14, X1 = 186, Y1 = 266;

  const PATTERNS = {
    lattice(c) {
      const parts = [];
      for (let k = -200; k <= 480; k += 18) {
        let xs = Math.max(X0, Y0 - k), xe = Math.min(X1, Y1 - k);
        if (xs < xe) parts.push(`M${xs} ${xs + k}L${xe} ${xe + k}`);
        xs = Math.max(X0, k - Y1);
        xe = Math.min(X1, k - Y0);
        if (xs < xe) parts.push(`M${xs} ${k - xs}L${xe} ${k - xe}`);
      }
      return `<path d="${parts.join('')}" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="2" fill="none"/>`;
    },
    hex(c) {
      const r = 12, w = r * 1.5, h = Math.sqrt(3) * r;
      const parts = [];
      for (let col = 0, x = X0 + r; x <= X1 - r; col++, x += w) {
        for (let y = Y0 + h / 2 + (col % 2 ? h / 2 : 0); y <= Y1 - h / 2; y += h) {
          const pts = [];
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k;
            pts.push(`${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`);
          }
          parts.push(`M${pts.join('L')}Z`);
        }
      }
      return `<path d="${parts.join('')}" fill="none" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="1.6"/>`;
    },
    grain(c) {
      const parts = [];
      for (let y = Y0 + 8; y < Y1; y += 11) {
        const a = 3 + (y % 4);
        parts.push(`M${X0} ${y}Q${X0 + 43} ${y - a} ${X0 + 86} ${y}T${X1} ${y}`);
      }
      return `<path d="${parts.join('')}" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="2.5" fill="none"/>`;
    },
    rings(c) {
      const parts = [];
      for (let y = Y0 + 12; y <= Y1 - 12; y += 22) {
        for (let x = X0 + 12; x <= X1 - 12; x += 22) parts.push(`M${x - 7} ${y}a7 7 0 1 0 14 0a7 7 0 1 0-14 0`);
      }
      return `<path d="${parts.join('')}" fill="none" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="2"/>`;
    },
    squares(c) {
      const parts = [];
      const s = 8;
      for (let y = Y0 + 4, row = 0; y + s <= Y1 - 2; y += 14, row++) {
        for (let x = X0 + 4 + (row % 2 ? 7 : 0); x + s <= X1 - 2; x += 14) parts.push(`M${x} ${y}h${s}v${s}h-${s}z`);
      }
      return `<path d="${parts.join('')}" fill="${c.color}" fill-opacity="${c.op}"/>`;
    },
    dots(c) {
      const parts = [];
      for (let y = Y0 + 8, row = 0; y <= Y1 - 8; y += 14, row++) {
        for (let x = X0 + 8 + (row % 2 ? 7 : 0); x <= X1 - 8; x += 14) parts.push(`M${x - 3} ${y}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`);
      }
      return `<path d="${parts.join('')}" fill="${c.color}" fill-opacity="${c.op}"/>`;
    },
    waves(c) {
      const parts = [];
      for (let y = Y0 + 10; y < Y1; y += 16) {
        let d = `M${X0} ${y}`;
        for (let k = 0; k < 7; k++) d += 'q6 -6 12 0t12 0';
        parts.push(d);
      }
      return `<path d="${parts.join('')}" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="2" fill="none"/>`;
    },
    stars(c) {
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      let s = '';
      for (let i = 0; i < 80; i++) {
        const x = X0 + 4 + rnd() * (X1 - X0 - 8);
        const y = Y0 + 4 + rnd() * (Y1 - Y0 - 8);
        const r = 0.7 + rnd() * 1.6;
        s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
      }
      return `<g fill="${c.color}" fill-opacity="${c.op}">${s}</g>`;
    },
    chevron(c) {
      const parts = [];
      for (let y = Y0 + 8; y < Y1; y += 16) {
        let d = `M${X0} ${y}`;
        for (let k = 0; k < 7; k++) d += 'l12 -7l12 7';
        parts.push(d);
      }
      return `<path d="${parts.join('')}" stroke="${c.color}" stroke-opacity="${c.op}" stroke-width="2" fill="none"/>`;
    },
  };

  const open = () => `<svg class="card-svg card-back" viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${t('carta virada')}">`;

  // Verso: cache por skin e idioma (o aria-label muda com o idioma), ja que e sempre igual.
  const backCache = new Map();
  function back(opts = {}) {
    const skin = skinOf(opts.skin);
    const key = `${skin.id}|${window.I18N ? window.I18N.lang : 'pt'}`;
    if (backCache.has(key)) return backCache.get(key);
    const OPEN = open();
    let svg;
    const art = artOf(skin.id);
    if (art && typeof art.back === 'function') {
      const fr = Object.assign({ paper: '#fffdf8', border: '#c9ced8' }, art.frame || {});
      svg =
        OPEN +
        `<rect x="3" y="3" width="194" height="274" rx="18" fill="${fr.paper}" stroke="${fr.border}" stroke-width="2.5"/>` +
        art.back() +
        '</svg>';
    } else {
      const b = skin.back;
      const pattern = (PATTERNS[b.pattern] || PATTERNS.lattice)({ color: b.patternColor, op: b.patternOpacity });
      svg =
        OPEN +
        `<rect x="3" y="3" width="194" height="274" rx="18" fill="${b.paper}" stroke="${b.border}" stroke-width="2.5"/>` +
        `<rect x="12" y="12" width="176" height="256" rx="12" fill="${b.bg}"/>` +
        pattern +
        `<rect x="12" y="12" width="176" height="256" rx="12" fill="none" stroke="${b.frame}" stroke-opacity=".6" stroke-width="2"/>` +
        (b.glow ? `<ellipse cx="100" cy="140" rx="54" ry="68" fill="none" stroke="${b.badgeStroke}" stroke-opacity=".35" stroke-width="8"/>` : '') +
        `<ellipse cx="100" cy="140" rx="48" ry="62" fill="${b.badge}" stroke="${b.badgeStroke}" stroke-width="3"/>` +
        `<text x="100" y="153" text-anchor="middle" font-family="${FONT}" font-size="42" font-weight="700" fill="${b.mono}">OH</text>` +
        '</svg>';
    }
    backCache.set(key, svg);
    return svg;
  }

  return { face, back, NAMES, skinOf, faceTheme, HEART: SHAPES.copas };
})();
