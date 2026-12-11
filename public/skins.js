/* Catálogo de skins de cartas do Oh Hell.
   Compartilhado entre o navegador (window.SKINS) e o servidor (require).
   Skins com `art: true` têm desenho próprio em public/skins/<id>.js (window.SKIN_ART);
   o `back` genérico abaixo é só o plano B caso o arquivo de arte não carregue.
   Para bloquear/liberar uma skin basta trocar `locked`.

   Poderes: cada baralho tem um poder PESSOAL (vantagem só para quem usa) e um GLOBAL
   (mesma regra para todos, sempre na rodada seguinte). Só UM dos dois pode ser usado
   na partida inteira. A lógica fica em server/game.js (canUsePower / usePower). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SKINS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CLASSIC_FACE = {
    paper: '#fffdf8',
    border: '#c9ced8',
    innerOpacity: 0.16,
    watermark: 0.07,
    suits: { paus: '#1d8a52', copas: '#d42b3b', espadas: '#272b3d', ouros: '#2563c9' },
  };

  const NEXT = 'A qualquer momento da rodada; o efeito entra na rodada seguinte, para todos.';

  const list = [
    {
      id: 'classic',
      name: 'Clássico',
      locked: false,
      face: CLASSIC_FACE,
      powers: {
        personal: { id: 'maoDeFerro', name: 'Mão de Ferro', icon: '🛡️', desc: 'Você ignora a regra do último apostador: pode fechar a soma das apostas.', when: 'Na sua vez de apostar, sendo o último a apostar.' },
        global: { id: 'mesaLimpa', name: 'Mesa Limpa', icon: '🧹', desc: 'Na próxima rodada a regra do último apostador não vale para ninguém.', when: NEXT },
      },
      back: { paper: '#fffdf8', border: '#c9ced8', bg: '#1b3f7a', pattern: 'lattice', patternColor: '#ffffff', patternOpacity: 0.17, frame: '#7fa3e0', badge: '#13305f', badgeStroke: '#e6b53c', mono: '#e6b53c' },
    },
    {
      id: 'neon',
      name: 'Neon',
      locked: false,
      face: {
        paper: '#141828',
        border: '#3b4470',
        innerOpacity: 0.4,
        watermark: 0.1,
        glow: true,
        suits: { paus: '#3dff8f', copas: '#ff3d81', espadas: '#5ee7ff', ouros: '#ffb020' },
      },
      powers: {
        personal: { id: 'recarga', name: 'Recarga', icon: '🔋', desc: 'Descarta a mão inteira e recebe o mesmo número de cartas novas do monte.', when: 'Antes de você apostar, em rodada com 2 ou mais cartas.' },
        global: { id: 'glitch', name: 'Glitch', icon: '👾', desc: 'Na próxima rodada os lugares da mesa são sorteados de novo.', when: NEXT },
      },
      back: { paper: '#141828', border: '#3b4470', bg: '#0a0c1a', pattern: 'hex', patternColor: '#8b5cf6', patternOpacity: 0.65, frame: '#5ee7ff', badge: '#0a0c1a', badgeStroke: '#ff3d81', mono: '#5ee7ff', glow: true },
    },
    // ---- baralhos com arte própria (public/skins/<id>.js); os 8 abaixo têm efeitos em public/decks/<id>.js ----
    {
      id: 'deco',
      name: 'Art Déco',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'altaAposta', name: 'Alta Aposta', icon: '💎', desc: 'Nesta rodada, se cravar a sua aposta você ganha 1 vida; se errar, perde o dobro.', when: 'Na fase de apostas, antes de você apostar.' },
        global: { id: 'baileMascaras', name: 'Baile de Máscaras', icon: '🎭', desc: 'Na próxima rodada as apostas ficam secretas até todos apostarem, e a regra do último apostador não vale.', when: NEXT },
      },
      back: { paper: '#f6efe0', border: '#b8954a', bg: '#0e0e10', pattern: 'lattice', patternColor: '#d4af37', patternOpacity: 0.35, frame: '#d4af37', badge: '#0e0e10', badgeStroke: '#d4af37', mono: '#d4af37' },
    },
    {
      id: 'ukiyo',
      name: 'Ukiyo-e',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'grandeOnda', name: 'Grande Onda', icon: '🌊', desc: 'A próxima carta que você jogar nesta vaza vence os empates: em vez de se anular com uma carta igual, ela leva.', when: 'Na sua vez de jogar.' },
        global: { id: 'luaCheia', name: 'Lua Cheia', icon: '🌕', desc: 'Na próxima rodada, quem cravar a aposta ganha 1 vida (sem passar do máximo da partida).', when: NEXT },
      },
      back: { paper: '#f3ead6', border: '#9a8a6a', bg: '#1f3b5a', pattern: 'rings', patternColor: '#f3ead6', patternOpacity: 0.3, frame: '#c8402e', badge: '#152a42', badgeStroke: '#c8402e', mono: '#f3ead6' },
    },
    {
      id: 'tarot',
      name: 'Tarô',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'rodaFortuna', name: 'Roda da Fortuna', icon: '🎡', desc: 'Troca a carta mais fraca da sua mão por uma carta do monte.', when: 'Na fase de apostas, antes de você apostar.' },
        global: { id: 'oLouco', name: 'O Louco', icon: '🃏', desc: 'Na próxima rodada a ordem das cartas comuns se inverte: o 4 é a mais forte e o 3 a mais fraca. A manilha continua vencendo tudo.', when: NEXT },
      },
      back: { paper: '#f1e6c8', border: '#8c6b2e', bg: '#3b1d4a', pattern: 'stars', patternColor: '#e8c76a', patternOpacity: 0.5, frame: '#e8c76a', badge: '#2a1236', badgeStroke: '#e8c76a', mono: '#e8c76a' },
    },
    {
      id: 'steam',
      name: 'Steampunk',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'relogio', name: 'Relógio Adiantado', icon: '⏱️', desc: 'Você passa a vez e joga por último nesta vaza, depois de todo mundo.', when: 'Na sua vez de jogar, com alguém ainda por jogar na vaza.' },
        global: { id: 'engrenagem', name: 'Engrenagem Extra', icon: '⚙️', desc: 'A próxima rodada é dada com uma carta a mais do que a sequência mandaria (respeitando o limite do baralho).', when: NEXT },
      },
      back: { paper: '#efe2c4', border: '#8a5a2b', bg: '#2a1c12', pattern: 'grain', patternColor: '#c08a3e', patternOpacity: 0.4, frame: '#c08a3e', badge: '#1e140c', badgeStroke: '#d9a35a', mono: '#d9a35a' },
    },
    {
      id: 'norse',
      name: 'Nórdico',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'berserker', name: 'Fúria Berserker', icon: '🪓', desc: 'Nesta rodada, fazer vazas a mais não custa vida: você só perde se fizer menos do que apostou.', when: 'A qualquer momento da rodada, enquanto o resultado não estiver decidido.' },
        global: { id: 'ragnarok', name: 'Ragnarök', icon: '🔥', desc: 'Na próxima rodada todo erro custa o dobro de vidas.', when: NEXT },
      },
      back: { paper: '#e9e4d8', border: '#5c6a72', bg: '#16222b', pattern: 'hex', patternColor: '#7fd1c7', patternOpacity: 0.3, frame: '#9fb8c4', badge: '#0f1a21', badgeStroke: '#7fd1c7', mono: '#d8e6ea' },
    },
    {
      id: 'egito',
      name: 'Egito',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'olhoHorus', name: 'Olho de Hórus', icon: '🧿', desc: 'Você vê a mão do próximo jogador até o fim da rodada.', when: 'A qualquer momento da rodada, enquanto houver cartas na mão dele.' },
        global: { id: 'eclipse', name: 'Eclipse', icon: '🌑', desc: 'Na próxima rodada a vira e a manilha ficam escondidas até a primeira vaza ser decidida.', when: NEXT },
      },
      back: { paper: '#f2e3b8', border: '#a8822f', bg: '#14306b', pattern: 'squares', patternColor: '#e3b94a', patternOpacity: 0.35, frame: '#e3b94a', badge: '#0d2250', badgeStroke: '#e3b94a', mono: '#e3b94a' },
    },
    {
      id: 'astro',
      name: 'Constelações',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'estrelaGuia', name: 'Estrela Guia', icon: '⭐', desc: 'Você começa a próxima vaza, não importa quem leve esta.', when: 'Durante as jogadas, antes da última vaza da rodada.' },
        global: { id: 'alinhamento', name: 'Alinhamento', icon: '🪐', desc: 'Na próxima rodada todas as mãos ficam abertas: todo mundo vê as cartas de todo mundo, inclusive as próprias.', when: NEXT },
      },
      back: { paper: '#0c1430', border: '#2a3a6a', bg: '#070d24', pattern: 'stars', patternColor: '#cfd8ff', patternOpacity: 0.7, frame: '#8fa8ff', badge: '#050a1c', badgeStroke: '#cfd8ff', mono: '#cfd8ff', glow: true },
    },
    {
      id: 'noir',
      name: 'Noir',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'disfarce', name: 'Disfarce', icon: '🎩', desc: 'A próxima carta que você jogar nesta vaza fica virada para baixo até a vaza ser decidida.', when: 'Na sua vez de jogar.' },
        global: { id: 'blecaute', name: 'Blecaute', icon: '🌃', desc: 'Na próxima rodada as cartas jogadas ficam viradas para baixo até cada vaza ser decidida.', when: NEXT },
      },
      back: { paper: '#ecebe6', border: '#5a5a5a', bg: '#111111', pattern: 'lattice', patternColor: '#e8e8e8', patternOpacity: 0.12, frame: '#bdbdbd', badge: '#0a0a0a', badgeStroke: '#e8e8e8', mono: '#e8e8e8' },
    },
    // ---- Pôquer (mesa de pôquer psicodélica) e Terminal (fósforo verde / rede antiga) ----
    {
      id: 'poquer',
      name: 'Pôquer',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'jimbo', name: 'Jimbo', icon: '🃏', desc: 'Na próxima rodada, na sua vez de apostar, você pode trocar a vira por uma carta da sua mão: a manilha muda para todos.', when: 'A qualquer momento da rodada; a troca é na sua vez de apostar da rodada seguinte.' },
        global: { id: 'pokerFace', name: 'Poker Face', icon: '😐', desc: 'Na próxima rodada as mãos de todos são mãos de poker: cada um recebe a maior combinação possível (par, trinca, full house, flush...). A vira sai depois.', when: NEXT },
      },
      back: { paper: '#1c1d2b', border: '#3b3f5c', bg: '#7a1f2b', pattern: 'rings', patternColor: '#2fa8a0', patternOpacity: 0.5, frame: '#f0c040', badge: '#1c1d2b', badgeStroke: '#f0c040', mono: '#f0c040' },
    },
    {
      id: 'terminal',
      name: 'Terminal',
      locked: false,
      art: true,
      powers: {
        personal: { id: 'closeWorld', name: 'Close the World', icon: '👁️', desc: 'Na rodada cega, você vê a própria carta antes de apostar.', when: 'Em rodada cega, antes de você apostar.' },
        global: { id: 'layer13', name: 'Layer 13', icon: '📡', desc: 'A próxima rodada é cega para todos, mesmo com várias cartas: ninguém vê a própria mão.', when: NEXT },
      },
      back: { paper: '#0b0f0c', border: '#1f3a2a', bg: '#030604', pattern: 'squares', patternColor: '#19ff6a', patternOpacity: 0.5, frame: '#19ff6a', badge: '#030604', badgeStroke: '#19ff6a', mono: '#19ff6a' },
    },
  ];

  const byId = {};
  for (const s of list) byId[s.id] = s;

  return {
    list,
    byId,
    DEFAULT: 'classic',
    CLASSIC_FACE,
    isSelectable(id) {
      return !!byId[id] && !byId[id].locked;
    },
    powersOf(skinId) {
      const s = byId[skinId] || byId.classic;
      return s.powers || null;
    },
  };
});
