/* Skin "Pôquer" do Oh Hell — mesa de pôquer psicodélica.
   Arte original (não copia nada do jogo): verso com redemoinho vermelho e verde-água, moldura
   dourada, chapéu de bobo da corte com guizos e letreiro em estilo pixel. Frente: papel claro
   com cantos em degrau de pixel e naipes vivos. Auto-registro em window.SKIN_ART.poquer. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const RED = '#c0303f', RED2 = '#e2474f', TEAL = '#2fa8a0', TEAL2 = '#1d6f73', NAVY = '#1c1d2b';
  const GOLD = '#f0c040', GOLD2 = '#b9862a', CREAM = '#f6f1e4';
  const PIXEL = "'Courier New', Courier, monospace";

  // Faixas em espiral (redemoinho) em volta de (cx, cy).
  function swirl(cx, cy, turns, bands) {
    let out = '';
    for (let b = 0; b < bands; b++) {
      let d = '';
      for (let i = 0; i <= 80; i++) {
        const k = i / 80;
        const a = (b / bands) * Math.PI * 2 + k * turns * Math.PI * 2;
        const r = 6 + k * 190;
        d += (i ? 'L' : 'M') + (cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1);
      }
      out += `<path d="${d}" fill="none" stroke="${b % 2 ? TEAL : RED2}" stroke-width="${18}" stroke-linecap="round" stroke-opacity="${b % 2 ? 0.75 : 0.85}"/>`;
    }
    return out;
  }

  // Chapéu de bobo: três pontas com guizos, faixa e carinha simples (desenho próprio).
  function jester(cx, cy, s) {
    const p = (x, y) => `${(cx + x * s).toFixed(1)} ${(cy + y * s).toFixed(1)}`;
    return (
      `<path d="M${p(-30, 10)}Q${p(-40, -20)} ${p(-44, -34)}Q${p(-22, -22)} ${p(-12, -6)}Z" fill="${RED}" stroke="${NAVY}" stroke-width="2"/>` +
      `<path d="M${p(30, 10)}Q${p(40, -20)} ${p(44, -34)}Q${p(22, -22)} ${p(12, -6)}Z" fill="${TEAL}" stroke="${NAVY}" stroke-width="2"/>` +
      `<path d="M${p(-14, 4)}Q${p(-6, -30)} ${p(0, -42)}Q${p(6, -30)} ${p(14, 4)}Z" fill="${GOLD}" stroke="${NAVY}" stroke-width="2"/>` +
      `<circle cx="${cx - 44 * s}" cy="${cy - 36 * s}" r="${5 * s}" fill="${GOLD}" stroke="${NAVY}" stroke-width="1.5"/>` +
      `<circle cx="${cx + 44 * s}" cy="${cy - 36 * s}" r="${5 * s}" fill="${GOLD}" stroke="${NAVY}" stroke-width="1.5"/>` +
      `<circle cx="${cx}" cy="${cy - 44 * s}" r="${5 * s}" fill="${CREAM}" stroke="${NAVY}" stroke-width="1.5"/>` +
      `<rect x="${cx - 32 * s}" y="${cy + 4 * s}" width="${64 * s}" height="${10 * s}" rx="${3 * s}" fill="${CREAM}" stroke="${NAVY}" stroke-width="2"/>` +
      // carinha
      `<circle cx="${cx}" cy="${cy + 30 * s}" r="${17 * s}" fill="${CREAM}" stroke="${NAVY}" stroke-width="2"/>` +
      `<circle cx="${cx - 6 * s}" cy="${cy + 27 * s}" r="${2.2 * s}" fill="${NAVY}"/><circle cx="${cx + 6 * s}" cy="${cy + 27 * s}" r="${2.2 * s}" fill="${NAVY}"/>` +
      `<path d="M${p(-8, 34)}Q${p(0, 42)} ${p(8, 34)}" fill="none" stroke="${RED}" stroke-width="${2.2 * s}" stroke-linecap="round"/>` +
      `<circle cx="${cx - 11 * s}" cy="${cy + 33 * s}" r="${2.5 * s}" fill="${RED2}" fill-opacity=".5"/><circle cx="${cx + 11 * s}" cy="${cy + 33 * s}" r="${2.5 * s}" fill="${RED2}" fill-opacity=".5"/>`
    );
  }

  // Borda em degraus de pixel nos quatro cantos (blocos de 4px).
  function pixelCorners(color) {
    let d = '';
    const steps = [[12, 12, 12, 4], [12, 16, 8, 4], [12, 20, 4, 4]];
    for (const [x, y, w, h] of steps) {
      d += `M${x} ${y}h${w}v${h}h${-w}Z`;
      d += `M${200 - x - w} ${y}h${w}v${h}h${-w}Z`;
      d += `M${x} ${280 - y - h}h${w}v${h}h${-w}Z`;
      d += `M${200 - x - w} ${280 - y - h}h${w}v${h}h${-w}Z`;
    }
    return `<path d="${d}" fill="${color}"/>`;
  }

  function build() {
    const CX = 100, CY = 140;
    return (
      '<defs>' +
      '<clipPath id="oh-poq-clip"><rect x="12" y="12" width="176" height="256" rx="10"/></clipPath>' +
      `<radialGradient id="oh-poq-vig" cx="50%" cy="50%" r="70%"><stop offset=".55" stop-color="${NAVY}" stop-opacity="0"/><stop offset="1" stop-color="${NAVY}" stop-opacity=".75"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-poq-clip)">' +
      `<rect x="12" y="12" width="176" height="256" fill="${RED}"/>` +
      `<g>${swirl(CX, CY, 1.6, 8)}</g>` +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-poq-vig)"/>' +
      // linhas de TV (CRT)
      `<path d="${Array.from({ length: 64 }, (_, i) => `M12 ${14 + i * 4}h176`).join('')}" stroke="#000" stroke-opacity=".12" stroke-width="1.2"/>` +
      // medalhão
      `<circle cx="${CX}" cy="${CY}" r="58" fill="${NAVY}" stroke="${GOLD}" stroke-width="4"/>` +
      `<circle cx="${CX}" cy="${CY}" r="50" fill="none" stroke="${GOLD2}" stroke-width="1.5" stroke-dasharray="3 4"/>` +
      jester(CX, CY - 8, 0.95) +
      // letreiro pixel
      `<rect x="44" y="24" width="112" height="22" fill="${NAVY}" stroke="${GOLD}" stroke-width="2"/>` +
      `<text x="100" y="40" text-anchor="middle" font-family="${PIXEL}" font-size="13" font-weight="700" letter-spacing="1.5" fill="${GOLD}">OH HELL</text>` +
      `<rect x="56" y="234" width="88" height="22" fill="${NAVY}" stroke="${GOLD}" stroke-width="2"/>` +
      `<text x="100" y="250" text-anchor="middle" font-family="${PIXEL}" font-size="13" font-weight="700" fill="${CREAM}"><tspan fill="${RED2}">♥</tspan> <tspan fill="${TEAL}">♣</tspan> <tspan fill="${GOLD}">♦</tspan> ♠</text>` +
      // moldura dourada
      `<rect x="16" y="16" width="168" height="248" rx="8" fill="none" stroke="${GOLD}" stroke-width="2.5"/>` +
      '</g>'
    );
  }

  const BACK = build();

  const FACE_BG = (() =>
    '<g><defs>' +
    '<clipPath id="oh-poq-fclip"><rect x="12" y="12" width="176" height="256" rx="10"/></clipPath>' +
    `<radialGradient id="oh-poq-fbg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#ebe3cf"/></radialGradient>` +
    '</defs><g clip-path="url(#oh-poq-fclip)">' +
    '<rect x="12" y="12" width="176" height="256" fill="url(#oh-poq-fbg)"/>' +
    // redemoinho bem apagado ao fundo
    `<g opacity=".07">${swirl(100, 146, 1.3, 6)}</g>` +
    '</g></g>')();

  const FACE_FRAME =
    `<g><rect x="16" y="16" width="168" height="248" rx="6" fill="none" stroke="${NAVY}" stroke-opacity=".35" stroke-width="1.5"/>` +
    pixelCorners(GOLD2) +
    '</g>';

  ART.poquer = {
    frame: { paper: CREAM, border: NAVY },
    face: {
      paper: CREAM,
      border: '#3b3f5c',
      innerOpacity: 0.16,
      watermark: 0.06,
      suits: { paus: '#2f7de1', copas: '#e2474f', espadas: '#3a3550', ouros: '#e89a1a' },
      glow: false,
      font: PIXEL,
      outline: true,
      outlineColor: CREAM,
      background: FACE_BG,
      frame: FACE_FRAME,
      // guizinho dourado
      emblem: `<g><circle cx="20" cy="20" r="15" fill="${GOLD}" stroke="${NAVY}" stroke-width="2.5"/><path d="M12 20h16" stroke="${NAVY}" stroke-width="2.5"/><circle cx="20" cy="26" r="2.6" fill="${NAVY}"/></g>`,
    },
    back() {
      return BACK;
    },
  };
})();
