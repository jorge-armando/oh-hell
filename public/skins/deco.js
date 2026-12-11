/* Baralho "Art Déco" do Oh Hell — salão de baile dos anos 1920.
   Verso: laca preta e ouro champanhe; raios de sol finos saindo do centro, moldura em degraus
   (zigurate), leques nas pontas, chevrons, frisos laterais e medalhão esmeralda com "OH".
   Frente: convite de Gatsby — laca preta, raios de sol e leques em ouro, moldura dupla em degrau
   e naipes-joia que brilham no preto: platina, rubi, esmeralda e ouro. Auto-registro em window.SKIN_ART.deco. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const INK = '#0c0c0e', INK2 = '#17171b', GOLD = '#d4af37', GOLD_HI = '#f3dc8a', GOLD_LO = '#9c7a1f';
  const EMER = '#0f5a43', EMER2 = '#0a3a2c';
  const SERIF = "Georgia, 'Times New Roman', serif";
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  // Retângulo com cantos em degrau (zigurate): centro, meia-largura, meia-altura, degrau, nº de degraus.
  function stepped(cx, cy, hw, hh, s, n) {
    const q = [[0, -hh], [hw - n * s, -hh]];
    for (let k = 0; k < n; k++) {
      const x = hw - (n - k) * s;
      q.push([x, -hh + (k + 1) * s], [x + s, -hh + (k + 1) * s]);
    }
    q.push([hw, 0]);
    const pts = q
      .concat(q.slice().reverse().map(([x, y]) => [x, -y]))
      .concat(q.map(([x, y]) => [-x, -y]))
      .concat(q.slice().reverse().map(([x, y]) => [-x, y]));
    return 'M' + pts.map(([x, y]) => f1(cx + x) + ' ' + f1(cy + y)).join('L') + 'Z';
  }

  // Leque: raios de a0 a a1 (radianos) a partir de (cx, cy), com arcos concêntricos.
  function fan(cx, cy, R, a0, a1, ribs, arcs) {
    let d = '';
    for (let i = 0; i <= ribs; i++) {
      const a = a0 + ((a1 - a0) * i) / ribs;
      d += `M${f1(cx + Math.cos(a) * R * 0.18)} ${f1(cy + Math.sin(a) * R * 0.18)}L${f1(cx + Math.cos(a) * R)} ${f1(cy + Math.sin(a) * R)}`;
    }
    for (const k of arcs) {
      const r = R * k;
      d += `M${f1(cx + Math.cos(a0) * r)} ${f1(cy + Math.sin(a0) * r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(cx + Math.cos(a1) * r)} ${f1(cy + Math.sin(a1) * r)}`;
    }
    return d;
  }

  // Raios de sol: n linhas de r0 a r1 em volta de (cx, cy).
  function sunburst(cx, cy, n, r0, r1, phase) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = ((i + (phase || 0)) / n) * Math.PI * 2;
      d += `M${f1(cx + Math.cos(a) * r0)} ${f1(cy + Math.sin(a) * r0)}L${f1(cx + Math.cos(a) * r1)} ${f1(cy + Math.sin(a) * r1)}`;
    }
    return d;
  }

  function build() {
    const cx = 100, cy = 140;
    // leque de cima (abre para baixo) e o de baixo (espelhado)
    const fanTop = fan(cx, 14, 44, 0.12, Math.PI - 0.12, 12, [0.45, 0.72, 1]);
    // chevrons apontando para o medalhão
    let chev = '';
    for (let i = 0; i < 3; i++) {
      const y = 70 + i * 7;
      chev += `M${70 + i * 4} ${y}L100 ${y + 9}L${130 - i * 4} ${y}`;
    }
    // frisos laterais: três fios verticais com pontas em degrau
    let side = '';
    for (const [x, dir] of [[30, 1], [170, -1]]) {
      for (let k = 0; k < 3; k++) {
        const xx = x + dir * k * 3.2;
        side += `M${f1(xx)} ${86 + k * 6}L${f1(xx)} ${194 - k * 6}`;
      }
      side += `M${x - dir * 2} 80L${x + dir * 8} 80M${x - dir * 2} 200L${x + dir * 8} 200`;
    }
    // losangos esmeralda ao lado do medalhão
    const diamond = (x) => `M${x} 128L${x + 8} 140L${x} 152L${x - 8} 140Z`;
    // marcas em volta do medalhão
    const ticks = sunburst(cx, cy, 24, 39, 45, 0.5);
    return (
      '<defs>' +
      '<clipPath id="oh-deco-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<linearGradient id="oh-deco-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset=".5" stop-color="${INK2}"/><stop offset="1" stop-color="${INK}"/></linearGradient>` +
      `<linearGradient id="oh-deco-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${GOLD_HI}"/><stop offset=".55" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD_LO}"/></linearGradient>` +
      `<radialGradient id="oh-deco-emer" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#1c7a5c"/><stop offset=".7" stop-color="${EMER}"/><stop offset="1" stop-color="${EMER2}"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-deco-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-deco-bg)"/>' +
      // raios de sol finos (alternando dois pesos)
      `<path d="${sunburst(cx, cy, 36, 48, 200)}" stroke="${GOLD}" stroke-opacity=".2" stroke-width=".7" fill="none"/>` +
      `<path d="${sunburst(cx, cy, 36, 52, 200, 0.5)}" stroke="${GOLD}" stroke-opacity=".1" stroke-width="2.2" fill="none"/>` +
      // leques em cima e embaixo
      `<g stroke="${GOLD}" stroke-width=".9" fill="none">` +
      `<path d="M${cx - 44} 14A44 44 0 0 0 ${cx + 44} 14Z" fill="${INK}" stroke="none"/>` +
      `<path d="${fanTop}"/>` +
      `<g transform="rotate(180 ${cx} ${cy})"><path d="M${cx - 44} 14A44 44 0 0 0 ${cx + 44} 14Z" fill="${INK}" stroke="none"/><path d="${fanTop}"/></g>` +
      '</g>' +
      `<path d="M${cx - 8} 14A8 8 0 0 0 ${cx + 8} 14Z" fill="url(#oh-deco-gold)"/>` +
      `<path d="M${cx - 8} 266A8 8 0 0 1 ${cx + 8} 266Z" fill="url(#oh-deco-gold)"/>` +
      // chevrons em cima e (espelhados) embaixo
      `<g stroke="${GOLD}" stroke-width="1.1" fill="none" stroke-linejoin="miter">` +
      `<path d="${chev}"/><g transform="rotate(180 ${cx} ${cy})"><path d="${chev}"/></g>` +
      `<path d="${side}" stroke-width=".8" stroke-opacity=".85"/>` +
      '</g>' +
      // moldura em degraus: fio grosso + fio fino
      `<path d="${stepped(cx, cy, 80, 120, 4, 3)}" fill="none" stroke="${GOLD}" stroke-width="1.4"/>` +
      `<path d="${stepped(cx, cy, 75, 115, 4, 3)}" fill="none" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".6"/>` +
      // losangos
      `<path d="${diamond(56)}${diamond(144)}" fill="url(#oh-deco-emer)" stroke="${GOLD}" stroke-width="1"/>` +
      `<path d="M40 140L48 140M152 140L160 140" stroke="${GOLD}" stroke-width=".8"/>` +
      // medalhão
      `<path d="${ticks}" stroke="${GOLD}" stroke-width="1.1"/>` +
      `<circle cx="${cx}" cy="${cy}" r="36" fill="${INK}" stroke="url(#oh-deco-gold)" stroke-width="2.2"/>` +
      `<circle cx="${cx}" cy="${cy}" r="30.5" fill="url(#oh-deco-emer)" stroke="${GOLD}" stroke-width=".8"/>` +
      `<path d="${sunburst(cx, cy, 16, 22, 30)}" stroke="${GOLD}" stroke-opacity=".35" stroke-width=".6"/>` +
      `<text x="${cx}" y="${cy + 9.5}" text-anchor="middle" font-family="${SERIF}" font-size="27" font-weight="700" letter-spacing="1.5" fill="url(#oh-deco-gold)">OH</text>` +
      `<path d="M${cx - 14} ${cy + 15}L${cx + 14} ${cy + 15}" stroke="${GOLD}" stroke-width=".7"/>` +
      // fio interno junto à borda
      `<rect x="15.5" y="15.5" width="169" height="249" rx="9" fill="none" stroke="${GOLD}" stroke-opacity=".5" stroke-width=".7"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: convite de Gatsby — laca preta, raios e leques em ouro, moldura dupla em degrau ----
  const FACE_BG = (() => {
    const corner =
      `<path d="M188 12L188 60A48 48 0 0 1 140 12Z" fill="${GOLD}" fill-opacity=".08"/>` +
      `<path d="${fan(188, 12, 48, Math.PI / 2, Math.PI, 8, [0.38, 0.68, 1])}" fill="none" stroke="${GOLD}" stroke-opacity=".75" stroke-width=".9"/>` +
      `<path d="M188 12L188 28A16 16 0 0 1 172 12Z" fill="url(#oh-deco-fgold)"/>`;
    // chevrons acima e abaixo do naipe central
    const chev = 'M78 214L100 224L122 214M84 221L100 229L116 221';
    return (
      '<g><defs>' +
      '<clipPath id="oh-deco-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-deco-fbg" cx="50%" cy="52%" r="70%"><stop offset="0" stop-color="#211c10"/><stop offset=".55" stop-color="${INK2}"/><stop offset="1" stop-color="${INK}"/></radialGradient>` +
      `<linearGradient id="oh-deco-fgold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${GOLD_HI}"/><stop offset="1" stop-color="${GOLD_LO}"/></linearGradient>` +
      '</defs><g clip-path="url(#oh-deco-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-deco-fbg)"/>' +
      // raios de sol em dois pesos saindo do naipe central
      `<path d="${sunburst(100, 146, 36, 58, 150)}" stroke="${GOLD}" stroke-opacity=".3" stroke-width=".7" fill="none"/>` +
      `<path d="${sunburst(100, 146, 36, 64, 150, 0.5)}" stroke="${GOLD}" stroke-opacity=".1" stroke-width="2.4" fill="none"/>` +
      `<circle cx="100" cy="146" r="54" fill="none" stroke="${GOLD}" stroke-opacity=".45" stroke-width=".8"/>` +
      `<circle cx="100" cy="146" r="58" fill="none" stroke="${GOLD}" stroke-opacity=".22" stroke-width=".5"/>` +
      corner +
      `<g transform="rotate(180 100 140)">${corner}</g>` +
      `<path d="${chev}" fill="none" stroke="${GOLD}" stroke-opacity=".6" stroke-width="1"/>` +
      '</g></g>'
    );
  })();

  const FACE_FRAME =
    `<g fill="none" stroke="${GOLD}"><path d="${stepped(100, 140, 84, 124, 3, 3)}" stroke-width="1.3"/>` +
    `<path d="${stepped(100, 140, 80, 120, 3, 3)}" stroke-opacity=".55" stroke-width=".6"/></g>`;

  // Emblema (caixa 40×40): sol nascente com raios sobre uma base em degraus, todo em ouro
  const EMBLEM =
    '<g>' +
    `<path d="${(() => {
      // raios só acima do horizonte
      let d = '';
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (Math.PI * (i + 0.5)) / 7.5 + 0.1;
        d += `M${f1(20 + Math.cos(a) * 12.5)} ${f1(25 + Math.sin(a) * 12.5)}L${f1(20 + Math.cos(a) * 18.5)} ${f1(25 + Math.sin(a) * 18.5)}`;
      }
      return d;
    })()}" stroke="${GOLD}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M10 25A10 10 0 0 1 30 25Z" fill="${GOLD_HI}"/>` +
    `<path d="M5 26H35V29.5H5ZM9 31H31V34.5H9ZM13 36H27V39H13Z" fill="${GOLD}"/>` +
    '</g>';

  ART.deco = {
    frame: { paper: INK, border: GOLD_LO },
    face: {
      paper: INK,
      // borda escura: o contorno dourado grosso da manilha continua se destacando
      border: '#2b2619',
      innerOpacity: 0,
      watermark: 0.07,
      // joias sobre laca: platina, rubi, esmeralda e ouro (ouros = ouro)
      suits: { espadas: '#e4e7ee', copas: '#ff4f66', paus: '#3fd49a', ouros: '#f2cd5c' },
      glow: true,
      font: SERIF,
      outline: true,
      outlineColor: INK,
      background: FACE_BG,
      frame: FACE_FRAME,
      emblem: EMBLEM,
    },
    back() {
      return BACK;
    },
  };
})();
