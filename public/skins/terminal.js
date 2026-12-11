/* Skin "Terminal" do Oh Hell: fosforo verde de CRT e rede antiga.
   Verso: tela CRT verde-fosforo sobre preto, scanlines, postes e fios zumbindo
   em vermelho, silhueta de uma figura com a presilha em X dentro de um circulo que
   brilha, barras de glitch e frases de terminal. Frente: azul quase preto com
   naipes verde, vermelho, ciano e ambar. Auto-registro em window.SKIN_ART.terminal. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const G = '#39ff6a', G2 = '#b6ffc9', RED = '#ff2a3a', INK = '#030705';
  const DIM = '#0d2a17', HAIR = '#06170c', SKIN = '#17452a';
  const MONO = "Consolas, 'Courier New', Courier, monospace";
  const CY = 150; // centro do emblema

  // Figura: corpo, rosto, cabelo chanel, mecha longa, olhos e presilha X.
  function silhouette() {
    return (
      '<g transform="translate(0 13)">' +
      `<path d="M58 200C60 176 76 166 92 164L92 156L108 156L108 164C124 166 140 176 142 200Z" fill="${DIM}"/>` +
      `<path d="M78 114L122 114C124 132 120 148 110 158L90 158C80 148 76 132 78 114Z" fill="${SKIN}"/>` +
      `<path d="M72 154C68 104 82 90 100 90C118 90 132 104 128 154L122 154C124 132 122 118 118 114L82 114C78 118 76 132 78 154Z" fill="${HAIR}"/>` +
      `<path d="M72 150C66 166 66 186 70 202L80 202C78 184 78 166 80 150Z" fill="${HAIR}"/>` +
      `<ellipse cx="92" cy="133" rx="2.6" ry="3.6" fill="${HAIR}"/><ellipse cx="108" cy="133" rx="2.6" ry="3.6" fill="${HAIR}"/>` +
      `<circle cx="92.8" cy="131.6" r=".9" fill="${G}"/><circle cx="108.8" cy="131.6" r=".9" fill="${G}"/>` +
      `<g transform="translate(76 148) rotate(45)"><rect x="-7" y="-1.7" width="14" height="3.4" rx="1.7" fill="${G2}"/><rect x="-1.7" y="-7" width="3.4" height="14" rx="1.7" fill="${G2}"/></g>` +
      '</g>'
    );
  }

  function build() {
    const EMB =
      `<circle cx="100" cy="${CY}" r="52" fill="#07140b" stroke="${G}" stroke-width="2.5"/>` +
      `<g clip-path="url(#oh-term-circ)">${silhouette()}</g>`;
    const WIRES = 'M12 30Q100 72 188 36M10 40Q100 86 190 46M14 54Q100 100 186 60M28 62L12 132M174 68L188 156';

    // Barras de glitch com semente fixa.
    let seed = 1998;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let bars = '';
    for (let i = 0; i < 14; i++) {
      const y = 70 + rnd() * 190, w = 10 + rnd() * 70, h = 1 + rnd() * 2.2;
      const x = rnd() < 0.5 ? 12 : 188 - w;
      const c = rnd() < 0.25 ? RED : G;
      bars += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(1)}" fill="${c}" fill-opacity="${(0.15 + rnd() * 0.3).toFixed(2)}"/>`;
    }

    return (
      '<defs>' +
      '<clipPath id="oh-term-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<clipPath id="oh-term-circ"><circle cx="100" cy="${CY}" r="50.5"/></clipPath>` +
      `<clipPath id="oh-term-g1"><rect x="12" y="${CY - 26}" width="176" height="7"/></clipPath>` +
      `<clipPath id="oh-term-g2"><rect x="12" y="${CY + 20}" width="176" height="5"/></clipPath>` +
      `<radialGradient id="oh-term-bg" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#0b1d11"/><stop offset="1" stop-color="${INK}"/></radialGradient>` +
      `<radialGradient id="oh-term-halo"><stop offset=".55" stop-color="${G}" stop-opacity=".5"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>` +
      '<radialGradient id="oh-term-vig" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>' +
      `<pattern id="oh-term-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="${G}" stroke-opacity=".09" stroke-width="1"/></pattern>` +
      '<pattern id="oh-term-scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1.2" fill="#000" fill-opacity=".38"/></pattern>' +
      '</defs>' +
      '<g clip-path="url(#oh-term-clip)">' +
      '<rect x="12" y="12" width="176" height="256" rx="12" fill="url(#oh-term-bg)"/>' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-term-grid)"/>' +
      // postes de luz
      '<g fill="#111c15" stroke="#1d3a26" stroke-width=".8">' +
      '<rect x="25" y="12" width="5" height="256"/><rect x="9" y="37" width="38" height="3"/><rect x="13" y="51" width="30" height="3"/>' +
      '<rect x="171" y="12" width="5" height="256"/><rect x="153" y="43" width="40" height="3"/><rect x="157" y="57" width="30" height="3"/>' +
      '</g>' +
      // fios com zumbido vermelho
      `<path d="${WIRES}" fill="none" stroke="${RED}" stroke-opacity=".25" stroke-width="4"/>` +
      `<path d="${WIRES}" fill="none" stroke="${G}" stroke-opacity=".6" stroke-width="1"/>` +
      `<g fill="${G2}" fill-opacity=".8"><circle cx="11" cy="37" r="1.4"/><circle cx="46" cy="37" r="1.4"/><circle cx="14" cy="51" r="1.4"/><circle cx="42" cy="51" r="1.4"/><circle cx="154" cy="43" r="1.4"/><circle cx="192" cy="43" r="1.4"/><circle cx="158" cy="57" r="1.4"/><circle cx="186" cy="57" r="1.4"/></g>` +
      bars +
      // emblema: halo + circulo + figura
      `<circle cx="100" cy="${CY}" r="76" fill="url(#oh-term-halo)"/>` +
      EMB +
      // faixas de deslocamento (glitch) com copia do emblema
      `<g clip-path="url(#oh-term-g1)"><g transform="translate(7 0)">${EMB}</g><rect x="12" y="${CY - 26}" width="176" height="7" fill="${RED}" fill-opacity=".18"/></g>` +
      `<g clip-path="url(#oh-term-g2)"><g transform="translate(-5 0)">${EMB}</g><rect x="12" y="${CY + 20}" width="176" height="5" fill="${G}" fill-opacity=".12"/></g>` +
      // bordoes
      `<text x="100" y="27" text-anchor="middle" font-family="${MONO}" font-size="7.2" letter-spacing=".6" fill="${G}" fill-opacity=".9">PRESENT DAY. PRESENT TIME.</text>` +
      `<text x="100" y="236" text-anchor="middle" font-family="${MONO}" font-size="8.5" font-weight="700" letter-spacing=".8" fill="${G}">CLOSE THE WORLD</text>` +
      `<text x="100" y="247" text-anchor="middle" font-family="${MONO}" font-size="8.5" font-weight="700" letter-spacing=".8" fill="${G}">OPEN THE nEXT</text>` +
      `<text transform="translate(183 ${CY}) rotate(90)" text-anchor="middle" font-family="${MONO}" font-size="5.5" letter-spacing="1" fill="${G}" fill-opacity=".55">CONNECTION ESTABLISHED</text>` +
      // computador caixote
      `<g><rect x="91" y="252" width="18" height="12" rx="1.5" fill="#101a13" stroke="${G}" stroke-opacity=".7" stroke-width=".8"/><rect x="93.5" y="254.5" width="13" height="7" fill="${G}" fill-opacity=".55"/><rect x="96" y="264" width="8" height="1.6" fill="${G}" fill-opacity=".7"/></g>` +
      // scanlines, vinheta e borda
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-term-scan)"/>' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-term-vig)"/>' +
      `<rect x="13" y="13" width="174" height="254" rx="11" fill="none" stroke="${G}" stroke-opacity=".5" stroke-width="1.5"/>` +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: CRT com grade, anel da Wired, poste com fios no canto superior
  // direito (e girado no inferior esquerdo), barras de glitch, bordoes e scanlines ----
  const FACE_BG = (() => {
    const W = 'M152 31Q118 54 66 12M156 43Q130 60 110 12M184 43Q188 70 176 112';
    const pole =
      '<g fill="#101a13" stroke="#1d3a26" stroke-width=".8"><rect x="168" y="12" width="4" height="100"/><rect x="152" y="30" width="36" height="2.6"/><rect x="156" y="42" width="28" height="2.6"/></g>' +
      `<path d="${W}" fill="none" stroke="${RED}" stroke-opacity=".28" stroke-width="3.5"/>` +
      `<path d="${W}" fill="none" stroke="${G}" stroke-opacity=".65" stroke-width="1"/>` +
      `<g fill="${G2}" fill-opacity=".85"><circle cx="153" cy="30" r="1.3"/><circle cx="187" cy="30" r="1.3"/><circle cx="157" cy="42" r="1.3"/><circle cx="183" cy="42" r="1.3"/></g>`;
    let seed = 2011;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let bars = '';
    for (let i = 0; i < 12; i++) {
      const left = i % 2 === 0;
      const w = 8 + rnd() * 34, h = 1 + rnd() * 1.8;
      const y = left ? 106 + rnd() * 150 : 16 + rnd() * 158; // fora das zonas dos indices
      const x = left ? 12 : 188 - w;
      bars += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(1)}" fill="${rnd() < 0.3 ? RED : G}" fill-opacity="${(0.2 + rnd() * 0.35).toFixed(2)}"/>`;
    }
    return (
      '<g><defs>' +
      '<clipPath id="oh-term-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      '<radialGradient id="oh-term-fbg" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#09190f"/><stop offset="1" stop-color="#020504"/></radialGradient>' +
      `<radialGradient id="oh-term-fglow"><stop offset="0" stop-color="${G}" stop-opacity=".2"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>` +
      `<pattern id="oh-term-fgrid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" fill="none" stroke="${G}" stroke-opacity=".1" stroke-width="1"/></pattern>` +
      '<pattern id="oh-term-fscan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1.2" fill="#000" fill-opacity=".32"/></pattern>' +
      '</defs><g clip-path="url(#oh-term-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" rx="12" fill="url(#oh-term-fbg)"/>' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-term-fgrid)"/>' +
      '<circle cx="100" cy="146" r="84" fill="url(#oh-term-fglow)"/>' +
      `<circle cx="100" cy="146" r="66" fill="none" stroke="${G}" stroke-opacity=".45" stroke-width="1.5"/>` +
      `<circle cx="100" cy="146" r="73" fill="none" stroke="${G}" stroke-opacity=".2" stroke-width="1" stroke-dasharray="2 4"/>` +
      pole +
      `<g transform="rotate(180 100 140)">${pole}</g>` +
      bars +
      `<text transform="translate(17 150) rotate(-90)" text-anchor="middle" font-family="${MONO}" font-size="6.5" letter-spacing="1" fill="${G}" fill-opacity=".7">CLOSE THE WORLD</text>` +
      `<text transform="translate(183 130) rotate(90)" text-anchor="middle" font-family="${MONO}" font-size="6.5" letter-spacing="1" fill="${G}" fill-opacity=".7">OPEN THE nEXT</text>` +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-term-fscan)"/>' +
      '</g></g>'
    );
  })();

  // Por cima: cantoneiras de HUD e filete verde.
  const FACE_FRAME =
    `<g fill="none" stroke="${G}">` +
    '<path d="M15 24V15H24M176 15H185V24M185 256V265H176M24 265H15V256" stroke-width="1.3" stroke-opacity=".9"/>' +
    '<rect x="15" y="15" width="170" height="250" rx="10" stroke-width="1" stroke-opacity=".3"/>' +
    '</g>';

  ART.terminal = {
    frame: { paper: '#0a0f0c', border: '#1f5a34' },
    face: {
      paper: '#040907',
      border: '#2fd45c',
      innerOpacity: 0.35,
      watermark: 0.08,
      suits: { paus: '#39ff6a', copas: '#ff3b3b', espadas: '#58e6ff', ouros: '#ffb02e' },
      glow: true,
      font: MONO,
      outline: true,
      outlineColor: '#030705',
      background: FACE_BG,
      frame: FACE_FRAME,
      // presilha X
      emblem:
        '<g transform="translate(20 20) rotate(45)">' +
        '<g fill="#1f5a34"><rect x="-17" y="-5" width="34" height="10" rx="5"/><rect x="-5" y="-17" width="10" height="34" rx="5"/></g>' +
        '<g fill="#d8ffe0"><rect x="-16" y="-4" width="32" height="8" rx="4"/><rect x="-4" y="-16" width="8" height="32" rx="4"/></g>' +
        '</g>',
    },
    back() {
      return BACK;
    },
  };
})();
