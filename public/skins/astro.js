/* Skin "Constelações" do Oh Hell — atlas celeste / carta estelar antiga.
   Verso: céu azul-meia-noite, anéis de órbita concêntricos, escala de astrolábio com marcas de
   grau, constelações traçadas com estrelas, lua crescente dourada ao centro e brilho suave.
   Frente: papel azul-noite com campo de estrelas apagado, anel zodiacal fino e naipes em luz
   (azul-gelo, rosa, ouro e lavanda). Auto-registro em window.SKIN_ART.astro. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const NIGHT = '#070d24', NIGHT2 = '#16245a', PAPER = '#0b1330', SILVER = '#cfd8ff', GOLD = '#e8c878', GOLD2 = '#b8954a';
  const SERIF = "Georgia, 'Times New Roman', serif";
  const f1 = (n) => +n.toFixed(1);

  // gerador determinístico (o verso e a frente saem sempre iguais)
  function rng(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  // estrelas pequenas espalhadas num retângulo, longe de (cx, cy) até rClear
  function starfield(n, seed, x0, y0, x1, y1, rMin, rMax) {
    const r = rng(seed);
    const groups = [[], [], []];
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = rMin + r() * (rMax - rMin);
      groups[Math.floor(r() * 3)].push(`M${f1(x - s)} ${f1(y)}a${f1(s)} ${f1(s)} 0 1 0 ${f1(2 * s)} 0a${f1(s)} ${f1(s)} 0 1 0 ${f1(-2 * s)} 0`);
    }
    return groups;
  }

  // brilho de quatro pontas
  function sparkle(x, y, r) {
    const k = r * 0.22;
    return `M${x} ${y - r}L${f1(x + k)} ${f1(y - k)}L${x + r} ${y}L${f1(x + k)} ${f1(y + k)}L${x} ${y + r}L${f1(x - k)} ${f1(y + k)}L${x - r} ${y}L${f1(x - k)} ${f1(y - k)}Z`;
  }

  // marcas de grau num anel (astrolábio): n marcas, cada `major` uma mais longa
  function ticks(cx, cy, r, n, len, longLen, major) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const L = i % major ? len : longLen;
      const c = Math.cos(a), s = Math.sin(a);
      d += `M${f1(cx + c * r)} ${f1(cy + s * r)}L${f1(cx + c * (r - L))} ${f1(cy + s * (r - L))}`;
    }
    return d;
  }

  // constelação: linhas entre estrelas + estrelas com halo
  function constellation(pts, links, color) {
    let d = '';
    for (const [a, b] of links) d += `M${pts[a][0]} ${pts[a][1]}L${pts[b][0]} ${pts[b][1]}`;
    let halo = '', core = '';
    for (const [x, y, m] of pts) {
      const r = m || 1.4;
      halo += `<circle cx="${x}" cy="${y}" r="${f1(r * 2.6)}"/>`;
      core += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    }
    return (
      `<path d="${d}" fill="none" stroke="${color}" stroke-opacity=".55" stroke-width=".7"/>` +
      `<g fill="${color}" fill-opacity=".16">${halo}</g><g fill="#ffffff">${core}</g>`
    );
  }

  // lua crescente (círculo menos círculo deslocado)
  function crescent(cx, cy, r) {
    return `M${cx} ${cy - r}A${r} ${r} 0 1 0 ${cx} ${cy + r}A${f1(r * 0.62)} ${r} 0 1 1 ${cx} ${cy - r}Z`;
  }

  function build() {
    const CX = 100, CY = 140;
    const [s1, s2, s3] = starfield(90, 7, 14, 14, 186, 266, 0.4, 1.3);
    // planetas nas órbitas
    const planet = (r, a, size, color) =>
      `<circle cx="${f1(CX + Math.cos(a) * r)}" cy="${f1(CY + Math.sin(a) * r * 0.36)}" r="${size}" fill="${color}"/>`;
    return (
      '<defs>' +
      '<clipPath id="oh-astro-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-astro-sky" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="${NIGHT2}"/><stop offset=".6" stop-color="#0c1638"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient>` +
      `<radialGradient id="oh-astro-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".38"/><stop offset=".45" stop-color="#8fa8ff" stop-opacity=".12"/><stop offset="1" stop-color="#8fa8ff" stop-opacity="0"/></radialGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-astro-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-astro-sky)"/>' +
      // campo de estrelas em três intensidades
      `<path d="${s1.join('')}" fill="${SILVER}" fill-opacity=".35"/>` +
      `<path d="${s2.join('')}" fill="${SILVER}" fill-opacity=".6"/>` +
      `<path d="${s3.join('')}" fill="#ffffff" fill-opacity=".85"/>` +
      // brilho central
      `<circle cx="${CX}" cy="${CY}" r="78" fill="url(#oh-astro-glow)"/>` +
      // anel do astrolábio: dois aros e escala de graus
      `<circle cx="${CX}" cy="${CY}" r="80" fill="none" stroke="${GOLD}" stroke-opacity=".75" stroke-width="1.2"/>` +
      `<circle cx="${CX}" cy="${CY}" r="72" fill="none" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".7"/>` +
      `<path d="${ticks(CX, CY, 80, 72, 3, 7, 6)}" stroke="${GOLD}" stroke-opacity=".7" stroke-width=".7"/>` +
      // órbitas inclinadas (elipses) e anéis concêntricos
      `<g fill="none" stroke="${SILVER}" stroke-width=".7">` +
      `<circle cx="${CX}" cy="${CY}" r="56" stroke-opacity=".35"/>` +
      `<circle cx="${CX}" cy="${CY}" r="40" stroke-opacity=".3" stroke-dasharray="2 3"/>` +
      `<ellipse cx="${CX}" cy="${CY}" rx="66" ry="24" stroke-opacity=".45" transform="rotate(-22 ${CX} ${CY})"/>` +
      `<ellipse cx="${CX}" cy="${CY}" rx="66" ry="24" stroke-opacity=".3" transform="rotate(22 ${CX} ${CY})"/>` +
      '</g>' +
      // cruz de meridianos
      `<path d="M${CX} ${CY - 72}V${CY - 34}M${CX} ${CY + 34}V${CY + 72}M${CX - 72} ${CY}H${CX - 34}M${CX + 34} ${CY}H${CX + 72}" stroke="${GOLD}" stroke-opacity=".4" stroke-width=".6"/>` +
      `<g transform="rotate(-22 ${CX} ${CY})">${planet(66, 0.6, 2.6, SILVER)}${planet(66, 3.6, 1.8, GOLD)}</g>` +
      `<g transform="rotate(22 ${CX} ${CY})">${planet(66, 2.2, 2.2, '#f2a6b8')}</g>` +
      // lua crescente
      `<circle cx="${CX}" cy="${CY}" r="30" fill="${NIGHT}" fill-opacity=".55" stroke="${GOLD}" stroke-opacity=".5" stroke-width=".8"/>` +
      `<path d="${crescent(CX + 4, CY, 22)}" fill="${GOLD}"/>` +
      `<path d="${crescent(CX + 4, CY, 22)}" fill="none" stroke="#fff3cf" stroke-opacity=".6" stroke-width=".6"/>` +
      `<path d="${sparkle(CX + 10, CY - 6, 5)}" fill="#ffffff"/>` +
      // constelações nos cantos (desenho próprio)
      constellation([[28, 30, 1.6], [44, 40], [58, 34, 1.2], [70, 46, 1.8], [84, 40], [62, 58, 1.2]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]], SILVER) +
      constellation([[176, 196, 1.2], [166, 214, 1.8], [150, 222], [158, 240, 1.4], [152, 252, 1.2], [174, 250, 1.6]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]], SILVER) +
      `<path d="${sparkle(160, 34, 6)}${sparkle(36, 236, 5)}${sparkle(178, 76, 3)}" fill="#ffffff" fill-opacity=".9"/>` +
      // letreiro
      `<text x="100" y="250" text-anchor="middle" font-family="${SERIF}" font-size="9" letter-spacing="3.5" fill="${GOLD}" fill-opacity=".9">OH · HELL</text>` +
      // moldura dourada dupla
      `<rect x="16" y="16" width="168" height="248" rx="9" fill="none" stroke="${GOLD}" stroke-opacity=".8" stroke-width="1.2"/>` +
      `<rect x="19.5" y="19.5" width="161" height="241" rx="7" fill="none" stroke="${GOLD}" stroke-opacity=".35" stroke-width=".6"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: papel azul-noite, estrelas apagadas e anel zodiacal fino ----
  const FACE_BG = (() => {
    const [a, b, c] = starfield(46, 23, 16, 16, 184, 264, 0.35, 1.05);
    const CX = 100, CY = 146;
    // 12 casas do zodíaco: aro duplo, divisões e um pontinho em cada casa
    let houses = '', dots = '';
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const am = a0 + Math.PI / 12;
      houses += `M${f1(CX + Math.cos(a0) * 66)} ${f1(CY + Math.sin(a0) * 66)}L${f1(CX + Math.cos(a0) * 76)} ${f1(CY + Math.sin(a0) * 76)}`;
      dots += `M${f1(CX + Math.cos(am) * 71 - 1)} ${f1(CY + Math.sin(am) * 71)}a1 1 0 1 0 2 0a1 1 0 1 0 -2 0`;
    }
    const corner = `<path d="${sparkle(168, 32, 5)}" fill="${GOLD}" fill-opacity=".55"/>` +
      `<path d="M150 28L160 40L176 46" fill="none" stroke="${SILVER}" stroke-opacity=".25" stroke-width=".6"/>` +
      `<circle cx="150" cy="28" r="1.1" fill="${SILVER}" fill-opacity=".6"/><circle cx="176" cy="46" r="1.1" fill="${SILVER}" fill-opacity=".6"/>`;
    return (
      '<g><defs>' +
      '<clipPath id="oh-astro-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-astro-fbg" cx="50%" cy="52%" r="72%"><stop offset="0" stop-color="#15204c"/><stop offset=".75" stop-color="${PAPER}"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient>` +
      '</defs><g clip-path="url(#oh-astro-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-astro-fbg)"/>' +
      `<path d="${a.join('')}" fill="${SILVER}" fill-opacity=".22"/>` +
      `<path d="${b.join('')}" fill="${SILVER}" fill-opacity=".38"/>` +
      `<path d="${c.join('')}" fill="#ffffff" fill-opacity=".5"/>` +
      `<g fill="none" stroke="${GOLD}" stroke-opacity=".2" stroke-width=".7">` +
      `<circle cx="${CX}" cy="${CY}" r="66"/><circle cx="${CX}" cy="${CY}" r="76"/><path d="${houses}"/></g>` +
      `<path d="${dots}" fill="${GOLD}" fill-opacity=".3"/>` +
      corner +
      `<g transform="rotate(180 100 140)">${corner}</g>` +
      '</g></g>'
    );
  })();

  const FACE_FRAME =
    `<g><rect x="16" y="16" width="168" height="248" rx="10" fill="none" stroke="${GOLD}" stroke-opacity=".55" stroke-width="1"/>` +
    `<rect x="19" y="19" width="162" height="242" rx="8" fill="none" stroke="${SILVER}" stroke-opacity=".15" stroke-width=".6"/></g>`;

  ART.astro = {
    frame: { paper: PAPER, border: '#3a4a80' },
    face: {
      paper: PAPER,
      border: '#3a4a80',
      innerOpacity: 0.22,
      watermark: 0.07,
      suits: { paus: '#8fd6ff', copas: '#ff9bb3', espadas: '#c4b5ff', ouros: '#f2cf6b' },
      glow: true,
      font: SERIF,
      outline: true,
      outlineColor: NIGHT,
      background: FACE_BG,
      frame: FACE_FRAME,
      // rosa dos ventos: estrela de quatro pontas dourada com uma menor cruzada
      emblem:
        `<g><circle cx="20" cy="20" r="15" fill="none" stroke="${GOLD}" stroke-opacity=".6" stroke-width="1"/>` +
        `<path d="${sparkle(20, 20, 10)}" fill="${GOLD2}" transform="rotate(45 20 20)"/>` +
        `<path d="${sparkle(20, 20, 17)}" fill="${GOLD}"/>` +
        `<circle cx="20" cy="20" r="2" fill="${NIGHT}"/></g>`,
    },
    back() {
      return BACK;
    },
  };
})();
