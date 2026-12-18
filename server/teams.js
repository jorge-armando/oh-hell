'use strict';

// Jogo em duplas ("Destino Compartilhado"): cada dupla divide um único monte de vidas.
// Aqui ficam o visual de cada dupla (fonte única: o navegador recebe pelas views, nunca fixa no
// código dele), o sorteio das duplas no lobby e a ordem de assento intercalada.

const { shuffle } = require('./cards');

// nome em PT (o servidor manda como tx(name), traduzido para quem recebe)
const TEAM_STYLES = [
  { id: 0, name: 'Grampeadores', color: '#2bb3a3', shape: '◆' },
  { id: 1, name: 'Post-its', color: '#ff6f61', shape: '●' },
  { id: 2, name: 'Crachás', color: '#f2b632', shape: '▲' },
  { id: 3, name: 'Canecas', color: '#9b7bff', shape: '■' },
];

function teamStyle(id) {
  const n = TEAM_STYLES.length;
  return TEAM_STYLES[(((Number(id) || 0) % n) + n) % n];
}

// chave de uma dupla no histórico (a ordem dos dois não importa)
const pairKey = (a, b) => [a, b].sort().join('|');

// tentativas de sorteio: com 8 jogadores existem só 105 formas de formar duplas
const DRAW_TRIES = 300;

// Pontuação de um sorteio (menor é melhor):
//   +10 por vez que a dupla já jogou junta
//   +3 se um humano que teve bot de parceiro na última partida pega bot de novo
//   +50 por dupla de dois bots enquanto algum humano tem bot de parceiro (ou, fora o caso dos
//       2 humanos, sempre: os bots ficam espalhados, um por dupla, e não sobra dupla só de humanos
//       contra dupla só de bots)
//   +TWO_HUMANS_APART se há exatamente 2 humanos e eles não ficaram juntos ("Carbono contra Silício"):
//       é regra, não preferência, então pesa mais do que qualquer histórico (com +100, depois de 6
//       partidas juntos os 10 pontos por partida repetida já separavam os dois)
const TWO_HUMANS_APART = 1e6;
function scorePairs(pairs, history, humans) {
  let score = 0;
  const pairCount = (history && history.pairs) || new Map();
  const botPartnered = (history && history.botPartnered) || new Set();
  const humanWithBot = pairs.some((g) => g.length === 2 && g.some((p) => p.bot) && g.some((p) => !p.bot));
  const spreadBots = humanWithBot || humans.length !== 2;
  for (const g of pairs) {
    if (g.length < 2) continue;
    const [a, b] = g;
    score += 10 * (pairCount.get(pairKey(a.id, b.id)) || 0);
    if (a.bot && b.bot && spreadBots) score += 50;
    for (const [me, mate] of [
      [a, b],
      [b, a],
    ]) {
      if (!me.bot && mate.bot && botPartnered.has(me.id)) score += 3;
    }
  }
  if (humans.length === 2 && !pairs.some((g) => g.length === 2 && g.includes(humans[0]) && g.includes(humans[1]))) score += TWO_HUMANS_APART;
  return score;
}

// Sorteia as duplas. players: jogadores da sala ({ id, bot }); history: { pairs: Map, botPartnered: Set }.
// Devolve uma lista de duplas (listas de jogadores). Com número ímpar o último fica sozinho
// (dupla de um, até chegar mais alguém).
function drawPairs(players, history) {
  const list = players.slice();
  if (!list.length) return [];
  const humans = list.filter((p) => !p.bot);
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < DRAW_TRIES; i++) {
    const order = shuffle(list.slice());
    const pairs = [];
    for (let k = 0; k < order.length; k += 2) pairs.push(order.slice(k, k + 2));
    const s = scorePairs(pairs, history, humans);
    // os sorteios já vêm em ordem aleatória: o primeiro com a menor pontuação desempata ao acaso
    if (s < bestScore) {
      best = pairs;
      bestScore = s;
      if (s === 0) break;
    }
  }
  return best;
}

// Ordem de assento: duplas e membros em ordem aleatória, um de cada dupla por volta.
// Assim o parceiro senta sempre do lado oposto (A1 B1 A2 B2 / A1 B1 C1 A2 B2 C2 ...).
function interleave(teams) {
  const groups = shuffle(teams.map((g) => shuffle(g.slice())));
  const seats = [];
  const laps = Math.max(0, ...groups.map((g) => g.length));
  for (let lap = 0; lap < laps; lap++) {
    for (const g of groups) if (lap < g.length) seats.push(g[lap]);
  }
  return seats;
}

module.exports = { TEAM_STYLES, teamStyle, drawPairs, interleave, pairKey };
