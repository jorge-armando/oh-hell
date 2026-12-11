'use strict';

// Bots para testar sozinho: entram na sala, ficam prontos e jogam aleatoriamente.
// Uso: npm run bots -- 3                     (3 bots na primeira sala aberta)
//      npm run bots -- 3 "Mesa da firma"     (na sala com esse nome)
//      node scripts/bots.js 5 "Mesa" ws://localhost:3000
// Sala com senha: BOT_PASS=senha npm run bots -- 3 'Mesa'

const WebSocket = require('ws');

const count = Math.max(1, Math.min(7, parseInt(process.argv[2] || '3', 10) || 3));
const extra = process.argv.slice(3);
const url = extra.find((a) => /^wss?:\/\//.test(a)) || 'ws://localhost:3000';
const roomName = extra.find((a) => !/^wss?:\/\//.test(a)) || null;
const roomPass = process.env.BOT_PASS || undefined;
const NAMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabi'];

function delay(min, max) {
  return min + Math.random() * (max - min);
}

function bot(name) {
  const ws = new WebSocket(url);
  let myId = null;
  let last = null;
  let acting = false;
  const send = (o) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(o));

  function act() {
    if (!last || acting) return;
    const me = last.players.find((p) => p.id === myId);
    if (!me) return;
    if (last.phase === 'lobby') {
      if (!me.isLeader && !me.ready) send({ type: 'ready', ready: true });
      if (me.isLeader && !last.startBlock) {
        acting = true;
        setTimeout(() => {
          acting = false;
          send({ type: 'start' });
        }, 1500);
      }
      return;
    }
    const g = last.game;
    if (!g || g.turnId !== myId) return;
    acting = true;
    setTimeout(() => {
      acting = false;
      if (!last.game || last.game.turnId !== myId) return;
      const gg = last.game;
      if (gg.phase === 'betting') {
        const options = [];
        for (let v = 0; v <= gg.cardsCount; v++) if (v !== gg.forbiddenBet) options.push(v);
        // tende a apostar baixo, como gente de verdade
        const weighted = options.flatMap((v) => Array(Math.max(1, 3 - v)).fill(v));
        const value = weighted[Math.floor(Math.random() * weighted.length)];
        send({ type: 'bet', value });
      } else if (gg.phase === 'playing') {
        const mine = gg.players.find((p) => p.id === myId);
        const n = mine ? mine.hand.length : 0;
        if (n > 0) send({ type: 'play', index: Math.floor(Math.random() * n) });
      }
    }, delay(600, 1500));
  }

  const SKIN_POOL = ['classic', 'neon', 'deco', 'ukiyo', 'tarot', 'steam', 'norse', 'egito', 'astro', 'noir', 'poquer', 'terminal'];
  let joined = false;
  ws.on('message', (data) => {
    let m;
    try {
      m = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (m.type === 'rooms' && !joined) {
      const room = roomName ? m.rooms.find((r) => r.name.toLowerCase() === roomName.toLowerCase()) : m.rooms[0];
      if (!room) {
        console.log(`[${name}] ${roomName ? `sala "${roomName}" não encontrada` : 'nenhuma sala aberta'}`);
        return ws.close();
      }
      joined = true;
      send({ type: 'join', roomId: room.id, password: roomPass, name, skin: SKIN_POOL[Math.floor(Math.random() * SKIN_POOL.length)] });
    } else if (m.type === 'welcome') {
      myId = m.playerId;
      console.log(`[${m.name}] entrou`);
    } else if (m.type === 'joinError') {
      console.log(`[${name}] não entrou: ${m.message}`);
      ws.close();
    } else if (m.type === 'state') {
      last = m.room;
      act();
    } else if (m.type === 'error') {
      console.log(`[${name}] erro: ${m.message}`);
      acting = false;
      act();
    } else if (m.type === 'event' && m.kind === 'gameEnd') {
      console.log(`[${name}] fim de jogo, vencedor: ${m.winnerName || 'empate'}`);
    }
  });
  ws.on('close', () => console.log(`[${name}] desconectou`));
  ws.on('error', (e) => console.log(`[${name}] erro de conexão: ${e.message}`));
}

for (let i = 0; i < count; i++) {
  setTimeout(() => bot(NAMES[i]), i * 400);
}
