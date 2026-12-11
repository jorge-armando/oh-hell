/* Skin "Steampunk" do Oh Hell — oficina vitoriana de instrumentos de precisão.
   Verso: painel de nogueira com moldura de latão rebitada, cronômetro de bolso com algarismos
   romanos e janela do mecanismo, engrenagens ao fundo, canos de cobre com registros, manômetro
   e a plaqueta gravada "OH". Frente: painel de nogueira escura com moldura de latão rebitada,
   mostrador de latão em volta do naipe, manômetros nos cantos e naipes em esmalte vivo
   (vermelho, latão, verdete e aço polido).
   Auto-registro em window.SKIN_ART.steam. */
(function () {
  const ART = (window.SKIN_ART = window.SKIN_ART || {});
  const BRASS = '#c08a3e', BRASS_HI = '#d9a35a', BRASS_LT = '#f1d394', BRASS_DK = '#6e4a1e';
  const COPPER = '#a85f34', VERD = '#5a9a8a', VERD_DK = '#3d6f64';
  const WALNUT = '#2a1c12', WALNUT_DK = '#170f09', CREAM = '#efe2c4', DIAL = '#f6eedb';
  const INK = '#2a1c12', BLUED = '#22304a', OX = '#7d1d22';
  const SERIF = "Georgia, 'Times New Roman', serif";
  // índices: serifa com algarismos alinhados (a Georgia tem algarismos de texto, que descem)
  const IDX = "'Palatino Linotype', Palatino, 'Book Antiqua', 'Times New Roman', serif";
  const TAU = Math.PI * 2;
  const P = (n) => (Math.round(n * 10) / 10).toString();

  // Engrenagem usinada: n dentes trapezoidais, raio externo R, raio do pé r, furo h.
  function gear(cx, cy, R, r, n, h) {
    let d = '';
    const st = TAU / n;
    for (let i = 0; i < n; i++) {
      const a = i * st;
      for (const [k, q] of [[r, a - st * 0.3], [R, a - st * 0.16], [R, a + st * 0.16], [r, a + st * 0.3]]) {
        d += (d ? 'L' : 'M') + P(cx + k * Math.cos(q)) + ' ' + P(cy + k * Math.sin(q));
      }
    }
    d += 'Z';
    if (h) d += circ(cx, cy, h);
    return d;
  }
  // Janelas entre os raios (para a regra evenodd): m raios, coroa entre r1 e r2.
  function spokes(cx, cy, r1, r2, m) {
    let d = '';
    const st = TAU / m, gap = 0.22;
    for (let j = 0; j < m; j++) {
      const a0 = j * st + gap, a1 = (j + 1) * st - gap;
      const pt = (r, a) => P(cx + r * Math.cos(a)) + ' ' + P(cy + r * Math.sin(a));
      d += `M${pt(r2, a0)}A${r2} ${r2} 0 0 1 ${pt(r2, a1)}L${pt(r1, a1 - 0.08)}A${r1} ${r1} 0 0 0 ${pt(r1, a0 + 0.08)}Z`;
    }
    return d;
  }
  function circ(cx, cy, r) {
    return `M${P(cx + r)} ${P(cy)}A${r} ${r} 0 1 0 ${P(cx - r)} ${P(cy)}A${r} ${r} 0 1 0 ${P(cx + r)} ${P(cy)}Z`;
  }
  // Rebites: corpo escuro + brilho, dois paths para o lote inteiro.
  function rivets(pts, r, dark, light) {
    let a = '', b = '';
    for (const [x, y] of pts) {
      a += circ(x, y, r);
      b += circ(x - r * 0.3, y - r * 0.3, r * 0.42);
    }
    return `<path d="${a}" fill="${dark}"/><path d="${b}" fill="${light}" fill-opacity=".85"/>`;
  }
  // ponto num mostrador: ângulo em graus, horário, a partir das 12h
  const dial = (cx, cy, r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  };

  function build() {
    const WX = 100, WY = 110; // centro do relógio
    // grão da nogueira
    let grain = '';
    for (let y = 18; y < 268; y += 9) {
      const a = 2 + ((y * 7) % 5);
      grain += `M12 ${y}Q56 ${y - a} 100 ${y + 1}T188 ${y - 1}`;
    }
    // rebites da moldura (linha central da faixa de latão, inset 17)
    const rv = [];
    for (let x = 34; x <= 166; x += 14.67) rv.push([x, 17], [x, 263]);
    for (let y = 34; y <= 246; y += 15.15) rv.push([17, y], [183, y]);
    // marcas do mostrador
    let minT = '', hourT = '', nums = '';
    const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 60; i++) {
      const deg = i * 6;
      if (i % 5) {
        const [x0, y0] = dial(WX, WY, 46.5, deg), [x1, y1] = dial(WX, WY, 44, deg);
        minT += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`;
      } else {
        const [x0, y0] = dial(WX, WY, 46.5, deg), [x1, y1] = dial(WX, WY, 41.5, deg);
        hourT += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`;
      }
    }
    for (let i = 0; i < 12; i++) {
      const [x, y] = dial(WX, WY, 34.5, i * 30);
      nums += `<text x="${P(x)}" y="${P(y + 2.7)}">${ROMAN[i]}</text>`;
    }
    // ponteiros (desenhados apontando para cima, girados para 10h10)
    const hourHand =
      `<path d="M-1.6 0L-1 -13A4.2 4.2 0 1 1 1 -13L1.6 0ZM0 -14.5m-2.4 0a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0M-0.9 -18.4L0 -25L0.9 -18.4Z" fill="${BLUED}" fill-rule="evenodd"/>`;
    const minHand =
      `<path d="M-1.3 0L-0.7 -26A3.4 3.4 0 1 1 0.7 -26L1.3 0ZM0 -27.2m-1.8 0a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M-0.7 -30.2L0 -40L0.7 -30.2Z" fill="${BLUED}" fill-rule="evenodd"/>`;
    // manômetro
    const GX = 100, GY = 231;
    let gT = '';
    for (let i = 0; i <= 10; i++) {
      const deg = -135 + i * 27;
      const [x0, y0] = dial(GX, GY, 15, deg), [x1, y1] = dial(GX, GY, i % 5 ? 13 : 11.8, deg);
      gT += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`;
    }
    const [rz0x, rz0y] = dial(GX, GY, 12.6, 78), [rz1x, rz1y] = dial(GX, GY, 12.6, 135);
    // cano + cotovelo + registro (lado esquerdo; o direito é espelhado)
    const pipeSide =
      `<rect x="34" y="227.5" width="48" height="7" fill="url(#oh-steam-pipeh)"/>` +
      `<rect x="31.5" y="196" width="7" height="34" fill="url(#oh-steam-pipev)"/>` +
      `<circle cx="35" cy="231" r="5.6" fill="${VERD_DK}" stroke="${WALNUT_DK}" stroke-width=".8"/>` +
      `<circle cx="35" cy="231" r="3.4" fill="${VERD}"/>` +
      `<rect x="73" y="224.5" width="4" height="13" rx="1" fill="${BRASS}" stroke="${BRASS_DK}" stroke-width=".6"/>` +
      `<rect x="30" y="200" width="10" height="3.5" rx="1" fill="${BRASS}" stroke="${BRASS_DK}" stroke-width=".6"/>` +
      // volante do registro
      `<circle cx="35" cy="190" r="9" fill="none" stroke="${OX}" stroke-width="2.4"/>` +
      `<path d="M26.5 190H43.5M35 181.5V198.5" stroke="${OX}" stroke-width="1.6"/>` +
      `<circle cx="35" cy="190" r="2.4" fill="${BRASS_HI}" stroke="${BRASS_DK}" stroke-width=".6"/>`;

    return (
      '<defs>' +
      '<clipPath id="oh-steam-clip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<linearGradient id="oh-steam-wood" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#3b2818"/><stop offset=".55" stop-color="${WALNUT}"/><stop offset="1" stop-color="${WALNUT_DK}"/></linearGradient>` +
      `<linearGradient id="oh-steam-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BRASS_LT}"/><stop offset=".3" stop-color="${BRASS_HI}"/><stop offset=".55" stop-color="#8f6128"/><stop offset=".8" stop-color="${BRASS_HI}"/><stop offset="1" stop-color="${BRASS_DK}"/></linearGradient>` +
      `<radialGradient id="oh-steam-dial" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="${DIAL}"/><stop offset="1" stop-color="#d9c79e"/></radialGradient>` +
      `<linearGradient id="oh-steam-pipeh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3018"/><stop offset=".35" stop-color="#e3a878"/><stop offset=".6" stop-color="${COPPER}"/><stop offset="1" stop-color="#3e2010"/></linearGradient>` +
      `<linearGradient id="oh-steam-pipev" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3018"/><stop offset=".35" stop-color="#e3a878"/><stop offset=".6" stop-color="${COPPER}"/><stop offset="1" stop-color="#3e2010"/></linearGradient>` +
      `<linearGradient id="oh-steam-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
      '</defs>' +
      '<g clip-path="url(#oh-steam-clip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-steam-wood)"/>' +
      `<path d="${grain}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.4"/>` +
      `<path d="${grain}" fill="none" stroke="${BRASS}" stroke-opacity=".06" stroke-width=".7" transform="translate(0 3)"/>` +
      // engrenagens ao fundo (latão sem brilho, engrenadas entre si)
      `<g fill-rule="evenodd" stroke="${WALNUT_DK}" stroke-width=".8">` +
      `<path d="${gear(40, 60, 36, 30.5, 16, 6) + spokes(40, 60, 9, 25, 5)}" fill="${BRASS}" fill-opacity=".38"/>` +
      `<path d="${gear(166, 50, 22, 18, 11, 4) + spokes(166, 50, 6.5, 14, 4)}" fill="${VERD}" fill-opacity=".45"/>` +
      `<path d="${gear(172, 140, 30, 25, 14, 5) + spokes(172, 140, 8, 20.5, 5)}" fill="${BRASS}" fill-opacity=".3"/>` +
      `<path d="${gear(26, 140, 18, 14.5, 9, 4)}" fill="${COPPER}" fill-opacity=".38"/>` +
      '</g>' +
      // moldura de latão rebitada
      `<rect x="17" y="17" width="166" height="246" rx="9" fill="none" stroke="url(#oh-steam-brass)" stroke-width="5.5"/>` +
      `<rect x="23" y="23" width="154" height="234" rx="6" fill="none" stroke="${BRASS_DK}" stroke-opacity=".8" stroke-width=".8"/>` +
      rivets(rv, 1.6, BRASS_DK, BRASS_LT) +
      // canos de cobre e registros
      pipeSide +
      `<g transform="translate(200 0) scale(-1 1)">${pipeSide}</g>` +
      // corrente da coroa + coroa
      `<circle cx="${WX}" cy="38" r="7" fill="none" stroke="url(#oh-steam-brass)" stroke-width="3"/>` +
      `<rect x="96.5" y="48" width="7" height="6" fill="${BRASS_DK}"/>` +
      `<rect x="91" y="42" width="18" height="8" rx="2.5" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width=".7"/>` +
      `<path d="M94 43v6M97 43v6M100 43v6M103 43v6M106 43v6" stroke="${BRASS_DK}" stroke-opacity=".7" stroke-width=".7"/>` +
      // caixa e bisel
      `<circle cx="${WX}" cy="${WY}" r="58" fill="${WALNUT_DK}" fill-opacity=".55" transform="translate(1.5 2.5)"/>` +
      `<circle cx="${WX}" cy="${WY}" r="57" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width="1"/>` +
      `<circle cx="${WX}" cy="${WY}" r="54.5" fill="none" stroke="${BRASS_DK}" stroke-opacity=".55" stroke-width="2.2" stroke-dasharray="1 1.4"/>` +
      `<circle cx="${WX}" cy="${WY}" r="51.5" fill="${BRASS_DK}"/>` +
      `<circle cx="${WX}" cy="${WY}" r="50" fill="url(#oh-steam-dial)"/>` +
      // trilho dos minutos
      `<circle cx="${WX}" cy="${WY}" r="46.5" fill="none" stroke="${INK}" stroke-width=".6"/>` +
      `<circle cx="${WX}" cy="${WY}" r="44" fill="none" stroke="${INK}" stroke-width=".4"/>` +
      `<path d="${minT}" stroke="${INK}" stroke-width=".5"/>` +
      `<path d="${hourT}" stroke="${INK}" stroke-width="1.4"/>` +
      `<g font-family="${SERIF}" font-size="7.6" text-anchor="middle" fill="${INK}">${nums}</g>` +
      `<text x="${WX}" y="${WY - 19}" text-anchor="middle" font-family="${SERIF}" font-size="4" letter-spacing="1" fill="${INK}" fill-opacity=".75">CHRONOMÈTRE</text>` +
      // janela do mecanismo (esqueleto)
      `<circle cx="${WX}" cy="${WY + 19}" r="12" fill="${WALNUT_DK}" stroke="${BRASS_DK}" stroke-width="1.6"/>` +
      `<path d="${gear(WX - 4, WY + 17, 8.5, 6.8, 12, 1.4) + spokes(WX - 4, WY + 17, 2.2, 5.4, 4)}" fill="${BRASS_HI}" fill-rule="evenodd"/>` +
      `<path d="${gear(WX + 6.5, WY + 24, 6, 4.8, 9, 1.2)}" fill="${VERD}" fill-rule="evenodd"/>` +
      `<circle cx="${WX + 3}" cy="${WY + 12}" r="1.6" fill="${OX}"/>` +
      `<circle cx="${WX}" cy="${WY + 19}" r="12" fill="url(#oh-steam-glass)"/>` +
      // ponteiros 10h10 + segundos
      `<g transform="translate(${WX} ${WY}) rotate(305)">${hourHand}</g>` +
      `<g transform="translate(${WX} ${WY}) rotate(60)">${minHand}</g>` +
      `<path d="M${WX} ${WY + 9}L${WX} ${WY - 42}" stroke="${OX}" stroke-width=".7" transform="rotate(204 ${WX} ${WY})"/>` +
      `<circle cx="${WX}" cy="${WY}" r="3" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width=".6"/>` +
      // reflexo do vidro
      `<path d="M62 92A42 42 0 0 1 104 66" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M66 102A38 38 0 0 1 70 88" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5" stroke-linecap="round"/>` +
      // plaqueta gravada
      `<rect x="70" y="177" width="60" height="25" rx="3" fill="${WALNUT_DK}" fill-opacity=".6" transform="translate(1 1.5)"/>` +
      `<rect x="70" y="177" width="60" height="25" rx="3" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width=".9"/>` +
      `<rect x="73" y="180" width="54" height="19" rx="1.5" fill="none" stroke="${BRASS_DK}" stroke-opacity=".6" stroke-width=".6"/>` +
      `<circle cx="76.5" cy="189.5" r="1.8" fill="${BRASS_DK}"/><circle cx="123.5" cy="189.5" r="1.8" fill="${BRASS_DK}"/>` +
      `<path d="M75.3 188.4L77.7 190.6M122.3 190.6L124.7 188.4" stroke="${BRASS_LT}" stroke-width=".6"/>` +
      `<g font-family="${SERIF}" font-size="17" font-weight="700" text-anchor="middle" letter-spacing="4">` +
      `<text x="102" y="196.6" fill="${BRASS_LT}" fill-opacity=".7">OH</text>` +
      `<text x="102" y="195.8" fill="${WALNUT}">OH</text></g>` +
      // manômetro
      `<circle cx="${GX}" cy="${GY}" r="20" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width=".9"/>` +
      `<circle cx="${GX}" cy="${GY}" r="16.8" fill="${BRASS_DK}"/>` +
      `<circle cx="${GX}" cy="${GY}" r="16" fill="url(#oh-steam-dial)"/>` +
      `<path d="M${P(rz0x)} ${P(rz0y)}A12.6 12.6 0 0 1 ${P(rz1x)} ${P(rz1y)}" fill="none" stroke="${OX}" stroke-width="2.6"/>` +
      `<path d="${gT}" stroke="${INK}" stroke-width=".7"/>` +
      `<text x="${GX}" y="${GY + 10}" text-anchor="middle" font-family="${SERIF}" font-size="3.8" letter-spacing=".6" fill="${INK}">ATM</text>` +
      `<path d="M-1.1 2.5L0 -13.5L1.1 2.5Z" fill="${INK}" transform="translate(${GX} ${GY}) rotate(104)"/>` +
      `<circle cx="${GX}" cy="${GY}" r="2.2" fill="url(#oh-steam-brass)" stroke="${BRASS_DK}" stroke-width=".5"/>` +
      `<circle cx="${GX}" cy="${GY}" r="16" fill="url(#oh-steam-glass)"/>` +
      // parafusos dos cantos
      rivets([[25, 25], [175, 25], [25, 255], [175, 255]], 3, BRASS_DK, BRASS_LT) +
      '</g>'
    );
  }

  const BACK = build();

  // ---- frente: painel de instrumento em nogueira escura, moldura de latão rebitada,
  //      mostrador de latão em volta do naipe e manômetros nos cantos; naipes em esmalte vivo ----
  const FACE_BG = (() => {
    // manômetro de canto (bem visível): bisel de latão, mostrador creme, faixa vermelha, ponteiro
    const gauge = (x, y) => {
      let t = '';
      for (let i = 0; i <= 6; i++) {
        const [x0, y0] = dial(x, y, 8.6, -120 + i * 40), [x1, y1] = dial(x, y, 7, -120 + i * 40);
        t += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`;
      }
      const [r0x, r0y] = dial(x, y, 7.4, 60), [r1x, r1y] = dial(x, y, 7.4, 120);
      const [nx, ny] = dial(x, y, 8, 78);
      return (
        `<circle cx="${x}" cy="${y}" r="13.5" fill="url(#oh-steam-fbrass)" stroke="${WALNUT_DK}" stroke-width=".8"/>` +
        `<circle cx="${x}" cy="${y}" r="10.6" fill="${DIAL}" stroke="${BRASS_DK}" stroke-width="1"/>` +
        `<path d="M${P(r0x)} ${P(r0y)}A7.4 7.4 0 0 1 ${P(r1x)} ${P(r1y)}" fill="none" stroke="${OX}" stroke-width="1.8"/>` +
        `<path d="${t}" stroke="${INK}" stroke-width=".6"/>` +
        `<path d="M${x} ${y}L${P(nx)} ${P(ny)}" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>` +
        `<circle cx="${x}" cy="${y}" r="1.4" fill="${BRASS_DK}"/>`
      );
    };
    const corner =
      `<path d="${gear(152, 40, 9, 7.2, 9, 2)}" fill="${VERD}" fill-opacity=".8" fill-rule="evenodd"/>` +
      `<path d="M168 45V62" stroke="${COPPER}" stroke-width="4"/><path d="M164.5 58h7" stroke="${BRASS_HI}" stroke-width="2.4"/>` +
      gauge(168, 32);
    // mostrador de latão em volta do naipe central
    let ticks = '', big = '';
    for (let i = 0; i < 60; i++) {
      const [x0, y0] = dial(100, 146, 63, i * 6), [x1, y1] = dial(100, 146, i % 5 ? 60 : 57, i * 6);
      (i % 5 ? (ticks += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`) : (big += `M${P(x0)} ${P(y0)}L${P(x1)} ${P(y1)}`));
    }
    let grain = '';
    for (let y = 18; y < 268; y += 8) {
      const a = 1.5 + ((y * 7) % 4);
      grain += `M12 ${y}Q56 ${y - a} 100 ${y + 1}T188 ${y - 1}`;
    }
    return (
      '<g><defs>' +
      '<clipPath id="oh-steam-fclip"><rect x="12" y="12" width="176" height="256" rx="12"/></clipPath>' +
      `<radialGradient id="oh-steam-fbg" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="#4a3220"/><stop offset=".6" stop-color="${WALNUT}"/><stop offset="1" stop-color="${WALNUT_DK}"/></radialGradient>` +
      `<linearGradient id="oh-steam-fbrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BRASS_LT}"/><stop offset=".45" stop-color="${BRASS_HI}"/><stop offset=".75" stop-color="#8f6128"/><stop offset="1" stop-color="${BRASS_HI}"/></linearGradient>` +
      '</defs><g clip-path="url(#oh-steam-fclip)">' +
      '<rect x="12" y="12" width="176" height="256" fill="url(#oh-steam-fbg)"/>' +
      `<path d="${grain}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.1"/>` +
      // mostrador
      `<circle cx="100" cy="146" r="66" fill="${WALNUT_DK}" fill-opacity=".45" stroke="url(#oh-steam-fbrass)" stroke-width="3"/>` +
      `<circle cx="100" cy="146" r="54" fill="none" stroke="${BRASS}" stroke-opacity=".45" stroke-width=".8"/>` +
      `<path d="${ticks}" stroke="${BRASS_HI}" stroke-opacity=".55" stroke-width=".7"/>` +
      `<path d="${big}" stroke="${BRASS_LT}" stroke-opacity=".8" stroke-width="1.6"/>` +
      corner +
      `<g transform="rotate(180 100 140)">${corner}</g>` +
      '</g></g>'
    );
  })();

  const FACE_FRAME = (() => {
    const pts = [];
    for (const x of [17, 183]) for (const y of [17, 263]) pts.push([x, y]);
    for (let y = 48; y <= 232; y += 30.7) pts.push([17, y], [183, y]);
    for (let x = 58; x <= 142; x += 42) pts.push([x, 17], [x, 263]);
    return (
      `<g><rect x="17" y="17" width="166" height="246" rx="9" fill="none" stroke="url(#oh-steam-fbrass)" stroke-width="3.2"/>` +
      `<rect x="21" y="21" width="158" height="238" rx="6" fill="none" stroke="${BRASS_DK}" stroke-width=".7"/>` +
      rivets(pts, 1.7, BRASS_DK, BRASS_LT) +
      '</g>'
    );
  })();

  ART.steam = {
    frame: { paper: '#1e140c', border: '#c08a3e' },
    face: {
      paper: WALNUT,
      border: '#5a3a1a',
      innerOpacity: 0,
      watermark: 0.1,
      // esmaltes: vermelho, latão polido, verde-verdete e aço polido
      suits: { paus: '#5fc79c', copas: '#ec5a4f', espadas: '#d4dde4', ouros: '#f2bd52' },
      glow: false,
      font: IDX,
      outline: true,
      outlineColor: WALNUT_DK,
      background: FACE_BG,
      frame: FACE_FRAME,
      // engrenagem com mostrador de relógio
      emblem:
        `<g><path d="${gear(20, 20, 17, 13.6, 12, 0)}" fill="${BRASS_HI}" stroke="${WALNUT_DK}" stroke-width=".9"/>` +
        `<circle cx="20" cy="20" r="9.2" fill="${DIAL}" stroke="${BRASS_DK}" stroke-width="1"/>` +
        `<path d="M20 20V13.6M20 20L24.6 21.8" stroke="${BLUED}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<circle cx="20" cy="20" r="1.3" fill="${OX}"/></g>`,
    },
    back() {
      return BACK;
    },
  };
})();
