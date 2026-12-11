/* Skin "Ukiyo-e" do Oh Hell — gravura em madeira do período Edo (à maneira de Hokusai/Hiroshige).
   Verso: céu em degradê de azul-da-prússia (bokashi), faixas de nuvem (kasumi), a grande onda com
   espuma em garras, um Fuji pequeno no vale da onda, cartucho de título e o selo vermelho "OH".
   Frente: gravura tingida de índigo com borda de vermelhão, sol e nuvens no canto, faixa larga de
   ondas seigaiha embaixo e naipes em creme, verde-bambu, vermelhão e ocre. Auto-registro em window.SKIN_ART.ukiyo. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const BLUE = '#1f3b5a', BLUE2 = '#2f5679', BLUE3 = '#6f93b3', DEEP = '#132639';
  const WASHI = '#f3ead6', WASHI2 = '#e6d8b8', RED = '#c8402e', SUMI = '#24221f';
  const SERIF = "Georgia, 'Times New Roman', serif";
  const f1 = (n) => +n.toFixed(1);

  // Garra de espuma: gancho que sai de (x, y) na direção a (rad), comprimento s, curvado para um lado.
  function claw(x, y, a, s, side) {
    const dx = Math.cos(a), dy = Math.sin(a), px = -dy * side, py = dx * side;
    const w = s * 0.32;
    const bl = [x + px * w, y + py * w], br = [x - px * w, y - py * w];
    const tip = [x + dx * s + px * s * 0.5, y + dy * s + py * s * 0.5];
    const c1 = [x + dx * s * 0.75 + px * w * 1.6, y + dy * s * 0.75 + py * w * 1.6];
    const c2 = [x + dx * s * 0.55 + px * w * 0.1, y + dy * s * 0.55 + py * w * 0.1];
    const P = (p) => `${f1(p[0])} ${f1(p[1])}`;
    return `M${P(bl)}Q${P(c1)} ${P(tip)}Q${P(c2)} ${P(br)}Z`;
  }

  // Faixas de nuvem (kasumi): barras arredondadas escalonadas.
  function kasumi(bars, fill, stroke, op) {
    let d = '';
    for (const [x, y, w, h] of bars) {
      const r = h / 2;
      d += `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 0 ${h}h${-(w - 2 * r)}a${r} ${r} 0 0 1 0 ${-h}Z`;
    }
    return `<path d="${d}" fill="${fill}" fill-opacity="${op}" stroke="${stroke}" stroke-opacity="${op * 0.9}" stroke-width=".8"/>`;
  }

  function build() {
    // corpo da grande onda (sobe à esquerda, enrola para a direita, vale com o Fuji)
    const WAVE =
      'M12 268L12 186C18 150 44 116 82 100C110 88 140 92 154 112C163 125 159 141 146 143C136 144 131 135 137 128' +
      'C126 128 117 140 120 160C123 186 136 210 156 224C168 230 180 226 188 218L188 268Z';
    // linhas internas da onda (veios de madeira), recortadas pelo corpo
    let veins = '';
    for (let i = 1; i <= 6; i++) {
      const o = i * 9;
      veins += `M${12 + o * 0.2} ${190 + o * 0.9}C${22 + o * 0.4} ${156 + o * 0.9} ${48 + o * 0.6} ${124 + o * 0.9} ${84 + o * 0.5} ${108 + o * 0.9}`;
      veins += `C${108 + o * 0.2} ${98 + o * 0.9} ${128} ${104 + o * 0.8} ${136 - o * 0.1} ${118 + o * 0.6}`;
    }
    // espuma em garras ao longo da crista: amostra as curvas da borda e aponta as garras para fora,
    // inclinadas para a frente (o sentido em que a onda quebra)
    const bez = (p, t) => {
      const u = 1 - t;
      return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
    };
    const tan = (p, t) => {
      const u = 1 - t;
      return [0, 1].map((k) => 3 * u * u * (p[1][k] - p[0][k]) + 6 * u * t * (p[2][k] - p[1][k]) + 3 * t * t * (p[3][k] - p[2][k]));
    };
    const SEG = [
      [[[82, 100], [110, 88], [140, 92], [154, 112]], [0.42, 1, 6]],
      [[[154, 112], [163, 125], [159, 141], [146, 143]], [0.18, 0.85, 4]],
    ];
    let cd = '';
    for (const [p, [t0, t1, n]] of SEG) {
      for (let i = 0; i < n; i++) {
        const t = t0 + ((t1 - t0) * i) / Math.max(1, n - 1);
        const [x, y] = bez(p, t);
        const [tx, ty] = tan(p, t);
        const L = Math.hypot(tx, ty);
        const a = Math.atan2(-tx / L * 0.75 + ty / L * 0.9, tx / L * 0.9 + ty / L * 0.75);
        cd += claw(x, y, a, 9 + (i % 2) * 3, 1);
      }
    }
    // garras menores nas ondas da frente
    for (const [x, y, a, s] of [[176, 222, -0.5, 7], [186, 216, -0.1, 6], [66, 247, -0.6, 6], [80, 244, -0.2, 7], [94, 246, 0.2, 6]]) cd += claw(x, y, a, s, 1);
    // borrifo
    let spray = '';
    const drops = [[150, 80, 2.4], [163, 88, 2], [170, 100, 1.7], [139, 76, 1.8], [175, 114, 1.5], [158, 70, 1.4], [127, 78, 1.3], [179, 94, 1.2], [173, 130, 1.3], [146, 68, 1], [168, 76, 1.1], [181, 108, 1]];
    for (const [x, y, r] of drops) spray += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    // orla de espuma ao longo da frente da onda
    const lip = 'M14 186C20 152 46 118 84 102C110 91 138 94 152 112';
    // cartucho de título (vertical)
    const letters = ['O', 'H', '·', 'H', 'E', 'L', 'L'];
    let cart = '';
    letters.forEach((ch, i) => (cart += `<text x="31" y="${37 + i * 9.4}" text-anchor="middle">${ch}</text>`));
    return (
      '<defs>' +
      '<clipPath id="oh-ukiyo-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<clipPath id="oh-ukiyo-wclip"><path d="${WAVE}"/></clipPath>` +
      `<linearGradient id="oh-ukiyo-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BLUE}"/><stop offset=".26" stop-color="#7f98ad"/><stop offset=".48" stop-color="${WASHI}"/><stop offset="1" stop-color="${WASHI2}"/></linearGradient>` +
      `<linearGradient id="oh-ukiyo-wave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BLUE2}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-ukiyo-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-ukiyo-sky)"/>' +
      // nuvens
      kasumi([[12, 58, 74, 9], [40, 66, 70, 9], [112, 64, 76, 8], [136, 72, 60, 8]], WASHI, '#b9a47a', 0.85) +
      // Fuji no vale, atrás da onda
      `<path d="M128 228L156 196Q160 192 164 196L190 222L190 230Z" fill="${BLUE}"/>` +
      `<path d="M150 203L156 196Q160 192 164 196L170 202L166 206L162 202L158 207L154 203Z" fill="${WASHI}"/>` +
      // mar ao fundo
      `<path d="M12 232Q40 226 70 232T130 232T188 230L188 268L12 268Z" fill="${BLUE3}" fill-opacity=".55"/>` +
      // grande onda
      `<path d="${WAVE}" fill="url(#oh-ukiyo-wave)"/>` +
      `<g clip-path="url(#oh-ukiyo-wclip)"><path d="${veins}" fill="none" stroke="${BLUE3}" stroke-opacity=".55" stroke-width="1.3"/></g>` +
      `<path d="${lip}" fill="none" stroke="${WASHI}" stroke-width="3" stroke-linecap="round"/>` +
      // marulho da frente, com crista de espuma
      `<path d="M12 256C30 252 48 240 70 242C88 243 96 252 112 252C134 252 150 244 188 248L188 268L12 268Z" fill="${BLUE2}"/>` +
      `<path d="M12 256C30 252 48 240 70 242C88 243 96 252 112 252C134 252 150 244 188 248" fill="none" stroke="${WASHI}" stroke-width="1.6"/>` +
      `<path d="M20 262C40 258 60 252 80 256M110 262C130 258 150 254 176 258" fill="none" stroke="${BLUE3}" stroke-opacity=".7" stroke-width="1"/>` +
      `<path d="${lip}" fill="none" stroke="${BLUE}" stroke-width=".8" stroke-dasharray="1.5 3" transform="translate(2 4)"/>` +
      `<path d="${cd}" fill="${WASHI}" stroke="${BLUE}" stroke-width=".8" stroke-linejoin="round"/>` +
      `<g fill="${WASHI}">${spray}</g>` +
      // cartucho
      `<rect x="23" y="26" width="16" height="70" fill="${WASHI}" stroke="${BLUE}" stroke-width="1"/>` +
      `<rect x="25" y="28" width="12" height="66" fill="none" stroke="${BLUE}" stroke-opacity=".5" stroke-width=".5"/>` +
      `<g font-family="${SERIF}" font-size="8" font-weight="700" fill="${SUMI}">${cart}</g>` +
      // selo hanko
      `<g transform="rotate(-4 160 40)">` +
      `<rect x="145" y="25" width="30" height="30" rx="2.5" fill="${RED}"/>` +
      `<rect x="148" y="28" width="24" height="24" rx="1.5" fill="none" stroke="${WASHI}" stroke-width="1.1"/>` +
      `<text x="160" y="45" text-anchor="middle" font-family="${SERIF}" font-size="13" font-weight="700" fill="${WASHI}" letter-spacing=".5">OH</text>` +
      '</g>' +
      // moldura interna
      `<rect x="16" y="16" width="168" height="248" rx="9" fill="none" stroke="${BLUE}" stroke-width="1.6"/>` +
      `<rect x="19" y="19" width="162" height="242" rx="7" fill="none" stroke="${RED}" stroke-opacity=".55" stroke-width=".7"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: gravura tingida de índigo (aizome) ----
  // Céu índigo com bokashi, sol vermelho atrás de nuvens creme no canto, faixa larga de ondas
  // seigaiha no terço de baixo, fibras de washi e uma borda de vermelhão. Naipes claros sobre índigo.
  const AI = '#1c3552', AI2 = '#2a4c72', AI_DK = '#122539';
  const FACE_BG = (() => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let fib = '';
    for (let i = 0; i < 14; i++) {
      const x = 20 + rnd() * 160, y = 20 + rnd() * 180, l = 8 + rnd() * 16, a = rnd() * Math.PI;
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
      fib += `M${f1(x)} ${f1(y)}Q${f1((x + ex) / 2 + 3)} ${f1((y + ey) / 2 - 3)} ${f1(ex)} ${f1(ey)}`;
    }
    // ladrilho do seigaiha: fileiras deslocadas meia escama, desenhadas de cima para baixo
    const r = 11;
    let tile = '';
    for (const [cx, cy] of [[r, -r / 2], [0, 0], [2 * r, 0], [r, r / 2], [0, r], [2 * r, r]]) {
      tile +=
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${AI_DK}" stroke="${WASHI}" stroke-opacity=".55" stroke-width="1"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${r * 0.68}" fill="${AI2}" stroke="${WASHI}" stroke-opacity=".45" stroke-width=".9"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${r * 0.36}" fill="${AI_DK}" stroke="${WASHI}" stroke-opacity=".4" stroke-width=".8"/>`;
    }
    return (
      '<g><defs>' +
      '<clipPath id="oh-ukiyo-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<linearGradient id="oh-ukiyo-fbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${AI_DK}"/><stop offset=".35" stop-color="${AI}"/><stop offset=".75" stop-color="${AI2}"/></linearGradient>` +
      `<pattern id="oh-ukiyo-sg" width="${2 * r}" height="${r}" patternUnits="userSpaceOnUse" x="12" y="208">${tile}</pattern>` +
      '</defs>' +
      // borda de vermelhão entre o papel e a gravura
      `<rect x="7.5" y="7.5" width="185" height="265" rx="15" fill="none" stroke="${RED}" stroke-width="5"/>` +
      '<g clip-path="url(#oh-ukiyo-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-ukiyo-fbg)"/>' +
      `<path d="${fib}" fill="none" stroke="${WASHI}" stroke-opacity=".1" stroke-width=".7" stroke-linecap="round"/>` +
      // sol vermelho e faixas de nuvem no canto de cima
      `<circle cx="160" cy="40" r="15" fill="${RED}"/>` +
      kasumi([[118, 40, 62, 8], [138, 50, 46, 8]], WASHI, WASHI, 0.92) +
      // faixa de ondas no terço de baixo
      '<rect x="12" y="208" width="176" height="60" fill="url(#oh-ukiyo-sg)"/>' +
      `<path d="M12 208H188" stroke="${WASHI}" stroke-opacity=".8" stroke-width="1.4"/>` +
      '</g></g>'
    );
  })();

  const FACE_FRAME =
    `<g><rect x="15.5" y="15.5" width="169" height="249" rx="10" fill="none" stroke="${WASHI}" stroke-opacity=".7" stroke-width="1"/></g>`;

  ART.ukiyo = {
    frame: { paper: WASHI, border: BLUE },
    face: {
      paper: AI,
      border: '#0f2033',
      innerOpacity: 0,
      watermark: 0.07,
      // creme washi, verde-bambu, vermelhão e ocre dourado sobre índigo
      suits: { paus: '#86cdb6', copas: '#f2654c', espadas: WASHI, ouros: '#eeb54e' },
      glow: false,
      font: SERIF,
      outline: true,
      outlineColor: AI_DK,
      background: FACE_BG,
      frame: FACE_FRAME,
      // selo hanko vermelho
      emblem:
        `<g><rect x="5" y="5" width="30" height="30" rx="3" fill="${RED}" stroke="${WASHI}" stroke-width="1.2"/>` +
        `<rect x="8.5" y="8.5" width="23" height="23" rx="1.5" fill="none" stroke="${WASHI}" stroke-width="1.4"/>` +
        `<text x="20" y="25.5" text-anchor="middle" font-family="${SERIF}" font-size="13" font-weight="700" fill="${WASHI}">OH</text></g>`,
    },
    back() {
      return BACK;
    },
  };
})();
