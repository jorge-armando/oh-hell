/* Skin "Nórdico" do Oh Hell — pedra rúnica e escudo viking.
   Verso: ardósia com aurora boreal e estrelas, fiordes ao fundo, moldura de fitas entrelaçadas
   (cada cruzamento alterna por cima/por baixo) com nós de laço nos cantos, anel de runas do
   futhark antigo em volta de um escudo redondo de tábuas pintadas com umbo de ferro e a placa
   entalhada "OH". Frente: pedra de ardósia com moldura de fitas entalhadas, faixa de runas em
   volta do naipe, nós de laço nos cantos e naipes em osso, vermelho-sangue, verde-pinho e azul-mar. Auto-registro em window.SKIN_ART.norse. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const SLATE = '#16222b', SLATE_DK = '#0c141a', SLATE_LT = '#24343f';
  const BONE = '#e9e4d8', BONE_DK = '#b9b1a0', TEAL = '#7fd1c7', TEAL_DK = '#2b5d63';
  const IRON = '#8e9aa1', IRON_DK = '#3a454c', AUR_G = '#5fe0a0', AUR_V = '#9a7fe0';
  const SERIF = "Georgia, 'Times New Roman', serif";
  const IDX = "'Palatino Linotype', Palatino, 'Book Antiqua', 'Times New Roman', serif";
  const TAU = Math.PI * 2;
  const P = (n) => (Math.round(n * 10) / 10).toString();

  // Runas do futhark antigo (traços numa caixa 6x10). Ficam de fora as que grupos extremistas
  // usam como emblema (sowilo, tiwaz, algiz, othala).
  const RUNES = [
    'M1 0V10M1 3L5 0M1 6.5L5 3.5', // fehu
    'M1 10V0L5 3.5V10', // uruz
    'M1 0V10M1 2.5L4.5 5L1 7.5', // thurisaz
    'M1 0V10M1 0L5 3M1 4L5 7', // ansuz
    'M1 10V0L4.5 2.5L1 5L5 10', // raidho
    'M5 0L1 5L5 10', // kaunan
    'M0 0L6 10M6 0L0 10', // gebo
    'M1 10V0L4.5 2.5L1 5', // wunjo
    'M1 0V10M5 0V10M1 3.5L5 6.5', // hagalaz
    'M3 0V10M0.5 3.5L5.5 6.5', // naudiz
    'M3 0V10', // isaz
    'M3 0L0.5 2.5L3 5M3 5L5.5 7.5L3 10', // jera
    'M3 0V10M3 0L5.5 2.5M3 10L0.5 7.5', // eihwaz
    'M1 0V10M1 0L5 3L5 0M1 10L5 7L5 10', // perthro
    'M1 0V10M1 0L5 2.5L1 5L5 7.5L1 10', // berkano
    'M1 10V0L3 3L5 0V10', // ehwaz
    'M1 10V0L5 4M5 10V0L1 4', // mannaz
    'M1 10V0L5 3', // laguz
    'M3 0.5L5.5 5L3 9.5L0.5 5Z', // ingwaz
    'M0.5 0V10L5.5 0V10L0.5 0', // dagaz
  ];

  // Fita entrelaçada ao longo de um lado: duas senoides opostas que se cruzam a cada meia onda.
  // Devolve { a, b, over } onde over são os trechos de B que passam por cima de A (cruzamentos ímpares).
  // (x0, y0) → (x1, y1) em linha reta, n meias ondas, amplitude A.
  function braid(x0, y0, x1, y1, n, A) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len, nx = -uy, ny = ux;
    const L = len / n;
    const pt = (u, v) => P(x0 + ux * u + nx * v) + ' ' + P(y0 + uy * u + ny * v);
    const c = L * 0.4244, h = (4 / 3) * A; // meia senoide como uma cúbica
    const hump = (sign) => {
      let d = `M${pt(0, 0)}`;
      for (let k = 0; k < n; k++) {
        const s = (k % 2 ? -1 : 1) * sign, u = k * L;
        d += `C${pt(u + c, s * h)} ${pt(u + L - c, s * h)} ${pt(u + L, 0)}`;
      }
      return d;
    };
    // trecho de pico a pico passando pelo cruzamento k (curva em S)
    const cs = L * 0.3634;
    let over = '';
    for (let k = 1; k < n; k += 2) {
      const u = k * L, v0 = -A; // B desce até -A no trecho par antes do cruzamento ímpar
      over += `M${pt(u - L / 2, v0)}C${pt(u - L / 2 + cs, v0)} ${pt(u + L / 2 - cs, -v0)} ${pt(u + L / 2, -v0)}`;
    }
    return { a: hump(1), b: hump(-1), over };
  }

  // Laço de São João (⌘), comum em pedras rúnicas: quadrado com alças nos cantos.
  function looped(cx, cy, a, b) {
    const r = b - a;
    let d = '';
    d += `M${P(cx - b)} ${P(cy - a)}H${P(cx + b)}M${P(cx - b)} ${P(cy + a)}H${P(cx + b)}`;
    d += `M${P(cx - a)} ${P(cy - b)}V${P(cy + b)}M${P(cx + a)} ${P(cy - b)}V${P(cy + b)}`;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      d += `M${P(cx + sx * b)} ${P(cy + sy * a)}A${P(r)} ${P(r)} 0 1 ${sx * sy > 0 ? 1 : 0} ${P(cx + sx * a)} ${P(cy + sy * b)}`;
    }
    return d;
  }

  // Escudo redondo: base, gomos curvos cor de osso, tábuas, aro de ferro com cravos e umbo.
  // n gomos (metade claros), curl = quanto cada gomo se curva até a borda (radianos).
  function shield(cx, cy, R, base, light, bossFill, n, curl) {
    const pt = (r, a) => P(cx + r * Math.cos(a)) + ' ' + P(cy + r * Math.sin(a));
    const r0 = R * 0.28, w = TAU / n;
    let wedges = '';
    for (let k = 0; k < n / 2; k++) {
      const a = k * 2 * w - Math.PI / 2;
      wedges +=
        `M${pt(r0, a)}Q${pt(R * 0.68, a + curl * 0.45)} ${pt(R, a + curl)}A${P(R)} ${P(R)} 0 0 1 ${pt(R, a + w + curl)}` +
        `Q${pt(R * 0.68, a + w + curl * 0.45)} ${pt(r0, a + w)}A${P(r0)} ${P(r0)} 0 0 0 ${pt(r0, a)}Z`;
    }
    let planks = '';
    for (let x = -R + R * 0.2; x < R; x += R * 0.2) {
      const hh = Math.sqrt(Math.max(0, R * R - x * x));
      planks += `M${P(cx + x)} ${P(cy - hh)}V${P(cy + hh)}`;
    }
    let studs = '';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      studs += `<circle cx="${P(cx + R * Math.cos(a))}" cy="${P(cy + R * Math.sin(a))}" r="${P(R * 0.024 + 0.5)}"/>`;
    }
    const rb = R * 0.26;
    return (
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${base}"/>` +
      `<path d="${wedges}" fill="${light}"/>` +
      `<path d="${planks}" stroke="${SLATE_DK}" stroke-opacity=".3" stroke-width="${P(R * 0.016 + 0.3)}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${IRON}" stroke-width="${P(R * 0.07)}"/>` +
      `<g fill="#d8dfe3">${studs}</g>` +
      `<circle cx="${cx}" cy="${cy}" r="${P(rb * 1.18)}" fill="${IRON_DK}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${P(rb)}" fill="${bossFill}" stroke="${SLATE_DK}" stroke-width=".8"/>` +
      `<circle cx="${P(cx - rb * 0.32)}" cy="${P(cy - rb * 0.36)}" r="${P(rb * 0.3)}" fill="#eef2f4" fill-opacity=".55"/>`
    );
  }

  function build() {
    const CX = 100, CY = 136;
    // estrelas fixas (semente)
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let stars = '';
    for (let i = 0; i < 26; i++) {
      stars += `<circle cx="${P(34 + rnd() * 132)}" cy="${P(34 + rnd() * 60)}" r="${P(0.4 + rnd() * 0.8)}"/>`;
    }
    // cortinas da aurora: borda de cima ondulada, raios verticais
    const curtain = (y0, amp, ph, hgt) => {
      const top = (x) => y0 + Math.sin(x / 22 + ph) * amp + Math.sin(x / 9 + ph * 2) * amp * 0.25;
      let d = `M12 ${P(top(12))}`;
      for (let x = 20; x <= 188; x += 8) d += `L${x} ${P(top(x))}`;
      d += `L188 ${P(top(188) + hgt)}`;
      for (let x = 180; x >= 12; x -= 8) d += `L${x} ${P(top(x) + hgt + Math.sin(x / 15 + ph) * 6)}`;
      d += 'Z';
      let rays = '';
      for (let x = 15; x < 188; x += 4.5) rays += `M${P(x)} ${P(top(x) + 1)}v${P(hgt * (0.55 + 0.4 * Math.abs(Math.sin(x * 1.7))))}`;
      return { d, rays };
    };
    const c1 = curtain(40, 9, 0.4, 46), c2 = curtain(58, 7, 2.1, 38);
    // runas em volta do escudo
    const RR = 59.5;
    let runes = '';
    const N = 24;
    for (let i = 0; i < N; i++) {
      const deg = (i / N) * 360;
      const a = (deg * Math.PI) / 180;
      const x = CX + RR * Math.sin(a), y = CY - RR * Math.cos(a);
      if (i % 6 === 0) {
        // separador (dois pontos) nas posições cardeais
        runes += `<g transform="translate(${P(x)} ${P(y)}) rotate(${deg})"><circle cx="0" cy="-2.2" r=".9" fill="${TEAL}"/><circle cx="0" cy="2.2" r=".9" fill="${TEAL}"/></g>`;
      } else {
        runes += `<path d="${RUNES[(i * 7) % RUNES.length]}" transform="translate(${P(x)} ${P(y)}) rotate(${deg}) scale(.85) translate(-3 -5)"/>`;
      }
    }
    // moldura entrelaçada: quatro lados
    const M = 23, A = 4.2;
    const sides = [braid(31, M, 169, M, 13, A), braid(169, 280 - M, 31, 280 - M, 13, A), braid(M, 249, M, 31, 20, A), braid(200 - M, 31, 200 - M, 249, 20, A)];
    let ra = '', rb = '', ov = '';
    for (const s of sides) {
      ra += s.a;
      rb += s.b;
      ov += s.over;
    }
    const ribbon = (d) =>
      `<path d="${d}" fill="none" stroke="${SLATE_DK}" stroke-width="5.4"/>` +
      `<path d="${d}" fill="none" stroke="${BONE}" stroke-width="2.9"/>` +
      `<path d="${d}" fill="none" stroke="${BONE_DK}" stroke-width=".5"/>`;
    const knot = (x, y) =>
      `<circle cx="${x}" cy="${y}" r="8.6" fill="${SLATE_DK}" stroke="${BONE}" stroke-width="1.2"/>` +
      `<path d="${looped(x, y, 1.9, 5)}" fill="none" stroke="${TEAL}" stroke-width="1.3"/>`;
    // fiordes
    const mBack = 'M12 196L30 168L44 180L62 150L78 172L92 160L108 178L126 146L144 170L158 158L174 176L188 162V268H12Z';
    const mFront = 'M12 214L26 196L40 206L56 186L72 210L90 200L110 214L130 192L148 206L164 190L188 210V268H12Z';

    return (
      '<defs>' +
      '<clipPath id="oh-norse-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<linearGradient id="oh-norse-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1218"/><stop offset=".45" stop-color="${SLATE}"/><stop offset="1" stop-color="#1c2c36"/></linearGradient>` +
      `<linearGradient id="oh-norse-aur1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${AUR_G}" stop-opacity=".05"/><stop offset=".35" stop-color="${TEAL}" stop-opacity=".5"/><stop offset="1" stop-color="${AUR_G}" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="oh-norse-aur2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${AUR_V}" stop-opacity=".05"/><stop offset=".4" stop-color="${AUR_V}" stop-opacity=".38"/><stop offset="1" stop-color="${AUR_V}" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="oh-norse-bone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f0e6"/><stop offset="1" stop-color="#cfc7b4"/></linearGradient>` +
      `<radialGradient id="oh-norse-boss" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#eef2f4"/><stop offset=".45" stop-color="${IRON}"/><stop offset="1" stop-color="#28323a"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-norse-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-norse-sky)"/>' +
      `<g fill="${BONE}" fill-opacity=".55">${stars}</g>` +
      // aurora
      `<path d="${c2.d}" fill="url(#oh-norse-aur2)"/>` +
      `<path d="${c1.d}" fill="url(#oh-norse-aur1)"/>` +
      `<path d="${c1.rays}" stroke="#c9fff2" stroke-opacity=".12" stroke-width="1.2"/>` +
      // fiordes
      `<path d="${mBack}" fill="${SLATE_LT}"/>` +
      `<path d="M62 150L70 162L64 160L58 166L54 162ZM126 146L134 158L128 156L122 162L118 157Z" fill="${BONE}" fill-opacity=".35"/>` +
      `<path d="${mFront}" fill="${SLATE_DK}"/>` +
      // anel de runas
      `<circle cx="${CX}" cy="${CY}" r="66.5" fill="${SLATE_DK}" stroke="${BONE}" stroke-width="1.8"/>` +
      `<circle cx="${CX}" cy="${CY}" r="52.8" fill="none" stroke="${BONE}" stroke-width="1.2"/>` +
      `<g fill="none" stroke="${TEAL}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${runes}</g>` +
      shield(CX, CY, 50, TEAL_DK, '#d9d2c1', 'url(#oh-norse-boss)', 12, 0.5) +
      // placa entalhada
      `<rect x="68" y="210" width="64" height="26" rx="3" fill="${SLATE_DK}" transform="translate(1 1.5)"/>` +
      `<rect x="68" y="210" width="64" height="26" rx="3" fill="url(#oh-norse-bone)" stroke="${SLATE_DK}" stroke-width="1.2"/>` +
      `<rect x="71" y="213" width="58" height="20" rx="1.5" fill="none" stroke="#8a8478" stroke-width=".6"/>` +
      `<path d="M74.5 219.5L77 223L74.5 226.5L72 223ZM125.5 219.5L128 223L125.5 226.5L123 223Z" fill="${TEAL_DK}"/>` +
      `<g font-family="${SERIF}" font-size="17" font-weight="700" text-anchor="middle" letter-spacing="5">` +
      `<text x="102.5" y="229.4" fill="#fff" fill-opacity=".7">OH</text>` +
      `<text x="102.5" y="228.6" fill="${SLATE}">OH</text></g>` +
      // moldura de fitas entrelaçadas
      `<rect x="${M}" y="${M}" width="${200 - 2 * M}" height="${280 - 2 * M}" rx="5" fill="none" stroke="${SLATE_DK}" stroke-width="16"/>` +
      `<rect x="15.5" y="15.5" width="169" height="249" rx="9" fill="none" stroke="${BONE}" stroke-opacity=".7" stroke-width=".9"/>` +
      `<rect x="30.5" y="30.5" width="139" height="219" rx="2" fill="none" stroke="${BONE}" stroke-opacity=".7" stroke-width=".9"/>` +
      ribbon(rb) +
      ribbon(ra) +
      ribbon(ov) +
      knot(M, M) + knot(200 - M, M) + knot(M, 280 - M) + knot(200 - M, 280 - M) +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: pedra rúnica de ardósia, moldura de fitas entalhadas, faixa de runas em volta
  //      do naipe e nós de laço nos cantos; naipes em osso, sangue, verde-pinho claro e azul-mar ----
  const FACE_BG = (() => {
    const CX = 100, CY = 146;
    let runes = '';
    const N = 20;
    for (let i = 0; i < N; i++) {
      const deg = (i / N) * 360 + 9;
      const a = (deg * Math.PI) / 180;
      const x = CX + 60 * Math.sin(a), y = CY - 60 * Math.cos(a);
      runes += `<path d="${RUNES[(i * 5) % RUNES.length]}" transform="translate(${P(x)} ${P(y)}) rotate(${P(deg)}) scale(.8) translate(-3 -5)"/>`;
    }
    // veios da pedra
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let cracks = '';
    for (let i = 0; i < 7; i++) {
      let x = 20 + rnd() * 160, y = 20 + rnd() * 240;
      cracks += `M${P(x)} ${P(y)}`;
      for (let k = 0; k < 4; k++) {
        x += -8 + rnd() * 22;
        y += -6 + rnd() * 14;
        cracks += `L${P(x)} ${P(y)}`;
      }
    }
    // fitas entalhadas da moldura (linha central inset 19)
    const M = 19, A = 2.6;
    const sides = [braid(29, M, 171, M, 11, A), braid(171, 280 - M, 29, 280 - M, 11, A), braid(M, 251, M, 29, 17, A), braid(200 - M, 29, 200 - M, 251, 17, A)];
    let ra = '', rb = '', ov = '';
    for (const sd of sides) {
      ra += sd.a;
      rb += sd.b;
      ov += sd.over;
    }
    // cada fita é escrita uma vez (defs) e desenhada duas vezes com <use>: contorno e miolo
    const ribbon = (d, k) =>
      `<path id="oh-norse-fr${k}" d="${d}"/>`;
    const draw = (k) =>
      `<use href="#oh-norse-fr${k}" fill="none" stroke="${SLATE_DK}" stroke-width="3.6"/>` +
      `<use href="#oh-norse-fr${k}" fill="none" stroke="${BONE_DK}" stroke-width="1.8"/>`;
    const knot = (x, y) =>
      `<circle cx="${x}" cy="${y}" r="7" fill="${SLATE_DK}" stroke="${BONE_DK}" stroke-width="1"/>` +
      `<path d="${looped(x, y, 1.5, 4.1)}" fill="none" stroke="${TEAL}" stroke-width="1.1"/>`;
    const corner =
      `<path d="${looped(168, 40, 3, 8)}" fill="none" stroke="${SLATE_DK}" stroke-width="3.6"/>` +
      `<path d="${looped(168, 40, 3, 8)}" fill="none" stroke="${TEAL}" stroke-width="1.7"/>`;
    return (
      '<g><defs>' +
      '<clipPath id="oh-norse-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      ribbon(rb, 0) + ribbon(ra, 1) + ribbon(ov, 2) +
      `<radialGradient id="oh-norse-fbg" cx="50%" cy="48%" r="75%"><stop offset="0" stop-color="#2c3f4b"/><stop offset=".6" stop-color="#1c2a33"/><stop offset="1" stop-color="${SLATE_DK}"/></radialGradient>` +
      '</defs><g clip-path="url(#oh-norse-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-norse-fbg)"/>' +
      `<path d="${cracks}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".8"/>` +
      // faixa de runas
      `<circle cx="${CX}" cy="${CY}" r="67" fill="${SLATE_DK}" fill-opacity=".55" stroke="${BONE_DK}" stroke-opacity=".75" stroke-width="1.4"/>` +
      `<circle cx="${CX}" cy="${CY}" r="53" fill="#22333d" stroke="${BONE_DK}" stroke-opacity=".75" stroke-width="1"/>` +
      `<g fill="none" stroke="${TEAL}" stroke-opacity=".7" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${runes}</g>` +
      // moldura entalhada
      `<rect x="${M}" y="${M}" width="${200 - 2 * M}" height="${280 - 2 * M}" rx="6" fill="none" stroke="${SLATE_DK}" stroke-width="11"/>` +
      draw(0) + draw(1) + draw(2) +
      knot(M, M) + knot(200 - M, M) + knot(M, 280 - M) + knot(200 - M, 280 - M) +
      corner +
      `<g transform="rotate(180 100 140)">${corner}</g>` +
      '</g></g>'
    );
  })();

  ART.norse = {
    frame: { paper: '#0f1a21', border: '#5c6a72' },
    face: {
      paper: '#1c2a33',
      border: '#4a5a64',
      innerOpacity: 0,
      watermark: 0.1,
      suits: { paus: '#7fcf8e', copas: '#ec5f55', espadas: BONE, ouros: TEAL },
      glow: false,
      font: IDX,
      outline: true,
      outlineColor: SLATE_DK,
      background: FACE_BG,
      // escudo redondo
      emblem: `<g>${shield(20, 20, 16, TEAL_DK, '#d9d2c1', IRON, 8, 0)}</g>`,
    },
    back() {
      return BACK;
    },
  };
})();
