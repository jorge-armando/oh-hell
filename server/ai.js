'use strict';

// Bots que jogam dentro do servidor. O líder adiciona no lobby e escolhe o tipo de cada um:
//   static — heurística: estima as vazas pela força da mão e joga para cravar a aposta
//   claude — pergunta a jogada para o Claude (API da Anthropic); se a API falhar, demorar ou
//            devolver algo inválido, joga como o estático naquela vez (a mesa nunca trava)
// O bot só enxerga o que um jogador enxergaria: decide em cima de game.viewFor(id do bot).
// Jogo em duplas: todo bot joga como estático, pensando na dupla (teamView), e o mesmo estático
// assume o lugar de quem caiu ou saiu (piloto automático) até ele voltar.

const { RANK_ORDER, SUITS, createDeck } = require('./cards');

const KINDS = ['static', 'claude'];
const MODEL = 'claude-opus-5-5';
const CLAUDE_TIMEOUT_MS = 25000;
// pausa antes de agir, para a jogada do bot não parecer instantânea
const THINK_MIN_MS = 700;
const THINK_MAX_MS = 1500;

const sameCard = (a, b) => a && b && a.rank === b.rank && a.suit === b.suit;
const rankName = { 1: 'A', 10: 'Q', 11: 'J', 12: 'K' };
const cardText = (c) => (c ? `${rankName[c.rank] || c.rank} de ${c.suit}` : 'virada (escondida)');

// ---------- estático ----------

// Estilo de cada bot (fixo pela partida, tirado do id): uns apostam mais alto, outros mais baixo,
// e cada um tem sua dose de imprevisibilidade na hora de escolher a carta.
function styleOf(botId) {
  let h = 0;
  for (const ch of String(botId)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r1 = (h % 1000) / 1000;
  const r2 = (Math.floor(h / 1000) % 1000) / 1000;
  return { betBias: (r1 - 0.5) * 0.7, noise: 0.12 + r2 * 0.2 };
}
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Força de uma carta como o bot enxerga a mesa: manilha (se não estiver escondida pelo Eclipse)
// acima de tudo; O Louco inverte a ordem das cartas comuns.
function cardPower(c, view) {
  if (view.manilha != null && c.rank === view.manilha) return 100 + SUITS.indexOf(c.suit);
  const i = RANK_ORDER.indexOf(c.rank);
  return view.roundFlags && view.roundFlags.reversed ? 9 - i : i;
}

// quem levaria a vaza só com as cartas que dá para ver (iguais no topo se anulam)
function visibleWinner(plays, view) {
  let rest = plays.filter((p) => p.card).map((p) => ({ id: p.playerId, s: cardPower(p.card, view) }));
  while (rest.length) {
    const max = Math.max(...rest.map((p) => p.s));
    const top = rest.filter((p) => p.s === max);
    if (top.length === 1) return top[0].id;
    rest = rest.filter((p) => p.s !== max);
  }
  return null;
}

// chance (0..1) de uma carta levar uma vaza, sem saber o resto da mesa
function winChance(card, view, players) {
  let p;
  const s = cardPower(card, view);
  if (s >= 100) p = [0.55, 0.7, 0.85, 0.97][s - 100];
  else p = Math.pow(s / 9, 3) * 0.6;
  // mais gente na mesa, mais difícil levar
  return Math.pow(p, Math.max(0.5, (players - 1) / 2));
}

// aposta mais perto do desejado que não seja a proibida
function legalBet(want, cards, forbidden) {
  const options = [];
  for (let v = 0; v <= cards; v++) if (v !== forbidden) options.push(v);
  return options.reduce((best, v) => (Math.abs(v - want) < Math.abs(best - want) ? v : best), options[0]);
}

function staticBet(view, botId, style = styleOf(botId)) {
  const me = view.players.find((p) => p.id === botId);
  const alive = view.players.filter((p) => p.alive);
  const known = me.hand.filter(Boolean);
  let expected;
  if (known.length === me.hand.length) {
    expected = known.reduce((s, c) => s + winChance(c, view, alive.length), 0);
  } else if (view.cardsCount === 1) {
    // rodada cega de 1 carta: vê as cartas dos outros. Chance = cartas que sobraram no baralho
    // e que batem a maior carta visível
    const visible = alive.filter((p) => p.id !== botId).map((p) => p.hand[0]).filter(Boolean);
    const best = Math.max(-1, ...visible.map((c) => cardPower(c, view)));
    const seen = [...visible, view.vira].filter(Boolean);
    const unknown = createDeck().filter((c) => !seen.some((s) => sameCard(s, c)));
    const beats = unknown.filter((c) => cardPower(c, view) > best).length;
    expected = unknown.length ? beats / unknown.length : 0;
  } else {
    expected = view.cardsCount / alive.length;
  }
  // estilo + um pouco de sorte: a mesma mão nem sempre vira a mesma aposta
  const want = expected + style.betBias + (Math.random() - 0.5) * 2 * style.noise * 2;
  return legalBet(Math.max(0, Math.round(want)), view.cardsCount, view.forbiddenBet);
}

function staticPlay(view, botId, style = styleOf(botId)) {
  const me = view.players.find((p) => p.id === botId);
  const hand = me.hand;
  if (hand.some((c) => !c)) return Math.floor(Math.random() * hand.length); // não vê a própria mão
  const alive = view.players.filter((p) => p.alive);
  const need = (me.bet || 0) - (me.won || 0);
  // cartas viradas na mesa (Disfarce/Blecaute) contam como jogadas, mas o bot não sabe quais são
  const table = view.trick || [];
  const stillToPlay = Math.max(0, alive.length - table.length - 1);
  const byStrength = hand.map((c, i) => ({ c, i, s: cardPower(c, view) })).sort((a, b) => a.s - b.s);
  const winsNow = (c) => visibleWinner([...table, { playerId: botId, card: c }], view) === botId;
  // de vez em quando troca a escolha "certa" por outra parecida (nunca uma jogada absurda)
  const vary = () => Math.random() < style.noise;
  const weakHalf = byStrength.slice(0, Math.max(1, Math.ceil(byStrength.length / 2)));

  if (need > 0) {
    if (!table.length) {
      // abrindo a vaza: se precisa de todas as que restam, vai com a mais forte; senão com a mais
      // forte que tenha boa chance, ou se livra da mais fraca
      const strongest = byStrength[byStrength.length - 1];
      if (need >= hand.length) return strongest.i;
      if (winChance(strongest.c, view, alive.length) > 0.5) {
        // às vezes guarda a mais forte e sai com a segunda
        return vary() && byStrength.length > 1 ? byStrength[byStrength.length - 2].i : strongest.i;
      }
      return vary() ? pick(weakHalf).i : byStrength[0].i;
    }
    // Jogo em duplas (teamView marca as cartas do parceiro como do bot): o parceiro já está levando
    // a vaza. Se ninguém mais joga, ou se a carta dele é firme, não passa por cima nem empata com
    // ela: joga uma mais fraca que a dele e guarda as fortes para as próximas vazas da dupla.
    // (Cada um por si nunca entra aqui: o bot não tem carta na vaza antes de jogar.)
    const ours = table.filter((t) => t.playerId === botId && t.card);
    if (ours.length && visibleWinner(table, view) === botId) {
      const top = ours.reduce((best, t) => (cardPower(t.card, view) > cardPower(best.card, view) ? t : best));
      const topS = cardPower(top.card, view);
      const under = byStrength.filter((x) => x.s < topS);
      if (under.length && (!stillToPlay || winChance(top.card, view, stillToPlay + 1) > 0.45)) return vary() ? pick(under).i : under[0].i;
    }
    const winners = byStrength.filter((x) => winsNow(x.c));
    if (!winners.length) return vary() ? pick(weakHalf).i : byStrength[0].i; // não ganha: descarta uma fraca
    if (!stillToPlay) return vary() ? pick(winners).i : winners[0].i; // último a jogar: qualquer uma que ganha
    // ainda tem gente para jogar: precisa de margem
    if (need >= hand.length) return winners[winners.length - 1].i;
    const solid = winners.filter((x) => winChance(x.c, view, stillToPlay + 1) > 0.45);
    if (solid.length) return vary() ? pick(solid).i : solid[0].i;
    return winners[winners.length - 1].i;
  }
  // já fez as vazas que apostou: tenta perder, largando uma alta que não ganha agora
  const losers = byStrength.filter((x) => !winsNow(x.c));
  if (losers.length) return vary() ? pick(losers).i : losers[losers.length - 1].i;
  return byStrength[0].i;
}

// Jogo em duplas: a mesma visão, mas com a aposta e as vazas da DUPLA no lugar das do bot (quando
// todas as apostas da dupla já são conhecidas) e as cartas do parceiro na vaza marcadas como se
// fossem do bot. Assim o staticPlay trata a carta vencedora do parceiro como "nossa": enquanto a
// dupla precisa de vazas ele não passa por cima nem empata com o parceiro; com a dupla cheia, ele
// descarta (ou anula a carta do parceiro de propósito: JINX).
function teamView(view, botId) {
  if (!view || !view.teamMode) return view;
  const me = view.players.find((p) => p.id === botId);
  if (!me || me.team == null) return view;
  const mates = view.players.filter((p) => p.team === me.team && (p.alive || p.id === botId));
  const partnerIds = new Set(mates.filter((p) => p.id !== botId).map((p) => p.id));
  const out = { ...view };
  if (mates.every((p) => p.bet != null)) {
    const team = { ...me, bet: mates.reduce((a, p) => a + p.bet, 0), won: mates.reduce((a, p) => a + (p.won || 0), 0) };
    out.players = view.players.map((p) => (p.id === botId ? team : p));
  }
  out.trick = (view.trick || []).map((t) => (partnerIds.has(t.playerId) ? { ...t, playerId: botId } : t));
  return out;
}

// ---------- Claude ----------

let client = null;
let clientError = null;
// sem credencial (ou chave recusada): não tenta de novo por um tempo, e o lobby avisa o líder
const AUTH_RETRY_MS = 60 * 1000;
let authFailedAt = 0;
const os = require('os');
const path = require('path');
const fs = require('fs');
function hasCredentials() {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE) return true;
  return fs.existsSync(path.join(os.homedir(), '.config', 'anthropic')); // perfil do `ant auth login`
}
// 'ok' | 'off' (sem credencial ou recusada): vai para o lobby
function claudeStatus() {
  if (clientError) return 'off';
  if (authFailedAt && Date.now() - authFailedAt < AUTH_RETRY_MS) return 'off';
  return hasCredentials() ? 'ok' : 'off';
}
function isAuthError(err) {
  const A = require('@anthropic-ai/sdk');
  const AuthError = (A.default || A).AuthenticationError || A.AuthenticationError;
  return (AuthError && err instanceof AuthError) || err.status === 401 || /authentication/i.test(err.message || '');
}
function claudeClient() {
  if (client || clientError) return client;
  try {
    const Anthropic = require('@anthropic-ai/sdk');
    // credenciais do ambiente: ANTHROPIC_API_KEY (ou perfil do `ant auth login`)
    client = new (Anthropic.default || Anthropic)();
  } catch (err) {
    clientError = err;
    console.error('Bot Claude indisponível (jogará como estático):', err.message);
  }
  return client;
}

const SYSTEM = `Você joga Oh Hell, jogo de cartas brasileiro com baralho de truco de 40 cartas.
Regras:
- Força das cartas comuns, da mais fraca para a mais forte: 4 5 6 7 Q J K A 2 3 (naipe não importa).
- A manilha é a carta seguinte à vira e vence qualquer carta comum. Entre manilhas: ouros < espadas < copas < paus.
- Não é preciso seguir naipe: qualquer carta da mão pode ser jogada.
- Cartas de mesma força no topo se anulam e a próxima mais forte leva; se todas se anularem, a vaza fica sem dono.
- Cada jogador aposta quantas vazas vai fazer. O último a apostar não pode fazer a soma das apostas fechar o número de cartas.
- No fim da rodada, quem errou a aposta perde vidas pela diferença. Cravar a aposta exata é o objetivo.
Responda só com o JSON pedido: "choice" é o número da aposta ou o índice da carta.`;

const SCHEMA = {
  type: 'object',
  properties: { choice: { type: 'integer' } },
  required: ['choice'],
  additionalProperties: false,
};

function describe(view, botId, phase) {
  const me = view.players.find((p) => p.id === botId);
  const table = (view.trick || []).map((t) => {
    const who = view.players.find((p) => p.id === t.playerId);
    return { jogador: who ? who.name : '?', carta: cardText(t.card) };
  });
  const situation = {
    rodada: view.roundNumber,
    cartasPorJogador: view.cardsCount,
    vira: view.vira ? cardText(view.vira) : null,
    manilha: view.manilha == null ? 'escondida (Eclipse)' : rankName[view.manilha] || view.manilha,
    rodadaCega: view.blind,
    // modificador global valendo nesta rodada (poder de alguém), ex.: O Louco inverte a ordem das comuns
    regraEspecial: view.roundMod ? String(view.roundMod.name) : null,
    ordemInvertida: !!(view.roundFlags && view.roundFlags.reversed),
    voce: { nome: me.name, vidas: me.lives, aposta: me.bet, vazasFeitas: me.won },
    suaMao: me.hand.map((c, i) => ({ indice: i, carta: c ? cardText(c) : 'virada (você não vê)' })),
    adversarios: view.players
      .filter((p) => p.alive && p.id !== botId)
      .map((p) => ({
        nome: p.name,
        vidas: p.lives,
        aposta: p.bet,
        vazasFeitas: p.won,
        cartasVisiveis: p.hand.filter(Boolean).map(cardText),
      })),
    mesaNestaVaza: table,
  };
  if (phase === 'betting') {
    const options = [];
    for (let v = 0; v <= view.cardsCount; v++) if (v !== view.forbiddenBet) options.push(v);
    situation.somaDasApostasAteAgora = view.betSum;
    situation.apostasPermitidas = options;
    return `Sua vez de APOSTAR. Escolha uma das apostas permitidas.\n${JSON.stringify(situation)}`;
  }
  return `Sua vez de JOGAR uma carta. Escolha o índice de uma carta da sua mão.\n${JSON.stringify(situation)}`;
}

async function claudeChoice(view, botId, phase) {
  if (claudeStatus() === 'off') return null;
  const c = claudeClient();
  if (!c) return null;
  const response = await c.beta.messages.create(
    {
      model: MODEL,
      max_tokens: 4000,
      // recusa por política de segurança: a API tenta de novo num modelo reserva
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: describe(view, botId, phase) }],
    },
    { timeout: CLAUDE_TIMEOUT_MS, maxRetries: 1 }
  );
  if (response.stop_reason === 'refusal') return null;
  const text = response.content.find((b) => b.type === 'text');
  if (!text) return null;
  const choice = JSON.parse(text.text).choice;
  return Number.isInteger(choice) ? choice : null;
}

// ---------- quem dirige os bots de uma sala ----------

// assinatura da vez: muda a cada aposta/carta, então uma decisão atrasada nunca joga na vez errada
function turnKey(game) {
  return [game.roundNumber, game.phase, game.trickNumber, game.trick.length, Object.keys(game.bets).length, game.turnId].join('|');
}

function decideStatic(view, botId) {
  const v = view.teamMode ? teamView(view, botId) : view;
  return v.phase === 'betting' ? staticBet(v, botId) : staticPlay(v, botId);
}

// lugar jogado pelo servidor: bot de verdade ou, no jogo em duplas, quem está no piloto automático
function isDriven(game, p) {
  if (p.bot) return true;
  const gp = game.byId(p.id);
  return !!(gp && gp.autopilot);
}

function act(game, botId, phase, choice) {
  return phase === 'betting' ? game.bet(botId, choice) : game.play(botId, choice);
}

// chamado depois de toda mudança na sala (server/index.js → broadcastState)
function drive(room) {
  const game = room.game;
  if (!game || game.finished) return;
  const bot = room.players.find((p) => p.inGame && p.id === game.turnId && isDriven(game, p));
  if (!bot || !['betting', 'playing'].includes(game.phase)) return;
  const key = turnKey(game);
  if (bot.thinking === key) return;
  bot.thinking = key;

  const phase = game.phase;
  const started = Date.now();
  const delay = THINK_MIN_MS + Math.random() * (THINK_MAX_MS - THINK_MIN_MS);
  const finish = (choice, source) => {
    const wait = Math.max(0, delay - (Date.now() - started));
    setTimeout(() => {
      // a sala pode ter mudado enquanto o bot pensava (partida acabou, alguém usou poder...)
      if (room.game !== game || turnKey(game) !== key) return;
      // quem estava no piloto automático voltou enquanto o bot pensava: a vez é dele de novo
      if (!isDriven(game, bot)) {
        bot.thinking = null;
        return;
      }
      let err = choice == null ? 'sem escolha' : act(game, bot.id, phase, choice);
      if (err && source === 'claude') {
        console.warn(`Bot ${bot.name}: jogada do Claude recusada (${err}); jogando como estático`);
        err = act(game, bot.id, phase, decideStatic(game.viewFor(bot.id), bot.id));
      }
      if (err) console.error(`Bot ${bot.name} não conseguiu jogar:`, String(err));
    }, wait);
  };

  const view = game.viewFor(bot.id);
  // jogo em duplas: sempre o estático (o Claude não sabe jogar em dupla; piloto automático não tem p.bot)
  if (bot.bot !== 'claude' || game.teamMode) return finish(decideStatic(view, bot.id), 'static');
  claudeChoice(view, bot.id, phase)
    .then((choice) => (choice == null ? finish(decideStatic(view, bot.id), 'static') : finish(choice, 'claude')))
    .catch((err) => {
      if (isAuthError(err)) {
        // avisa uma vez por janela, não a cada jogada
        if (!authFailedAt || Date.now() - authFailedAt >= AUTH_RETRY_MS) console.warn('Bots Claude sem credencial da API (ANTHROPIC_API_KEY); jogando como estático.');
        authFailedAt = Date.now();
      } else {
        console.warn(`Bot ${bot.name}: Claude falhou (${err.message}); jogando como estático`);
      }
      finish(decideStatic(view, bot.id), 'static');
    });
}

module.exports = { KINDS, drive, claudeStatus, staticBet, staticPlay, teamView };
