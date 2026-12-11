'use strict';

// Poker Face (baralho Pôquer): na rodada com o poder, cada jogador recebe uma mão que forma a
// maior combinação de poker possível com as cartas que ainda sobram no monte. Os jogadores são
// servidos em ordem aleatória (ninguém tem prioridade fixa) e a vira sai depois, do que sobrou.
//
// Sequência segue a ordem de força do truco (4 5 6 7 10 11 12 1 2 3), sem dar a volta.
// Com menos de 5 cartas só existem combinações parciais: 1 = carta alta, 2 = par,
// 3 = trinca, 4 = quadra (ou dois pares, se faltar quadra).

const { RANK_ORDER, SUITS, shuffle } = require('./cards');

const HANDS = [
  { id: 'straightFlush', name: 'Straight Flush', size: 5 },
  { id: 'quadra', name: 'Quadra', size: 4 },
  { id: 'fullHouse', name: 'Full House', size: 5 },
  { id: 'flush', name: 'Flush', size: 5 },
  { id: 'sequencia', name: 'Sequência', size: 5 },
  { id: 'trinca', name: 'Trinca', size: 3 },
  { id: 'doisPares', name: 'Dois Pares', size: 4 },
  { id: 'par', name: 'Par', size: 2 },
  { id: 'cartaAlta', name: 'Carta Alta', size: 1 },
];

const byRank = (cards) => {
  const m = new Map();
  for (const c of cards) {
    if (!m.has(c.rank)) m.set(c.rank, []);
    m.get(c.rank).push(c);
  }
  return m;
};
const bySuit = (cards) => {
  const m = new Map();
  for (const c of cards) {
    if (!m.has(c.suit)) m.set(c.suit, []);
    m.get(c.suit).push(c);
  }
  return m;
};
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// 5 posições seguidas na ordem de força (0..5 como início)
const STARTS = [0, 1, 2, 3, 4, 5];

// Tenta montar a combinação `id` com as cartas de `pool`. Devolve as cartas usadas ou null.
// Quando há várias opções, sorteia uma (para as mãos não saírem sempre iguais).
function build(id, pool) {
  const ranks = byRank(pool);
  const suits = bySuit(pool);
  const rankList = (min) => [...ranks.entries()].filter(([, cs]) => cs.length >= min);
  switch (id) {
    case 'straightFlush': {
      const opts = [];
      for (const [suit, cs] of suits) {
        const have = new Set(cs.map((c) => c.rank));
        for (const s of STARTS) {
          const seq = RANK_ORDER.slice(s, s + 5);
          if (seq.every((r) => have.has(r))) opts.push(seq.map((r) => cs.find((c) => c.rank === r && c.suit === suit)));
        }
      }
      return opts.length ? pick(opts) : null;
    }
    case 'quadra': {
      const opts = rankList(4);
      return opts.length ? pick(opts)[1].slice(0, 4) : null;
    }
    case 'fullHouse': {
      const three = rankList(3);
      if (!three.length) return null;
      const [r3, c3] = pick(three);
      const two = rankList(2).filter(([r]) => r !== r3);
      if (!two.length) return null;
      return shuffle(c3.slice()).slice(0, 3).concat(shuffle(pick(two)[1].slice()).slice(0, 2));
    }
    case 'flush': {
      const opts = [...suits.values()].filter((cs) => cs.length >= 5);
      return opts.length ? shuffle(pick(opts).slice()).slice(0, 5) : null;
    }
    case 'sequencia': {
      const opts = STARTS.map((s) => RANK_ORDER.slice(s, s + 5)).filter((seq) => seq.every((r) => ranks.has(r)));
      return opts.length ? pick(opts).map((r) => pick(ranks.get(r))) : null;
    }
    case 'trinca': {
      const opts = rankList(3);
      return opts.length ? shuffle(pick(opts)[1].slice()).slice(0, 3) : null;
    }
    case 'doisPares': {
      const opts = shuffle(rankList(2));
      return opts.length >= 2 ? shuffle(opts[0][1].slice()).slice(0, 2).concat(shuffle(opts[1][1].slice()).slice(0, 2)) : null;
    }
    case 'par': {
      const opts = rankList(2);
      return opts.length ? shuffle(pick(opts)[1].slice()).slice(0, 2) : null;
    }
    case 'cartaAlta':
      return pool.length ? [pick(pool)] : null;
    default:
      return null;
  }
}

// Nome da maior combinação que a mão realmente forma (olhando a mão inteira).
function evaluate(hand) {
  for (const h of HANDS) {
    if (h.size > hand.length) continue;
    if (build(h.id, hand)) return h;
  }
  return HANDS[HANDS.length - 1];
}

// Serve `players` (ids) com `count` cartas cada, tirando do `deck` (que é alterado).
// Devolve { [id]: { hand, name } }.
function deal(playerIds, count, deck) {
  const out = {};
  for (const id of shuffle(playerIds.slice())) {
    let hand = null;
    for (const h of HANDS) {
      if (h.size > count) continue;
      const core = build(h.id, deck);
      if (!core) continue;
      hand = core;
      break;
    }
    hand = hand || [];
    for (const c of hand) deck.splice(deck.indexOf(c), 1);
    // completa a mão com cartas do monte (o monte já está embaralhado)
    while (hand.length < count && deck.length) hand.push(deck.shift());
    out[id] = { hand: shuffle(hand), name: evaluate(hand).name };
  }
  return out;
}

module.exports = { deal, evaluate, HANDS, SUITS };
