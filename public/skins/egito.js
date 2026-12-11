/* Skin "Egito" do Oh Hell — pintura de tumba do Antigo Egito.
   Verso: teto de tumba em lápis-lazúli com estrelas de ouro, faixas de flores de lótus em cima e
   embaixo, colunas de hieróglifos (formas abstratas, sem texto real) nas laterais, disco solar
   alado, Olho de Hórus ao centro e a pirâmide com o piramídion brilhando sobre a areia.
   Frente: parede pintada de tumba — arenito quente, frisos largos (blocos coloridos + kheker) em
   cima e embaixo, grande cartucho real de ouro e lápis no meio, coluna de hieróglifos nas laterais
   e naipes em lápis, terracota, preto e ocre. Borda externa em lápis escuro.
   Auto-registro em window.SKIN_ART.egito. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const LAPIS = '#14306b', LAPIS2 = '#0c1f4a', LAPIS3 = '#1f428c', GOLD = '#e3b94a', GOLD2 = '#b08a32', GOLD3 = '#f7dc8a';
  const SAND = '#f2e3b8', TURQ = '#2fa59a', TERRA = '#b4502e';
  const SERIF = "'Times New Roman', Times, 'Liberation Serif', serif";
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  function star5(cx, cy, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.42 : r;
      d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rr) + ' ' + f1(cy + Math.sin(a) * rr);
    }
    return d + 'Z';
  }

  // Faixa de lótus: flores abertas alternando com botões, ligadas por guirlanda. Base em y.
  function lotusBand(y) {
    let gold = '', turq = '', terra = '', garland = '';
    const xs = [];
    for (let x = 22; x <= 178; x += 15.6) xs.push(x);
    xs.forEach((x, i) => {
      if (i % 2 === 0) {
        turq += `M${f1(x)} ${y}C${f1(x - 4)} ${y - 6} ${f1(x - 3)} ${y - 12} ${f1(x)} ${y - 16}C${f1(x + 3)} ${y - 12} ${f1(x + 4)} ${y - 6} ${f1(x)} ${y}Z`;
        gold += `M${f1(x)} ${y}C${f1(x - 6)} ${y - 3} ${f1(x - 9)} ${y - 8} ${f1(x - 8)} ${y - 13}C${f1(x - 5)} ${y - 9} ${f1(x - 3)} ${y - 5} ${f1(x)} ${y}Z`;
        gold += `M${f1(x)} ${y}C${f1(x + 6)} ${y - 3} ${f1(x + 9)} ${y - 8} ${f1(x + 8)} ${y - 13}C${f1(x + 5)} ${y - 9} ${f1(x + 3)} ${y - 5} ${f1(x)} ${y}Z`;
      } else {
        terra += `M${f1(x)} ${y - 1}C${f1(x - 3.2)} ${y - 4} ${f1(x - 3)} ${y - 8} ${f1(x)} ${y - 11}C${f1(x + 3)} ${y - 8} ${f1(x + 3.2)} ${y - 4} ${f1(x)} ${y - 1}Z`;
      }
      if (i) garland += `M${f1(xs[i - 1])} ${y}Q${f1((xs[i - 1] + x) / 2)} ${y + 4} ${f1(x)} ${y}`;
    });
    return (
      `<path d="${garland}" fill="none" stroke="${GOLD}" stroke-width="1"/>` +
      `<path d="${gold}" fill="${GOLD}"/><path d="${turq}" fill="${TURQ}" stroke="${GOLD}" stroke-width=".5"/><path d="${terra}" fill="${TERRA}" stroke="${GOLD}" stroke-width=".5"/>`
    );
  }

  // Hieróglifos abstratos (traço), centrados em (x, y), cabem numa caixa ~12x14.
  const GLYPHS = [
    (x, y) => `M${x - 4} ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M${x - 0.8} ${y}h1.6`, // sol
    (x, y) => `M${x - 6} ${y - 1}l2 -2l2 2l2 -2l2 2l2 -2l2 2M${x - 6} ${y + 3}l2 -2l2 2l2 -2l2 2l2 -2l2 2`, // água
    (x, y) => `M${x} ${y + 6}V${y - 6}Q${x + 5} ${y - 3} ${x} ${y + 1}`, // junco
    (x, y) => `M${x} ${y - 6.5}c-3 0 -3 5.5 0 5.5c3 0 3 -5.5 0 -5.5M${x - 4.5} ${y}h9M${x} ${y - 1}v7.5`, // ankh
    (x, y) => `M${x - 5.5} ${y + 3}a5.5 5.5 0 0 1 11 0Z`, // pão
    (x, y) => `M${x - 6} ${y}q6 -6 12 0q-6 5 -12 0M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0`, // olho
    (x, y) => `M${x - 5} ${y + 5}L${x - 1} ${y - 1}Q${x + 1} ${y - 6} ${x + 5} ${y - 4}L${x + 2} ${y - 1}L${x + 4} ${y + 5}`, // ave
    (x, y) => `M${x} ${y - 6}v12M${x - 4} ${y - 4}h8M${x - 4} ${y - 1}h8M${x - 4} ${y + 2}h8`, // djed
    (x, y) => `M${x - 6} ${y + 3}q2 -6 4 0t4 0t4 0`, // serpente
    (x, y) => `M${x - 3.5} ${y - 6}h7v12h-7ZM${x - 3.5} ${y + 3}h7`, // cartucho
  ];
  function glyphColumn(x, order) {
    let d = '';
    for (let i = 0; i < 11; i++) d += GLYPHS[order[i % order.length]](x, 50 + i * 18);
    return d;
  }

  // Olho de Hórus (wedjat): sobrancelha, olho amendoado, gota e espiral.
  function wedjat(cx, cy, s) {
    const p = (x, y) => `${f1(cx + x * s)} ${f1(cy + y * s)}`;
    return {
      brow: `M${p(-42, -12)}Q${p(-4, -35)} ${p(44, -20)}Q${p(47, -17)} ${p(43, -14.5)}Q${p(-4, -26)} ${p(-39, -8)}Q${p(-44, -9)} ${p(-42, -12)}Z`,
      eye: `M${p(-38, 2)}Q${p(-2, -22)} ${p(36, 0)}Q${p(-2, 16)} ${p(-38, 2)}Z`,
      liner: `M${p(36, 0)}L${p(52, 0)}`,
      drop: `M${p(-14, 12)}L${p(-20, 40)}`,
      tail: `M${p(2, 13)}Q${p(8, 30)} ${p(24, 34)}Q${p(38, 37)} ${p(37, 25)}Q${p(35, 16)} ${p(27, 21)}`,
      iris: [cx - 1 * s, cy - 2 * s, 10.5 * s],
    };
  }

  function build() {
    // teto estrelado
    let stars = '';
    for (let row = 0, y = 48; y <= 236; y += 17, row++) {
      for (let x = 46 + (row % 2 ? 9 : 0); x <= 156; x += 18) stars += star5(x, y, 3);
    }
    // asas do disco solar (esquerda; a direita é espelhada)
    const wingRows =
      `<path d="M92 58C76 50 58 47 42 51L44 57C60 54 76 56 92 63Z" fill="${GOLD}"/>` +
      `<path d="M92 63C76 56 60 54 44 57L48 63C62 61 76 63 92 68Z" fill="${TURQ}"/>` +
      `<path d="M92 68C76 63 62 61 48 63L54 71C66 68 78 70 92 73Z" fill="${LAPIS3}"/>`;
    let feathers = '';
    for (let x = 50; x <= 88; x += 4.2) feathers += `M${f1(x)} ${f1(52 + (90 - x) * 0.05)}L${f1(x + 1.5)} ${f1(74 - (90 - x) * 0.04)}`;
    const wing =
      `<g clip-path="url(#oh-egito-wing)">${wingRows}<path d="${feathers}" stroke="${LAPIS2}" stroke-opacity=".55" stroke-width=".7"/></g>` +
      `<path d="M92 58C76 50 58 47 42 51L44 57L48 63L54 71C66 68 78 70 92 73" fill="none" stroke="${GOLD2}" stroke-width=".8"/>`;
    // cursos de pedra da pirâmide
    let courses = '';
    for (let y = 192; y < 232; y += 7) {
      const hw = (58 * (y - 176)) / 56;
      courses += `M${f1(100 - hw)} ${y}H${f1(100 + hw)}`;
    }
    const E = wedjat(100, 128, 1);

    return (
      '<defs>' +
      '<clipPath id="oh-egito-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      '<clipPath id="oh-egito-wing"><path d="M92 58C76 50 58 47 42 51L44 57L48 63L54 71C66 68 78 70 92 73Z"/></clipPath>' +
      `<linearGradient id="oh-egito-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LAPIS3}"/><stop offset=".5" stop-color="${LAPIS}"/><stop offset="1" stop-color="${LAPIS2}"/></linearGradient>` +
      `<linearGradient id="oh-egito-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD3}"/><stop offset=".55" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD2}"/></linearGradient>` +
      `<radialGradient id="oh-egito-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".3"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-egito-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-egito-bg)"/>' +
      `<path d="${stars}" fill="${GOLD}" fill-opacity=".42"/>` +
      // faixas de lótus
      `<rect x="12" y="12" width="176" height="27" fill="${LAPIS2}"/>` +
      `<rect x="12" y="241" width="176" height="27" fill="${LAPIS2}"/>` +
      lotusBand(34) +
      `<g transform="rotate(180 100 140)">${lotusBand(34)}</g>` +
      `<path d="M12 39.5H188M12 240.5H188" stroke="${TERRA}" stroke-width="1.6"/>` +
      `<path d="M12 42H188M12 238H188" stroke="${GOLD}" stroke-width=".8"/>` +
      // colunas de hieróglifos
      `<path d="M16.5 43V237M35.5 43V237M164.5 43V237M183.5 43V237" stroke="${GOLD}" stroke-opacity=".7" stroke-width=".8"/>` +
      `<path d="${glyphColumn(26, [0, 6, 3, 1, 5, 2, 7, 4, 9, 8])}${glyphColumn(174, [5, 2, 8, 0, 4, 7, 1, 6, 3, 9])}" fill="none" stroke="${GOLD}" stroke-opacity=".85" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      // disco solar alado
      '<circle cx="100" cy="62" r="24" fill="url(#oh-egito-halo)"/>' +
      wing +
      `<g transform="translate(200 0) scale(-1 1)">${wing}</g>` +
      `<path d="M89 70q-3 -6 1 -9q3 2 1 5M111 70q3 -6 -1 -9q-3 2 -1 5" fill="none" stroke="${GOLD}" stroke-width="1.4" stroke-linecap="round"/>` +
      `<circle cx="100" cy="61" r="9.5" fill="${TERRA}" stroke="url(#oh-egito-gold)" stroke-width="2"/>` +
      `<circle cx="97" cy="58" r="3" fill="${GOLD3}" fill-opacity=".35"/>` +
      // Olho de Hórus
      '<circle cx="100" cy="130" r="46" fill="url(#oh-egito-halo)"/>' +
      `<path d="${E.brow}" fill="url(#oh-egito-gold)"/>` +
      `<path d="${E.eye}" fill="${SAND}" stroke="url(#oh-egito-gold)" stroke-width="3.6" stroke-linejoin="round"/>` +
      `<circle cx="${f1(E.iris[0])}" cy="${f1(E.iris[1])}" r="${f1(E.iris[2])}" fill="${LAPIS2}" stroke="${GOLD}" stroke-width="1.6"/>` +
      `<circle cx="${f1(E.iris[0] + 3)}" cy="${f1(E.iris[1] - 3)}" r="2.4" fill="${SAND}" fill-opacity=".8"/>` +
      `<path d="${E.liner}${E.drop}${E.tail}" fill="none" stroke="url(#oh-egito-gold)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      // pirâmide, piramídion e areia
      `<path d="M100 176L42 232H100Z" fill="${GOLD}"/>` +
      `<path d="M100 176L158 232H100Z" fill="${GOLD2}"/>` +
      `<path d="${courses}" stroke="${LAPIS2}" stroke-opacity=".22" stroke-width=".7"/>` +
      `<path d="M100 176L92.3 183.4H107.7Z" fill="${GOLD3}"/>` +
      `<path d="M100 176V232" stroke="${LAPIS2}" stroke-opacity=".25" stroke-width=".6"/>` +
      `<path d="M36 236Q66 226 100 231T164 234V238H36Z" fill="#c99a45"/>` +
      `<path d="${star5(100, 168, 2.2)}" fill="${GOLD3}"/>` +
      // moldura
      `<rect x="15.5" y="15.5" width="169" height="249" rx="9" fill="none" stroke="url(#oh-egito-gold)" stroke-width="1.6"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: parede pintada de tumba ----
  // Fundo de arenito quente, frisos largos em cima e embaixo (do lado oposto ao índice), grande
  // cartucho real dominando o meio e coluna de hieróglifos nas laterais livres. Borda externa em
  // lápis escuro para o contorno dourado da manilha continuar saltando aos olhos.
  const BLACK = '#1c1a17', BASE = '#ecd49a';
  const FACE_BG = (() => {
    // friso: x 70..188, y 12..61
    const X0 = 70, X1 = 188;
    const cols = [TERRA, TURQ, GOLD, LAPIS];
    let blocks = '', kheker = '';
    for (let x = X0 + 1, k = 0; x < X1; x += 10, k++) blocks += `<rect x="${x}" y="14" width="9" height="7.5" fill="${cols[k % 4]}"/>`;
    const kc = [TURQ, TERRA, '#e0a93a'];
    for (let x = X0 + 2, k = 0; x < X1 - 4; x += 9, k++) {
      kheker += `<path d="M${x + 1.5} 52V38.5C${x + 1.5} 34 ${x} 33 ${x + 4} 29C${x + 8} 33 ${x + 6.5} 34 ${x + 6.5} 38.5V52Z" fill="${kc[k % 3]}" stroke="${GOLD3}" stroke-width=".8"/>` +
        `<path d="M${x + 1.5} 42H${x + 6.5}M${x + 1.5} 46H${x + 6.5}" stroke="${BLACK}" stroke-opacity=".55" stroke-width=".9"/>`;
    }
    let glyphs = '';
    [3, 6, 0, 5, 7].forEach((g, i) => (glyphs += GLYPHS[g](175, 82 + i * 18)));
    const SIDE =
      `<rect x="${X0}" y="12" width="${X1 - X0}" height="49" fill="${BLACK}"/>` +
      blocks +
      `<rect x="${X0}" y="22.5" width="${X1 - X0}" height="3" fill="${GOLD}"/>` +
      `<rect x="${X0}" y="26.5" width="${X1 - X0}" height="26.5" fill="${LAPIS2}"/>` +
      kheker +
      `<rect x="${X0}" y="53" width="${X1 - X0}" height="3" fill="${GOLD}"/>` +
      `<rect x="${X0}" y="56" width="${X1 - X0}" height="3.2" fill="${TERRA}"/>` +
      `<rect x="${X0 - 3}" y="12" width="3.2" height="49" fill="${GOLD}"/>` +
      `<path d="M${X0 - 4.5} 12V61.5H${X1}" fill="none" stroke="${BLACK}" stroke-width="1.2"/>` +
      // coluna de hieróglifos em tinta de lápis
      `<path d="M166 70V170M184 70V170" stroke="${LAPIS}" stroke-opacity=".45" stroke-width=".7"/>` +
      `<path d="${glyphs}" fill="none" stroke="${LAPIS}" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    // fibras leves do reboco/papiro
    let fib = '';
    for (let y = 66; y < 216; y += 7) fib += `M12 ${y}Q100 ${y + (y % 3) - 1} 188 ${y + 0.5}`;
    // cartucho real em volta do naipe
    const cart = 'M96 64H104A50 50 0 0 1 154 114V158A50 50 0 0 1 104 208H96A50 50 0 0 1 46 158V114A50 50 0 0 1 96 64Z';
    return (
      '<g><defs>' +
      '<clipPath id="oh-egito-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-egito-fbg" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="#f1dca6"/><stop offset=".7" stop-color="${BASE}"/><stop offset="1" stop-color="#d6b46a"/></radialGradient>` +
      '</defs><g clip-path="url(#oh-egito-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-egito-fbg)"/>' +
      `<path d="${fib}" fill="none" stroke="#a88346" stroke-opacity=".12" stroke-width=".8"/>` +
      `<path d="${cart}" fill="#f8ecca" stroke="${LAPIS}" stroke-width="7.5"/>` +
      `<path d="${cart}" fill="none" stroke="${GOLD}" stroke-width="4"/>` +
      `<path d="M70 210.5H130" stroke="${LAPIS}" stroke-width="7.5" stroke-linecap="round"/>` +
      `<path d="M70 210.5H130" stroke="${GOLD}" stroke-width="3.6" stroke-linecap="round"/>` +
      SIDE +
      `<g transform="rotate(180 100 140)">${SIDE}</g>` +
      '</g></g>'
    );
  })();

  const FACE_FRAME =
    `<g fill="none"><rect x="13" y="13" width="174" height="254" rx="11" stroke="${BLACK}" stroke-opacity=".8" stroke-width="1.6"/></g>`;

  ART.egito = {
    frame: { paper: SAND, border: '#a8822f' },
    face: {
      paper: LAPIS2,
      border: BLACK,
      innerOpacity: 0,
      watermark: 0.05,
      // lápis, terracota, preto e ocre — tintas das pinturas de tumba, legíveis no arenito
      suits: { paus: '#1d3f8f', copas: '#b03a1e', espadas: BLACK, ouros: '#9a6200' },
      glow: false,
      font: SERIF,
      outline: true,
      outlineColor: BASE,
      background: FACE_BG,
      frame: FACE_FRAME,
      emblem: '', // o friso ocupa o topo; sem emblema
    },
    back() {
      return BACK;
    },
  };
})();
