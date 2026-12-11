'use strict';

const crypto = require('crypto');
const Game = require('./game');
const SKINS = require('../public/skins.js');
const { tx } = require('../public/i18n.js');

const MAX_PLAYERS = 8;
const MIN_PLAYERS = 2;
// cartas por rodada: o líder escolhe o máximo (o jogo ainda limita pelo tamanho do baralho)
const HAND_MIN = 1;
const HAND_MAX = 13;
// sequência das rodadas: crescente (do mínimo ao máximo) ou decrescente (do máximo ao mínimo), e
// o que fazer ao chegar no fim: fica no limite, recomeça do outro lado ou vira e volta
const ORDERS = ['up', 'down'];
const AT_END = ['stay', 'restart', 'bounce'];
// tempo por vez, em segundos: de 5 s a 5 min, de 5 em 5
const TURN_SEC_MIN = 5;
const TURN_SEC_MAX = 300;
const TURN_SEC_STEP = 5;
// ambiente em volta da mesa (public/env.js): sorteado a cada partida, escuro ou um dos lugares
const ENVS = ['park', 'office', 'classroom', 'beach', 'bar', 'bbq', 'camp', 'casino'];
const ENV_CHOICES = ['random', 'dark', ...ENVS];
// chat: tamanho do histórico, tamanho da mensagem e intervalo mínimo entre mensagens do mesmo jogador
const CHAT_KEEP = 200;
const CHAT_MAX = 200;
const CHAT_GAP_MS = 700;
// vidas por jogador: escolha livre do líder dentro deste intervalo
const LIVES_MIN = 1;
const LIVES_MAX = 30;
// todo mundo da partida caiu (ou recarregou a página): a mesa espera este tempo antes de acabar
const ABANDON_MS = 2 * 60 * 1000;
// quem cai no meio da partida tem este tempo para voltar; depois é eliminado
const OFFLINE_MS = 90 * 1000;

// bots que o líder adiciona no lobby (server/ai.js joga por eles)
const BOT_KINDS = ['static', 'claude'];
const BOT_NAMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabi', 'Hugo'];

function sanitizeName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, 16);
  return name.length ? name : null;
}

// Uma sala de jogo (o servidor guarda várias: server/index.js).
class Room {
  constructor(hooks) {
    this.hooks = hooks; // { onChange, onEvent }
    this.players = []; // ordem de entrada = ordem de assento; players[0] e o lider
    this.phase = 'lobby'; // lobby | game
    this.game = null;
    this.lives = 5;
    this.chat = []; // histórico do chat (as últimas CHAT_KEEP mensagens)
    this.chatSeq = 0;
    // padrão: 5 vidas (acima), cartas de 1 a 5, crescente, vira e volta, rodada cega com 1 carta
    // blind: tem rodada virada para baixo; turnLimit: 1min30 por vez para apostar ou jogar
    this.options = { maxHand: 5, minHand: 1, order: 'up', atEnd: 'bounce', blind: true, blindAt: 1, turnLimit: true, turnSeconds: 90, env: 'random' };
  }

  // Líder: o primeiro da ordem que está conectado (se ele cair, a liderança passa adiante).
  // Bot nunca é líder.
  get leader() {
    return this.players.find((p) => p.connected && !p.bot) || this.players.find((p) => !p.bot) || null;
  }

  // alguém de verdade conectado (bots não contam: sem gente a sala não joga sozinha)
  get hasHumans() {
    return this.players.some((p) => p.connected && !p.bot);
  }

  addBot(player, kind) {
    if (player !== this.leader) return 'Só o líder pode adicionar bots.';
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    if (!BOT_KINDS.includes(kind)) return 'Tipo de bot inválido.';
    if (this.players.length >= MAX_PLAYERS) return tx('A sala está cheia (máximo de {max} jogadores).', { max: MAX_PLAYERS });
    const free = BOT_NAMES.filter((n) => !this.players.some((p) => p.name.toLowerCase() === `bot ${n}`.toLowerCase()));
    const skins = SKINS.list.filter((s) => SKINS.isSelectable(s.id));
    this.players.push({
      id: crypto.randomUUID(),
      token: null,
      name: this.uniqueName(`Bot ${free[0] || BOT_NAMES[0]}`),
      ready: true,
      connected: true,
      inGame: false,
      skin: skins.length ? skins[Math.floor(Math.random() * skins.length)].id : SKINS.DEFAULT,
      ws: null,
      bot: kind,
    });
    return null;
  }

  removeBot(player, botId) {
    if (player !== this.leader) return 'Só o líder pode remover bots.';
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    const bot = this.players.find((p) => p.id === botId && p.bot);
    if (!bot) return 'Bot não encontrado.';
    this.players = this.players.filter((p) => p !== bot);
    return null;
  }

  setBotKind(player, botId, kind) {
    if (player !== this.leader) return 'Só o líder pode alterar os bots.';
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    if (!BOT_KINDS.includes(kind)) return 'Tipo de bot inválido.';
    const bot = this.players.find((p) => p.id === botId && p.bot);
    if (!bot) return 'Bot não encontrado.';
    bot.bot = kind;
    return null;
  }

  // baralho pedido, se estiver disponível; senão o padrão
  allowedSkin(skinId) {
    return SKINS.isSelectable(skinId) ? skinId : SKINS.DEFAULT;
  }

  findBySocket(ws) {
    return this.players.find((p) => p.ws === ws) || null;
  }

  uniqueName(name) {
    let candidate = name;
    let n = 2;
    while (this.players.some((p) => p.name.toLowerCase() === candidate.toLowerCase())) {
      candidate = `${name.slice(0, 13)} ${n++}`;
    }
    return candidate;
  }

  join(ws, rawName, token, skinId) {
    // reconexao (refresh da pagina)
    if (token) {
      const existing = this.players.find((p) => p.token === token);
      if (existing) {
        if (existing.ws && existing.ws !== ws && existing.ws.readyState === 1) {
          existing.ws.close(4000, 'replaced');
        }
        existing.ws = ws;
        existing.connected = true;
        if (!existing.skin) existing.skin = this.allowedSkin(skinId);
        if (this.game && existing.inGame) this.game.setConnected(existing.id, true);
        clearTimeout(existing.offTimer); // voltou a tempo
        existing.offTimer = null;
        clearTimeout(this.abandonTimer); // alguém da partida voltou
        return { ok: true, player: existing, reconnected: true };
      }
    }

    if (this.findBySocket(ws)) return { ok: false, error: 'Você já está na sala.' };
    const name = sanitizeName(rawName);
    if (!name) return { ok: false, error: 'Nome inválido. Use de 1 a 16 caracteres.' };
    if (this.players.length >= MAX_PLAYERS) {
      return { ok: false, error: tx('A sala está cheia (máximo de {max} jogadores).', { max: MAX_PLAYERS }) };
    }

    const player = {
      id: crypto.randomUUID(),
      token: crypto.randomBytes(16).toString('hex'),
      name: this.uniqueName(name),
      ready: false,
      connected: true,
      inGame: false,
      skin: this.allowedSkin(skinId),
      ws,
    };
    this.players.push(player);
    return { ok: true, player, reconnected: false };
  }

  // partida sem nenhum humano dela conectado: agenda o fim (cancelado se alguém voltar)
  checkAbandoned() {
    if (this.players.some((q) => q.inGame && q.connected && !q.bot)) return;
    clearTimeout(this.abandonTimer);
    this.abandonTimer = setTimeout(() => {
      if (this.phase === 'game' && !this.players.some((q) => q.inGame && q.connected && !q.bot)) this.finishGame();
    }, ABANDON_MS);
  }

  // Roubar a liderança (só com a chave secreta, conferida em server/index.js): quem pede vai para o
  // começo da fila, e o líder é sempre o primeiro conectado da fila
  stealLeader(player) {
    if (player.bot) return 'Bot não pode ser líder.';
    if (player === this.leader) return 'Você já é o líder.';
    this.players = [player, ...this.players.filter((p) => p !== player)];
    return null;
  }

  // quem recarregou a página no lobby volta para o lugar que tinha na fila
  restoreSeat(player, seat) {
    if (this.phase !== 'lobby' || !Number.isInteger(seat)) return;
    const i = this.players.indexOf(player);
    if (i < 0) return;
    this.players.splice(i, 1);
    this.players.splice(Math.min(seat, this.players.length), 0, player);
  }

  // Desconexao ou saida voluntaria.
  disconnect(ws) {
    const p = this.findBySocket(ws);
    if (!p) return null;
    p.seat = this.players.indexOf(p); // lugar na fila (para restoreSeat)
    p.ws = null;
    p.connected = false;
    if (this.phase === 'game' && p.inGame) {
      // continua na partida; a mesa espera ele voltar (ou alguem joga por ele: forceAct)
      this.game.setConnected(p.id, false, Date.now() + OFFLINE_MS);
      // não voltou a tempo: está fora da partida
      clearTimeout(p.offTimer);
      const game = this.game;
      p.offTimer = setTimeout(() => {
        p.offTimer = null;
        if (this.game === game && !p.connected && p.inGame) game.forfeit(p.id);
      }, OFFLINE_MS);
      // ninguém da partida conectado (bots e espectadores não seguram a mesa): acaba se ninguém
      // voltar a tempo (um F5 de quem joga sozinho com bots não pode encerrar a partida)
      this.checkAbandoned();
    } else {
      this.players = this.players.filter((q) => q !== p);
      // espectador que sai também pode deixar a partida sem ninguém de verdade
      if (this.phase === 'game') this.checkAbandoned();
    }
    return p;
  }

  // sala sem gente: tira os bots (server/index.js chama na hora, se o último saiu pelo botão, ou
  // depois da tolerância de reconexão, se ele só caiu ou recarregou a página)
  removeBotsIfEmpty() {
    if (this.hasHumans || this.phase !== 'lobby') return false;
    const before = this.players.length;
    this.players = this.players.filter((q) => !q.bot);
    return this.players.length !== before;
  }

  setReady(player, ready) {
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    player.ready = !!ready;
    return null;
  }

  setSkin(player, skinId) {
    if (this.phase !== 'lobby') return 'Troque o baralho no lobby, entre uma partida e outra.';
    if (!SKINS.isSelectable(skinId)) return 'Esse baralho não está disponível.';
    player.skin = skinId;
    return null;
  }

  setLives(player, lives) {
    if (player !== this.leader) return 'Só o líder pode alterar as vidas.';
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    if (!Number.isInteger(lives) || lives < LIVES_MIN || lives > LIVES_MAX) {
      return tx('Escolha de {min} a {max} vidas.', { min: LIVES_MIN, max: LIVES_MAX });
    }
    this.lives = lives;
    return null;
  }

  // opções da partida (só o líder, no lobby). Aceita parte dos campos.
  setOptions(player, opts) {
    if (player !== this.leader) return 'Só o líder pode alterar as opções da partida.';
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    const next = Object.assign({}, this.options);
    if (opts.maxHand !== undefined) {
      const n = Number(opts.maxHand);
      if (!Number.isInteger(n) || n < HAND_MIN || n > HAND_MAX) return tx('Máximo de cartas: de {min} a {max}.', { min: HAND_MIN, max: HAND_MAX });
      next.maxHand = n;
    }
    if (opts.minHand !== undefined) {
      const n = Number(opts.minHand);
      if (!Number.isInteger(n) || n < HAND_MIN || n > HAND_MAX) return tx('Mínimo de cartas: de {min} a {max}.', { min: HAND_MIN, max: HAND_MAX });
      next.minHand = n;
    }
    if (opts.order !== undefined) {
      if (!ORDERS.includes(opts.order)) return 'Sequência inválida.';
      next.order = opts.order;
    }
    if (opts.atEnd !== undefined) {
      if (!AT_END.includes(opts.atEnd)) return 'Opção de fim de sequência inválida.';
      next.atEnd = opts.atEnd;
    }
    if (opts.blindAt !== undefined) {
      const n = Number(opts.blindAt);
      if (!Number.isInteger(n) || n < HAND_MIN || n > HAND_MAX) return tx('Rodada virada para baixo: de {min} a {max} cartas.', { min: HAND_MIN, max: HAND_MAX });
      next.blindAt = n;
    }
    if (opts.blind !== undefined) {
      if (typeof opts.blind !== 'boolean') return 'Opção de rodada virada para baixo inválida.';
      next.blind = opts.blind;
    }
    if (opts.turnLimit !== undefined) {
      if (typeof opts.turnLimit !== 'boolean') return 'Opção de tempo por vez inválida.';
      next.turnLimit = opts.turnLimit;
    }
    if (opts.turnSeconds !== undefined) {
      const n = Number(opts.turnSeconds);
      if (!Number.isInteger(n) || n < TURN_SEC_MIN || n > TURN_SEC_MAX || n % TURN_SEC_STEP)
        return tx('Tempo por vez: de {min} a {max} segundos.', { min: TURN_SEC_MIN, max: TURN_SEC_MAX });
      next.turnSeconds = n;
    }
    if (opts.env !== undefined) {
      if (!ENV_CHOICES.includes(opts.env)) return 'Ambiente inválido.';
      next.env = opts.env;
    }
    if (next.minHand > next.maxHand) return 'O mínimo de cartas não pode passar do máximo.';
    // a rodada virada para baixo fica sempre entre o mínimo e o máximo (inclusive)
    next.blindAt = Math.max(next.minHand, Math.min(next.maxHand, next.blindAt));
    this.options = next;
    return null;
  }

  // Mensagem de chat: carimbada com a rodada e a vaza do momento (ou "lobby" fora da partida).
  addChat(player, raw) {
    if (!player) return { error: 'Entre na sala para conversar.' };
    if (typeof raw !== 'string') return { error: 'Mensagem inválida.' };
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
    if (!text) return { error: 'Mensagem vazia.' };
    const now = Date.now();
    if (player.lastChatAt && now - player.lastChatAt < CHAT_GAP_MS) return { error: 'Calma: espere um pouco para mandar outra mensagem.' };
    player.lastChatAt = now;
    const g = this.game && player.inGame ? this.game : null;
    const msg = {
      id: ++this.chatSeq,
      playerId: player.id,
      name: player.name,
      skin: player.skin,
      text,
      at: now,
      // onde a mensagem foi mandada: rodada, vaza e fase (apostas, jogadas, fim da rodada...)
      round: g ? g.roundNumber : null,
      trick: g ? g.trickNumber : null,
      phase: g ? g.phase : 'lobby',
    };
    this.chat.push(msg);
    if (this.chat.length > CHAT_KEEP) this.chat.splice(0, this.chat.length - CHAT_KEEP);
    return { msg };
  }

  startBlock() {
    if (this.phase !== 'lobby') return 'Partida em andamento.';
    if (this.players.length < MIN_PLAYERS) return tx('Faltam jogadores (mínimo {min}).', { min: MIN_PLAYERS });
    const notReady = this.players.filter((p) => p !== this.leader && !p.ready);
    if (notReady.length) return tx('Aguardando: {names}', { names: notReady.map((p) => p.name).join(', ') });
    return null;
  }

  start(player) {
    if (player !== this.leader) return 'Só o líder pode começar a partida.';
    const block = this.startBlock();
    if (block) return block;

    this.phase = 'game';
    for (const p of this.players) p.inGame = true;
    this.game = new Game(
      this.players.map((p) => ({ id: p.id, name: p.name, connected: p.connected, skin: p.skin })),
      {
        lives: this.lives,
        maxHand: this.options.maxHand,
        minHand: this.options.minHand,
        order: this.options.order,
        atEnd: this.options.atEnd,
        blind: this.options.blind !== false,
        blindAt: this.options.blindAt,
        turnLimit: this.options.turnLimit !== false,
        turnSeconds: this.options.turnSeconds || 90,
        // "sorteado": cada partida cai num lugar diferente, igual para todos
        env: this.options.env === 'random' ? ENVS[Math.floor(Math.random() * ENVS.length)] : this.options.env,
      },
      {
        onChange: () => this.hooks.onChange(),
        onEvent: (evt) => this.hooks.onEvent(evt),
        onEnd: () => this.finishGame(),
      }
    );
    // aviso de início antes do da rodada 1 (senão o navegador anima e toca o começo duas vezes)
    this.hooks.onEvent({ kind: 'gameStart' });
    this.game.start();
    return null;
  }

  usePower(player, kind) {
    if (!this.game || !player.inGame) return 'Não há partida em andamento.';
    return this.game.usePower(player.id, kind === 'global' ? 'global' : 'personal');
  }

  // Qualquer jogador conectado da partida joga por quem caiu da conexao e esta travando a mesa.
  forceAct(player) {
    if (!this.game) return 'Não há partida em andamento.';
    if (!player.inGame || !player.connected) return 'Só quem está na partida pode jogar por um jogador ausente.';
    const turnId = this.game.turnId;
    if (!turnId) return 'Nenhum jogador está na vez agora.';
    return this.game.autoAct(turnId);
  }

  // Fim de partida (ou abandono): todos voltam ao lobby.
  finishGame() {
    clearTimeout(this.abandonTimer);
    for (const p of this.players) {
      clearTimeout(p.offTimer);
      p.offTimer = null;
    }
    if (this.game) this.game.destroy();
    this.game = null;
    this.phase = 'lobby';
    this.players = this.players.filter((p) => p.connected);
    for (const p of this.players) {
      p.ready = !!p.bot; // bot está sempre pronto
      p.inGame = false;
      p.thinking = null;
    }
    this.hooks.onEvent({ kind: 'backToLobby' });
    this.hooks.onChange();
  }

  viewFor(viewer) {
    return {
      you: viewer.id,
      phase: this.phase,
      gameInProgress: this.phase === 'game',
      leaderId: this.leader ? this.leader.id : null,
      lives: this.lives,
      livesMin: LIVES_MIN,
      livesMax: LIVES_MAX,
      options: this.options,
      handMin: HAND_MIN,
      handMax: HAND_MAX,
      maxPlayers: MAX_PLAYERS,
      minPlayers: MIN_PLAYERS,
      startBlock: this.startBlock(),
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        ready: p.ready,
        connected: p.connected,
        inGame: p.inGame,
        skin: p.skin,
        isLeader: p === this.leader,
        bot: p.bot || null,
      })),
      // quem está na sala mas fora da partida assiste a mesa, sem ver a mão de ninguém
      game: this.game ? (viewer.inGame ? this.game.viewFor(viewer.id) : this.game.viewFor(null, { spectator: true })) : null,
    };
  }
}

module.exports = Room;
module.exports.MAX_PLAYERS = MAX_PLAYERS;
module.exports.sanitizeName = sanitizeName;
