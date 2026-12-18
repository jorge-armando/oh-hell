'use strict';

const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const Room = require('./room');
const I18N = require('../public/i18n.js');
const ai = require('./ai');
const { tx } = I18N;

const PORT = Number(process.env.PORT) || 3000;

// endereços IPv4 da rede local, para abrir o jogo no celular (mesma rede Wi-Fi).
// O mais provável (Wi-Fi/Ethernet físico em faixa de rede doméstica) vem primeiro;
// VPNs e adaptadores virtuais (VirtualBox, WSL, Hyper-V, VMware...) vão para o fim.
const VIRTUAL = /vpn|radmin|hamachi|zerotier|tailscale|virtual|vbox|vmware|vethernet|wsl|hyper-v|docker|loopback|bluetooth/i;
function lanUrls() {
  const score = (name, ip) => {
    let s = 0;
    if (/^192\.168\./.test(ip)) s += 30;
    else if (/^10\./.test(ip)) s += 25;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) s += 15;
    if (/wi-?fi|wireless|wlan/i.test(name)) s += 20;
    if (/^192\.168\.56\./.test(ip)) s -= 40; // rede padrão do VirtualBox
    if (VIRTUAL.test(name)) s -= 50;
    return s;
  };
  const list = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const i of addrs || []) {
      if ((i.family === 'IPv4' || i.family === 4) && !i.internal) list.push({ ip: i.address, s: score(name, i.address) });
    }
  }
  return list.sort((a, b) => b.s - a.s).map((i) => `http://${i.ip}:${PORT}`);
}

const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));
// sons em mp3 (ex.: sounds/win.mp3) ficam na pasta sounds/ da raiz do projeto
app.use('/sounds', express.static(path.join(__dirname, '..', 'sounds')));

const server = http.createServer(app);
// mensagens do jogo são pequenas: nada de aceitar 100 MB (o padrão do ws) e fazer JSON.parse
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

// Chave secreta para criar salas: variável ROOM_KEY ou o arquivo .room-key na raiz do projeto
// (fora do git). Sem nenhum dos dois, gera uma chave UUIDv6 no primeiro start e grava no arquivo.
const KEY_FILE = path.join(__dirname, '..', '.room-key');
function uuid6() {
  // 100 ns desde 15/10/1582 (início do calendário gregoriano), em ordem: alto, meio, baixo
  const t = BigInt(Date.now()) * 10000n + 122192928000000000n;
  const hex = t.toString(16).padStart(15, '0');
  const rnd = crypto.randomBytes(8);
  rnd[0] = (rnd[0] & 0x3f) | 0x80; // variante RFC 4122
  const r = rnd.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-6${hex.slice(12, 15)}-${r.slice(0, 4)}-${r.slice(4, 16)}`;
}
function loadRoomKey() {
  if (process.env.ROOM_KEY) return process.env.ROOM_KEY.trim();
  try {
    const k = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (k) return k;
  } catch {
    /* ainda não existe */
  }
  const k = uuid6();
  fs.writeFileSync(KEY_FILE, `${k}\n`, { mode: 0o600 });
  console.log(`Chave para criar salas gerada em .room-key: ${k}`);
  return k;
}
const ROOM_KEY = loadRoomKey();
// compara em tempo constante (o tamanho do hash é fixo, então não vaza nem o tamanho da chave)
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
// espaços nas pontas e maiúsculas não contam (é fácil colar a chave com um espaço ou quebra de linha)
const normKey = (k) => k.trim().toLowerCase();
const keyOk = (k) => typeof k === 'string' && crypto.timingSafeEqual(sha(normKey(k)), sha(normKey(ROOM_KEY)));

// Freio para quem tenta adivinhar chave ou senha: depois de um erro, o mesmo IP espera GUESS_WAIT_MS
// antes da próxima tentativa (nem é conferida). Vale para todas as conexões do IP.
const GUESS_WAIT_MS = 1000;
const guessFails = new Map(); // ip -> hora do último erro
function guessBlocked(ws) {
  const at = guessFails.get(ws.ip);
  return at != null && Date.now() - at < GUESS_WAIT_MS;
}
function guessFailed(ws) {
  guessFails.set(ws.ip, Date.now());
  if (guessFails.size > 5000) for (const [ip, at] of guessFails) if (Date.now() - at >= GUESS_WAIT_MS) guessFails.delete(ip);
}
const GUESS_BLOCKED = 'Calma: espere um segundo antes de tentar de novo.';

// limite de mensagens por conexão (balde de fichas): rajadas curtas passam, enxurrada é descartada
const MSG_RATE = 20; // por segundo
const MSG_BURST = 40;
function rateOk(ws) {
  const now = Date.now();
  ws.tokens = Math.min(MSG_BURST, (ws.tokens ?? MSG_BURST) + ((now - (ws.tokensAt || now)) / 1000) * MSG_RATE);
  ws.tokensAt = now;
  if (ws.tokens < 1) return false;
  ws.tokens -= 1;
  return true;
}
// entrar/sair de sala gera avisos para todos: balde por IP (rajada de JOIN_BURST entradas, depois
// uma por segundo). Várias abas ou o script de bots no mesmo IP passam; enxurrada não.
const JOIN_BURST = 8;
const joinBuckets = new Map(); // ip -> { tokens, at }
function joinTooSoon(ws) {
  const now = Date.now();
  const b = joinBuckets.get(ws.ip) || { tokens: JOIN_BURST, at: now };
  b.tokens = Math.min(JOIN_BURST, b.tokens + (now - b.at) / 1000);
  b.at = now;
  joinBuckets.set(ws.ip, b);
  if (joinBuckets.size > 5000) for (const [ip, x] of joinBuckets) if (now - x.at > 60000) joinBuckets.delete(ip);
  if (b.tokens < 1) return true;
  b.tokens -= 1;
  return false;
}
const CHAT_GAP_MS = 700;
const str = (v) => (typeof v === 'string' ? v : '');

const MAX_ROOMS = 30;
const ROOM_NAME_MAX = 24;
const ROOM_PASS_MAX = 32;
// quem caiu da sala (recarregou a página) volta sem digitar a senha dentro deste tempo
const REJOIN_TTL = 2 * 60 * 1000;
// salas gravadas em disco (nome, senha em hash e configurações): sobrevivem a um reinício do
// servidor. Jogadores e partidas em andamento não são gravados. A pasta fica fora do git.
const STORAGE_DIR = path.join(__dirname, '..', 'storage');
const ROOMS_FILE = path.join(STORAGE_DIR, 'rooms.json');
// Histórico de avisos: todo evento (menos o chat, que tem histórico próprio) sai carimbado com a
// rodada, a vaza e a fase em que aconteceu; os últimos NOTICE_KEEP vão para quem entra ou recarrega.
const NOTICE_KEEP = 300;

// id -> { id, name, passHash, salt, room, notices, noticeSeq, dropped }
const rooms = new Map();

function newEntry(id, name, passHash, salt) {
  const entry = { id, name, passHash, salt, notices: [], noticeSeq: 0, dropped: new Map() };
  entry.room = new Room({ onChange: () => broadcastState(entry), onEvent: (evt) => broadcastEvent(entry, evt) });
  rooms.set(id, entry);
  return entry;
}

// grava todas as salas (agrupa várias mudanças seguidas numa escrita só)
let saveTimer = null;
let savedJson = null;
function saveRoomsNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const data = [...rooms.values()].map((e) => ({
    id: e.id,
    name: e.name,
    passHash: e.passHash ? e.passHash.toString('hex') : null,
    salt: e.salt ? e.salt.toString('hex') : null,
    lives: e.room.lives,
    options: e.room.options,
  }));
  const json = `${JSON.stringify({ rooms: data }, null, 2)}\n`;
  if (json === savedJson) return;
  try {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    // escreve num arquivo temporário e troca: um crash no meio não corrompe o arquivo
    fs.writeFileSync(`${ROOMS_FILE}.tmp`, json, { mode: 0o600 });
    fs.renameSync(`${ROOMS_FILE}.tmp`, ROOMS_FILE);
    savedJson = json;
  } catch (err) {
    console.error('Não deu para gravar as salas em', ROOMS_FILE, err.message);
  }
}
function saveRooms() {
  // já tem gravação marcada: ela pega esta mudança também (reiniciar o timer a cada mudança
  // adiaria a gravação para sempre com a mesa ativa)
  if (saveTimer) return;
  saveTimer = setTimeout(saveRoomsNow, 300);
}

// arquivo de salas estragado: guarda uma cópia antes que a próxima gravação o substitua
function keepBadFile() {
  const copy = `${ROOMS_FILE}.ruim-${Date.now()}`;
  try {
    fs.copyFileSync(ROOMS_FILE, copy);
    console.error('Cópia do arquivo original guardada em', copy);
  } catch {
    /* sem cópia */
  }
}

function loadRooms() {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return;
    console.error('Arquivo de salas ilegível, começando sem salas:', ROOMS_FILE, err.message);
    return keepBadFile();
  }
  if (!data || !Array.isArray(data.rooms)) {
    console.error('Arquivo de salas sem a lista "rooms", começando sem salas:', ROOMS_FILE);
    return keepBadFile();
  }
  const hex = (v, bytes) => typeof v === 'string' && v.length === bytes * 2 && /^[0-9a-f]+$/i.test(v);
  for (const r of data.rooms) {
    // arquivo editado à mão: sala com dado estranho é pulada (com aviso), nunca derruba o servidor
    try {
      const name = r && typeof r.name === 'string' ? cleanRoomName(r.name) : '';
      if (!r || typeof r.id !== 'string' || !r.id || rooms.has(r.id) || !name || roomNameTaken(name)) throw new Error('id ou nome inválido/repetido');
      const locked = r.passHash != null || r.salt != null;
      if (locked && !(hex(r.passHash, 32) && hex(r.salt, 16))) throw new Error('senha gravada inválida');
      const entry = newEntry(r.id, name, locked ? Buffer.from(r.passHash, 'hex') : null, locked ? Buffer.from(r.salt, 'hex') : null);
      // configurações gravadas passam pela mesma validação do lobby
      const host = { id: 'storage' };
      entry.room.players.push(host);
      if (Number.isInteger(r.lives)) entry.room.setLives(host, r.lives);
      if (r.options && typeof r.options === 'object') entry.room.setOptions(host, r.options);
      entry.room.players.length = 0;
    } catch (err) {
      console.error('Sala ignorada em storage/rooms.json:', err.message, r && r.name);
    }
  }
  if (rooms.size) console.log(`${rooms.size} sala(s) carregada(s) de storage/rooms.json`);
}

// scrypt é lento de propósito: roda fora da thread principal para não travar as outras salas
function hashPass(pass, salt) {
  return new Promise((resolve, reject) => crypto.scrypt(pass, salt, 32, (err, key) => (err ? reject(err) : resolve(key))));
}

const cleanRoomName = (raw) => raw.replace(/\s+/g, ' ').trim().slice(0, ROOM_NAME_MAX);
const roomNameTaken = (name) => [...rooms.values()].some((e) => e.name.toLowerCase() === name.toLowerCase());

async function createRoom(rawName, rawPass) {
  const name = typeof rawName === 'string' ? cleanRoomName(rawName) : '';
  if (!name) return { error: tx('Nome da sala inválido. Use de 1 a {max} caracteres.', { max: ROOM_NAME_MAX }) };
  if (roomNameTaken(name)) return { error: 'Já existe uma sala com esse nome.' };
  if (rooms.size >= MAX_ROOMS) return { error: tx('Limite de {max} salas atingido.', { max: MAX_ROOMS }) };
  const pass = typeof rawPass === 'string' ? rawPass.slice(0, ROOM_PASS_MAX) : '';
  const salt = pass ? crypto.randomBytes(16) : null;
  const hash = pass ? await hashPass(pass, salt) : null;
  // outra criação com o mesmo nome pode ter terminado enquanto o hash era calculado
  if (roomNameTaken(name)) return { error: 'Já existe uma sala com esse nome.' };
  if (rooms.size >= MAX_ROOMS) return { error: tx('Limite de {max} salas atingido.', { max: MAX_ROOMS }) };
  const entry = newEntry(crypto.randomBytes(6).toString('hex'), name, hash, salt);
  saveRoomsNow();
  return { entry };
}

async function passOk(entry, pass) {
  if (!entry.passHash) return true;
  if (typeof pass !== 'string' || !pass) return false;
  return crypto.timingSafeEqual(await hashPass(pass.slice(0, ROOM_PASS_MAX), entry.salt), entry.passHash);
}

function roomList() {
  return [...rooms.values()].map((e) => ({
    id: e.id,
    name: e.name,
    locked: !!e.passHash,
    // jogo em duplas: o lugar de quem saiu continua dele e não deixa a sala "cheia" para ele voltar
    players: e.room.listedCount,
    maxPlayers: Room.MAX_PLAYERS,
    phase: e.room.phase,
  }));
}

// tudo que sai para o navegador vai no idioma escolhido por ele (public/i18n.js)
function sendTo(ws, obj) {
  if (!ws || ws.readyState !== ws.OPEN) return;
  // entrando numa sala (joinRoom): espera o 'welcome'
  if (ws.held) return void ws.held.push(obj);
  // erros de room.js/game.js voltam como string em PT (ou tx): a própria frase é a chave
  if (obj.message != null) obj = { ...obj, message: I18N.translate(ws.lang, obj.message) };
  ws.send(JSON.stringify(I18N.localize(ws.lang, obj)));
}

// lista de salas para quem ainda está escolhendo (fora de qualquer sala). Só manda quando a
// lista muda de fato (gente entrando/saindo, partida começando...), não a cada jogada.
let lastRoomsJson = null;
function broadcastRooms() {
  const list = roomList();
  const json = JSON.stringify(list);
  if (json === lastRoomsJson) return;
  lastRoomsJson = json;
  const msg = { type: 'rooms', rooms: list };
  for (const ws of wss.clients) if (!ws.roomId) sendTo(ws, msg);
}

function broadcastState(entry) {
  const { room } = entry;
  for (const p of room.players) {
    if (p.ws) sendTo(p.ws, { type: 'state', room: { ...room.viewFor(p), roomId: entry.id, roomName: entry.name, claude: ai.claudeStatus() } });
  }
  saveRooms(); // vidas/opções podem ter mudado (só grava se algo mudou de fato)
  ai.drive(room); // vez de um bot: ele joga
  broadcastRooms();
}

function broadcastEvent(entry, evt) {
  const { room } = entry;
  if (evt.kind !== 'chat') {
    const g = room.game;
    evt = { ...evt, stamp: { id: ++entry.noticeSeq, at: Date.now(), round: g ? g.roundNumber : null, trick: g ? g.trickNumber : null, phase: g ? g.phase : 'lobby' } };
    entry.notices.push(evt);
    if (entry.notices.length > NOTICE_KEEP) entry.notices.splice(0, entry.notices.length - NOTICE_KEEP);
  }
  for (const p of room.players) sendTo(p.ws, { type: 'event', ...evt });
}

// creator: quem acabou de criar a sala entra sem digitar a senha (parâmetro interno, nunca da mensagem)
async function joinRoom(ws, entry, msg, creator = false) {
  const { room } = entry;
  const token = str(msg.token);
  // quem volta com o token (recarregou a página ou a conexão caiu) não precisa digitar a senha de novo
  const drop = token && entry.dropped.get(token);
  const rejoin = drop && Date.now() - drop.at < REJOIN_TTL ? drop : null;
  const returning = token && (room.players.some((p) => p.token === token) || rejoin);
  if (!returning && !creator && entry.passHash) {
    if (guessBlocked(ws)) return sendTo(ws, { type: 'joinError', message: GUESS_BLOCKED, reason: 'password', roomId: entry.id });
    const ok = await passOk(entry, msg.password);
    // enquanto a senha era conferida a conexão pode ter caído, a sala sumido ou a pessoa entrado em outra
    if (ws.readyState !== ws.OPEN || rooms.get(entry.id) !== entry || ws.roomId) return;
    if (!ok) {
      guessFailed(ws);
      return sendTo(ws, { type: 'joinError', message: 'Senha incorreta.', reason: 'password', roomId: entry.id });
    }
  }
  // O que a própria entrada dispara para esta conexão (quem volta do piloto automático gera o aviso
  // "voltou" e um estado novo) só sai depois do 'welcome': antes dele o navegador ainda não sabe quem
  // é (o aviso sairia na terceira pessoa e a mesa piscaria a lista de salas).
  ws.held = [];
  let r;
  let held;
  try {
    r = room.join(ws, msg.name, token || null, msg.skin);
  } finally {
    held = ws.held;
    ws.held = null;
  }
  if (!r.ok) {
    for (const m of held) sendTo(ws, m);
    return sendTo(ws, { type: 'joinError', message: r.error, roomId: entry.id });
  }
  ws.roomId = entry.id;
  if (rejoin && !r.reconnected) room.restoreSeat(r.player, rejoin.seat);
  entry.dropped.delete(token);
  sendTo(ws, { type: 'welcome', playerId: r.player.id, token: r.player.token, name: r.player.name, roomId: entry.id, roomName: entry.name });
  // os avisos seguem na ordem; o estado segurado ficou velho (sai um novo no fim) e a lista de salas
  // não interessa a quem já está na sala
  for (const m of held) if (m.type === 'event') sendTo(ws, m);
  // histórico do chat para quem entra (ou volta depois de cair)
  // "now" deixa o navegador acertar a hora do histórico pelo relógio dele
  sendTo(ws, { type: 'chatHistory', messages: room.chat, now: Date.now() });
  sendTo(ws, { type: 'noticeHistory', events: entry.notices, now: Date.now() });
  if (!r.reconnected) broadcastEvent(entry, { kind: 'joined', name: r.player.name });
  return broadcastState(entry);
}

// confere a chave secreta com o freio de tentativas (por IP). Devolve true se pode seguir.
function checkKey(ws, key, type, extra) {
  if (guessBlocked(ws)) {
    sendTo(ws, { type, message: GUESS_BLOCKED, reason: 'key', ...extra });
    return false;
  }
  if (keyOk(key)) return true;
  guessFailed(ws);
  sendTo(ws, { type, message: 'Chave secreta incorreta.', reason: 'key', ...extra });
  return false;
}

// exclui a sala na hora (só com a chave secreta): quem estava nela volta para a lista de salas
function deleteRoom(entry) {
  if (entry.room.game) entry.room.game.destroy();
  clearTimeout(entry.botsTimer);
  clearTimeout(entry.room.abandonTimer);
  rooms.delete(entry.id);
  saveRoomsNow();
  for (const p of entry.room.players) {
    if (!p.ws) continue;
    p.ws.roomId = null;
    sendTo(p.ws, { type: 'left', reason: 'deleted', name: entry.name });
  }
  broadcastRooms();
}

// sai da sala atual (voluntariamente ou porque a conexão caiu)
function leaveRoom(ws, dropped) {
  const entry = ws.roomId && rooms.get(ws.roomId);
  ws.roomId = null;
  if (!entry) return;
  const p = entry.room.disconnect(ws);
  if (p) {
    // no lobby quem cai sai da sala: guarda o token para voltar sem senha (ex.: recarregou a página)
    if (dropped) {
      for (const [t, d] of entry.dropped) if (Date.now() - d.at >= REJOIN_TTL) entry.dropped.delete(t);
      // guarda também o lugar na fila: quem recarrega volta para o mesmo lugar (o líder continua líder)
      entry.dropped.set(p.token, { at: Date.now(), seat: p.seat });
    }
    // último humano saiu: os bots saem junto (na hora, se clicou em sair; se só caiu, espera a
    // tolerância de reconexão para não perder os bots num F5)
    if (!dropped) entry.room.removeBotsIfEmpty();
    else {
      clearTimeout(entry.botsTimer);
      entry.botsTimer = setTimeout(() => {
        if (rooms.get(entry.id) === entry && entry.room.removeBotsIfEmpty()) broadcastState(entry);
      }, REJOIN_TTL);
    }
    broadcastEvent(entry, { kind: 'left', name: p.name });
    broadcastState(entry);
  }
}

function handle(ws, msg) {
  const entry = ws.roomId ? rooms.get(ws.roomId) : null;
  const room = entry ? entry.room : null;
  const player = room ? room.findBySocket(ws) : null;

  switch (msg.type) {
    case 'lang': {
      ws.lang = I18N.normalize(msg.lang);
      if (player) sendTo(ws, { type: 'state', room: { ...room.viewFor(player), roomId: entry.id, roomName: entry.name, claude: ai.claudeStatus() } });
      return;
    }
    case 'listRooms':
      return sendTo(ws, { type: 'rooms', rooms: roomList() });
    case 'createRoom': {
      if (entry || ws.busy) return sendTo(ws, { type: 'createError', message: 'Saia da sala atual antes de criar outra.' });
      if (!checkKey(ws, msg.key, 'createError')) return;
      // nome do jogador conferido antes: um nome inválido não deixa sala vazia para trás
      if (!Room.sanitizeName(msg.name)) return sendTo(ws, { type: 'createError', message: 'Nome inválido. Use de 1 a 16 caracteres.' });
      if (joinTooSoon(ws)) return sendTo(ws, { type: 'createError', message: GUESS_BLOCKED });
      ws.busy = true;
      return createRoom(msg.roomName, msg.password)
        .then((r) => {
          if (r.error) return sendTo(ws, { type: 'createError', message: r.error });
          if (ws.readyState !== ws.OPEN) return;
          // quem cria já entra (a senha é a que acabou de definir)
          return joinRoom(ws, r.entry, { ...msg, token: undefined }, true);
        })
        .finally(() => (ws.busy = false));
    }
    case 'deleteRoom': {
      const target = rooms.get(str(msg.roomId));
      if (!target) return sendTo(ws, { type: 'deleteError', message: 'Essa sala não existe mais.', roomId: str(msg.roomId) });
      if (!checkKey(ws, msg.key, 'deleteError', { roomId: target.id })) return;
      const inside = ws.roomId === target.id;
      if (inside && player !== room.leader) return sendTo(ws, { type: 'deleteError', message: 'Só o líder pode excluir a sala.', roomId: target.id });
      deleteRoom(target);
      // quem excluiu de dentro da sala já recebe o aviso junto com todo mundo (type 'left')
      if (!inside) sendTo(ws, { type: 'roomDeleted', roomId: target.id, name: target.name });
      return;
    }
    case 'stealLeader': {
      if (!player) return;
      if (!checkKey(ws, msg.key, 'stealError')) return;
      const err = room.stealLeader(player);
      if (err) return sendTo(ws, { type: 'stealError', message: err });
      broadcastEvent(entry, { kind: 'leaderStolen', name: player.name });
      return broadcastState(entry);
    }
    case 'join': {
      if (entry || ws.busy) return sendTo(ws, { type: 'joinError', message: 'Você já está numa sala.' });
      const target = rooms.get(str(msg.roomId));
      if (!target) return sendTo(ws, { type: 'joinError', message: 'Essa sala não existe mais.', reason: 'gone' });
      // reconexão (com token) não espera: recarregar a página não pode ser barrado
      if (!msg.token && joinTooSoon(ws)) return sendTo(ws, { type: 'joinError', message: GUESS_BLOCKED, roomId: target.id });
      ws.busy = true;
      return joinRoom(ws, target, msg).finally(() => (ws.busy = false));
    }
    case 'leave': {
      // saiu de propósito no meio da partida (confirmou "Sair e desistir"): eliminado na hora, sem
      // a espera de 1min30 de quem só caiu (jogo em duplas: o lugar vai na hora para o piloto automático
      // e continua dele; volta pela lista de salas com o mesmo nome: Room.heldSeat)
      if (player && room.game && player.inGame) room.game.forfeit(player.id);
      leaveRoom(ws);
      sendTo(ws, { type: 'left' });
      return sendTo(ws, { type: 'rooms', rooms: roomList() });
    }
    case 'ready': {
      if (!player) return;
      const err = room.setReady(player, msg.ready);
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'ultimate': {
      if (!player) return;
      const err = room.usePower(player, msg.kind);
      if (err) sendTo(ws, { type: 'error', message: err });
      return;
    }
    case 'jimbo': {
      if (!player || !room.game || !player.inGame) return;
      const err = room.game.jimboSwap(player.id, Number(msg.index));
      if (err) sendTo(ws, { type: 'error', message: err });
      return;
    }
    case 'chat': {
      if (!room) return sendTo(ws, { type: 'error', message: 'Entre numa sala para conversar.' });
      // intervalo guardado na conexão: sair e entrar de novo não zera o limite
      if (ws.lastChatAt && Date.now() - ws.lastChatAt < CHAT_GAP_MS) return sendTo(ws, { type: 'error', message: 'Calma: espere um pouco para mandar outra mensagem.' });
      ws.lastChatAt = Date.now();
      const r = room.addChat(player, msg.text);
      if (r.error) return sendTo(ws, { type: 'error', message: r.error });
      return broadcastEvent(entry, { kind: 'chat', msg: r.msg });
    }
    case 'forceAct': {
      if (!player) return;
      const err = room.forceAct(player);
      if (err) sendTo(ws, { type: 'error', message: err });
      return;
    }
    case 'setSkin': {
      if (!player) return;
      const err = room.setSkin(player, str(msg.skin));
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'addBot':
    case 'removeBot':
    case 'setBotKind': {
      if (!player) return;
      const kind = typeof msg.kind === 'string' ? msg.kind : '';
      const botId = typeof msg.botId === 'string' ? msg.botId : '';
      const err =
        msg.type === 'addBot' ? room.addBot(player, kind) : msg.type === 'removeBot' ? room.removeBot(player, botId) : room.setBotKind(player, botId, kind);
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'setLives': {
      if (!player) return;
      const err = room.setLives(player, Number(msg.lives));
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'setOptions': {
      if (!player) return;
      const err = room.setOptions(player, msg.options || {});
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'shuffleTeams': {
      if (!player) return;
      const err = room.shuffleTeams(player);
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'sideBet': {
      if (!player || !room.game || !player.inGame) return;
      const err = room.game.placeSideBet(player.id, str(msg.targetId));
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'start': {
      if (!player) return;
      // o aviso de início sai de dentro de room.start, antes do da rodada 1
      const err = room.start(player);
      if (err) return sendTo(ws, { type: 'error', message: err });
      return broadcastState(entry);
    }
    case 'bet': {
      if (!player || !room.game) return;
      const err = room.game.bet(player.id, Number(msg.value));
      if (err) sendTo(ws, { type: 'error', message: err });
      return;
    }
    case 'play': {
      if (!player || !room.game) return;
      const err = room.game.play(player.id, Number(msg.index));
      if (err) sendTo(ws, { type: 'error', message: err });
      return;
    }
    default:
      return;
  }
}

wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  ws.lang = 'pt';
  ws.ip = (req && req.socket && req.socket.remoteAddress) || '?';
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
    if (!rateOk(ws)) return; // enxurrada de mensagens: descarta
    const fail = (err) => {
      console.error('Erro ao processar mensagem', msg.type, err);
      sendTo(ws, { type: 'error', message: 'Erro interno no servidor.' });
    };
    try {
      const r = handle(ws, msg);
      if (r && typeof r.catch === 'function') r.catch(fail);
    } catch (err) {
      fail(err);
    }
  });
  // erro de socket (mensagem grande demais, conexão quebrada...): o ws fecha a conexão sozinho;
  // sem este ouvinte o erro derrubaria o servidor inteiro
  ws.on('error', () => {});
  ws.on('close', () => leaveRoom(ws, true));
  sendTo(ws, { type: 'rooms', rooms: roomList() });
});

// derruba conexoes mortas
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);
wss.on('close', () => clearInterval(heartbeat));

loadRooms();

// desligando o servidor (Ctrl+C, systemd...): grava as salas antes de sair
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    saveRoomsNow();
    process.exit(0);
  });
}

server.listen(PORT, () => {
  console.log(`Oh Hell rodando em http://localhost:${PORT}`);
  const [best, ...others] = lanUrls();
  if (best) console.log(`No celular (mesma rede Wi-Fi): ${best}`);
  if (others.length) console.log(`Outros endereços desta máquina: ${others.join('  ')}`);
});
