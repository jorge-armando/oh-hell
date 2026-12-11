'use strict';

// Baralho de truco (40 cartas). Letras viraram numeros: 10 = Dama, 11 = Valete, 12 = Rei, 1 = As.
// Ordem de forca crescente (fora manilha):
const RANK_ORDER = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];

// Ordem de forca das manilhas (crescente): ouros < espadas < copas < paus
const SUITS = ['ouros', 'espadas', 'copas', 'paus'];

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANK_ORDER) deck.push({ rank, suit });
  }
  return deck;
}

function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Manilha = carta seguinte a vira (3 -> 4).
function nextRank(rank) {
  return RANK_ORDER[(RANK_ORDER.indexOf(rank) + 1) % RANK_ORDER.length];
}

// opts.reversed (O Louco): a ordem das cartas comuns se inverte (4 mais forte, 3 mais fraca);
// a manilha continua acima de tudo.
function strength(card, manilha, opts) {
  if (manilha != null && card.rank === manilha) return 100 + SUITS.indexOf(card.suit);
  const i = RANK_ORDER.indexOf(card.rank);
  return opts && opts.reversed ? RANK_ORDER.length - 1 - i : i;
}

// plays: [{ playerId, card, tieWin? }] na ordem em que foram jogadas.
// Cartas iguais no topo se anulam e a proxima mais forte leva.
// Se todas se anularem a vaza fica sem dono.
// tieWin (Grande Onda): se só UMA das cartas empatadas no topo tiver, ela leva em vez de anular
// (duas ou mais com tieWin se anulam normalmente).
function resolveTrick(plays, manilha, opts) {
  let remaining = plays.map((p) => ({ playerId: p.playerId, s: strength(p.card, manilha, opts), tieWin: !!p.tieWin }));
  const cancelledIds = [];
  while (remaining.length) {
    const max = Math.max(...remaining.map((p) => p.s));
    const top = remaining.filter((p) => p.s === max);
    if (top.length === 1) return { winnerId: top[0].playerId, cancelledIds };
    const waves = top.filter((p) => p.tieWin);
    if (waves.length === 1) return { winnerId: waves[0].playerId, cancelledIds, tieWinId: waves[0].playerId };
    cancelledIds.push(...top.map((p) => p.playerId));
    remaining = remaining.filter((p) => p.s !== max);
  }
  return { winnerId: null, cancelledIds };
}

module.exports = { RANK_ORDER, SUITS, createDeck, shuffle, nextRank, strength, resolveTrick };
