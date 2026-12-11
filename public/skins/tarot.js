/* Skin "Tarô" do Oh Hell — manuscrito iluminado / tarô de Marselha.
   Verso: violeta profundo com campo de estrelas, moldura gótica em mandorla (arco ogival em cima
   e embaixo, espelhado), sol raiado no alto, lua crescente embaixo e, no centro, uma rosácea de
   catedral com "OH" em folha de ouro. Frente: noite violeta com borda em folha de ouro e linha
   de rubrica, rosácea de ouro atrás do naipe, floreios góticos nos cantos livres e naipes em joias
   (esmeralda, rubi, pérola e ouro) com brilho. Auto-registro em window.SKIN_ART.tarot. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const V = '#3b1d4a', V2 = '#24102e', V3 = '#4e2862', GOLD = '#e8c76a', GOLD2 = '#b8923e', GOLD3 = '#f6e3a1';
  const PARCH = '#f1e6c8', RED = '#9b2a1f';
  const SERIF = "'Palatino Linotype', Palatino, 'Times New Roman', Times, serif";
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  // Raios do sol: n triângulos alternando longos e curtos, de r0 até r1/r2.
  function sunRays(cx, cy, n, r0, r1, r2) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const w = Math.PI / n * 0.55;
      const R = i % 2 ? r2 : r1;
      d += `M${f1(cx + Math.cos(a - w) * r0)} ${f1(cy + Math.sin(a - w) * r0)}` +
        `L${f1(cx + Math.cos(a) * R)} ${f1(cy + Math.sin(a) * R)}` +
        `L${f1(cx + Math.cos(a + w) * r0)} ${f1(cy + Math.sin(a + w) * r0)}Z`;
    }
    return d;
  }

  // Lua crescente: disco (cx, cy, R) menos o disco deslocado (cx+dx, cy+dy, r).
  function crescent(cx, cy, R, dx, dy, r) {
    const d = Math.hypot(dx, dy);
    const a = (d * d + R * R - r * r) / (2 * d);
    const h = Math.sqrt(Math.max(R * R - a * a, 0));
    const ux = dx / d, uy = dy / d;
    const mx = cx + ux * a, my = cy + uy * a;
    const p1 = [mx - uy * h, my + ux * h], p2 = [mx + uy * h, my - ux * h];
    return `M${f1(p1[0])} ${f1(p1[1])}A${R} ${R} 0 1 1 ${f1(p2[0])} ${f1(p2[1])}A${r} ${r} 0 1 0 ${f1(p1[0])} ${f1(p1[1])}Z`;
  }

  // Estrelinha de 4 pontas (brilho) e de 8 pontas.
  function sparkle(cx, cy, r) {
    const q = r * 0.28;
    return `M${f1(cx)} ${f1(cy - r)}L${f1(cx + q)} ${f1(cy - q)}L${f1(cx + r)} ${f1(cy)}L${f1(cx + q)} ${f1(cy + q)}L${f1(cx)} ${f1(cy + r)}L${f1(cx - q)} ${f1(cy + q)}L${f1(cx - r)} ${f1(cy)}L${f1(cx - q)} ${f1(cy - q)}Z`;
  }
  function star8(cx, cy, r, inner) {
    let d = '';
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 8;
      const rr = i % 2 ? r * inner : r;
      d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rr) + ' ' + f1(cy + Math.sin(a) * rr);
    }
    return d + 'Z';
  }

  // Flor-de-lis estilizada (três pétalas) apontando para cima, base em (x, y).
  function fleur(x, y, s) {
    const p = (dx, dy) => `${f1(x + dx * s)} ${f1(y + dy * s)}`;
    return `M${p(0, -10)}C${p(3, -6)} ${p(3, -3)} ${p(0, 0)}C${p(-3, -3)} ${p(-3, -6)} ${p(0, -10)}Z` +
      `M${p(-1, -1)}C${p(-4, -6)} ${p(-9, -5)} ${p(-7, -1)}C${p(-6, 1)} ${p(-3, 0)} ${p(-1, -1)}Z` +
      `M${p(1, -1)}C${p(4, -6)} ${p(9, -5)} ${p(7, -1)}C${p(6, 1)} ${p(3, 0)} ${p(1, -1)}Z` +
      `M${p(-4, 1)}L${p(4, 1)}L${p(4, 2.6)}L${p(-4, 2.6)}Z`;
  }

  // Mandorla gótica: arco ogival em cima e embaixo, laterais retas. inset = recuo.
  function mandorla(k) {
    const x0 = 34 + k, x1 = 166 - k, yt = 26 + k * 1.3, yb = 254 - k * 1.3;
    const s0 = 104 + k * 0.4, s1 = 176 - k * 0.4;
    return `M${x0} ${s0}C${x0} ${70 + k} ${64 + k * 0.4} ${44 + k} 100 ${yt}C${136 - k * 0.4} ${44 + k} ${x1} ${70 + k} ${x1} ${s0}` +
      `L${x1} ${s1}C${x1} ${210 - k} ${136 - k * 0.4} ${236 - k} 100 ${yb}C${64 + k * 0.4} ${236 - k} ${x0} ${210 - k} ${x0} ${s1}Z`;
  }

  function build() {
    // campo de estrelas determinístico
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let dots = '', glints = '';
    for (let i = 0; i < 70; i++) {
      const x = 16 + rnd() * 168, y = 16 + rnd() * 248, r = 0.4 + rnd() * 0.9;
      dots += `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(r * 2)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-r * 2)} 0`;
    }
    for (const [x, y, r] of [[24, 70, 3], [176, 64, 2.6], [22, 214, 2.4], [178, 206, 3], [58, 96, 2.2], [142, 186, 2.2], [70, 236, 1.8], [132, 44, 1.8]]) glints += sparkle(x, y, r);

    // rosácea: 12 lóbulos, raios entre eles e pontos de rubrica
    const CX = 100, CY = 140;
    let lobes = '', spokes = '', rub = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const b = a + Math.PI / 12;
      const lx = CX + Math.cos(a) * 28, ly = CY + Math.sin(a) * 28;
      lobes += `M${f1(lx - 4.6)} ${f1(ly)}a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0`;
      rub += `M${f1(lx - 1.4)} ${f1(ly)}a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0`;
      spokes += `M${f1(CX + Math.cos(b) * 22)} ${f1(CY + Math.sin(b) * 22)}L${f1(CX + Math.cos(b) * 34)} ${f1(CY + Math.sin(b) * 34)}`;
    }

    // lua com raios curtos (espelho do sol)
    let moonRays = '';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      moonRays += `M${f1(100 + Math.cos(a) * 17)} ${f1(212 + Math.sin(a) * 17)}L${f1(100 + Math.cos(a) * (i % 2 ? 20 : 22.5))} ${f1(212 + Math.sin(a) * (i % 2 ? 20 : 22.5))}`;
    }

    // corrente de losangos nas laterais
    let chain = '';
    for (const y of [128, 140, 152]) chain += `M23 ${y - 5}L26 ${y}L23 ${y + 5}L20 ${y}ZM177 ${y - 5}L180 ${y}L177 ${y + 5}L174 ${y}Z`;

    return (
      '<defs>' +
      '<clipPath id="oh-tarot-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-tarot-bg" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="${V3}"/><stop offset=".55" stop-color="${V}"/><stop offset="1" stop-color="${V2}"/></radialGradient>` +
      `<linearGradient id="oh-tarot-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD3}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD2}"/></linearGradient>` +
      `<radialGradient id="oh-tarot-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".35"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-tarot-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-tarot-bg)"/>' +
      `<path d="${dots}" fill="${GOLD}" fill-opacity=".55"/>` +
      `<path d="${glints}" fill="${GOLD3}" fill-opacity=".8"/>` +
      // mandorla gótica
      `<path d="${mandorla(0)}" fill="${V2}" fill-opacity=".55" stroke="url(#oh-tarot-leaf)" stroke-width="2.2"/>` +
      `<path d="${mandorla(5)}" fill="none" stroke="${GOLD}" stroke-opacity=".7" stroke-width=".8"/>` +
      `<path d="${mandorla(8)}" fill="none" stroke="${RED}" stroke-opacity=".8" stroke-width=".7"/>` +
      // travessas tangentes à rosácea
      `<path d="M39 104H161M39 176H161" stroke="${GOLD}" stroke-opacity=".75" stroke-width="1"/>` +
      `<path d="M39 101H161M39 179H161" stroke="${GOLD}" stroke-opacity=".35" stroke-width=".6"/>` +
      // sol
      '<circle cx="100" cy="68" r="26" fill="url(#oh-tarot-halo)"/>' +
      `<path d="${sunRays(100, 68, 16, 11, 25, 18)}" fill="url(#oh-tarot-leaf)"/>` +
      `<circle cx="100" cy="68" r="11" fill="url(#oh-tarot-leaf)" stroke="${GOLD2}" stroke-width="1"/>` +
      `<circle cx="100" cy="68" r="7.5" fill="none" stroke="${RED}" stroke-opacity=".75" stroke-width=".8"/>` +
      // lua
      '<circle cx="100" cy="212" r="24" fill="url(#oh-tarot-halo)"/>' +
      `<path d="${moonRays}" stroke="${GOLD}" stroke-opacity=".65" stroke-width="1.2" stroke-linecap="round"/>` +
      `<path d="${crescent(100, 212, 14, 6, -4, 12)}" fill="url(#oh-tarot-leaf)" stroke="${GOLD2}" stroke-width=".8"/>` +
      `<path d="${sparkle(110, 207, 2.6)}" fill="${GOLD3}"/>` +
      // rosácea com OH
      '<circle cx="100" cy="140" r="44" fill="url(#oh-tarot-halo)"/>' +
      `<circle cx="100" cy="140" r="34.5" fill="${V2}" stroke="url(#oh-tarot-leaf)" stroke-width="2.4"/>` +
      `<path d="${lobes}" fill="${V}" stroke="${GOLD}" stroke-width=".9"/>` +
      `<path d="${spokes}" stroke="${GOLD}" stroke-opacity=".8" stroke-width=".7"/>` +
      `<path d="${rub}" fill="${RED}"/>` +
      `<circle cx="100" cy="140" r="22" fill="${V}" stroke="${GOLD}" stroke-width="1.3"/>` +
      `<circle cx="100" cy="140" r="19" fill="none" stroke="${RED}" stroke-opacity=".8" stroke-width=".6"/>` +
      `<text x="100" y="147.5" text-anchor="middle" font-family="${SERIF}" font-size="20" font-weight="700" letter-spacing="1" fill="url(#oh-tarot-leaf)">OH</text>` +
      // flores-de-lis nos cantos e corrente de losangos nas laterais
      `<g fill="${GOLD}" fill-opacity=".85">` +
      `<path d="${fleur(26, 34, 1)}"/><path d="${fleur(174, 34, 1)}"/>` +
      `<g transform="rotate(180 100 140)"><path d="${fleur(26, 34, 1)}"/><path d="${fleur(174, 34, 1)}"/></g>` +
      `<path d="${chain}" fill-opacity=".7"/>` +
      '</g>' +
      // moldura dupla
      `<rect x="16.5" y="16.5" width="167" height="247" rx="9" fill="none" stroke="url(#oh-tarot-leaf)" stroke-width="1.8"/>` +
      `<rect x="20" y="20" width="160" height="240" rx="6.5" fill="none" stroke="${GOLD}" stroke-opacity=".45" stroke-width=".6"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: noite violeta iluminada a ouro (reconhecível na mão de longe) ----
  const RED2 = '#d0503e', NIGHT = '#24102e';
  // Floreio do canto superior direito (o canto inferior esquerdo é o mesmo girado 180°).
  const CORNER = (() => {
    let quat = '';
    for (const [dx, dy] of [[0, -2.8], [2.8, 0], [0, 2.8], [-2.8, 0]]) {
      quat += `M${f1(169 + dx - 2.4)} ${f1(31 + dy)}a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0`;
    }
    let leaves = '';
    for (const [x, y, a] of [[154, 23.4, 10], [175, 45, 80], [145, 22.6, 4], [176.6, 54, 86]]) {
      leaves += `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="1.4" transform="rotate(${a} ${x} ${y})"/>`;
    }
    return (
      `<path d="M136 22Q178 22 178 64" fill="none" stroke="${GOLD}" stroke-width="1.4"/>` +
      `<path d="M150 27Q173 27 173 50" fill="none" stroke="${RED2}" stroke-width=".9"/>` +
      `<path d="M162 38q-5 -3 -2 -8" fill="none" stroke="${GOLD}" stroke-width=".9"/>` +
      `<path d="${quat}" fill="${GOLD}"/>` +
      `<circle cx="169" cy="31" r="1.6" fill="${RED2}"/>` +
      `<g fill="${GOLD}">${leaves}</g>`
    );
  })();

  const FACE_BG = (() => {
    let ticks = '', lobes = '';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ticks += `M${f1(100 + Math.cos(a) * 66)} ${f1(146 + Math.sin(a) * 66)}L${f1(100 + Math.cos(a) * 70)} ${f1(146 + Math.sin(a) * 70)}`;
      if (i % 2 === 0) {
        const lx = 100 + Math.cos(a + Math.PI / 24) * 61, ly = 146 + Math.sin(a + Math.PI / 24) * 61;
        lobes += `M${f1(lx - 3.6)} ${f1(ly)}a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0`;
      }
    }
    let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let dots = '';
    for (let i = 0; i < 34; i++) {
      const x = 22 + rnd() * 156, y = 22 + rnd() * 236, r = 0.5 + rnd() * 0.8;
      dots += `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(r * 2)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-r * 2)} 0`;
    }
    return (
      '<g><defs>' +
      '<clipPath id="oh-tarot-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-tarot-fbg" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="${V3}"/><stop offset=".6" stop-color="${V}"/><stop offset="1" stop-color="${V2}"/></radialGradient>` +
      `<radialGradient id="oh-tarot-fhalo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".2"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient>` +
      '</defs><g clip-path="url(#oh-tarot-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-tarot-fbg)"/>' +
      `<path d="${dots}" fill="${GOLD}" fill-opacity=".45"/>` +
      // rosácea de ouro atrás do naipe
      '<circle cx="100" cy="146" r="74" fill="url(#oh-tarot-fhalo)"/>' +
      `<g fill="none" stroke="${GOLD}" stroke-opacity=".38"><circle cx="100" cy="146" r="70" stroke-width="1.2"/><circle cx="100" cy="146" r="56" stroke-width=".8"/><path d="${ticks}${lobes}" stroke-width=".8"/></g>` +
      CORNER +
      `<g transform="rotate(180 100 140)">${CORNER}</g>` +
      '</g></g>'
    );
  })();

  // Borda em folha de ouro + linha de rubrica, com brilhos de ouro nos cantos.
  const FACE_FRAME =
    `<g fill="none"><rect x="15.5" y="15.5" width="169" height="249" rx="9.5" stroke="${GOLD}" stroke-width="2.2"/>` +
    `<rect x="19.5" y="19.5" width="161" height="241" rx="7" stroke="${RED2}" stroke-width=".9"/>` +
    `<path d="${sparkle(16.3, 16.3, 4.4)}${sparkle(183.7, 16.3, 4.4)}${sparkle(16.3, 263.7, 4.4)}${sparkle(183.7, 263.7, 4.4)}" fill="${GOLD3}" stroke="${GOLD2}" stroke-width=".5"/></g>`;

  ART.tarot = {
    frame: { paper: PARCH, border: '#8c6b2e' },
    face: {
      paper: NIGHT,
      border: '#6b4a86',
      innerOpacity: 0,
      watermark: 0.08,
      // naipes em joias: esmeralda, rubi, pérola e ouro (ouros = moedas de ouro do tarô de Marselha)
      suits: { paus: '#6fd6a0', copas: '#ff7f86', espadas: '#ddd3f5', ouros: '#f2cf6b' },
      glow: true,
      font: SERIF,
      outline: true,
      outlineColor: NIGHT,
      background: FACE_BG,
      frame: FACE_FRAME,
      // estrela de oito pontas em folha de ouro com miolo de rubrica
      emblem: `<g><path d="${star8(20, 20, 17, 0.45)}" fill="${GOLD}" stroke="${GOLD2}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="20" cy="20" r="4.2" fill="${RED}"/><circle cx="20" cy="20" r="1.6" fill="${GOLD3}"/></g>`,
    },
    back() {
      return BACK;
    },
  };
})();
