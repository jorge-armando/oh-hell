/* Baralho "Noir" do Oh Hell — filme policial dos anos 1940.
   Verso: escritório no escuro, luz da rua entrando pela persiana em faixas, chuva fina, silhueta
   de detetive de chapéu fedora com o cigarro aceso e a fumaça subindo, título "OH" prateado e
   granulação de filme. Frente: fotograma em carvão com faixas fortes de luz da persiana,
   grão, chuva e fumaça; naipes em branco e prata com copas e ouros em vermelho-sangue, índices
   de máquina de escrever. Auto-registro em window.SKIN_ART.noir. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const BLACK = '#0b0b0c', SILVER = '#c9c9c9', SILVER_HI = '#f2f2f0', SILVER_LO = '#7a7a7a';
  const RED = '#9e1b1b';
  const SERIF = "Georgia, 'Times New Roman', serif";
  const MONO = "'Courier New', Courier, monospace";
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  // Faixas da persiana: n paralelogramos inclinados (sobe dy da esquerda para a direita).
  function blinds(x0, x1, y0, n, gap, h, dy) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const y = y0 + i * gap;
      d += `M${x0} ${f1(y)}L${x1} ${f1(y - dy)}L${x1} ${f1(y - dy + h)}L${x0} ${f1(y + h)}Z`;
    }
    return d;
  }

  // Chuva: traços finos inclinados, posições fixas (semente).
  function rain(n, seed) {
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let d = '';
    for (let i = 0; i < n; i++) {
      const x = 14 + rnd() * 178, y = 14 + rnd() * 240, l = 8 + rnd() * 14;
      d += `M${f1(x)} ${f1(y)}l${f1(-l * 0.22)} ${f1(l)}`;
    }
    return d;
  }

  // Fumaça: curva sinuosa subindo de (x, y).
  function smoke(x, y, h, amp, turns) {
    let d = `M${f1(x)} ${f1(y)}`;
    const seg = h / turns;
    for (let i = 0; i < turns; i++) {
      const s = i % 2 ? -1 : 1;
      const k = 1 + i * 0.35;
      d += `q${f1(s * amp * k)} ${f1(-seg / 2)} 0 ${f1(-seg)}`;
    }
    return d;
  }

  function build() {
    // silhueta: sobretudo de gola levantada, cabeça e fedora
    const figure =
      'M36 268C40 238 52 222 70 214L84 206L88 196L112 196L116 206L130 214C148 222 160 238 164 268Z' + // ombros e gola
      'M86 200C84 186 86 172 100 170C114 172 116 186 114 200Z' + // cabeça
      'M62 168C76 160 124 160 138 168C128 172 114 173 100 173C86 173 72 172 62 168Z' + // aba
      'M80 166C79 152 82 140 86 136C92 141 108 141 114 136C118 140 121 152 120 166C108 168 92 168 80 166Z'; // copa
    return (
      '<defs>' +
      '<clipPath id="oh-noir-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<linearGradient id="oh-noir-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1d1f"/><stop offset="1" stop-color="${BLACK}"/></linearGradient>` +
      '<linearGradient id="oh-noir-light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".3"/><stop offset=".6" stop-color="#ffffff" stop-opacity=".1"/><stop offset="1" stop-color="#ffffff" stop-opacity=".02"/></linearGradient>' +
      `<linearGradient id="oh-noir-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SILVER_HI}"/><stop offset=".6" stop-color="${SILVER}"/><stop offset="1" stop-color="${SILVER_LO}"/></linearGradient>` +
      '<radialGradient id="oh-noir-halo" cx="100" cy="176" r="78" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e9e9e4" stop-opacity=".3"/><stop offset=".55" stop-color="#e9e9e4" stop-opacity=".08"/><stop offset="1" stop-color="#e9e9e4" stop-opacity="0"/></radialGradient>' +
      '<pattern id="oh-noir-grain" width="7" height="7" patternUnits="userSpaceOnUse">' +
      '<rect x="1" y="2" width=".8" height=".8" fill="#fff" fill-opacity=".09"/><rect x="5" y="5" width=".7" height=".7" fill="#fff" fill-opacity=".07"/>' +
      '<rect x="3.5" y=".5" width=".8" height=".8" fill="#000" fill-opacity=".25"/><rect x=".5" y="5.5" width=".7" height=".7" fill="#000" fill-opacity=".2"/></pattern>' +
      '</defs>' +
      '<g clip-path="url(#oh-noir-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-noir-bg)"/>' +
      // luz da rua pela persiana
      `<path id="oh-noir-blinds" d="${blinds(12, 188, 92, 8, 21, 11, 44)}" fill="url(#oh-noir-light)"/>` +
      // chuva no vidro
      `<path d="${rain(46, 11)}" stroke="#d6dade" stroke-opacity=".16" stroke-width=".6" stroke-linecap="round"/>` +
      // luz do poste atrás do detetive (recorta a silhueta)
      '<circle cx="100" cy="176" r="78" fill="url(#oh-noir-halo)"/>' +
      // detetive
      `<path d="${figure}" fill="#050505"/>` +
      // a persiana também risca a silhueta, bem de leve
      `<path d="${blinds(12, 188, 92, 8, 21, 11, 44)}" fill="#ffffff" fill-opacity=".045"/>` +
      // contraluz no ombro e na aba
      `<path d="M130 214C148 222 160 238 164 268M138 168C128 172 114 173 100 173" fill="none" stroke="${SILVER}" stroke-opacity=".45" stroke-width=".9"/>` +
      // cigarro, brasa e fumaça
      '<path d="M108 191L121 188" stroke="#e8e6e0" stroke-width="2" stroke-linecap="round"/>' +
      `<circle cx="121.5" cy="187.8" r="1.6" fill="#ff5a2a"/><circle cx="121.5" cy="187.8" r="4" fill="#ff5a2a" fill-opacity=".18"/>` +
      `<g fill="none" stroke="#dcdcdc" stroke-linecap="round">` +
      `<path d="${smoke(122, 185, 96, 3.5, 6)}" stroke-opacity=".38" stroke-width="1.3"/>` +
      `<path d="${smoke(124, 182, 120, 6, 6)}" stroke-opacity=".16" stroke-width="3"/>` +
      `<path d="${smoke(121, 180, 70, -5, 4)}" stroke-opacity=".12" stroke-width="5"/>` +
      '</g>' +
      // título
      `<text x="100" y="62" text-anchor="middle" font-family="${SERIF}" font-size="36" font-weight="700" letter-spacing="7" fill="url(#oh-noir-silver)">OH</text>` +
      `<path d="M58 72H142" stroke="${SILVER}" stroke-opacity=".55" stroke-width=".7"/>` +
      `<text x="100" y="84" text-anchor="middle" font-family="${MONO}" font-size="7.5" font-weight="700" letter-spacing="2.4" fill="${SILVER}" fill-opacity=".8">CASO Nº 13</text>` +
      // granulação de filme
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-noir-grain)"/>' +
      // moldura prateada
      `<rect x="17" y="17" width="166" height="246" rx="8" fill="none" stroke="${SILVER}" stroke-opacity=".55" stroke-width="1"/>` +
      `<rect x="20.5" y="20.5" width="159" height="239" rx="6" fill="none" stroke="${SILVER}" stroke-opacity=".22" stroke-width=".6"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: fotograma de filme — carvão, persiana forte, grão e fumaça; índices prateados ----
  const CHAR = '#151517';
  const FACE_BG = (() => {
    const corner = `<g fill="none" stroke="#d8d8d8" stroke-linecap="round"><path d="${smoke(176, 74, 56, 3, 4)}" stroke-opacity=".3" stroke-width="1"/><path d="${smoke(168, 66, 46, -4, 3)}" stroke-opacity=".12" stroke-width="2.6"/></g>`;
    return (
      '<g><defs>' +
      '<clipPath id="oh-noir-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      // luz da rua vindo do alto à esquerda
      `<radialGradient id="oh-noir-fbg" cx="22%" cy="18%" r="95%"><stop offset="0" stop-color="#3a3b3e"/><stop offset=".5" stop-color="#1f2022"/><stop offset="1" stop-color="${BLACK}"/></radialGradient>` +
      '<linearGradient id="oh-noir-fblind" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".2"/><stop offset=".55" stop-color="#ffffff" stop-opacity=".1"/><stop offset="1" stop-color="#ffffff" stop-opacity=".03"/></linearGradient>' +
      '<pattern id="oh-noir-fgrain" width="7" height="7" patternUnits="userSpaceOnUse">' +
      '<rect x="1" y="2" width=".8" height=".8" fill="#fff" fill-opacity=".1"/><rect x="5" y="5" width=".7" height=".7" fill="#fff" fill-opacity=".07"/>' +
      '<rect x="3.5" y=".5" width=".8" height=".8" fill="#000" fill-opacity=".35"/></pattern>' +
      '</defs><g clip-path="url(#oh-noir-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-noir-fbg)"/>' +
      // faixas fortes da persiana
      `<path d="${blinds(12, 188, 34, 13, 21, 10, 64)}" fill="url(#oh-noir-fblind)"/>` +
      // chuva fina
      `<path d="${rain(18, 29)}" stroke="#d6dade" stroke-opacity=".13" stroke-width=".6" stroke-linecap="round"/>` +
      corner +
      `<g transform="rotate(180 100 140)">${corner}</g>` +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-noir-fgrain)"/>' +
      '</g></g>'
    );
  })();

  // moldura de fotograma: fio prateado duplo e cantoneiras
  const FACE_FRAME =
    `<g fill="none" stroke="${SILVER}"><rect x="16" y="16" width="168" height="248" rx="9" stroke-opacity=".6" stroke-width="1"/>` +
    '<rect x="19.5" y="19.5" width="161" height="241" rx="7" stroke-opacity=".22" stroke-width=".5"/>' +
    '<path d="M24 34V24H34M166 24H176V34M176 246V256H166M34 256H24V246" stroke-opacity=".85" stroke-width="1.4"/></g>';

  // Emblema (caixa 40×40): fedora prateado com fita vermelha
  const EMBLEM =
    '<g>' +
    `<path d="M2 28C10 23 30 23 38 28C32 31 26 32 20 32C14 32 8 31 2 28Z" fill="${SILVER}"/>` +
    `<path d="M10.5 26C10 18 12 11 14 8.5C17 11 23 11 26 8.5C28 11 30 18 29.5 26C23 27 17 27 10.5 26Z" fill="${SILVER_HI}"/>` +
    `<path d="M10.6 21.5C17 22.6 23 22.6 29.4 21.5L29.5 25.4C23 26.4 17 26.4 10.5 25.4Z" fill="${RED}"/>` +
    '</g>';

  ART.noir = {
    frame: { paper: '#0e0e0f', border: '#6b6b6b' },
    face: {
      paper: CHAR,
      // borda grafite: o contorno dourado da manilha é a única cor quente na borda
      border: '#3c3c3e',
      innerOpacity: 0,
      watermark: 0.06,
      // preto e branco + vermelho-sangue
      suits: { espadas: '#f4f4f0', paus: '#a9aeb5', copas: '#ff3b3b', ouros: '#d42a2a' },
      glow: false,
      font: MONO,
      outline: true,
      outlineColor: CHAR,
      background: FACE_BG,
      frame: FACE_FRAME,
      emblem: EMBLEM,
    },
    back() {
      return BACK;
    },
  };
})();
