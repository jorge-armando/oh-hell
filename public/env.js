/* Oh Hell — ambientes em volta da mesa, vistos de cima.
   A mesa é sempre a mesma; o que muda é o lugar onde ela está (parque, escritório, sala de aula,
   praia, boteco, churrasco, acampamento, cassino). Cada cenário é um SVG gerado para o tamanho da
   tela (com sorteio fixo, então não muda a cada redesenho) e desenhado uma vez só; apenas detalhes
   pequenos se mexem com CSS (ondas, fumaça, roleta, luzes), e em aparelho fraco param (lowfx).
   Com fogo das apostas ou animação de manilha, o CSS esconde o ambiente e volta o fundo escuro.

   API (window.Env):
     Env.list                    — [{ id, name, icon }]
     Env.set(id)                 — mostra o ambiente (null/'dark' = escuro)
     Env.current                 — id atual */
(function (root) {
  'use strict';
  const t = (s, v) => (root.I18N ? root.I18N.t(s, v) : s);

  const LIST = [
    { id: 'park', name: 'Parque', icon: '🌳', where: 'no parque' },
    { id: 'office', name: 'Escritório', icon: '💼', where: 'no escritório' },
    { id: 'classroom', name: 'Sala de aula', icon: '🏫', where: 'na sala de aula' },
    { id: 'beach', name: 'Praia', icon: '🏖️', where: 'na praia' },
    { id: 'bar', name: 'Boteco', icon: '🍺', where: 'no boteco' },
    { id: 'bbq', name: 'Churrasco', icon: '🍖', where: 'no churrasco' },
    { id: 'camp', name: 'Acampamento', icon: '⛺', where: 'no acampamento' },
    { id: 'casino', name: 'Cassino', icon: '🎰', where: 'no cassino' },
  ];

  // ---------- utilidades ----------
  // sorteio com semente: o mesmo ambiente sai sempre igual
  function rng(seed) {
    let s = seed % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  const f1 = (n) => Math.round(n * 10) / 10;

  // Distribui objetos em volta da mesa sem cair embaixo dela nem uns em cima dos outros.
  function scatter(ctx, n, r, opts = {}) {
    const out = [];
    const { W, H, R, taken, ex } = ctx;
    for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) {
      const x = (opts.x0 ?? -0.02) * W + R() * ((opts.x1 ?? 1.02) - (opts.x0 ?? -0.02)) * W;
      const y = (opts.y0 ?? -0.02) * H + R() * ((opts.y1 ?? 1.02) - (opts.y0 ?? -0.02)) * H;
      const dx = (x - ex.cx) / (ex.rx + r * 0.6);
      const dy = (y - ex.cy) / (ex.ry + r * 0.6);
      if (dx * dx + dy * dy < 1) continue;
      if (taken.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r + (opts.gap ?? 4))) continue;
      taken.push({ x, y, r });
      out.push({ x, y });
      i++;
    }
    return out;
  }
  const shadow = (svg, dx = 6, dy = 8, op = 0.22) => `<g transform="translate(${dx} ${dy})" opacity="${op}" fill="#000" stroke="none">${svg}</g>`;
  // Objeto interativo: clicar/tocar dispara a reação (anim),
  // solta partículas (fx) e um som (snd). O invólucro não tem transform próprio: o CSS anima ele.
  const hot = (anim, fx, snd, inner, extra = '') => `<g class="ev-hot" data-anim="${anim}" data-fx="${fx}" data-snd="${snd}"${extra}>${inner}</g>`;
  const rot = (x, y, a, inner) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">${inner}</g>`;

  // ---------- peças reaproveitadas ----------
  function tree(x, y, r, R, dark, light) {
    let canopy = '';
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R();
      canopy += `<circle cx="${f1(x + Math.cos(a) * r * 0.45)}" cy="${f1(y + Math.sin(a) * r * 0.45)}" r="${f1(r * (0.5 + R() * 0.15))}"/>`;
    }
    canopy += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.6)}"/>`;
    return (
      shadow(canopy, r * 0.25, r * 0.3, 0.28) +
      `<g fill="${dark}">${canopy}</g>` +
      `<circle cx="${f1(x - r * 0.2)}" cy="${f1(y - r * 0.25)}" r="${f1(r * 0.42)}" fill="${light}" opacity=".55"/>`
    );
  }
  function pine(x, y, r, R) {
    const star = (rr, pts) => {
      let d = '';
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2;
        const k = i % 2 ? rr * 0.55 : rr;
        d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * k) + ' ' + f1(y + Math.sin(a) * k);
      }
      return d + 'Z';
    };
    return (
      `<path d="${star(r, 9)}" fill="#000" opacity=".3" transform="translate(${f1(r * 0.3)} ${f1(r * 0.35)})"/>` +
      `<path d="${star(r, 9)}" fill="#1f4a2c"/>` +
      `<path d="${star(r * 0.7, 8)}" fill="#2b6338"/>` +
      `<path d="${star(r * 0.4, 7)}" fill="#3a7d47"/>` +
      `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.08)}" fill="#5a3b1e"/>`
    );
  }
  function chair(color, s = 1) {
    return `<rect x="${-11 * s}" y="${-10 * s}" width="${22 * s}" height="${20 * s}" rx="${4 * s}" fill="${color}"/><rect x="${-12 * s}" y="${-15 * s}" width="${24 * s}" height="${6 * s}" rx="${3 * s}" fill="${color}" opacity=".85"/>`;
  }
  function plant(x, y, r) {
    let leaves = '';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      leaves += `<ellipse cx="${f1(x + Math.cos(a) * r * 0.5)}" cy="${f1(y + Math.sin(a) * r * 0.5)}" rx="${f1(r * 0.5)}" ry="${f1(r * 0.22)}" transform="rotate(${f1((a * 180) / Math.PI)} ${f1(x + Math.cos(a) * r * 0.5)} ${f1(y + Math.sin(a) * r * 0.5)})"/>`;
    }
    return (
      `<circle cx="${f1(x + 4)}" cy="${f1(y + 5)}" r="${f1(r * 0.62)}" fill="#000" opacity=".22"/>` +
      `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.6)}" fill="#9c5b33"/>` +
      `<g fill="#3f8f4a">${leaves}</g><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.25)}" fill="#57a85f"/>`
    );
  }

  // ---------- cenários ----------
  const SCENES = {
    park(c) {
      const { W, H, R, t } = c;
      let s = '<defs><pattern id="ev-grass" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#6aa84a"/>';
      for (let i = 0; i < 9; i++) s += `<path d="M${f1(R() * 40)} ${f1(R() * 40)}l2 -7" stroke="#5a9a3e" stroke-width="2" stroke-linecap="round"/>`;
      s += '<circle cx="30" cy="12" r="2" fill="#7dbb5a"/></pattern>';
      s += '<pattern id="ev-check" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="#f6f0e6"/><rect width="18" height="18" fill="#d8434b"/><rect x="18" y="18" width="18" height="18" fill="#d8434b"/><rect width="36" height="36" fill="none" stroke="#b9323a" stroke-opacity=".25"/></pattern></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-grass)"/>`;
      // manchas de grama mais clara
      for (let i = 0; i < 14; i++) s += `<ellipse cx="${f1(R() * W)}" cy="${f1(R() * H)}" rx="${f1(60 + R() * 120)}" ry="${f1(40 + R() * 80)}" fill="#7dbd57" opacity=".35"/>`;
      // trilha de terra atravessando
      const p = `M${-60} ${f1(H * 0.85)} C ${f1(W * 0.25)} ${f1(H * 0.55)}, ${f1(W * 0.6)} ${f1(H * 1.05)}, ${f1(W + 60)} ${f1(H * 0.2)}`;
      s += `<path d="${p}" fill="none" stroke="#b89a64" stroke-width="96" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#d6bd85" stroke-width="80" stroke-linecap="round"/>`;
      for (let i = 0; i < 40; i++) s += `<circle cx="${f1(R() * W)}" cy="${f1(R() * H)}" r="${f1(1 + R() * 2)}" fill="#a88a55" opacity=".5"/>`;
      // lago
      const lx = W * (0.08 + R() * 0.1), ly = H * (0.12 + R() * 0.1);
      c.taken.push({ x: lx, y: ly, r: 140 });
      s += `<ellipse cx="${f1(lx + 8)}" cy="${f1(ly + 10)}" rx="150" ry="105" fill="#4e7a3a"/><ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="150" ry="105" fill="#5aa0c8"/><ellipse cx="${f1(lx - 20)}" cy="${f1(ly - 15)}" rx="110" ry="70" fill="#6fb6db"/>`;
      const pond = `<ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="150" ry="105" fill="#5aa0c8" opacity="0"/>`;
      s += hot('splash', '💦🐸💧', 'tie', pond);
      s += `<g class="ev-anim ev-ripple" style="transform-origin:${f1(lx + 30)}px ${f1(ly + 20)}px"><ellipse cx="${f1(lx + 30)}" cy="${f1(ly + 20)}" rx="26" ry="16" fill="none" stroke="#e6f6ff" stroke-width="2" opacity=".7"/></g>`;
      for (let i = 0; i < 5; i++) s += `<circle cx="${f1(lx - 80 + R() * 160)}" cy="${f1(ly - 50 + R() * 100)}" r="${f1(9 + R() * 7)}" fill="#4f9a45"/>`;
      s += `<circle cx="${f1(lx - 40)}" cy="${f1(ly + 30)}" r="5" fill="#f4a3c4"/>`;
      // toalha de piquenique embaixo da mesa + cesta
      const bw = c.ex.rx * 2.15, bh = c.ex.ry * 2.25;
      s += rot(c.ex.cx, c.ex.cy, -4, `<rect x="${f1(-bw / 2 + 10)}" y="${f1(-bh / 2 + 12)}" width="${f1(bw)}" height="${f1(bh)}" fill="#000" opacity=".2"/><rect x="${f1(-bw / 2)}" y="${f1(-bh / 2)}" width="${f1(bw)}" height="${f1(bh)}" fill="url(#ev-check)"/>`);
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(bw, bh) * 0.5 });
      // cesta de piquenique no canto da toalha
      const kx = c.ex.cx + bw * 0.42, ky = c.ex.cy + bh * 0.4;
      s += hot('bounce', '🍎🥪🍇🍌', 'bet', rot(kx, ky, -10, shadow('<rect x="-30" y="-22" width="60" height="44" rx="8"/>') + '<rect x="-30" y="-22" width="60" height="44" rx="8" fill="#a8743c"/><path d="M-30 -8h60M-30 6h60M-14 -22v44M2 -22v44M18 -22v44" stroke="#8a5a2c" stroke-width="2"/><path d="M-22 -22c0 -22 44 -22 44 0" fill="none" stroke="#7a4e26" stroke-width="5"/><circle cx="-8" cy="-14" r="7" fill="#e5484d"/><circle cx="8" cy="-15" r="6" fill="#7c3aed"/>'));
      // árvores (as grandes balançam e soltam folhas ao clicar), arbustos, flores, bancos
      for (const q of scatter(c, 13, 70)) s += hot('shake', '🍃🍂🍃', 'flip', tree(q.x, q.y, 52 + R() * 30, R, '#2f7a34', '#58a85a'));
      for (const q of scatter(c, 10, 26)) s += tree(q.x, q.y, 22 + R() * 8, R, '#3f8f3c', '#6cbf5f');
      for (const q of scatter(c, 18, 14)) {
        const col = ['#ffd84a', '#ff7aa8', '#ffffff', '#b58bff'][Math.floor(R() * 4)];
        let fl = '';
        for (let k = 0; k < 5; k++) fl += `<circle cx="${f1(q.x + (R() - 0.5) * 24)}" cy="${f1(q.y + (R() - 0.5) * 24)}" r="3.2" fill="${col}"/>`;
        s += hot('pop', '🦋🌸🦋', 'click', `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="16" fill="#000" opacity="0"/>${fl}`);
      }
      for (const q of scatter(c, 3, 50)) {
        s += rot(q.x, q.y, R() * 60 - 30, shadow('<rect x="-48" y="-14" width="96" height="28" rx="3"/>') + '<rect x="-48" y="-14" width="96" height="28" rx="3" fill="#8a5a33"/><path d="M-48 -5h96M-48 4h96" stroke="#6e4426" stroke-width="2"/>');
      }
      return s;
    },

    office(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-carpet" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#5e6b7d"/><rect width="40" height="40" fill="#647285"/><rect x="40" y="40" width="40" height="40" fill="#647285"/>';
      for (let i = 0; i < 20; i++) s += `<circle cx="${f1(R() * 80)}" cy="${f1(R() * 80)}" r="1" fill="#55606f"/>`;
      s += '</pattern></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-carpet)"/>`;
      // tapete da sala de reunião
      const rw = c.ex.rx * 2.2, rh = c.ex.ry * 2.3;
      s += `<rect x="${f1(c.ex.cx - rw / 2)}" y="${f1(c.ex.cy - rh / 2)}" width="${f1(rw)}" height="${f1(rh)}" rx="18" fill="#3a4250"/><rect x="${f1(c.ex.cx - rw / 2 + 12)}" y="${f1(c.ex.cy - rh / 2 + 12)}" width="${f1(rw - 24)}" height="${f1(rh - 24)}" rx="12" fill="none" stroke="#8a93a3" stroke-width="2" stroke-dasharray="6 6"/>`;
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(rw, rh) * 0.5 });
      // mesas de trabalho com monitor, teclado, caneca, papéis e cadeira
      const desk = (a) => {
        let d = shadow('<rect x="-75" y="-38" width="150" height="76" rx="4"/>', 7, 9, 0.25);
        d += '<rect x="-75" y="-38" width="150" height="76" rx="4" fill="#c9a97a"/><rect x="-75" y="-38" width="150" height="76" rx="4" fill="none" stroke="#a88758" stroke-width="2"/>';
        d += '<rect x="-40" y="-33" width="80" height="10" rx="2" fill="#20242c"/><rect x="-36" y="-31" width="72" height="5" rx="1" fill="#6fb6ff" class="ev-screen"/><rect x="-8" y="-23" width="16" height="8" fill="#3a3f49"/>';
        d += '<rect x="-30" y="-8" width="60" height="16" rx="3" fill="#e9ebef"/><rect x="40" y="-4" width="10" height="14" rx="5" fill="#dfe2e7"/>';
        d += hot('pop', '☕♨️💨', 'bet', `<circle cx="-55" cy="-16" r="8" fill="#fff"/><circle cx="-55" cy="-16" r="5" fill="#6b3e1f"/>`);
        d += `<rect x="-62" y="6" width="26" height="32" fill="#fff" transform="rotate(${f1(R() * 30 - 15)} -49 22)"/>`;
        d += `<g transform="translate(0 58)">${chair('#2c323d', 1.6)}</g>`;
        return rot(0, 0, a, d);
      };
      for (const q of scatter(c, 9, 95, { gap: 10 })) s += hot('screen', '💻✨', 'click', `<g transform="translate(${f1(q.x)} ${f1(q.y)})">${desk(Math.round(R() * 3) * 90 + (R() - 0.5) * 8)}</g>`);
      for (const q of scatter(c, 6, 30)) s += hot('shake', '🌿🍃', 'flip', plant(q.x, q.y, 30));
      for (const q of scatter(c, 2, 26)) s += hot('pop', '🫧💧🫧', 'tie', `<circle cx="${f1(q.x + 5)}" cy="${f1(q.y + 6)}" r="22" fill="#000" opacity=".22"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="22" fill="#e8eef6"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="14" fill="#7cc4f2"/>`);
      for (const q of scatter(c, 14, 10)) s += rot(q.x, q.y, R() * 360, '<rect x="-12" y="-16" width="24" height="32" fill="#f7f7f2"/><path d="M-8 -9h16M-8 -3h16M-8 3h12" stroke="#b9bec8" stroke-width="1.5"/>');
      return s;
    },

    classroom(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-wood" width="160" height="32" patternUnits="userSpaceOnUse"><rect width="160" height="32" fill="#b98652"/><rect y="0" width="96" height="16" fill="#c39060"/><rect x="96" y="0" width="64" height="16" fill="#ad7a48"/><rect x="40" y="16" width="120" height="16" fill="#c08d5c"/><rect y="16" width="40" height="16" fill="#b07d4b"/><path d="M0 16h160M96 0v16M40 16v16" stroke="#8f6337" stroke-width="1.2"/></pattern></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-wood)"/>`;
      // quadro-negro no topo
      const bw = Math.min(W * 0.62, 760);
      s += `<rect x="${f1(W / 2 - bw / 2 - 10)}" y="-20" width="${f1(bw + 20)}" height="110" rx="6" fill="#7a5230"/><rect x="${f1(W / 2 - bw / 2)}" y="-10" width="${f1(bw)}" height="90" fill="#2f4f3a"/>`;
      s += hot('chalk', '✨🤍', 'click', `<rect x="${f1(W / 2 - bw / 2)}" y="-10" width="${f1(bw)}" height="90" fill="#2f4f3a" opacity="0"/><text class="ev-chalk" x="${f1(W / 2 - bw / 2 + 30)}" y="48" font-family="'Comic Sans MS','Chalkboard SE',cursive" font-size="28" fill="#f4f4ec" opacity=".85">${t('2 + 2 = manilha?')}</text>`);
      s += `<text x="${f1(W / 2 + bw / 2 - 210)}" y="40" font-family="'Comic Sans MS','Chalkboard SE',cursive" font-size="22" fill="#f4f4ec" opacity=".7">${t('OH HELL 101')}</text>`;
      c.taken.push({ x: W / 2, y: 40, r: bw * 0.5 });
      // tapete de letras embaixo da mesa
      const cols = ['#e5484d', '#f2a33a', '#f5d547', '#5bbf6b', '#3fa0e0', '#9a6be0'];
      const sz = 46;
      const nx = Math.ceil((c.ex.rx * 2.15) / sz), ny = Math.ceil((c.ex.ry * 2.2) / sz);
      const x0 = c.ex.cx - (nx * sz) / 2, y0 = c.ex.cy - (ny * sz) / 2;
      s += `<rect x="${f1(x0 - 8)}" y="${f1(y0 - 8)}" width="${nx * sz + 16}" height="${ny * sz + 16}" rx="10" fill="#3b4a8f"/>`;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        s += `<rect x="${f1(x0 + i * sz + 2)}" y="${f1(y0 + j * sz + 2)}" width="${sz - 4}" height="${sz - 4}" rx="6" fill="${cols[(i + j * 2) % cols.length]}"/>`;
        if ((i + j) % 3 === 0) s += `<text x="${f1(x0 + i * sz + sz / 2)}" y="${f1(y0 + j * sz + sz / 2 + 8)}" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="22" fill="#fff" opacity=".85">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[(i * 7 + j * 3) % 26]}</text>`;
      }
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(nx, ny) * sz * 0.55 });
      // mesa do professor com globo
      s += rot(W * 0.82, 150, 0, shadow('<rect x="-90" y="-36" width="180" height="72" rx="4"/>') + '<rect x="-90" y="-36" width="180" height="72" rx="4" fill="#7b4f2c"/><rect x="-70" y="-20" width="50" height="36" fill="#f2efe4"/>' + hot('spin', '🌍✨', 'flip', '<circle cx="50" cy="0" r="22" fill="#3d8fd1"/><path d="M38 -8c8 4 14 -4 22 2M36 8c10 -2 14 6 24 0" stroke="#5cb85c" stroke-width="5" fill="none"/>'));
      c.taken.push({ x: W * 0.82, y: 150, r: 100 });
      // carteiras com caderno e cadeira, mochilas, bolinhas de papel
      const desk = () => shadow('<rect x="-44" y="-28" width="88" height="56" rx="4"/>') +
        '<rect x="-44" y="-28" width="88" height="56" rx="4" fill="#d9b98a"/><rect x="-44" y="-28" width="88" height="56" rx="4" fill="none" stroke="#9c7748" stroke-width="2"/>' +
        `<rect x="-26" y="-18" width="38" height="28" fill="#fff" transform="rotate(${f1(R() * 16 - 8)})"/><path d="M-22 -10h30M-22 -3h30M-22 4h22" stroke="#7fa7d9" stroke-width="1.2"/>` +
        `<rect x="20" y="-14" width="4" height="26" rx="2" fill="#f2c94c" transform="rotate(${f1(R() * 40 - 20)} 22 0)"/>` +
        `<g transform="translate(0 44)">${chair('#2f6f9f', 1.25)}</g>`;
      for (const q of scatter(c, 14, 62, { y0: 0.12, gap: 8 })) s += `<g transform="translate(${f1(q.x)} ${f1(q.y)}) rotate(${f1((R() - 0.5) * 10)})">${desk()}</g>`;
      for (const q of scatter(c, 6, 20)) {
        const col = ['#e5484d', '#3fa0e0', '#9a6be0', '#5bbf6b', '#f2a33a'][Math.floor(R() * 5)];
        s += hot('bounce', '📚✏️📒', 'bet', rot(q.x, q.y, R() * 360, `<rect x="-18" y="-22" width="36" height="44" rx="10" fill="${col}"/><rect x="-12" y="4" width="24" height="14" rx="4" fill="#000" opacity=".2"/>`));
      }
      for (const q of scatter(c, 8, 8)) s += hot('bounce', '📄', 'click', `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="14" fill="#000" opacity="0"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="7" fill="#f6f6f0"/><path d="M${f1(q.x - 4)} ${f1(q.y - 2)}l5 3l3 -4" stroke="#c9c9c0" fill="none"/>`);
      return s;
    },

    beach(c) {
      const { W, H, R } = c;
      const sea = Math.max(110, H * 0.2);
      let s = '<defs><pattern id="ev-sand" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#efd7a2"/>';
      for (let i = 0; i < 8; i++) s += `<circle cx="${f1(R() * 30)}" cy="${f1(R() * 30)}" r="${f1(0.6 + R())}" fill="#d9bd82"/>`;
      s += '</pattern><linearGradient id="ev-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d6fa8"/><stop offset=".7" stop-color="#2fa3c9"/><stop offset="1" stop-color="#5fd0d6"/></linearGradient></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-sand)"/>`;
      // areia molhada, mar e espuma
      s += `<rect y="0" width="${W}" height="${f1(sea + 34)}" fill="#d4b97e"/><rect y="0" width="${W}" height="${f1(sea)}" fill="url(#ev-sea)"/>`;
      let foam = `M-40 ${f1(sea)}`;
      for (let x = -40; x <= W + 80; x += 80) foam += ` q20 ${f1(10 + R() * 8)} 40 0 t40 0`;
      s += `<g class="ev-anim ev-wave"><path d="${foam} V${f1(sea - 14)} H-40Z" fill="#e9fbff" opacity=".9"/><path d="${foam}" fill="none" stroke="#fff" stroke-width="3"/></g>`;
      for (let i = 0; i < 6; i++) s += `<path d="M${f1(R() * W)} ${f1(sea * (0.2 + R() * 0.6))}h${f1(40 + R() * 60)}" stroke="#bfefff" stroke-width="3" stroke-linecap="round" opacity=".6" class="ev-anim ev-glint"/>`;
      // o mar inteiro é clicável (espirra e pula um golfinho)
      s += hot('splash', '💦🐬🐟💧', 'tie', `<rect y="0" width="${W}" height="${f1(sea)}" fill="#000" opacity="0"/>`);
      c.taken.push({ x: W / 2, y: sea / 2, r: 0 });
      // canga embaixo da mesa
      const tw = c.ex.rx * 2.1, th = c.ex.ry * 2.3;
      let stripes = '';
      const sc = ['#ff6b6b', '#ffd166', '#06d6a0', '#118ab2'];
      for (let i = 0; i < 8; i++) stripes += `<rect x="${f1(-tw / 2 + (i * tw) / 8)}" y="${f1(-th / 2)}" width="${f1(tw / 8 + 0.5)}" height="${f1(th)}" fill="${sc[i % 4]}"/>`;
      s += rot(c.ex.cx, c.ex.cy, 3, `<rect x="${f1(-tw / 2 + 10)}" y="${f1(-th / 2 + 12)}" width="${f1(tw)}" height="${f1(th)}" fill="#000" opacity=".18"/>${stripes}`);
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(tw, th) * 0.5 });
      // guarda-sóis listrados com toalhas
      const umb = (x, y, r, a, b) => {
        let w = '';
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
          w += `<path d="M${f1(x)} ${f1(y)}L${f1(x + Math.cos(a0) * r)} ${f1(y + Math.sin(a0) * r)}A${r} ${r} 0 0 1 ${f1(x + Math.cos(a1) * r)} ${f1(y + Math.sin(a1) * r)}Z" fill="${i % 2 ? a : b}"/>`;
        }
        return `<circle cx="${f1(x + r * 0.35)}" cy="${f1(y + r * 0.45)}" r="${r}" fill="#000" opacity=".2"/>${w}<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="#fff"/>`;
      };
      for (const q of scatter(c, 5, 75, { y0: 0.25 })) {
        s += rot(q.x + 20, q.y + 40, R() * 40 - 20, `<rect x="-30" y="-55" width="60" height="110" rx="6" fill="${sc[Math.floor(R() * 4)]}" opacity=".9"/>`);
        s += hot('spin', '☀️😎', 'flip', umb(q.x, q.y, 62 + R() * 10, ['#ff6b6b', '#118ab2', '#06d6a0'][Math.floor(R() * 3)], '#fffaf0'));
      }
      // cooler, bola, castelo de areia, conchas, estrelas-do-mar, pegadas
      for (const q of scatter(c, 2, 28, { y0: 0.25 })) s += hot('pop', '🧊🥤🧊', 'bet', rot(q.x, q.y, R() * 40, shadow('<rect x="-26" y="-18" width="52" height="36" rx="6"/>') + '<rect x="-26" y="-18" width="52" height="36" rx="6" fill="#2b7bd6"/><rect x="-26" y="-18" width="52" height="12" rx="6" fill="#fff"/>'));
      for (const q of scatter(c, 1, 22, { y0: 0.3 })) s += hot('bounce', '🏐', 'bet', `<circle cx="${f1(q.x + 6)}" cy="${f1(q.y + 8)}" r="20" fill="#000" opacity=".2"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="20" fill="#fff"/><path d="M${f1(q.x)} ${f1(q.y - 20)}A20 20 0 0 1 ${f1(q.x + 20)} ${f1(q.y)}L${f1(q.x)} ${f1(q.y)}Z" fill="#e5484d"/><path d="M${f1(q.x)} ${f1(q.y + 20)}A20 20 0 0 1 ${f1(q.x - 20)} ${f1(q.y)}L${f1(q.x)} ${f1(q.y)}Z" fill="#3fa0e0"/>`);
      for (const q of scatter(c, 1, 45, { y0: 0.3 })) s += hot('shake', '🦀🐚', 'tie', `<rect x="${f1(q.x - 40)}" y="${f1(q.y - 30)}" width="80" height="60" fill="#d8b878"/><rect x="${f1(q.x - 40)}" y="${f1(q.y - 30)}" width="22" height="22" fill="#c9a764"/><rect x="${f1(q.x + 18)}" y="${f1(q.y - 30)}" width="22" height="22" fill="#c9a764"/><rect x="${f1(q.x - 40)}" y="${f1(q.y + 8)}" width="22" height="22" fill="#c9a764"/><rect x="${f1(q.x + 18)}" y="${f1(q.y + 8)}" width="22" height="22" fill="#c9a764"/><rect x="${f1(q.x - 12)}" y="${f1(q.y - 12)}" width="24" height="24" fill="#e2c78c"/>`);
      for (const q of scatter(c, 10, 8, { y0: 0.25 })) s += R() < 0.5 ? `<path d="M${f1(q.x)} ${f1(q.y - 7)}l2 5 6 1 -4 4 1 6 -5 -3 -5 3 1 -6 -4 -4 6 -1z" fill="#f28c5b"/>` : `<ellipse cx="${f1(q.x)}" cy="${f1(q.y)}" rx="6" ry="4" fill="#fbe9e0" stroke="#e0bfae"/>`;
      let fx = W * 0.1, fy = H * 0.95;
      for (let i = 0; i < 12; i++) {
        fx += W * 0.05;
        fy -= H * 0.035;
        s += `<ellipse cx="${f1(fx + (i % 2 ? 8 : -8))}" cy="${f1(fy)}" rx="5" ry="8" fill="#d4b97e" transform="rotate(35 ${f1(fx)} ${f1(fy)})"/>`;
      }
      return s;
    },

    bar(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-tile" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#e9dcc4"/><path d="M30 4L56 30L30 56L4 30Z" fill="#b5462f"/><circle cx="30" cy="30" r="9" fill="#e9dcc4"/><circle cx="30" cy="30" r="4" fill="#2f6f6a"/><path d="M0 0h12L0 12ZM60 0h-12L60 12ZM0 60h12L0 48ZM60 60h-12L60 48Z" fill="#2f6f6a"/><rect width="60" height="60" fill="none" stroke="#c9b99c" stroke-width="1"/></pattern></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-tile)"/>`;
      // balcão no topo com banquetas e garrafas
      s += `<rect x="-20" y="-10" width="${W + 40}" height="80" fill="#000" opacity=".25" transform="translate(0 8)"/><rect x="-20" y="-10" width="${W + 40}" height="80" fill="#5b3a22"/><rect x="-20" y="56" width="${W + 40}" height="14" fill="#7a5132"/>`;
      for (let x = 30; x < W; x += 34 + R() * 30) {
        const col = ['#2f7d3a', '#7a4a1e', '#c9a227', '#3a6fb5'][Math.floor(R() * 4)];
        s += `<circle cx="${f1(x)}" cy="${f1(20 + R() * 22)}" r="7" fill="${col}"/><circle cx="${f1(x)}" cy="${f1(20 + R() * 22)}" r="2.5" fill="#e8d36a"/>`;
      }
      for (let x = 60; x < W; x += 90) s += `<circle cx="${f1(x + 4)}" cy="98" r="18" fill="#000" opacity=".25"/>` + hot('spin', '💫', 'click', `<circle cx="${f1(x)}" cy="94" r="18" fill="#c0392b"/><circle cx="${f1(x)}" cy="94" r="10" fill="#e05a47"/><rect x="${f1(x - 2)}" y="78" width="4" height="10" fill="#8e2a1f"/>`);
      c.taken.push({ x: W / 2, y: 50, r: 0 });
      for (let x = 0; x < W; x += 1) break;
      // mesas de plástico amarelas com cadeiras, cerveja, copos e petisco
      const ptable = () => {
        let d = '';
        for (const [x, y, a] of [[0, -50, 0], [0, 50, 180], [-50, 0, -90], [50, 0, 90]]) d += rot(x, y, a, chair('#f2c230', 1.5));
        d += shadow('<rect x="-38" y="-38" width="76" height="76" rx="8"/>') + '<rect x="-38" y="-38" width="76" height="76" rx="8" fill="#f7cf3c"/><rect x="-32" y="-32" width="64" height="64" rx="6" fill="none" stroke="#e0b52a" stroke-width="2"/>';
        d += '<circle cx="-14" cy="-12" r="8" fill="#5a3315"/><circle cx="-14" cy="-12" r="3" fill="#d6c27a"/><circle cx="12" cy="-16" r="7" fill="#f6e7b8" opacity=".9"/><circle cx="16" cy="12" r="7" fill="#f6e7b8" opacity=".9"/>';
        d += '<circle cx="-6" cy="14" r="13" fill="#fff"/><g fill="#e7a63c"><rect x="-14" y="8" width="12" height="4" rx="2"/><rect x="-6" y="14" width="12" height="4" rx="2" transform="rotate(30 0 16)"/><rect x="-12" y="18" width="10" height="4" rx="2"/></g>';
        return d;
      };
      for (const q of scatter(c, 6, 85, { y0: 0.16, gap: 12 })) s += hot('pop', '🍻🥂🍺', 'bet', rot(q.x, q.y, (R() - 0.5) * 30, ptable()));
      for (const q of scatter(c, 10, 8)) s += rot(q.x, q.y, R() * 360, '<rect x="-7" y="-7" width="14" height="14" fill="#fff" opacity=".9"/>');
      // varal de lâmpadas piscando
      let lights = '';
      const ly = H * 0.16;
      for (let x = 0, i = 0; x < W; x += 46, i++) lights += `<circle cx="${f1(x)}" cy="${f1(ly + Math.sin(x / 80) * 14)}" r="6" fill="${['#ffd166', '#ff6b6b', '#06d6a0', '#7cc4f2'][i % 4]}" class="ev-anim ev-blink" style="animation-delay:${(i % 5) * 0.37}s"/>`;
      s += hot('flash', '✨💡', 'click', `<path d="M0 ${f1(ly)} ${Array.from({ length: Math.ceil(W / 46) + 1 }, (_, i) => `L${i * 46} ${f1(ly + Math.sin((i * 46) / 80) * 14)}`).join(' ')}" fill="none" stroke="#2a2a2a" stroke-width="2"/>${lights}<rect y="${f1(ly - 24)}" width="${W}" height="48" fill="#000" opacity="0"/>`);
      return s;
    },

    bbq(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-grass2" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#5f9e43"/>';
      for (let i = 0; i < 8; i++) s += `<path d="M${f1(R() * 40)} ${f1(R() * 40)}l2 -6" stroke="#4f8c37" stroke-width="2" stroke-linecap="round"/>`;
      s += '</pattern><pattern id="ev-stone" width="70" height="70" patternUnits="userSpaceOnUse"><rect width="70" height="70" fill="#a9a196"/><rect x="2" y="2" width="40" height="30" rx="4" fill="#bdb5a9"/><rect x="45" y="2" width="23" height="30" rx="4" fill="#b3ab9f"/><rect x="2" y="35" width="22" height="33" rx="4" fill="#b7afa3"/><rect x="27" y="35" width="41" height="33" rx="4" fill="#c2baae"/></pattern>';
      s += '<linearGradient id="ev-pool" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fd1e8"/><stop offset="1" stop-color="#1b8fc4"/></linearGradient></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-grass2)"/>`;
      // piso de pedra em volta da mesa
      const pw = c.ex.rx * 2.4, ph = c.ex.ry * 2.5;
      s += `<rect x="${f1(c.ex.cx - pw / 2)}" y="${f1(c.ex.cy - ph / 2)}" width="${f1(pw)}" height="${f1(ph)}" rx="30" fill="url(#ev-stone)"/>`;
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(pw, ph) * 0.5 });
      // piscina num canto, com escada, boia e reflexos
      const pX = W * 0.04, pY = H * 0.55, pW = Math.min(W * 0.22, 300), pH = Math.min(H * 0.38, 260);
      s += `<rect x="${f1(pX - 14)}" y="${f1(pY - 14)}" width="${f1(pW + 28)}" height="${f1(pH + 28)}" rx="22" fill="#e9e3d7"/><rect x="${f1(pX)}" y="${f1(pY)}" width="${f1(pW)}" height="${f1(pH)}" rx="14" fill="url(#ev-pool)"/>`;
      s += `<g class="ev-anim ev-caustic">${Array.from({ length: 6 }, () => `<path d="M${f1(pX + R() * pW * 0.7)} ${f1(pY + R() * pH)}q20 -10 40 0t40 0" stroke="#bff6ff" stroke-width="2.5" fill="none" opacity=".7"/>`).join('')}</g>`;
      s += hot('splash', '💦🤿💧', 'tie', `<rect x="${f1(pX)}" y="${f1(pY)}" width="${f1(pW)}" height="${f1(pH)}" rx="14" fill="#000" opacity="0"/>`);
      s += hot('spin', '🛟', 'flip', `<circle cx="${f1(pX + pW * 0.6)}" cy="${f1(pY + pH * 0.4)}" r="26" fill="#ff7aa8"/><circle cx="${f1(pX + pW * 0.6)}" cy="${f1(pY + pH * 0.4)}" r="12" fill="url(#ev-pool)"/>`);
      s += `<path d="M${f1(pX + pW - 30)} ${f1(pY - 10)}v40M${f1(pX + pW - 12)} ${f1(pY - 10)}v40M${f1(pX + pW - 30)} ${f1(pY + 6)}h18M${f1(pX + pW - 30)} ${f1(pY + 20)}h18" stroke="#d7dde2" stroke-width="4" stroke-linecap="round"/>`;
      c.taken.push({ x: pX + pW / 2, y: pY + pH / 2, r: Math.max(pW, pH) * 0.6 });
      // churrasqueira de tijolo com brasa e fumaça
      const gx = W * 0.86, gy = H * 0.16;
      s += `<rect x="${f1(gx - 85)}" y="${f1(gy - 52)}" width="170" height="104" rx="6" fill="#000" opacity=".25" transform="translate(8 10)"/><rect x="${f1(gx - 85)}" y="${f1(gy - 52)}" width="170" height="104" rx="6" fill="#a54a2a"/>`;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) s += `<rect x="${f1(gx - 85 + i * 28 + (j % 2) * 14)}" y="${f1(gy - 52 + j * 26)}" width="26" height="24" fill="#b85a36" opacity=".6"/>`;
      s += `<rect x="${f1(gx - 62)}" y="${f1(gy - 32)}" width="124" height="64" fill="#2a2420"/>`;
      s += `<g class="ev-anim ev-embers">${Array.from({ length: 10 }, () => `<circle cx="${f1(gx - 55 + R() * 110)}" cy="${f1(gy - 25 + R() * 50)}" r="${f1(5 + R() * 5)}" fill="${R() < 0.5 ? '#ff7a1a' : '#ffb347'}"/>`).join('')}</g>`;
      s += `<path d="M${f1(gx - 62)} ${f1(gy - 16)}h124M${f1(gx - 62)} ${f1(gy)}h124M${f1(gx - 62)} ${f1(gy + 16)}h124" stroke="#6b6b6b" stroke-width="3"/>`;
      s += `<rect x="${f1(gx - 40)}" y="${f1(gy - 26)}" width="30" height="14" rx="6" fill="#8b2e1b"/><rect x="${f1(gx + 6)}" y="${f1(gy + 4)}" width="34" height="14" rx="6" fill="#9b3a22"/><rect x="${f1(gx - 10)}" y="${f1(gy - 8)}" width="26" height="12" rx="6" fill="#7d2a18"/>`;
      s += hot('pop', '🔥💨🍖🔥', 'tie', `<rect x="${f1(gx - 85)}" y="${f1(gy - 52)}" width="170" height="104" fill="#000" opacity="0"/>`);
      s += `<g class="ev-anim ev-smoke"><circle cx="${f1(gx)}" cy="${f1(gy)}" r="26" fill="#e8e8e8" opacity=".35"/><circle cx="${f1(gx + 20)}" cy="${f1(gy - 24)}" r="20" fill="#e8e8e8" opacity=".25"/></g>`;
      c.taken.push({ x: gx, y: gy, r: 110 });
      // cadeiras de praia, cooler, plantas
      for (const q of scatter(c, 5, 40)) s += rot(q.x, q.y, R() * 360, shadow('<rect x="-26" y="-40" width="52" height="80" rx="6"/>') + `<rect x="-26" y="-40" width="52" height="80" rx="6" fill="#dfe6ea"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="-22" y="${-36 + i * 15}" width="44" height="10" rx="3" fill="${i % 2 ? '#4fb3e8' : '#fff'}"/>`).join('')}`);
      for (const q of scatter(c, 2, 26)) s += hot('pop', '🧊🍺🧊', 'bet', rot(q.x, q.y, R() * 40, shadow('<rect x="-28" y="-18" width="56" height="36" rx="6"/>') + '<rect x="-28" y="-18" width="56" height="36" rx="6" fill="#e5484d"/><rect x="-28" y="-18" width="56" height="12" rx="6" fill="#fff"/>'));
      for (const q of scatter(c, 9, 40)) s += tree(q.x, q.y, 30 + R() * 16, R, '#2f7a34', '#5aa55c');
      return s;
    },

    camp(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-forest" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#2a3b24"/>';
      for (let i = 0; i < 10; i++) s += `<ellipse cx="${f1(R() * 50)}" cy="${f1(R() * 50)}" rx="3" ry="1.6" fill="${['#4a3a20', '#5b4a24', '#33502b'][i % 3]}" transform="rotate(${f1(R() * 180)} 25 25)"/>`;
      s += '</pattern><radialGradient id="ev-campglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffb25a" stop-opacity=".45"/><stop offset="1" stop-color="#ffb25a" stop-opacity="0"/></radialGradient>';
      s += '<radialGradient id="ev-night" cx="50%" cy="50%" r="70%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05080a" stop-opacity=".7"/></radialGradient></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-forest)"/>`;
      // clareira de terra em volta da mesa
      s += `<ellipse cx="${f1(c.ex.cx)}" cy="${f1(c.ex.cy)}" rx="${f1(c.ex.rx * 1.3)}" ry="${f1(c.ex.ry * 1.3)}" fill="#5a4630"/><ellipse cx="${f1(c.ex.cx)}" cy="${f1(c.ex.cy)}" rx="${f1(c.ex.rx * 1.15)}" ry="${f1(c.ex.ry * 1.15)}" fill="#6b5338"/>`;
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(c.ex.rx * 1.2, c.ex.ry * 1.2) });
      // fogueira ao lado da mesa
      const fx = c.ex.cx + c.ex.rx * 1.3 > W - 80 ? c.ex.cx - c.ex.rx * 1.05 : c.ex.cx + c.ex.rx * 1.3;
      const fy = Math.min(H - 80, c.ex.cy + c.ex.ry * 1.25);
      s += `<circle cx="${f1(fx)}" cy="${f1(fy)}" r="200" fill="url(#ev-campglow)" class="ev-anim ev-flicker"/>`;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        s += `<ellipse cx="${f1(fx + Math.cos(a) * 34)}" cy="${f1(fy + Math.sin(a) * 34)}" rx="11" ry="9" fill="#8a8a85"/>`;
      }
      s += `<rect x="${f1(fx - 28)}" y="${f1(fy - 6)}" width="56" height="12" rx="6" fill="#5a3a1c" transform="rotate(30 ${f1(fx)} ${f1(fy)})"/><rect x="${f1(fx - 28)}" y="${f1(fy - 6)}" width="56" height="12" rx="6" fill="#6b4622" transform="rotate(-35 ${f1(fx)} ${f1(fy)})"/>`;
      s += hot('pop', '✨🔥✨🔥', 'tie', `<circle cx="${f1(fx)}" cy="${f1(fy)}" r="46" fill="#000" opacity="0"/>`);
      s += `<g class="ev-anim ev-flame" style="transform-origin:${f1(fx)}px ${f1(fy)}px"><circle cx="${f1(fx)}" cy="${f1(fy)}" r="20" fill="#ff6a1a"/><circle cx="${f1(fx)}" cy="${f1(fy)}" r="13" fill="#ffb347"/><circle cx="${f1(fx)}" cy="${f1(fy)}" r="6" fill="#fff2b0"/></g>`;
      c.taken.push({ x: fx, y: fy, r: 70 });
      // troncos para sentar
      for (const q of scatter(c, 3, 50, { gap: 20 })) s += hot('bounce', '🌰🐿️', 'click', rot(q.x, q.y, R() * 180, shadow('<rect x="-50" y="-13" width="100" height="26" rx="13"/>') + '<rect x="-50" y="-13" width="100" height="26" rx="13" fill="#7a4e26"/><ellipse cx="-47" cy="0" rx="6" ry="12" fill="#c49a62"/><ellipse cx="-47" cy="0" rx="3" ry="6" fill="#a37a48"/>'));
      // barracas vistas de cima
      const tent = (col, dark) => shadow('<path d="M-60 -45L60 -45L60 45L-60 45Z"/>', 10, 12, 0.3) + `<path d="M-60 -45L0 -45L0 45L-60 45Z" fill="${col}"/><path d="M0 -45L60 -45L60 45L0 45Z" fill="${dark}"/><path d="M0 -45V45" stroke="#222" stroke-width="3"/><path d="M-60 45L-30 70M60 45L30 70" stroke="#ddd" stroke-width="1.5"/>`;
      for (const q of scatter(c, 3, 80, { gap: 20 })) s += hot('shake', '💤💤', 'click', rot(q.x, q.y, R() * 50 - 25, tent(['#e07a2f', '#3f7fbf', '#d64545'][Math.floor(R() * 3)], ['#b55e20', '#2e6199', '#a93434'][Math.floor(R() * 3)])));
      // pinheiros
      for (const q of scatter(c, 26, 55, { gap: -10 })) s += hot('shake', '🦉🍂', 'flip', pine(q.x, q.y, 45 + R() * 30, R));
      // vaga-lumes
      for (let i = 0; i < 14; i++) s += `<circle cx="${f1(R() * W)}" cy="${f1(R() * H)}" r="2.5" fill="#f4ff8a" class="ev-anim ev-firefly" style="animation-delay:${f1(R() * 3)}s"/>`;
      s += `<rect width="${W}" height="${H}" fill="url(#ev-night)" pointer-events="none"/>`; // a noite não bloqueia os cliques
      return s;
    },

    casino(c) {
      const { W, H, R } = c;
      let s = '<defs><pattern id="ev-rug" width="64" height="64" patternUnits="userSpaceOnUse"><rect width="64" height="64" fill="#7a1424"/><path d="M32 6L58 32L32 58L6 32Z" fill="none" stroke="#c9a54a" stroke-width="2" opacity=".55"/><circle cx="32" cy="32" r="6" fill="#c9a54a" opacity=".5"/><circle cx="0" cy="0" r="5" fill="#5e0f1c"/><circle cx="64" cy="0" r="5" fill="#5e0f1c"/><circle cx="0" cy="64" r="5" fill="#5e0f1c"/><circle cx="64" cy="64" r="5" fill="#5e0f1c"/></pattern></defs>';
      s += `<rect width="${W}" height="${H}" fill="url(#ev-rug)"/>`;
      // cordões de veludo em volta da nossa mesa
      const rx = c.ex.rx * 1.45, ry = c.ex.ry * 1.5;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        s += `<circle cx="${f1(c.ex.cx + Math.cos(a) * rx)}" cy="${f1(c.ex.cy + Math.sin(a) * ry)}" r="7" fill="#d4af37"/>`;
      }
      s += `<ellipse cx="${f1(c.ex.cx)}" cy="${f1(c.ex.cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="#9e1b32" stroke-width="5" stroke-dasharray="40 14"/>`;
      c.taken.push({ x: c.ex.cx, y: c.ex.cy, r: Math.max(rx, ry) + 10 });
      // máquinas caça-níquel no topo, com luzes piscando
      for (let x = 20, i = 0; x < W - 60; x += 78, i++) {
        let slot = '';
        slot += `<rect x="${f1(x + 5)}" y="6" width="64" height="70" rx="8" fill="#000" opacity=".3"/><rect x="${f1(x)}" y="0" width="64" height="70" rx="8" fill="#2a2d3a"/><rect x="${f1(x + 8)}" y="10" width="48" height="26" rx="3" fill="#0d0f16"/>`;
        slot += `<text class="ev-reel" x="${f1(x + 32)}" y="30" text-anchor="middle" font-size="16" fill="#ffd166">${['🍒', '7', '🔔', '⭐'][i % 4]}</text>`;
        slot += `<circle cx="${f1(x + 14)}" cy="52" r="5" fill="#ff4d6d" class="ev-anim ev-blink" style="animation-delay:${(i % 4) * 0.25}s"/><circle cx="${f1(x + 32)}" cy="52" r="5" fill="#ffd166" class="ev-anim ev-blink" style="animation-delay:${(i % 3) * 0.3 + 0.2}s"/><circle cx="${f1(x + 50)}" cy="52" r="5" fill="#06d6a0" class="ev-anim ev-blink" style="animation-delay:${(i % 5) * 0.2}s"/>`;
        s += hot('slot', '🪙💰🪙', 'trickWin', slot);
      }
      c.taken.push({ x: W / 2, y: 35, r: 0 });
      // roleta girando
      const rq = scatter(c, 1, 110, { y0: 0.2 })[0];
      if (rq) {
        let wedges = '';
        for (let i = 0; i < 18; i++) {
          const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2, r = 70;
          wedges += `<path d="M0 0L${f1(Math.cos(a0) * r)} ${f1(Math.sin(a0) * r)}A${r} ${r} 0 0 1 ${f1(Math.cos(a1) * r)} ${f1(Math.sin(a1) * r)}Z" fill="${i === 0 ? '#1f8a4c' : i % 2 ? '#c0392b' : '#151515'}"/>`;
        }
        s += `<g transform="translate(${f1(rq.x)} ${f1(rq.y)})"><rect x="-110" y="-95" width="220" height="190" rx="20" fill="#000" opacity=".3" transform="translate(8 10)"/><rect x="-110" y="-95" width="220" height="190" rx="20" fill="#5a3416"/><rect x="-100" y="-85" width="200" height="170" rx="16" fill="#1a6b3a"/><circle r="80" fill="#3b2410"/>${hot('spin', '🎲🍀', 'flip', `<g class="ev-anim ev-spin">${wedges}<circle r="34" fill="#7a4a1e"/><circle r="10" fill="#d4af37"/></g>`)}</g>`;
      }
      // outras mesas de jogo com cadeiras e fichas
      const table = () => {
        let d = '';
        for (let i = 0; i < 6; i++) {
          const a = Math.PI * (0.15 + (i / 5) * 0.7);
          d += rot(Math.cos(a) * 80, Math.sin(a) * 52, (a * 180) / Math.PI - 90, chair('#3a1018', 1.4));
        }
        d += '<ellipse cx="8" cy="10" rx="90" ry="54" fill="#000" opacity=".3"/><ellipse rx="90" ry="54" fill="#6b3a1a"/><ellipse rx="80" ry="45" fill="#1d7a45"/><path d="M-50 -10a50 30 0 0 0 100 0" fill="none" stroke="#e8d38a" stroke-width="2" opacity=".6"/>';
        for (let i = 0; i < 5; i++) d += `<circle cx="${f1(-40 + i * 20)}" cy="20" r="7" fill="${['#e5484d', '#3fa0e0', '#111', '#5bbf6b', '#f2a33a'][i]}" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 2"/>`;
        return d;
      };
      for (const q of scatter(c, 4, 105, { y0: 0.18, gap: 20 })) s += hot('pop', '🃏♠️♥️♦️♣️', 'play', rot(q.x, q.y, R() < 0.5 ? 0 : 180, table()));
      for (const q of scatter(c, 12, 10)) {
        let chips = '';
        for (let k = 0; k < 3; k++) chips += `<circle cx="${f1(q.x + k * 3)}" cy="${f1(q.y - k * 3)}" r="8" fill="${['#e5484d', '#3fa0e0', '#111', '#5bbf6b'][Math.floor(R() * 4)]}" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 2"/>`;
        s += hot('bounce', '🪙', 'bet', chips);
      }
      return s;
    },
  };

  // ---------- objetos interativos ----------
  // Clicar/tocar: a reação do objeto (data-anim), partículas (data-fx) saindo de onde tocou e um som
  // curto (data-snd). Passar o mouse não faz nada (o cenário é fundo). Tudo só na sua tela.
  const ANIM = { shake: 'ev-do-shake', spin: 'ev-do-spin', bounce: 'ev-do-bounce', pop: 'ev-do-pop', splash: 'ev-do-pop', flash: 'ev-do-flash', screen: 'ev-do-pop', chalk: 'ev-do-pop', slot: 'ev-do-pop' };
  const CHALK = ['2 + 2 = manilha?', 'Quem apostou 3 com 1 carta?', 'Lição de casa: não fechar a soma', 'Paus > copas > espadas > ouros', 'NÃO CONTE CARTAS (conte)', 'Cola proibida!'];
  const SCREENS = ['#6fb6ff', '#1e2a8a', '#22c55e', '#f5f5f5', '#111827'];

  function restart(el, cls) {
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
  }
  function particles(x, y, fx) {
    const chars = Array.from(fx || '').filter((ch) => ch.trim() && ch !== '️');
    if (!chars.length || !layer) return;
    const n = Math.min(9, 4 + chars.length * 2);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'ev-p';
      p.textContent = chars[i % chars.length];
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const d = 50 + Math.random() * 90;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      p.style.setProperty('--r', `${(Math.random() - 0.5) * 80}deg`);
      p.style.animationDelay = `${i * 25}ms`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1400);
    }
  }
  function sound(name) {
    try {
      if (name && root.Sfx) root.Sfx.play(name, { volume: 0.6, pitch: 0.9 + Math.random() * 0.2 });
    } catch (e) { /* sem som */ }
  }
  function act(el, x, y) {
    const anim = el.dataset.anim;
    restart(el, ANIM[anim] || 'ev-do-pop');
    particles(x, y, el.dataset.fx);
    sound(el.dataset.snd);
    if (anim === 'chalk') {
      const txt = el.querySelector('.ev-chalk');
      if (txt) {
        const chalk = CHALK.map((c) => t(c));
        const i = (chalk.indexOf(txt.textContent) + 1) % chalk.length;
        txt.textContent = chalk[i];
      }
    } else if (anim === 'screen') {
      el.querySelectorAll('.ev-screen').forEach((r) => {
        const i = (SCREENS.indexOf(r.getAttribute('fill')) + 1) % SCREENS.length;
        r.setAttribute('fill', SCREENS[i]);
      });
    } else if (anim === 'slot') {
      const reel = el.querySelector('.ev-reel');
      if (reel) {
        const before = reel.textContent;
        reel.textContent = '777';
        setTimeout(() => (reel.textContent = before), 1600);
      }
    }
  }
  function onClick(e) {
    const el = e.target.closest && e.target.closest('.ev-hot');
    if (!el) return;
    const r = layer.getBoundingClientRect();
    act(el, e.clientX - r.left, e.clientY - r.top);
  }

  // ---------- montagem ----------
  let layer = null;
  let currentId = null;
  let lastGeom = null; // tamanho da janela e posição da mesa no último desenho
  let resizeTimer = 0;

  function ensure() {
    if (layer) return layer;
    const screen = document.getElementById('screen-game');
    if (!screen) return null;
    layer = document.createElement('div');
    layer.className = 'env-layer';
    layer.setAttribute('aria-hidden', 'true');
    screen.insertBefore(layer, screen.firstChild);
    layer.addEventListener('click', onClick);
    // reação terminou: tira a classe para o objeto poder reagir de novo
    layer.addEventListener('animationend', (e) => {
      const el = e.target.closest && e.target.closest('.ev-hot');
      if (!el || e.target !== el) return;
      for (const c of [...el.classList]) if (c.startsWith('ev-do-')) el.classList.remove(c);
    });
    root.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => draw(false), 250); // draw compara: só redesenha se mudou de verdade
    });
    return layer;
  }

  function draw(force) {
    if (!layer || !currentId || !SCENES[currentId]) return;
    const W = root.innerWidth;
    const H = root.innerHeight;
    const tbl = document.getElementById('table');
    const r = tbl ? tbl.getBoundingClientRect() : { left: W * 0.3, top: H * 0.3, width: W * 0.4, height: H * 0.4 };
    if (!r.width) return; // tela ainda escondida
    // O cenário fica fixo: só redesenha se a janela mudou de tamanho ou se a mesa mudou de lugar /
    // tamanho de verdade. Ajustes pequenos de layout (o primeiro clique, um painel abrindo) não
    // podem trocar o arranjo, que é sorteado em volta da mesa.
    const g = { W, H, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width };
    if (!force && lastGeom) {
      const same =
        lastGeom.W === W && lastGeom.H === H &&
        Math.abs(lastGeom.cx - g.cx) < 48 && Math.abs(lastGeom.cy - g.cy) < 48 &&
        Math.abs(lastGeom.w - g.w) < lastGeom.w * 0.12;
      if (same) return;
    }
    lastGeom = g;
    const seed = [...currentId].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) + Math.round(W / 50) * 13 + Math.round(H / 50);
    const R = rng(seed);
    // área da mesa + crachás dos jogadores em volta (nada de cenário grande ali)
    const ex = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, rx: r.width / 2 + 20, ry: r.height / 2 + 30 };
    const c = { W, H, R, ex, taken: [] };
    let svg = '';
    try {
      svg = SCENES[currentId](c);
    } catch (e) {
      svg = '';
    }
    layer.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`;
  }

  function set(id) {
    const want = id && id !== 'dark' && SCENES[id] ? id : null;
    const screen = document.getElementById('screen-game');
    if (!ensure() || !screen) return;
    screen.classList.toggle('env-on', !!want);
    for (const e of LIST) screen.classList.toggle(`env-${e.id}`, e.id === want);
    if (want === currentId && layer.firstChild) {
      draw(false); // a mesa pode ter mudado de tamanho (entrou jogador, girou o celular)
      return;
    }
    currentId = want;
    lastGeom = null;
    if (!want) {
      layer.innerHTML = '';
      return;
    }
    // espera o layout da mesa assentar (dois quadros) antes do primeiro desenho
    requestAnimationFrame(() => requestAnimationFrame(() => draw(true)));
  }

  // idioma mudou: redesenha (o sorteio é fixo, então só o texto do quadro-negro muda)
  if (root.I18N) root.I18N.onChange(() => draw(true));

  root.Env = {
    list: LIST,
    set,
    get current() {
      return currentId;
    },
  };
})(window);
