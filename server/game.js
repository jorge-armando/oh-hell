'use strict';

const { createDeck, shuffle, nextRank, strength, resolveTrick } = require('./cards');
const SKINS = require('../public/skins.js');
const poker = require('./poker');
const { tx } = require('../public/i18n.js');
const { teamStyle, interleave } = require('./teams');

const TRICK_REVEAL = 1000; // tempo com todas as cartas na mesa antes de anunciar quem levou
const TRICK_PAUSE = 2800; // tempo mostrando a vaza resolvida
const CLASH_PAUSE = 3800; // vaza em que uma manilha matou outra: cabe a animação de 3 s
const ROUND_PAUSE = 7000; // tempo mostrando o resumo da rodada
// a sala volta ao lobby logo depois do fim; cada jogador continua vendo as estatísticas até tocar
// em "Voltar ao lobby" (public/app.js)
const GAME_END_PAUSE = 1500;
const TURN_LIMIT = 90000; // tempo por vez padrão (opções turnLimit/turnSeconds): 1min30 para apostar ou jogar

const ROUND_PHASES = ['betting', 'playing', 'trickWait', 'trickEnd'];

// poder global na fila ou valendo, como vai para o navegador (o nome sai no idioma de cada um)
const modView = (m) => ({ id: m.id, name: tx(m.name), icon: m.icon, byName: m.byName });

class Game {
  /**
   * @param {{id:string,name:string,connected:boolean,skin:string,team?:number|null,bot?:boolean}[]} players ordem de assento
   *   (no jogo em duplas já vem intercalada: o parceiro do lado oposto)
   * @param {{lives:number,maxHand:number,minHand?:number,order?:string,atEnd?:string,blind?:boolean,blindAt?:number,turnLimit?:boolean,turnSeconds?:number,env?:string,teams?:string,teamEnd?:string,teamTalk?:string,botPartnerHand?:boolean}} options
   * @param {{onChange:Function,onEvent:Function,onEnd:Function}} hooks
   */
  constructor(players, options, hooks) {
    // jogo em duplas (server/teams.js): cada dupla divide um monte de vidas (options.lives é o monte)
    this.teamMode = options.teams === 'pairs';
    this.teamEnd = options.teamEnd === 'last' ? 'last' : 'first'; // primeira dupla zerada | última dupla de pé
    this.botPartnerHand = options.botPartnerHand !== false; // vê a mão do parceiro bot (fora da rodada cega)
    this.teamTalk = ['open', 'any', 'quiet'].includes(options.teamTalk) ? options.teamTalk : 'open'; // só aparece na mesa
    this.players = players.map((p) => ({
      id: p.id,
      name: p.name,
      lives: options.lives,
      alive: true,
      connected: p.connected !== false,
      skin: p.skin || 'classic',
      eliminatedRound: null,
      team: this.teamMode && Number.isInteger(p.team) ? p.team : null,
      bot: !!p.bot,
      autopilot: false, // jogo em duplas: caiu (ou saiu) e o lugar está sendo jogado pelo bot
      // poderes do baralho: um pessoal e um global, mas so UM pode ser usado na partida
      powers: SKINS.powersOf(p.skin),
      powerUsed: null, // null | 'personal' | 'global'
      // efeitos pessoais pendentes (zerados a cada rodada)
      ironHand: false,
      peekOwn: false,
      jimboRound: null, // rodada em que pode trocar a vira na vez de apostar (Jimbo)
      pokerHand: null, // nome da mão de poker na rodada com Poker Face (só o dono vê)
      highStakesRound: 0, // Alta Aposta: cravou ganha 1 vida, errou perde o dobro
      waveActive: false, // Grande Onda: a próxima carta vence os empates
      deferTrick: null, // Relógio Adiantado: vaza em que joga por último
      berserkRound: 0, // Fúria Berserker: vaza a mais não custa vida
      horus: null, // Olho de Hórus: { round, targetId } (vê a mão do próximo)
      leadNextTrick: null, // Estrela Guia: vaza depois da qual começa a próxima
      disguiseActive: false, // Disfarce: a próxima carta vai virada para baixo
      // palpite "quem vai perder vida": um por partida
      sideBetUsed: false,
      sideBet: null, // { targetId, round }
      bonusLifeNext: false, // acertou: +1 vida no início da próxima rodada
      // estatísticas da partida (aparecem no fim)
      // covers: vezes que fez vaza a mais e cobriu o parceiro; jinxes: vezes que anulou carta com o parceiro
      stats: { rounds: 0, hits: 0, tricks: 0, manilhas: 0, kills: 0, livesLost: 0, livesGained: 0, powers: 0, guess: null, timeouts: 0, covers: 0, jinxes: 0 },
    }));
    this.startLives = options.lives;
    // duplas: monte de vidas de cada uma (as vidas de cada membro sempre espelham o monte)
    this.teams = [];
    if (this.teamMode) {
      // quem veio sem dupla (não deveria acontecer) fica numa dupla só dele
      let free = Math.max(-1, ...this.players.map((p) => (p.team == null ? -1 : p.team))) + 1;
      for (const p of this.players) if (p.team == null) p.team = free++;
      const ids = [...new Set(this.players.map((p) => p.team))].sort((a, b) => a - b);
      this.teams = ids.map((id) => {
        const style = teamStyle(id);
        return {
          id,
          name: style.name, // em PT; vai como tx(name)
          color: style.color,
          shape: style.shape,
          memberIds: this.players.filter((p) => p.team === id).map((p) => p.id),
          lives: options.lives,
          startLives: options.lives,
          // exact: rodadas em que a dupla cravou; melds: rodadas em que os dois cravaram a própria aposta
          stats: { exact: 0, covers: 0, jinxes: 0, melds: 0 },
        };
      });
    }
    this.teamSummary = null; // resumo da rodada por dupla (endRoundTeams)
    this.maxHand = options.maxHand;
    // sequência das rodadas (ver nextRoundOrEnd)
    this.minHand = Number.isInteger(options.minHand) && options.minHand >= 1 ? options.minHand : 1;
    this.order = options.order === 'down' ? 'down' : 'up'; // crescente | decrescente
    this.atEnd = ['stay', 'restart', 'bounce'].includes(options.atEnd) ? options.atEnd : 'bounce';
    // rodada virada para baixo (cega): com este número de cartas ninguém vê a própria mão
    this.blindAt = Number.isInteger(options.blindAt) && options.blindAt >= 1 ? options.blindAt : 1;
    this.blindOn = options.blind !== false; // false: nenhuma rodada é a virada para baixo
    // tempo por vez: quem não apostar/jogar em TURN_LIMIT, o jogo joga por ele
    this.turnLimit = options.turnLimit !== false;
    this.turnMs = Number.isInteger(options.turnSeconds) && options.turnSeconds > 0 ? options.turnSeconds * 1000 : TURN_LIMIT;
    this.env = options.env || 'dark'; // ambiente em volta da mesa (public/env.js)
    this.hooks = hooks;

    this.roundNumber = 0;
    this.baseCards = 1; // sequencia 1,2,3...max...3,2,1
    this.cardsCount = 1; // cartas realmente distribuidas na rodada
    this.direction = 1;
    this.dealerIndex = 0;
    this.phase = 'idle'; // betting | playing | trickWait | trickEnd | roundEnd | gameEnd

    this.deck = [];
    this.hands = {};
    this.bets = {};
    this.won = {};
    this.betOrder = [];
    this.trick = [];
    this.trickNumber = 1;
    this.firstTrickDone = false;
    this.lastTrick = null;
    this.turnId = null;
    this.trickLeaderId = null;
    this.vira = null;
    this.manilha = null;
    this.roundSummary = null;
    this.result = null;

    // poderes globais: valem na rodada seguinte, um por rodada (os demais ficam na fila)
    this.nextMods = [];
    this.roundMod = null;
    this.roundFlags = {};
    this.leadOverride = null; // Estrela Guia: { id, trick } quem começa a próxima vaza

    this.timer = null;
    // relógio da vez: timer separado do de cima (pausas entre vazas/rodadas), senão um cancela o outro
    this.turnTimer = null;
    this.turnDeadline = null;
    this.finished = false;
  }

  // ---------- utilidades ----------
  get alive() {
    return this.players.filter((p) => p.alive);
  }

  // a rodada virada para baixo configurada no lobby (desligada: nenhuma é)
  get blindRound() {
    return this.blindOn && this.cardsCount === this.blindAt;
  }

  get blind() {
    return this.blindRound || !!this.roundFlags.blindAll;
  }

  byId(id) {
    return this.players.find((p) => p.id === id);
  }

  idx(id) {
    return this.players.findIndex((p) => p.id === id);
  }

  // ---------- duplas ----------
  teamOf(id) {
    const p = this.byId(id);
    if (!this.teamMode || !p || p.team == null) return null;
    return this.teams.find((t) => t.id === p.team) || null;
  }

  sameTeam(a, b) {
    if (!this.teamMode) return false;
    const pa = this.byId(a);
    const pb = this.byId(b);
    return !!pa && !!pb && pa.team != null && pa.team === pb.team;
  }

  teamMembers(t) {
    return t.memberIds.map((id) => this.byId(id)).filter(Boolean);
  }

  // duplas com alguém ainda na partida
  get liveTeams() {
    return this.teams.filter((t) => this.teamMembers(t).some((p) => p.alive));
  }

  // Piloto automático (só no jogo em duplas): quem caiu ou saiu continua na mesa, jogado pelo bot
  // estático (server/ai.js), até voltar.
  setAutopilot(id, on) {
    const p = this.byId(id);
    if (!this.teamMode || !p || p.autopilot === !!on) return;
    p.autopilot = !!on;
    this.emitEvent({ kind: 'autopilot', playerId: id, name: p.name, on: !!on });
    this.changed();
  }

  // força de uma carta jogada (ou da mão) com as regras da rodada (O Louco inverte as comuns)
  str(card) {
    return strength(card, this.manilha, { reversed: !!this.roundFlags.reversed });
  }

  // Eclipse: vira e manilha escondidas até a primeira vaza ser decidida
  get viraHidden() {
    return !!this.roundFlags.eclipse && !this.firstTrickDone;
  }

  nextAliveIndex(from) {
    const n = this.players.length;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (this.players[i].alive) return i;
    }
    return from;
  }

  nextAliveId(id) {
    return this.players[this.nextAliveIndex(this.idx(id))].id;
  }

  // mínimo real: o configurado, sem passar do máximo real (que cai se o baralho não der)
  computeMinHand() {
    return Math.min(this.minHand, this.computeMaxHand());
  }

  computeMaxHand() {
    // 40 cartas menos a vira, dividido entre os vivos, limitado pelo maximo configurado
    return Math.max(1, Math.min(this.maxHand, Math.floor(39 / this.alive.length)));
  }

  schedule(fn, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.destroyed) return; // partida encerrada por fora (sala excluída, todos saíram)
      if (!this.finished || this.phase === 'gameEnd') fn();
    }, ms);
  }

  changed() {
    this.hooks.onChange();
  }

  emitEvent(evt) {
    this.hooks.onEvent(evt);
  }

  destroy() {
    clearTimeout(this.timer);
    this.clearTurnClock();
    this.finished = true;
    this.destroyed = true;
  }

  // ---------- fluxo ----------
  start() {
    this.dealerIndex = Math.floor(Math.random() * this.players.length);
    // crescente começa no mínimo e sobe; decrescente começa no máximo e desce
    this.direction = this.order === 'down' ? -1 : 1;
    this.baseCards = this.order === 'down' ? this.computeMaxHand() : this.computeMinHand();
    this.startRound();
  }

  startRound() {
    this.roundNumber += 1;

    // modificador global desta rodada (poder de alguem na rodada anterior)
    this.roundFlags = {};
    this.roundMod = this.nextMods.shift() || null;
    if (this.roundMod) this.applyRoundMod(this.roundMod);

    // palpite certeiro da rodada anterior: +1 vida (depois do modificador da rodada)
    const bonus = [];
    for (const p of this.alive) {
      if (!p.bonusLifeNext) continue;
      p.bonusLifeNext = false;
      p.lives += 1;
      p.stats.livesGained += 1;
      bonus.push({ id: p.id, name: p.name });
    }

    const alive = this.alive;
    const max = this.computeMaxHand();
    // Engrenagem Extra: uma carta a mais só nesta rodada (a sequência continua de onde estava)
    const extra = this.roundFlags.extraCard ? 1 : 0;
    this.cardsCount = Math.min(Math.max(1, this.baseCards) + extra, max);

    const deck = shuffle(createDeck());
    this.hands = {};
    this.bets = {};
    this.won = {};
    const pokerDeal = this.roundFlags.poker ? poker.deal(alive.map((p) => p.id), this.cardsCount, deck) : null;
    for (const p of alive) {
      this.hands[p.id] = pokerDeal ? pokerDeal[p.id].hand : deck.splice(0, this.cardsCount);
      p.pokerHand = pokerDeal ? tx(pokerDeal[p.id].name) : null;
      this.won[p.id] = 0;
      p.ironHand = false;
      p.peekOwn = false;
      p.waveActive = false;
      p.deferTrick = null;
      p.leadNextTrick = null;
      p.disguiseActive = false;
    }
    this.leadOverride = null;
    this.vira = deck.shift();
    this.deck = deck;
    this.manilha = nextRank(this.vira.rank);
    // Jimbo armado para uma rodada com a vira escondida pelo Eclipse (trocar a vira entregaria a
    // carta escondida): passa para a próxima (não se perde à toa)
    if (this.roundFlags.eclipse) {
      for (const p of alive) if (p.jimboRound === this.roundNumber) p.jimboRound += 1;
    }

    this.trick = [];
    this.trickNumber = 1;
    this.lastTrick = null;
    this.roundSummary = null;
    this.teamSummary = null;
    this.roundSideBets = [];
    this.firstTrickDone = false;

    // apostas comecam depois do dealer e terminam nele
    const dealerId = this.players[this.dealerIndex].id;
    this.betOrder = [];
    let cur = this.nextAliveId(dealerId);
    for (let guard = 0; guard < this.players.length; guard++) {
      this.betOrder.push(cur);
      if (cur === dealerId) break;
      cur = this.nextAliveId(cur);
    }

    this.phase = 'betting';
    this.setTurn(this.betOrder[0]);
    this.emitEvent({
      kind: 'roundStart',
      roundNumber: this.roundNumber,
      cardsCount: this.cardsCount,
      blind: this.blind,
      mod: this.roundMod ? modView(this.roundMod) : null,
      bonus,
    });
    this.changed();
  }

  // ---------- palpite: quem vai perder vida ----------
  // Feito na fase de apostas, uma vez por partida, num adversário vivo. Acertou se ele for o
  // ÚNICO a perder vida na rodada: quem palpitou ganha 1 vida no início da próxima rodada.
  // Errou: nada muda (o palpite da partida já foi gasto).
  // No jogo em duplas não tem palpite.
  canSideBet(p) {
    return !this.teamMode && !!p && p.alive && !p.sideBetUsed && !this.finished && this.phase === 'betting';
  }

  placeSideBet(id, targetId) {
    if (this.teamMode) return 'Sem palpite no jogo em duplas.';
    const p = this.byId(id);
    if (!p || !p.alive) return 'Você não está na rodada.';
    if (p.sideBetUsed) return 'Você já fez seu palpite nesta partida.';
    if (this.finished || this.phase !== 'betting') return 'O palpite só pode ser feito durante as apostas.';
    const t = this.byId(targetId);
    if (!t || !t.alive) return 'Escolha um jogador que está na rodada.';
    if (t.id === p.id) return 'Escolha outro jogador.';
    p.sideBetUsed = true;
    p.sideBet = { targetId: t.id, round: this.roundNumber };
    // o alvo fica em segredo até o fim da rodada
    this.emitEvent({ kind: 'sideBet', playerId: p.id, name: p.name });
    this.changed();
    return null;
  }

  resolveSideBets(summary) {
    const losers = summary.filter((s) => s.lost > 0);
    const results = [];
    for (const p of this.players) {
      const sb = p.sideBet;
      if (!sb || sb.round !== this.roundNumber) continue;
      p.sideBet = null;
      const hit = losers.length === 1 && losers[0].id === sb.targetId;
      // só ganha a vida quem continua vivo para a próxima rodada
      if (hit && p.lives > 0) p.bonusLifeNext = true;
      p.stats.guess = hit ? 'hit' : 'miss';
      results.push({ playerId: p.id, name: p.name, targetId: sb.targetId, targetName: this.byId(sb.targetId).name, hit, bonus: hit && p.lives > 0 });
    }
    return results;
  }

  applyRoundMod(mod) {
    switch (mod.id) {
      case 'mesaLimpa':
        this.roundFlags.noForbidden = true;
        break;
      case 'glitch':
        this.shuffleSeats();
        break;
      case 'layer13':
        this.roundFlags.blindAll = true;
        break;
      case 'pokerFace':
        this.roundFlags.poker = true;
        break;
      case 'baileMascaras':
        // apostas secretas até a última, e sem a regra do último apostador
        this.roundFlags.secretBets = true;
        this.roundFlags.noForbidden = true;
        break;
      case 'luaCheia':
        this.roundFlags.fullMoon = true; // tratado em endRound
        break;
      case 'oLouco':
        this.roundFlags.reversed = true;
        break;
      case 'engrenagem':
        this.roundFlags.extraCard = true; // tratado em startRound
        break;
      case 'ragnarok':
        this.roundFlags.doubleLoss = true; // tratado em endRound
        break;
      case 'eclipse':
        this.roundFlags.eclipse = true;
        break;
      case 'alinhamento':
        this.roundFlags.openHands = true;
        break;
      case 'blecaute':
        this.roundFlags.blackout = true;
        break;
      default:
        break;
    }
  }

  shuffleSeats() {
    const dealerId = this.players[this.dealerIndex].id;
    if (this.teamMode) {
      // jogo em duplas: vizinhos novos, mas o parceiro continua do lado oposto
      const seats = interleave(this.teams.map((t) => this.teamMembers(t)));
      this.players.splice(0, this.players.length, ...seats);
    } else shuffle(this.players);
    this.dealerIndex = this.idx(dealerId);
  }

  // Sem tempo por vez (turnLimit desligado) o jogo espera o jogador da vez sem limite.
  // Se ele cair da conexao, qualquer um da partida pode mandar jogar por ele (forceAct).
  // Com turnLimit, cada vez nova (aposta ou jogada) começa um relógio de TURN_LIMIT: se acabar e
  // ainda for a mesma vez, o jogo joga por ele (autoAct forçado).
  setTurn(id) {
    this.turnId = id;
    this.clearTurnClock();
    if (!this.turnLimit || !id || this.finished) return;
    const seq = (this.turnSeq = (this.turnSeq || 0) + 1);
    this.turnDeadline = Date.now() + this.turnMs;
    this.turnTimer = setTimeout(() => this.turnTimeout(id, seq), this.turnMs);
  }

  clearTurnClock() {
    clearTimeout(this.turnTimer);
    this.turnTimer = null;
    this.turnDeadline = null;
  }

  // a vez some (vaza completa, fim de rodada/partida): o relógio para
  clearTurn() {
    this.turnId = null;
    this.clearTurnClock();
  }

  turnTimeout(id, seq) {
    this.turnTimer = null;
    if (this.destroyed || this.finished || this.turnId !== id || this.turnSeq !== seq) return;
    if (this.phase !== 'betting' && this.phase !== 'playing') return;
    const p = this.byId(id);
    this.emitEvent({ kind: 'turnTimeout', playerId: id, name: p ? p.name : '' });
    if (p) p.stats.timeouts += 1;
    this.autoAct(id, true);
  }

  // offDeadline: até quando quem caiu pode voltar antes de ser eliminado (server/room.js)
  // (jogo em duplas: antes de o lugar ir para o piloto automático)
  setConnected(id, connected, offDeadline = null) {
    const p = this.byId(id);
    if (!p) return;
    p.connected = connected;
    p.offDeadline = connected ? null : offDeadline;
    if (connected && p.autopilot) this.setAutopilot(id, false); // voltou: assume o lugar de novo
  }

  // Jogador que caiu e não voltou a tempo (server/room.js): sai da partida como eliminado. A rodada
  // continua sem ele: sai da ordem de apostas, a carta dele sai da vaza em andamento e, se era a vez
  // dele, ela passa adiante.
  // Jogo em duplas: ninguém sai sozinho (as vidas são da dupla); o lugar vai para o piloto automático.
  forfeit(id) {
    const p = this.byId(id);
    if (!p || !p.alive || this.finished) return false;
    if (this.teamMode) {
      if (!p.autopilot) this.setAutopilot(id, true);
      return true;
    }
    p.alive = false;
    p.lives = 0;
    p.eliminatedRound = this.roundNumber;
    const wasTurn = this.turnId === id;
    this.emitEvent({ kind: 'forfeit', playerId: id, name: p.name });
    if (this.alive.length <= 1) {
      this.endGame(this.alive);
      return true;
    }
    if (this.phase === 'betting') {
      const i = this.betOrder.indexOf(id);
      delete this.bets[id];
      this.betOrder = this.betOrder.filter((x) => x !== id);
      if (wasTurn) {
        // o próximo da ordem (ou, se ele era o último, todos já apostaram: começa a jogar)
        if (i < this.betOrder.length) this.setTurn(this.betOrder[i]);
        else {
          this.phase = 'playing';
          this.trickLeaderId = this.betOrder[0];
          this.setTurn(this.trickLeaderId);
        }
      }
    } else if (this.phase === 'trickWait') {
      // mesa completa esperando o veredito: a carta dele sai (a vaza segue completa sem ele)
      this.trick = this.trick.filter((t) => t.playerId !== id);
    } else if (this.phase === 'playing') {
      const before = this.trick.length;
      this.trick = this.trick.filter((t) => t.playerId !== id);
      if (this.trickLeaderId === id) this.trickLeaderId = this.nextAliveId(id);
      if (wasTurn || this.trick.length !== before) {
        // a vaza pode ter ficado completa sem ele
        if (this.trick.length >= this.trickPlayers.length) this.finishTrickPlays();
        else if (wasTurn) this.setTurn(this.trick.length ? this.nextTrickTurn(id) : this.trickLeaderId);
      }
    }
    this.changed();
    return true;
  }

  // force: o tempo da vez acabou (turnTimeout), joga mesmo com ele conectado
  autoAct(id, force = false) {
    if (this.finished || this.turnId !== id) return 'Não é a vez desse jogador.';
    const p = this.byId(id);
    if (!p || (p.connected && !force)) return 'O jogador da vez está conectado.';
    if (this.phase === 'betting') {
      const forbidden = this.forbiddenBet(id);
      const value = forbidden === 0 ? 1 : 0;
      return this.bet(id, value);
    }
    if (this.phase === 'playing') return this.play(id, 0);
    return 'Nada a fazer agora.';
  }

  betSum() {
    return Object.values(this.bets).reduce((a, b) => a + b, 0);
  }

  // Valor proibido para o ultimo apostador (a soma nao pode fechar o numero de cartas)
  forbiddenBet(id, ignoreIronHand = false) {
    if (this.phase !== 'betting') return null;
    if (this.roundFlags.noForbidden) return null;
    if (id !== this.betOrder[this.betOrder.length - 1]) return null;
    const p = this.byId(id);
    if (!ignoreIronHand && p && p.ironHand) return null;
    const f = this.cardsCount - this.betSum();
    return f >= 0 && f <= this.cardsCount ? f : null;
  }

  bet(id, value) {
    if (this.finished) return 'A partida acabou.';
    if (this.phase !== 'betting' || this.turnId !== id) return 'Não é sua vez de apostar.';
    if (!Number.isInteger(value) || value < 0 || value > this.cardsCount) return 'Aposta inválida.';
    if (this.forbiddenBet(id) === value) {
      return tx('Você não pode apostar {value}: a soma das apostas não pode fechar {cards}.', { value, cards: this.cardsCount });
    }
    this.bets[id] = value;
    const p = this.byId(id);
    if (p) p.ironHand = false;
    // Baile de Máscaras: o aviso vai para todos, então não leva o valor
    const secret = !!this.roundFlags.secretBets;
    this.emitEvent({ kind: 'bet', playerId: id, name: p.name, value: secret ? null : value, secret });

    const i = this.betOrder.indexOf(id);
    if (i < this.betOrder.length - 1) {
      this.setTurn(this.betOrder[i + 1]);
    } else {
      // todos apostaram: as máscaras caem
      if (secret) this.emitEvent({ kind: 'betsRevealed', bets: this.betOrder.map((x) => ({ playerId: x, name: this.byId(x).name, value: this.bets[x] })) });
      this.phase = 'playing';
      this.trickLeaderId = this.betOrder[0];
      this.setTurn(this.trickLeaderId);
    }
    this.changed();
    return null;
  }

  play(id, index) {
    if (this.finished) return 'A partida acabou.';
    if (this.phase !== 'playing' || this.turnId !== id) return 'Não é sua vez de jogar.';
    const hand = this.hands[id];
    if (!hand || !Number.isInteger(index) || index < 0 || index >= hand.length) return 'Carta inválida.';

    const [card] = hand.splice(index, 1);
    const play = { playerId: id, card };
    const p = this.byId(id);
    if (p && p.waveActive) {
      play.tieWin = true; // Grande Onda: vence os empates
      p.waveActive = false;
    }
    if ((p && p.disguiseActive) || this.roundFlags.blackout) {
      play.hidden = true; // Disfarce / Blecaute: virada para baixo até a mesa completar
      if (p && p.disguiseActive) {
        play.disguised = true;
        p.disguiseActive = false;
      }
    }
    this.trick.push(play);
    this.advanceTrick(id);
    return null;
  }

  // Quem está nesta vaza: os vivos.
  get trickPlayers() {
    return this.alive;
  }

  // Próximo da vez depois de `id`, pulando quem já jogou nesta vaza.
  // Quem adiantou o relógio (Relógio Adiantado) só joga quando todos os outros já jogaram.
  nextTrickTurn(id) {
    const played = new Set(this.trick.map((t) => t.playerId));
    let cur = id;
    let deferred = null;
    for (let guard = 0; guard < this.players.length; guard++) {
      cur = this.nextAliveId(cur);
      const p = this.byId(cur);
      if (played.has(cur)) continue;
      if (p.deferTrick === this.trickNumber) {
        if (!deferred) deferred = cur;
        continue;
      }
      return cur;
    }
    return deferred;
  }

  // Depois de uma carta: passa a vez ou fecha a vaza.
  advanceTrick(fromId) {
    if (this.trick.length < this.trickPlayers.length) {
      this.setTurn(this.nextTrickTurn(fromId));
      this.changed();
      return;
    }
    this.finishTrickPlays();
  }

  // todas as cartas na mesa: um instante para todo mundo olhar antes do veredito
  finishTrickPlays() {
    this.phase = 'trickWait';
    this.clearTurn();
    this.changed();
    this.schedule(() => this.revealTrick(), TRICK_REVEAL);
  }

  revealTrick() {
    // proteção: só decide com a vaza completa esperando o veredito
    if (this.phase !== 'trickWait' || this.trick.length < this.trickPlayers.length) return;
    const { winnerId, cancelledIds, tieWinId } = resolveTrick(this.trick, this.manilha, { reversed: !!this.roundFlags.reversed });
    if (winnerId) this.won[winnerId] += 1;
    const clash = winnerId ? this.manilhaClash(winnerId) : null;
    if (winnerId) this.byId(winnerId).stats.tricks += 1;
    // jogo em duplas: a manilha do próprio parceiro não conta como abatida
    if (clash) this.byId(winnerId).stats.kills += clash.victims.filter((v) => !this.sameTeam(v.playerId, winnerId)).length;
    for (const t of this.trick) if (t.card && this.manilha != null && t.card.rank === this.manilha) this.byId(t.playerId).stats.manilhas += 1;
    const jinx = this.teamMode ? this.findJinx(cancelledIds) : null;
    if (jinx) {
      for (const t of this.teams) if (jinx.teamIds.includes(t.id)) t.stats.jinxes += 1;
      for (const id of jinx.ids) this.byId(id).stats.jinxes += 1;
    }
    // tieWinId: a Grande Onda desempatou a vaza a favor dele; jinx: parceiros que se anularam
    this.lastTrick = { number: this.trickNumber, plays: this.trick.slice(), winnerId, cancelledIds, clash, tieWinId: tieWinId || null, jinx };
    this.phase = 'trickEnd';
    if (this.trickNumber === 1) this.firstTrickDone = true;
    this.emitEvent({
      kind: 'trick',
      winnerId,
      winnerName: winnerId ? this.byId(winnerId).name : null,
      cancelledIds,
      clash,
      tieWinId: tieWinId || null,
      jinx,
    });
    if (winnerId) this.restorePowerIfRanOver(winnerId);
    this.changed();
    this.schedule(() => this.afterTrick(winnerId, cancelledIds), clash ? CLASH_PAUSE : TRICK_PAUSE);
  }

  // JINX (jogo em duplas): parceiros jogaram cartas de mesma força no topo e se anularam. Agrupa as
  // cartas anuladas por força; um grupo com 2 ou mais da mesma dupla é JINX. Só festa, nunca culpa.
  // Devolve { teamIds, ids } ou null.
  findJinx(cancelledIds) {
    if (!cancelledIds.length) return null;
    const groups = new Map(); // força -> quem foi anulado com ela
    for (const t of this.trick) {
      if (!cancelledIds.includes(t.playerId)) continue;
      const s = this.str(t.card);
      if (!groups.has(s)) groups.set(s, []);
      groups.get(s).push(t.playerId);
    }
    const teamIds = new Set();
    const ids = new Set();
    for (const g of groups.values()) {
      const byTeam = new Map();
      for (const id of g) {
        const p = this.byId(id);
        if (!p || p.team == null) continue;
        if (!byTeam.has(p.team)) byTeam.set(p.team, []);
        byTeam.get(p.team).push(id);
      }
      for (const [team, members] of byTeam) {
        if (members.length < 2) continue;
        teamIds.add(team);
        for (const id of members) ids.add(id);
      }
    }
    return ids.size ? { teamIds: [...teamIds], ids: [...ids] } : null;
  }

  // Manilha matou manilha: quem levou a vaza jogou manilha e passou por cima da manilha de
  // outro jogador. O cliente toca a animação do baralho de quem venceu.
  manilhaClash(winnerId) {
    const isManilha = (t) => this.manilha != null && t.card.rank === this.manilha;
    const win = this.trick.find((t) => t.playerId === winnerId);
    if (!win || !isManilha(win)) return null;
    // só conta quem ficou abaixo do vencedor
    const winS = this.str(win.card);
    const victims = this.trick.filter((t) => t.playerId !== winnerId && isManilha(t) && this.str(t.card) < winS);
    if (!victims.length) return null;
    const w = this.byId(winnerId);
    return {
      skin: w.skin,
      winnerName: w.name,
      card: win.card,
      victims: victims.map((t) => ({ playerId: t.playerId, name: this.byId(t.playerId).name, card: t.card })),
    };
  }

  // Atropelou a manilha de alguém (venceu a vaza por cima da manilha de outro jogador):
  // quem já tinha gastado o poder pode usar de novo (qualquer um dos dois).
  // Jogo em duplas: passar por cima da manilha do próprio parceiro não conta.
  restorePowerIfRanOver(winnerId) {
    const p = this.byId(winnerId);
    if (!p || !p.powerUsed) return;
    const isManilha = (t) => this.manilha != null && t.card.rank === this.manilha;
    const win = this.trick.find((t) => t.playerId === winnerId);
    const winS = this.str(win.card);
    const victim = this.trick.find((t) => t.playerId !== winnerId && !this.sameTeam(t.playerId, winnerId) && isManilha(t) && this.str(t.card) < winS);
    if (!victim) return;
    p.powerUsed = null;
    this.emitEvent({ kind: 'powerRestored', playerId: p.id, name: p.name, victimId: victim.playerId, victimName: this.byId(victim.playerId).name });
  }

  afterTrick(winnerId, cancelledIds) {
    if (this.phase !== 'trickEnd') return;
    // vaza empatada: comeca quem jogou primeiro a carta empatada mais alta
    let nextLeader = winnerId || cancelledIds[0] || this.trickLeaderId;
    // quem começaria foi eliminado (caiu e não voltou): começa o próximo vivo
    const nl = this.byId(nextLeader);
    if (nl && !nl.alive) nextLeader = this.nextAliveId(nextLeader);
    // Estrela Guia: quem usou começa a próxima vaza, leve quem levar esta
    const lo = this.leadOverride;
    if (lo && lo.trick === this.trickNumber) {
      const g = this.byId(lo.id);
      if (g && g.alive) nextLeader = g.id;
      this.leadOverride = null;
    }
    this.trick = [];
    if (this.trickNumber >= this.cardsCount) return this.endRound();
    this.trickNumber += 1;
    this.phase = 'playing';
    this.trickLeaderId = nextLeader;
    this.setTurn(nextLeader);
    this.changed();
  }

  endRound() {
    if (this.teamMode) return this.endRoundTeams();
    const summary = [];
    const alive = this.alive;
    for (const p of alive) {
      const bet = this.bets[p.id];
      const won = this.won[p.id];
      const hit = bet === won;
      // Fúria Berserker: vaza a mais não custa vida
      let lost = p.berserkRound === this.roundNumber ? Math.max(0, bet - won) : Math.abs(bet - won);
      if (p.highStakesRound === this.roundNumber && !hit) lost *= 2; // Alta Aposta errada
      if (this.roundFlags.doubleLoss) lost *= 2; // Ragnarök
      p.lives -= lost;
      let gained = 0;
      if (hit && p.highStakesRound === this.roundNumber) gained += 1; // Alta Aposta: sem limite
      if (hit && this.roundFlags.fullMoon && p.lives + gained < this.startLives) gained += 1; // Lua Cheia
      p.lives += gained;
      p.stats.rounds += 1;
      if (hit) p.stats.hits += 1;
      p.stats.livesLost += lost;
      p.stats.livesGained += gained;
      summary.push({ id: p.id, name: p.name, bet, won, lost, gained, lives: p.lives, eliminated: p.lives <= 0 });
    }
    for (const p of alive) {
      if (p.lives <= 0) {
        p.alive = false;
        p.eliminatedRound = this.roundNumber;
      }
    }
    this.roundSummary = summary;
    this.teamSummary = null;
    this.roundSideBets = this.resolveSideBets(summary);
    this.phase = 'roundEnd';
    this.clearTurn();
    this.emitEvent({ kind: 'roundEnd', roundNumber: this.roundNumber, summary, sideBets: this.roundSideBets, teams: null });
    this.changed();
    this.schedule(() => this.nextRoundOrEnd(), ROUND_PAUSE);
  }

  // Fim de rodada no jogo em duplas: cada dupla perde |Σ apostas − Σ vazas| dos seus membros (a vaza
  // a mais de um cobre a que faltou ao outro). Poderes valem para a dupla toda, uma vez só:
  // Fúria Berserker → Alta Aposta errada (×2) → Ragnarök (×2); depois os ganhos (Alta Aposta, Lua Cheia).
  endRoundTeams() {
    const round = this.roundNumber;
    const sum = (list, f) => list.reduce((acc, p) => acc + f(p), 0);
    const results = new Map(); // dupla -> { lost, gained }
    const teamSummary = [];
    for (const t of this.teams) {
      const members = this.teamMembers(t).filter((p) => p.alive);
      if (!members.length) continue; // dupla que já saiu (última dupla de pé)
      const bet = sum(members, (p) => this.bets[p.id] || 0);
      const won = sum(members, (p) => this.won[p.id] || 0);
      const hit = bet === won;
      const highStakes = members.some((p) => p.highStakesRound === round);
      // Fúria Berserker (de qualquer um da dupla): vaza a mais não custa vida
      let lost = members.some((p) => p.berserkRound === round) ? Math.max(0, bet - won) : Math.abs(bet - won);
      if (highStakes && !hit) lost *= 2; // Alta Aposta errada: dobra uma vez só por dupla
      if (this.roundFlags.doubleLoss) lost *= 2; // Ragnarök
      t.lives -= lost;
      let gained = 0;
      if (hit && highStakes) gained += 1; // Alta Aposta: sem limite
      if (hit && this.roundFlags.fullMoon && t.lives + gained < t.startLives) gained += 1; // Lua Cheia
      t.lives += gained;
      for (const p of this.teamMembers(t)) p.lives = t.lives;

      // cobriu: a dupla cravou, mas alguém errou a própria aposta (quem fez a mais cobriu quem fez a menos)
      const over = members.filter((p) => this.won[p.id] > this.bets[p.id]);
      const under = members.filter((p) => this.won[p.id] < this.bets[p.id]);
      const covers = [];
      if (hit && under.length) {
        for (const a of over) {
          a.stats.covers += 1;
          t.stats.covers += 1;
          for (const b of under) covers.push({ byId: a.id, byName: a.name, forId: b.id, forName: b.name });
        }
      }
      // sintonia: cada um cravou a própria aposta
      const meld = members.every((p) => this.won[p.id] === this.bets[p.id]);
      if (hit) t.stats.exact += 1;
      if (meld) t.stats.melds += 1;
      for (const p of members) {
        p.stats.rounds += 1;
        if (this.bets[p.id] === this.won[p.id]) p.stats.hits += 1;
        p.stats.livesLost += lost;
        p.stats.livesGained += gained;
      }
      results.set(t.id, { lost, gained });
      teamSummary.push({
        teamId: t.id,
        name: tx(t.name),
        color: t.color,
        shape: t.shape,
        bet,
        won,
        lost,
        gained,
        lives: t.lives,
        hit,
        meld,
        broke: t.lives <= 0,
        covers,
      });
    }

    // uma linha por jogador, no formato de sempre (perdas, ganhos e vidas são os da dupla)
    // "última dupla de pé": a dupla zerada sai junta; "primeira dupla zerada": a partida acaba
    const knockOut = this.teamEnd === 'last';
    const summary = [];
    for (const p of this.alive) {
      const r = results.get(p.team) || { lost: 0, gained: 0 };
      summary.push({ id: p.id, name: p.name, bet: this.bets[p.id], won: this.won[p.id], lost: r.lost, gained: r.gained, lives: p.lives, eliminated: knockOut && p.lives <= 0, teamId: p.team });
    }
    if (knockOut) {
      for (const p of this.alive) {
        if (p.lives > 0) continue;
        p.alive = false;
        p.eliminatedRound = round;
      }
    }
    this.roundSummary = summary;
    this.teamSummary = teamSummary;
    this.roundSideBets = []; // sem palpite no jogo em duplas
    this.phase = 'roundEnd';
    this.clearTurn();
    this.emitEvent({ kind: 'roundEnd', roundNumber: round, summary, sideBets: this.roundSideBets, teams: teamSummary });
    this.changed();
    this.schedule(() => this.nextRoundOrEnd(), ROUND_PAUSE);
  }

  // A partida acabou? Cada um por si: sobrou um (ou ninguém). Duplas: "primeira dupla zerada" acaba
  // assim que alguma dupla zera; "última dupla de pé", quando sobra uma dupla (ou nenhuma).
  gameOver() {
    if (!this.teamMode) return this.alive.length <= 1;
    const live = this.liveTeams;
    if (this.teamEnd === 'first') return live.length <= 1 || this.teams.some((t) => t.lives <= 0);
    return live.length <= 1;
  }

  nextRoundOrEnd() {
    if (this.phase !== 'roundEnd') return;
    if (this.gameOver()) return this.endGame(this.alive);

    const max = this.computeMaxHand();
    // um passo na direção atual; ao passar do limite: fica nele, recomeça do outro lado ou vira
    const min = this.computeMinHand();
    let next = this.baseCards + this.direction;
    if (next > max || next < min) {
      if (this.atEnd === 'stay') next = this.direction > 0 ? max : min;
      else if (this.atEnd === 'restart') next = this.direction > 0 ? min : max;
      else {
        this.direction = -this.direction;
        next = this.baseCards + this.direction;
      }
    }
    this.baseCards = Math.max(min, Math.min(next, max));
    this.dealerIndex = this.nextAliveIndex(this.dealerIndex);
    this.startRound();
  }

  endGame(alive) {
    this.phase = 'gameEnd';
    this.clearTurn();
    if (this.teamMode) return this.endGameTeams();

    let winner = null;
    if (alive.length === 1) {
      winner = alive[0];
    } else {
      // todos cairam na mesma rodada: vence quem ficou com mais vidas (menos negativo)
      const lastRound = this.players.filter((p) => p.eliminatedRound === this.roundNumber);
      const best = Math.max(...lastRound.map((p) => p.lives));
      const tops = lastRound.filter((p) => p.lives === best);
      winner = tops.length === 1 ? tops[0] : null;
    }

    const ranking = this.players
      .slice()
      .sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (a.alive && b.alive) return b.lives - a.lives;
        if (a.eliminatedRound !== b.eliminatedRound) return b.eliminatedRound - a.eliminatedRound;
        return b.lives - a.lives;
      })
      .map((p, i) => ({ position: i + 1, id: p.id, name: p.name, lives: p.lives, alive: p.alive, skin: p.skin, stats: { ...p.stats } }));

    this.result = {
      winnerId: winner ? winner.id : null,
      winnerName: winner ? winner.name : null,
      ranking,
    };
    this.finished = true;
    this.emitEvent({ kind: 'gameEnd', winnerId: this.result.winnerId, winnerName: this.result.winnerName });
    this.changed();
    this.schedule(() => this.hooks.onEnd(this.result), GAME_END_PAUSE);
  }

  // Fim do jogo em duplas: vence a dupla com mais vidas (empate: vitória dividida, "Fusão!").
  // Com "última dupla de pé", quem ficou mais tempo na mesa vem antes (a dupla que caiu antes nunca
  // passa na frente de quem zerou depois, mesmo com menos negativo).
  endGameTeams() {
    const outRound = (t) => {
      const members = this.teamMembers(t);
      return members.some((p) => p.alive) ? this.roundNumber + 1 : Math.max(0, ...members.map((p) => p.eliminatedRound || 0));
    };
    const cmp = (a, b) => outRound(b) - outRound(a) || b.lives - a.lives;
    const sorted = this.teams.slice().sort(cmp);
    const winners = sorted.filter((t) => cmp(t, sorted[0]) === 0);
    const names = (t) =>
      this.teamMembers(t)
        .map((p) => p.name)
        .join(' & ');
    const winnerName =
      winners.length === 1
        ? tx('{team}: {names}', { team: tx(winners[0].name), names: names(winners[0]) })
        : tx(winners.map((t, i) => `{t${i}}`).join(' & '), Object.fromEntries(winners.map((t, i) => [`t${i}`, tx(t.name)])));
    const winnerIds = winners.flatMap((t) => t.memberIds);

    // quem é da mesma dupla divide a posição (1, 1, 3, 3...); duplas empatadas também
    const ranking = [];
    let position = 1;
    sorted.forEach((t, i) => {
      if (i > 0 && cmp(t, sorted[i - 1]) !== 0) position = ranking.length + 1;
      for (const p of this.teamMembers(t)) {
        ranking.push({ position, id: p.id, name: p.name, lives: p.lives, alive: p.alive, skin: p.skin, stats: { ...p.stats }, team: t.id });
      }
    });

    this.result = {
      winnerId: winnerIds[0] || null,
      winnerName,
      winnerIds,
      winnerTeamIds: winners.map((t) => t.id),
      merger: winners.length > 1,
      teams: sorted.map((t) => ({ id: t.id, name: tx(t.name), color: t.color, shape: t.shape, lives: t.lives, memberIds: t.memberIds.slice(), stats: { ...t.stats } })),
      ranking,
    };
    this.finished = true;
    this.emitEvent({
      kind: 'gameEnd',
      winnerId: this.result.winnerId,
      winnerName: this.result.winnerName,
      winnerIds: this.result.winnerIds,
      winnerTeamIds: this.result.winnerTeamIds,
      merger: this.result.merger,
    });
    this.changed();
    this.schedule(() => this.hooks.onEnd(this.result), GAME_END_PAUSE);
  }

  // ---------- poderes ----------
  inRound() {
    return ROUND_PHASES.includes(this.phase) && !this.finished;
  }

  canUsePower(p, kind) {
    if (!p || !p.powers || p.powerUsed || !p.alive || this.finished) return false;
    const def = p.powers[kind];
    if (!def) return false;
    if (kind === 'global') return this.inRound();
    const myTurn = this.turnId === p.id;
    const notBet = this.bets[p.id] === undefined;
    switch (def.id) {
      case 'maoDeFerro':
        return this.phase === 'betting' && myTurn && this.forbiddenBet(p.id, true) != null;
      case 'recarga':
        return this.phase === 'betting' && notBet && this.cardsCount > 1 && this.deck.length >= this.cardsCount;
      case 'closeWorld':
        return this.phase === 'betting' && notBet && this.blind;
      case 'jimbo':
        return this.inRound();
      case 'altaAposta':
        return this.phase === 'betting' && notBet && p.highStakesRound !== this.roundNumber;
      case 'grandeOnda':
        return this.phase === 'playing' && myTurn && !p.waveActive && (this.hands[p.id] || []).length > 0;
      case 'rodaFortuna':
        return this.phase === 'betting' && notBet && this.deck.length >= 1 && (this.hands[p.id] || []).length > 0;
      case 'relogio': {
        // sobra alguém (que não adiantou o relógio) para jogar antes dele nesta vaza
        if (this.phase !== 'playing' || !myTurn || p.deferTrick === this.trickNumber) return false;
        const played = new Set(this.trick.map((t) => t.playerId));
        return this.trickPlayers.some((q) => q.id !== p.id && !played.has(q.id) && q.deferTrick !== this.trickNumber);
      }
      case 'berserker':
        return this.inRound() && p.berserkRound !== this.roundNumber && !this.lastTrickKnown();
      case 'olhoHorus': {
        if (!this.inRound() || (p.horus && p.horus.round === this.roundNumber)) return false;
        const t = this.nextAliveId(p.id);
        return t !== p.id && (this.hands[t] || []).length > 0;
      }
      case 'estrelaGuia':
        return (
          ['playing', 'trickWait', 'trickEnd'].includes(this.phase) &&
          this.trickNumber < this.cardsCount &&
          p.leadNextTrick !== this.trickNumber
        );
      case 'disfarce':
        return this.phase === 'playing' && myTurn && !p.disguiseActive && (this.hands[p.id] || []).length > 0;
      default:
        return false;
    }
  }

  // ---------- Jimbo: troca a vira por uma carta da mão ----------
  // Na rodada seguinte à que armou, na sua vez de apostar (antes de apostar). A manilha passa a
  // ser a carta seguinte à nova vira, para todos. Com a vira escondida (Eclipse) passa para a rodada seguinte.
  canJimbo(p) {
    return (
      !!p &&
      p.alive &&
      !this.finished &&
      p.jimboRound === this.roundNumber &&
      this.phase === 'betting' &&
      this.turnId === p.id &&
      this.bets[p.id] === undefined &&
      !!this.vira &&
      this.manilha != null &&
      (this.hands[p.id] || []).length > 0
    );
  }

  jimboSwap(id, index) {
    const p = this.byId(id);
    if (!this.canJimbo(p)) return 'Agora não dá para usar o Jimbo.';
    const hand = this.hands[id];
    if (!Number.isInteger(index) || index < 0 || index >= hand.length) return 'Carta inválida.';
    const oldVira = this.vira;
    this.vira = hand[index];
    hand[index] = oldVira;
    this.manilha = nextRank(this.vira.rank);
    p.jimboRound = null;
    if (this.roundFlags.poker) p.pokerHand = tx(poker.evaluate(hand).name);
    this.emitEvent({ kind: 'jimbo', playerId: id, name: p.name, oldVira, vira: this.vira, manilha: this.manilha });
    this.changed();
    return null;
  }

  // A última vaza da rodada já tem todas as cartas na mesa (ou já foi decidida).
  lastTrickOnTable() {
    return this.trickNumber >= this.cardsCount && (this.phase === 'trickWait' || this.phase === 'trickEnd');
  }

  // O resultado da última vaza já é conhecido: está toda na mesa ou só falta o último jogador,
  // cuja carta é forçada.
  lastTrickKnown() {
    if (this.lastTrickOnTable()) return true;
    return this.trickNumber >= this.cardsCount && this.phase === 'playing' && this.trick.length >= this.trickPlayers.length - 1;
  }

  usePower(id, kind) {
    const p = this.byId(id);
    if (!p || !p.powers) return 'Seu baralho não tem poderes.';
    if (p.powerUsed) return 'Você já usou seu poder nesta partida (só um dos dois por partida).';
    const def = p.powers[kind];
    if (!def) return 'Poder inválido.';
    if (!this.canUsePower(p, kind)) return tx('Agora não dá: {when}', { when: tx(def.when) });

    const emit = (detail) => {
      p.powerUsed = kind;
      p.stats.powers += 1;
      this.emitEvent({ kind: 'power', scope: kind, playerId: id, name: p.name, powerId: def.id, powerName: tx(def.name), icon: def.icon, detail });
      this.changed();
      return null;
    };

    if (kind === 'global') {
      this.nextMods.push({ id: def.id, name: def.name, icon: def.icon, by: id, byName: p.name });
      const pos = this.nextMods.length;
      return emit(pos === 1 ? tx('vale na próxima rodada') : tx('na fila: entra daqui a {n} rodadas', { n: pos }));
    }

    switch (def.id) {
      case 'maoDeFerro':
        p.ironHand = true;
        return emit(tx('pode fechar a soma das apostas'));
      case 'recarga': {
        const n = this.hands[id].length;
        this.hands[id] = this.deck.splice(0, n);
        if (this.roundFlags.poker) p.pokerHand = tx(poker.evaluate(this.hands[id]).name);
        return emit(tx('trocou {n} carta(s) da mão', { n }));
      }
      case 'closeWorld':
        p.peekOwn = true;
        return emit(tx('viu a própria carta na rodada cega'));
      case 'jimbo':
        p.jimboRound = this.roundNumber + 1;
        return emit(tx('na próxima rodada, na vez de apostar, pode trocar a vira por uma carta da mão'));
      case 'altaAposta':
        p.highStakesRound = this.roundNumber;
        return emit(tx('se cravar a aposta ganha 1 vida; se errar, perde o dobro'));
      case 'grandeOnda':
        p.waveActive = true;
        return emit(tx('a próxima carta dele vence os empates'));
      case 'rodaFortuna': {
        // sai a mais fraca (pela força desta rodada; no Eclipse sem contar a manilha, que ninguém
        // vê ainda); entra a carta de cima do monte. A que saiu fica fora do jogo.
        const hand = this.hands[id];
        const s = (c) => (this.viraHidden ? strength(c, null, { reversed: !!this.roundFlags.reversed }) : this.str(c));
        let w = 0;
        for (let i = 1; i < hand.length; i++) if (s(hand[i]) < s(hand[w])) w = i;
        hand[w] = this.deck.shift();
        if (this.roundFlags.poker) p.pokerHand = tx(poker.evaluate(hand).name);
        return emit(tx('trocou a carta mais fraca da mão por uma do monte'));
      }
      case 'relogio': {
        // passa a vez agora e joga depois de todos nesta vaza
        p.deferTrick = this.trickNumber;
        const next = this.nextTrickTurn(id);
        if (this.trickLeaderId === id && !this.trick.length) this.trickLeaderId = next;
        this.setTurn(next);
        return emit(tx('passou a vez: joga por último nesta vaza'));
      }
      case 'berserker':
        p.berserkRound = this.roundNumber;
        return emit(tx('nesta rodada só perde vida se fizer menos vazas do que apostou'));
      case 'olhoHorus': {
        const t = this.byId(this.nextAliveId(id));
        p.horus = { round: this.roundNumber, targetId: t.id };
        return emit(tx('está vendo a mão de {name} até o fim da rodada', { name: t.name }));
      }
      case 'estrelaGuia':
        p.leadNextTrick = this.trickNumber;
        this.leadOverride = { id, trick: this.trickNumber };
        return emit(tx('começa a próxima vaza, leve quem levar esta'));
      case 'disfarce':
        p.disguiseActive = true;
        return emit(tx('a próxima carta dele vai virada para baixo'));
      default:
        return 'Poder desconhecido.';
    }
  }

  powerView(p) {
    if (!p.powers) return null;
    const view = (kind) => {
      const def = p.powers[kind];
      return def ? { id: def.id, name: tx(def.name), icon: def.icon, desc: tx(def.desc), when: tx(def.when), ready: this.canUsePower(p, kind) } : null;
    };
    return { used: p.powerUsed, personal: view('personal'), global: view('global') };
  }

  // ---------- visao por jogador ----------
  // spectator: quem assiste de fora (está na sala, não na partida) não vê mão nenhuma, nem na rodada
  // virada para baixo (senão poderia contar aos jogadores as cartas deles); só o Alinhamento abre
  viewFor(viewerId, { spectator = false } = {}) {
    const blind = this.blind;
    const dealer = this.players[this.dealerIndex];
    const viraHidden = this.viraHidden; // Eclipse
    const secretBets = this.phase === 'betting' && !!this.roundFlags.secretBets; // Baile de Máscaras
    const viewer = this.byId(viewerId);
    // Olho de Hórus: quem está vendo a mão do próximo nesta rodada
    const horusTarget = viewer && viewer.horus && viewer.horus.round === this.roundNumber ? viewer.horus.targetId : null;
    const inPlay = ['playing', 'trickWait', 'trickEnd'].includes(this.phase);
    return {
      phase: this.phase,
      teamMode: this.teamMode,
      teamTalk: this.teamTalk,
      teams: this.teamsView(viewerId, secretBets),
      roundNumber: this.roundNumber,
      cardsCount: this.cardsCount,
      trickNumber: this.trickNumber,
      maxHand: this.computeMaxHand(),
      startLives: this.startLives,
      blind,
      dealerId: dealer ? dealer.id : null,
      turnId: this.turnId,
      // tempo por vez: quanto falta (ms) para o jogo jogar pelo jogador da vez (null: sem limite)
      turnLeftMs: this.turnId && this.turnDeadline ? Math.max(0, this.turnDeadline - Date.now()) : null,
      trickLeaderId: this.trickLeaderId,
      vira: viraHidden ? null : this.vira,
      manilha: viraHidden ? null : this.manilha,
      viraHidden,
      betSum: secretBets ? null : this.betSum(),
      forbiddenBet: secretBets || !this.turnId ? null : this.forbiddenBet(this.turnId),
      roundMod: this.roundMod ? modView(this.roundMod) : null,
      queuedMods: this.nextMods.map(modView),
      roundFlags: this.roundFlags,
      players: this.players.map((p) => {
        const hand = this.hands[p.id] || [];
        // rodada cega: ninguém vê a própria carta (salvo Close the World).
        // Na rodada virada para baixo cada um vê as mãos dos outros (e não a própria); com o
        // Layer 13 (cega para todos) as dos outros também ficam escondidas.
        // Alinhamento abre todas as mãos (inclusive a própria); Olho de Hórus abre a do alvo.
        // Jogo em duplas: na rodada virada para baixo (Rodada da Confiança) a do parceiro também fica
        // escondida; parceiro bot mostra a mão (opção botPartnerHand), menos em rodada cega.
        const partner = this.teamMode && !!viewerId && p.id !== viewerId && this.sameTeam(p.id, viewerId);
        const reveal =
          !!this.roundFlags.openHands ||
          (!spectator &&
            (p.id === viewerId
              ? !blind || p.peekOwn
              : (this.blindRound && !partner) || p.id === horusTarget || (partner && this.botPartnerHand && p.bot && !blind)));
        const hasBet = this.bets[p.id] !== undefined;
        return {
          id: p.id,
          name: p.name,
          lives: p.lives,
          alive: p.alive,
          connected: p.connected,
          // quanto falta (ms) para quem caiu voltar antes de ser eliminado (duplas: antes do piloto automático)
          offLeftMs: !p.connected && p.alive && p.offDeadline && !p.autopilot ? Math.max(0, p.offDeadline - Date.now()) : null,
          skin: p.skin,
          team: p.team,
          bot: p.bot,
          autopilot: p.autopilot,
          eliminatedRound: p.eliminatedRound,
          bet: secretBets && p.id !== viewerId ? null : this.bets[p.id] ?? null,
          hasBet,
          won: this.won[p.id] ?? 0,
          hand: reveal ? hand : hand.map(() => null),
          // na rodada cega o nome da mão entregaria a carta escondida
          pokerHand: p.id === viewerId && reveal ? p.pokerHand : null,
          canJimbo: p.id === viewerId && this.canJimbo(p),
          powers: this.powerView(p),
          flags: {
            ironHand: p.ironHand,
            peekOwn: p.peekOwn,
            // armado para rodada futura, ou para esta enquanto ainda não apostou
            jimbo: p.jimboRound != null && (p.jimboRound > this.roundNumber || (p.jimboRound === this.roundNumber && this.bets[p.id] === undefined)),
            highStakes: p.highStakesRound === this.roundNumber,
            wave: p.waveActive,
            deferred: p.deferTrick === this.trickNumber && this.phase === 'playing' && !this.trick.some((t) => t.playerId === p.id),
            berserk: p.berserkRound === this.roundNumber,
            horus: !!p.horus && p.horus.round === this.roundNumber,
            leadNext: !!this.leadOverride && this.leadOverride.id === p.id && this.leadOverride.trick === this.trickNumber && inPlay,
            disguise: p.disguiseActive,
          },
        };
      }),
      // Disfarce / Blecaute: carta dos outros virada para baixo até a mesa completar (trickWait)
      trick:
        this.phase === 'playing'
          ? this.trick.map((t) => {
              if (!t.hidden || t.playerId === viewerId) return t;
              const h = { playerId: t.playerId, card: null, hidden: true };
              if (t.tieWin) h.tieWin = true;
              return h;
            })
          : this.trick,
      lastTrick: this.lastTrick,
      roundSummary: this.roundSummary,
      teamSummary: this.phase === 'roundEnd' ? this.teamSummary : null,
      roundSideBets: this.phase === 'roundEnd' ? this.roundSideBets : [],
      sideBet: this.sideBetView(viewerId),
      options: {
        maxHand: this.maxHand,
        minHand: this.minHand,
        order: this.order,
        atEnd: this.atEnd,
        blind: this.blindOn,
        blindAt: this.blindAt,
        turnLimit: this.turnLimit,
        turnSeconds: this.turnMs / 1000,
        env: this.env,
        teams: this.teamMode ? 'pairs' : 'off',
        teamEnd: this.teamEnd,
        teamTalk: this.teamTalk,
        botPartnerHand: this.botPartnerHand,
      },
      result: this.result,
    };
  }

  // Barra das duplas como quem está vendo enxerga: soma das apostas que ele pode ver (Baile de
  // Máscaras esconde as dos outros, até a do parceiro), vazas feitas e quanto falta.
  teamsView(viewerId, secretBets) {
    if (!this.teamMode) return null;
    return this.teams.map((t) => {
      const members = this.teamMembers(t);
      // quem recebeu cartas nesta rodada (inclusive a dupla que acabou de zerar, no fim da rodada)
      const dealt = members.filter((p) => this.won[p.id] !== undefined);
      const withBet = dealt.filter((p) => this.bets[p.id] !== undefined);
      const shown = withBet.filter((p) => !secretBets || p.id === viewerId);
      const betsKnown = dealt.length > 0 && shown.length === dealt.length;
      const bet = shown.length ? shown.reduce((acc, p) => acc + this.bets[p.id], 0) : null;
      const won = dealt.reduce((acc, p) => acc + this.won[p.id], 0);
      return {
        id: t.id,
        name: tx(t.name),
        color: t.color,
        shape: t.shape,
        memberIds: t.memberIds.slice(),
        lives: t.lives,
        startLives: t.startLives,
        alive: members.some((p) => p.alive),
        bet,
        betsIn: withBet.length,
        betsKnown,
        won,
        need: betsKnown ? bet - won : null,
      };
    });
  }

  // palpite de quem está vendo (o alvo dos outros é segredo até o fim da rodada)
  sideBetView(viewerId) {
    const p = this.byId(viewerId);
    if (!p) return null;
    return {
      used: p.sideBetUsed,
      can: this.canSideBet(p),
      targetId: p.sideBet ? p.sideBet.targetId : null,
      bonusNext: p.bonusLifeNext,
    };
  }
}

module.exports = Game;
