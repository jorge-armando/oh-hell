(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const RANK_ORDER = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];
  const SKINS = window.SKINS;
  // idioma (public/i18n.js): t('texto em PT', { vars }) devolve o texto no idioma escolhido
  const I18N = window.I18N;
  const t = I18N.t;

  // efeitos sonoros (public/sfx.js); nunca derruba o jogo se faltar
  const sfx = (name, opts) => {
    try {
      if (window.Sfx) window.Sfx.play(name, opts);
    } catch {
      /* sem som */
    }
  };

  function loadLocal(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch {
      return fallback;
    }
  }
  function saveLocal(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* sem storage */
    }
  }

  let savedSkin = loadLocal('oh_skin', SKINS.DEFAULT);
  if (!SKINS.isSelectable(savedSkin)) savedSkin = SKINS.DEFAULT;

  const S = {
    ws: null,
    connected: false,
    joined: false,
    joining: false,
    token: sessionStorage.getItem('oh_token'),
    roomId: sessionStorage.getItem('oh_room'), // sala do token acima (para voltar ao recarregar)
    seat: loadSeat(), // duplas: lugar deixado no piloto automático ao sair ({ roomId, token }; ver saveSeat)
    seatJoin: null, // sala em que a entrada pela lista mandou o token do lugar guardado
    name: sessionStorage.getItem('oh_name') || '',
    rooms: [], // salas abertas no servidor
    roomsView: 'choice', // tela 3: 'choice' | 'join' | 'create'
    pwRoom: null, // sala com o campo de senha aberto na lista
    delRoom: null, // sala com o campo da chave secreta (para excluir) aberto na lista
    myId: null,
    room: null,
    uiScreen: 'splash', // tela mostrada antes de entrar na sala
    reconnectTimer: null,
    animated: new Set(), // chaves de animações/sons que já rodaram
    skin: savedSkin,
    lastTurnMine: false,
    powOpen: null, // painel de confirmação de poder aberto: 'personal' | 'global' | null
    chat: [], // histórico do chat da sala
    chatOpen: false,
    chatUnread: 0,
    notices: [], // histórico de avisos (eventos carimbados pelo servidor + avisos só seus)
    logOpen: false,
    logDirty: true,
    lobbySeen: new Set(), // jogadores já mostrados na lista do lobby (a animação de entrada toca uma vez)
    handOrder: [], // ordem das cartas da minha mão escolhida arrastando (chaves rank-naipe)
    drag: null, // carta sendo arrastada na mão
    dragEndedAt: 0, // o clique que encerra um arrasto não pode jogar a carta
    wakeLock: null, // mantém a tela do celular acesa durante a partida
    wakePending: false,
    replaced: false, // o servidor fechou esta conexão porque o jogo foi aberto em outra aba
    playPending: false, // mandei uma carta e o servidor ainda não respondeu
    names: new Map(), // id → nome dos jogadores já vistos (o histórico de avisos usa depois da partida)
  };

  // ---------- celular ----------
  // toque (sem mouse): 1º toque seleciona a carta, 2º joga
  const isTouch = () => window.matchMedia('(hover: none)').matches;
  // mesmo critério do CSS para "celular"
  const isCompact = () => window.matchMedia('(max-width: 700px), (max-height: 520px)').matches;
  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {
      /* sem vibração */
    }
  }
  async function keepAwake(on) {
    try {
      if (on) {
        if (S.wakeLock || S.wakePending || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
        S.wakePending = true;
        const lock = await navigator.wakeLock.request('screen');
        S.wakePending = false;
        S.wakeLock = lock;
        lock.addEventListener('release', () => {
          if (S.wakeLock === lock) S.wakeLock = null;
        });
      } else if (S.wakeLock) {
        const lock = S.wakeLock;
        S.wakeLock = null;
        await lock.release();
      }
    } catch {
      S.wakePending = false;
    }
  }
  function myGamePlayer() {
    const g = S.room && S.room.game;
    return g ? g.players.find((p) => p.id === S.myId) : null;
  }
  // raios dos assentos e das cartas na mesa vêm do CSS (mudam em pé / deitado)
  function tableGeometry() {
    const cs = getComputedStyle($('#table'));
    const num = (name, d) => {
      const n = parseFloat(cs.getPropertyValue(name));
      return Number.isFinite(n) ? n : d;
    };
    const seatRy = num('--seat-ry', 54);
    return {
      seatRx: num('--seat-rx', 50),
      seatRy,
      seatRyBottom: num('--seat-ry-bottom', seatRy), // metade de baixo pode ficar mais perto do centro
      trickRx: num('--trick-rx', 29),
      trickRy: num('--trick-ry', 25),
    };
  }

  // ---------- util ----------
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function once(key) {
    // primeiro desenho depois de (re)entrar: o que já aconteceu na mesa não anima nem toca de novo
    if (S.quietRender) {
      S.animated.add(key);
      return false;
    }
    if (S.animated.has(key)) return false;
    S.animated.add(key);
    return true;
  }
  function hue(name) {
    let h = 0;
    for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) % 360;
    return h;
  }
  function avatar(name) {
    return `<div class="avatar" style="--hue:${hue(name)}">${esc(String(name).trim().charAt(0).toUpperCase() || '?')}</div>`;
  }
  // as duas formas passam pelo t(): o dicionário inglês traduz cada uma ('carta' → 'card')
  function plural(n, one, many) {
    return `${n} ${t(n === 1 ? one : many)}`;
  }
  // 1º, 2º… (em inglês 1st, 2nd…)
  function ordinal(n) {
    return t('{n}º', { n });
  }
  // formato da hora no chat e nos avisos
  const timeLocale = () => (I18N.lang === 'en' ? 'en-US' : 'pt-BR');
  function skinName(id) {
    const s = SKINS.byId[id];
    return s ? t(s.name) : t('Clássico');
  }

  // corações de vida em SVG; lost = quantos acabaram de ser perdidos (animam quebrando)
  function heartIcon(cls, h) {
    return `<svg class="heart ${cls}" viewBox="0 0 100 100" aria-hidden="true" style="--h:${h}">${Cards.HEART}<ellipse class="shine" cx="33" cy="33" rx="10" ry="6"/></svg>`;
  }
  // até 8 vidas: um coração por vida. Acima disso (vidas livres no lobby), um coração + "N/total"
  const MANY_LIVES = 8;
  function hearts(lives, total, lost = 0) {
    if (total > MANY_LIVES) {
      const cls = lives > 0 ? `on${lost > 0 ? ' hit' : ''}` : 'off';
      return `<div class="lives many" title="${t('{lives} de {total} vidas', { lives, total })}">${heartIcon(cls, 0)}<span class="lives-num">${lives}<small>/${total}</small></span></div>`;
    }
    let s = '';
    for (let i = 0; i < total; i++) {
      const cls = i < lives ? 'on' : i < lives + lost ? 'lost' : 'off';
      s += heartIcon(cls, Math.max(0, i - lives));
    }
    return `<div class="lives" title="${t('{lives} de {total} vidas', { lives, total })}">${s}<span class="lives-num">${lives}</span></div>`;
  }

  // ---------- jogo em duplas ----------
  // Nome, cor e forma de cada dupla vêm do servidor (server/teams.js): o cliente nunca inventa estilos.
  // A dupla de um jogador: na partida (g.teams) ou no lobby (r.teams)
  function teamOf(teams, p) {
    if (!Array.isArray(teams) || !p) return null;
    return teams.find((tm) => p.team != null && tm.id === p.team) || teams.find((tm) => (tm.memberIds || []).includes(p.id)) || null;
  }
  // a cor da dupla só entra no CSS se for uma cor de verdade (#rgb / #rrggbb)
  const teamColor = (tm) => (tm && /^#[0-9a-f]{3,8}$/i.test(String(tm.color || '')) ? tm.color : '#8a94a8');
  function teamShape(tm, cls = '') {
    if (!tm) return '';
    return `<span class="team-shape${cls ? ' ' + cls : ''}" style="--tc:${teamColor(tm)}" title="${esc(tm.name)}">${esc(tm.shape || '●')}</span>`;
  }
  // a minha dupla na partida (assistindo de fora: nenhuma)
  function myTeam(g) {
    if (!g || !g.teamMode || S.spectating) return null;
    return teamOf(g.teams, g.players.find((p) => p.id === S.myId));
  }
  function isPartner(g, p) {
    const mt = myTeam(g);
    return !!(mt && p.id !== S.myId && teamOf(g.teams, p) === mt);
  }
  // nome de quem já passou pela sala (avisos antigos: a partida pode já ter acabado)
  const nameOf = (id) => (id === S.myId ? t('você') : S.names.get(id) || '?');
  function rememberNames(room) {
    if (!room) return;
    for (const p of room.players || []) S.names.set(p.id, p.name);
    if (room.game) for (const p of room.game.players || []) S.names.set(p.id, p.name);
  }
  // quem se anulou no JINX (o evento traz só os ids)
  const jinxNames = (j) => ((j && j.ids) || []).map(nameOf).join(' & ');
  // conversa na mesa (regra de honra, mostrada num chip no topo)
  const TALK = {
    open: ['🗣️', 'Mesa aberta', 'Mesa aberta (sem dizer cartas): fale à vontade, só não diga quais cartas tem'],
    any: ['🃏', 'Vale tudo', 'Vale tudo: pode dizer as cartas e até blefar'],
    quiet: ['🤐', 'Cara de paisagem', 'Cara de paisagem: nada de falar da mão, só a barra da dupla fala'],
  };

  // placar de aposta x vazas feitas
  function scorePill(p, g, compact) {
    if (!p.alive) return `<div class="score-pill out">${t('eliminado')}</div>`;
    if (p.bet == null) {
      // aposta secreta (Baile de Máscaras): já apostou, mas o valor só aparece quando todos apostarem
      if (p.hasBet) return `<div class="score-pill secret" title="${t('Já apostou (aposta secreta)')}">${compact ? '?' : t('? apostou')}</div>`;
      // sem aposta ainda: um traço discreto (só quem está na vez ganha texto)
      const betting = g.phase === 'betting' && g.turnId === p.id;
      return `<div class="score-pill none" title="${betting ? t('Apostando agora') : t('Ainda não apostou')}">${betting ? t('apostando…') : '–'}</div>`;
    }
    const state = p.won === p.bet ? 'hit' : p.won > p.bet ? 'over' : 'under';
    const pop = !compact && once(`bet-${g.roundNumber}-${p.id}`) ? ' pop' : '';
    // em duplas só a soma da dupla conta: passar ou faltar sozinho não é erro (fica neutro; a barra
    // da dupla no topo dá o veredito)
    const neutral = !!g.teamMode && state !== 'hit';
    const title = neutral ? t('Só a soma da dupla conta') : p.won === p.bet ? t('Na meta') : p.won > p.bet ? t('Passou da aposta') : t('Ainda falta');
    return (
      `<div class="score-pill ${neutral ? 'team' : state}${pop}" title="${t('{title}: fez {won} de {bet} apostadas', { title, won: p.won, bet: p.bet })}">` +
      `<span class="sc-won">${p.won}</span><span class="sc-sep">/</span><span class="sc-bet">${p.bet}</span>` +
      '</div>'
    );
  }

  function toast(text, kind = '') {
    const box = $('#toasts');
    const t = el('div', `toast ${kind}`, esc(text));
    box.appendChild(t);
    setTimeout(() => {
      t.style.setProperty('--h', `${t.offsetHeight}px`);
      t.classList.add('out');
      setTimeout(() => t.remove(), 440);
    }, 4500);
    while (box.children.length > 5) box.firstChild.remove();
  }

  // De onde a minha carta sai quando vai para a mesa: a carta da mesa nasce ali e desliza até o lugar.
  function playOrigin(card, scale, dy, rot) {
    const r = card.getBoundingClientRect();
    const r0 = rot != null ? rot : parseFloat(getComputedStyle(card).getPropertyValue('--rot')) || 0;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 + dy, w: card.offsetWidth * scale, rot: r0, at: Date.now() };
  }

  // faixa grande no meio da mesa (rodada nova, vaza, etc.)
  function bigBanner(text, kind = '') {
    const b = $('#big-banner');
    if (!b) return;
    b.textContent = text;
    b.className = `big-banner ${kind}`;
    void b.offsetWidth; // reinicia a animação
    b.classList.add('show');
  }

  // confete no fim da partida (em duplas, nas cores de quem venceu)
  function confetti(container, palette) {
    const canvas = el('canvas', 'confetti');
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    canvas.width = container.clientWidth || 800;
    canvas.height = container.clientHeight || 600;
    const colors = palette && palette.length ? palette.concat('#ffffff', '#ffd75a') : ['#f3b63b', '#ff5c6c', '#2fbf71', '#4f8cff', '#ffffff', '#ffd75a'];
    const parts = Array.from({ length: 170 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.6,
      w: 6 + Math.random() * 6,
      h: 9 + Math.random() * 9,
      c: colors[Math.floor(Math.random() * colors.length)],
      vx: -1.2 + Math.random() * 2.4,
      vy: 2 + Math.random() * 3,
      r: Math.random() * Math.PI,
      vr: -0.12 + Math.random() * 0.24,
    }));
    const start = performance.now();
    function frame(t) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        p.vy += 0.02;
        if (p.y > canvas.height + 20 && t - start < 4500) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
          p.vy = 2 + Math.random() * 3;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (t - start < 8000 && canvas.isConnected) requestAnimationFrame(frame);
      else canvas.remove();
    }
    requestAnimationFrame(frame);
  }

  // ---------- websocket ----------
  // Só o socket atual (S.ws) mexe no estado: eventos atrasados de um socket antigo são ignorados.
  // Senão o onclose tardio do antigo derrubava o novo (mesmo token → o servidor fecha com 4000).
  function dropSocket(ws) {
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    try {
      if (ws.readyState < 2) ws.close();
    } catch {
      /* já fechado */
    }
  }
  function connect() {
    clearTimeout(S.reconnectTimer);
    // já tem um socket abrindo ou aberto: nada a fazer
    if (S.ws && S.ws.readyState < 2) return;
    // socket antigo ainda fechando (CLOSING): solta os ouvintes dele e troca por um novo
    if (S.ws) {
      dropSocket(S.ws);
      S.ws = null;
      S.connected = false;
      S.joined = false;
      S.joining = false;
    }
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    let ws;
    try {
      ws = new WebSocket(`${proto}://${location.host}`);
    } catch {
      return scheduleReconnect();
    }
    S.ws = ws;
    ws.onopen = () => {
      if (S.ws !== ws) return;
      S.connected = true;
      send({ type: 'lang', lang: I18N.lang });
      $('#conn-banner').classList.add('hidden');
      if (S.token && S.name && S.roomId) {
        S.joining = true;
        S.autoJoin = true; // volta automática (recarregou ou caiu), sem ninguém ter digitado senha
        send({ type: 'join', roomId: S.roomId, name: S.name, token: S.token, skin: S.skin });
      }
    };
    ws.onmessage = (ev) => {
      if (S.ws !== ws) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      onMessage(msg);
    };
    ws.onclose = (ev) => {
      if (S.ws !== ws) return;
      S.connected = false;
      S.joined = false;
      S.joining = false;
      // 4000: o mesmo jogador entrou por outra aba/aparelho. Reconectar sozinho derrubaria a
      // outra aba (que derrubaria esta de volta, para sempre): espera o jogador pedir.
      if (ev && ev.code === 4000) {
        S.replaced = true;
        $('#conn-banner').classList.add('hidden');
        showReplaced();
        return;
      }
      if (S.room) $('#conn-banner').classList.remove('hidden');
      scheduleReconnect();
    };
    ws.onerror = () => {};
  }

  function scheduleReconnect() {
    clearTimeout(S.reconnectTimer);
    S.reconnectTimer = setTimeout(connect, 1500);
  }

  // aviso de "aberto em outra aba": tocar nele traz o jogo de volta para esta aba
  function showReplaced() {
    let b = $('#tab-banner');
    if (!S.replaced) {
      if (b) b.remove();
      return;
    }
    if (!b) {
      b = el('button', 'conn-banner tab-banner');
      b.type = 'button';
      b.id = 'tab-banner';
      b.addEventListener('click', () => {
        S.replaced = false;
        showReplaced();
        connect();
      });
      document.body.appendChild(b);
    }
    b.textContent = t('Você abriu o jogo em outra aba. Toque aqui para jogar nesta aba.');
  }

  // devolve se a mensagem saiu mesmo (sem conexão ela é descartada)
  // ações que encerram a sua vez: depois de mandar uma, o lembrete "Ainda é a sua vez!" não toca
  // mais (poder e Jimbo não encerram: ainda falta apostar ou jogar)
  const TURN_ACTIONS = ['bet', 'play'];
  function send(obj) {
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) return false;
    S.ws.send(JSON.stringify(obj));
    if (TURN_ACTIONS.includes(obj.type)) S.idleActed = true;
    return true;
  }
  // ação de jogo sem conexão: avisa em vez de travar a tela esperando uma resposta que não vem
  function sendOrWarn(obj) {
    if (send(obj)) return true;
    toast(t('Sem conexão com o servidor. Tentando reconectar…'), 'error');
    sfx('error');
    return false;
  }
  // os painéis que guardam o HTML/assinatura da última vez são redesenhados no próximo render
  // A mão só é redesenhada sem arrasto em andamento (redesenhar cancela o arrasto), a não ser que
  // uma jogada minha esteja esperando resposta: aí a carta que saiu precisa voltar.
  function resetPlayCaches() {
    $('#bet-prompt').dataset.html = '';
    if (S.playPending || !(S.drag && S.drag.active)) $('#my-hand').dataset.sig = '';
    S.playPending = false;
  }

  function onMessage(msg) {
    switch (msg.type) {
      case 'rooms':
        S.rooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        if (S.pwRoom && !S.rooms.some((r) => r.id === S.pwRoom)) S.pwRoom = null;
        if (S.delRoom && !S.rooms.some((r) => r.id === S.delRoom)) S.delRoom = null;
        renderRooms();
        break;
      case 'createError':
        S.joining = false;
        roomsError(msg.message);
        sfx('error');
        if (msg.reason === 'key') {
          const k = $('#create-key');
          k.focus();
          k.select();
        }
        break;
      case 'stealError':
        sfx('error');
        $('#lobby-steal-error').textContent = msg.message;
        $('#lobby-steal-key').focus();
        $('#lobby-steal-key').select();
        break;
      case 'deleteError':
        sfx('error');
        // erro do formulário de excluir dentro da sala
        if (S.joined && S.room && msg.roomId === S.roomId) {
          $('#lobby-delete-error').textContent = msg.message;
          const k = $('#lobby-delete-key');
          k.focus();
          k.select();
          break;
        }
        roomsError(msg.message);
        if (msg.reason === 'key') {
          const k = $(`#room-list [data-del="${msg.roomId}"]`);
          if (k) {
            k.focus();
            k.select();
          }
        }
        break;
      case 'roomDeleted':
        S.delRoom = null;
        roomsError('');
        toast(t('Sala "{name}" excluída', { name: msg.name }));
        renderRooms(true);
        break;
      case 'noticeHistory':
        S.notices = Array.isArray(msg.events) ? msg.events.map((e) => ({ ...e, stamp: { ...e.stamp, at: clientTime(e.stamp.at, msg.now) } })) : [];
        S.logDirty = true;
        if (S.logOpen) renderLog();
        break;
      case 'chatHistory':
        S.chat = Array.isArray(msg.messages) ? msg.messages.map((m) => ({ ...m, at: clientTime(m.at, msg.now) })) : [];
        S.chatUnread = 0;
        renderChat(true);
        break;
      case 'welcome':
        S.joined = true;
        S.joining = false;
        S.autoJoin = false;
        S.quietRender = true; // o próximo estado só mostra a mesa como está (ver once)
        S.myId = msg.playerId;
        S.token = msg.token;
        S.name = msg.name;
        S.roomId = msg.roomId;
        S.pwRoom = null;
        // de volta à sala (no lugar guardado ou, se a partida já acabou, como alguém novo)
        S.seatJoin = null;
        if (seatFor(msg.roomId)) dropSeat();
        sessionStorage.setItem('oh_token', msg.token);
        sessionStorage.setItem('oh_name', msg.name);
        sessionStorage.setItem('oh_room', msg.roomId);
        S.replaced = false;
        showReplaced();
        // de volta depois de cair: o estado pode chegar igual ao de antes, mas o que eu fiz
        // enquanto estava sem conexão (aposta, carta jogada) travou os painéis
        resetPlayCaches();
        break;
      case 'joinError': {
        // já dentro da sala: é a resposta a um pedido repetido, não pode tirar ninguém da sala
        if (S.joined && S.room) break;
        // voltando sozinho (recarregou depois de o servidor reiniciar) para uma sala com senha:
        // ninguém digitou nada, então "senha incorreta" confundiria
        const auto = S.autoJoin;
        S.autoJoin = false;
        // voltando ao lugar guardado (duplas) sem digitar senha: o servidor não reconheceu o token
        // (a partida acabou), então o lugar não existe mais e a entrada segue como a de qualquer um
        const seatTry = S.seatJoin;
        S.seatJoin = null;
        if (seatTry && (!msg.roomId || msg.roomId === seatTry)) dropSeat();
        if ((auto || seatTry) && msg.reason === 'password') msg.message = t('Essa sala tem senha: digite-a para voltar.');
        S.joining = false;
        S.joined = false;
        forgetRoom();
        S.uiScreen = S.name ? 'rooms' : 'name';
        // senha errada (ou pedida ao voltar): o campo de senha da sala fica aberto
        if (msg.reason === 'password' && msg.roomId) {
          S.roomsView = 'join';
          S.pwRoom = msg.roomId;
        }
        render();
        roomsError(msg.message);
        if (S.pwRoom) {
          const inp = $(`#room-list [data-pw="${S.pwRoom}"]`);
          if (inp) {
            inp.focus();
            inp.select();
          }
        }
        sfx('error');
        break;
      }
      case 'left':
        // duplas: quem sai no meio da partida deixa o lugar no piloto automático e pode voltar a
        // ele (o token fica guardado à parte, para não entrar sozinho de novo ao recarregar)
        if (msg.reason !== 'deleted' && ('keepSeat' in msg ? msg.keepSeat : inTeamGame())) saveSeat();
        S.joined = false;
        S.room = null;
        forgetRoom();
        S.uiScreen = 'rooms';
        S.roomsView = 'join';
        render();
        toggleLobbyDelete(false);
        if (msg.reason === 'deleted') {
          toast(t('A sala "{name}" foi excluída', { name: msg.name }), 'error');
          sfx('leave');
        }
        break;
      case 'state':
        S.stateAt = Date.now(); // referência para contagens que o servidor manda em ms
        S.room = msg.room;
        S.myId = msg.room.you;
        rememberNames(msg.room);
        render();
        S.quietRender = false;
        break;
      case 'event':
        // a hora mostrada é a do navegador, quando o aviso chegou (o relógio do servidor pode estar errado)
        if (msg.stamp) msg.stamp.at = Date.now();
        if (msg.kind === 'chat' && msg.msg) msg.msg.at = Date.now();
        handleEvent(msg);
        if (msg.stamp) addNotice(msg);
        break;
      case 'error':
        S.idleActed = false; // jogada recusada: ainda é a sua vez, o lembrete volta a valer
        toast(msg.message, 'error');
        sfx('error');
        // jogada recusada: a carta que saiu da mão (clicada ou solta na mesa) volta a aparecer
        // e os botões de aposta voltam a funcionar
        resetPlayCaches();
        render();
        break;
      default:
        break;
    }
  }

  function handleEvent(e) {
    switch (e.kind) {
      case 'joined':
        toast(t('{name} entrou na sala', { name: e.name }));
        sfx('join');
        break;
      case 'left':
        toast(t('{name} saiu', { name: e.name }));
        sfx('leave');
        break;
      case 'gameStart':
        // chega antes do estado da rodada 1: as animações (distribuir as cartas) tocam uma vez só
        S.animated.clear();
        S.peekId = null;
        S.lastTurnMine = false;
        S.heat = null;
        clearOverlay();
        toast(t('A partida começou!'), 'gold');
        sfx('start');
        break;
      case 'roundStart':
        if (e.mod) {
          bigBanner(t('{icon} {name} · Rodada {n}', { icon: e.mod.icon, name: e.mod.name, n: e.roundNumber }), 'global');
          toast(t('{icon} {name} está valendo nesta rodada (de {by})', { icon: e.mod.icon, name: e.mod.name, by: e.mod.byName }));
        } else {
          const cards = plural(e.cardsCount, 'carta', 'cartas');
          bigBanner(e.blind ? t('Rodada {n} · {cards}, às cegas!', { n: e.roundNumber, cards }) : t('Rodada {n} · {cards}', { n: e.roundNumber, cards }));
        }
        for (const b of e.bonus || []) {
          toast(b.id === S.myId ? t('🎯 Você ganhou +1 vida pelo palpite certeiro') : t('🎯 {name} ganhou +1 vida pelo palpite certeiro', { name: b.name }), 'gold');
        }
        break;
      case 'bet':
        if (e.playerId !== S.myId) {
          // a aposta já aparece no crachá do jogador; um aviso a mais só poluiria a tela
          sfx('bet', { volume: 0.7 });
        }
        break;
      case 'betsRevealed':
        // Baile de Máscaras: todos apostaram, as apostas aparecem de uma vez
        bigBanner(t('🎭 As máscaras caíram!'), 'gold');
        toast(t('🎭 Apostas: {list}', { list: (e.bets || []).map((b) => `${b.playerId === S.myId ? t('você') : b.name} ${b.value}`).join(' · ') }), 'gold');
        sfx('flip');
        break;
      case 'trick':
        if (e.clash) {
          // manilha matou manilha: animação + trilha do baralho de quem venceu
          const c = e.clash;
          try {
            if (window.Clash) window.Clash.play({ skin: c.skin, winnerName: c.winnerName, victimNames: c.victims.map((v) => (v.playerId === S.myId ? t('você') : v.name)), mine: e.winnerId === S.myId });
          } catch {
            /* sem animação */
          }
          sfx(`clash_${window.Clash && window.Clash.themes.includes(c.skin) ? c.skin : 'classic'}`);
          buzz([60, 40, 120]);
          // a animação tomou a tela: o JINX da dupla vira só um aviso
          if (e.jinx) toast(t('🤞 JINX! {names} se anularam', { names: jinxNames(e.jinx) }), 'gold');
        } else if (e.jinx) {
          // duplas: parceiros jogaram cartas iguais e se anularam. Faixa alegre, nunca de culpa.
          bigBanner(t('🤞 JINX!'), 'gold');
          sfx(e.winnerId && e.winnerId === S.myId ? 'trickWin' : 'tie');
          buzz([30, 40, 30]);
        } else if (!e.winnerId) {
          bigBanner(t('Vaza empatada!'), 'bad');
          sfx('tie');
        } else if (e.winnerId === S.myId) {
          bigBanner(t('Você levou a vaza!'), 'good');
          sfx('trickWin');
        } else {
          bigBanner(t('{name} levou a vaza', { name: e.winnerName }));
          sfx('trickTake');
        }
        break;
      case 'roundEnd':
        sfx('roundEnd');
        // duplas: a cobertura e a sintonia da minha dupla ganham um aviso (o resumo mostra o resto)
        if (Array.isArray(e.teams)) {
          const g = S.room && S.room.game;
          const mt = g ? myTeam(g) : null;
          const mine = mt && e.teams.find((tm) => tm.teamId === mt.id);
          if (mine) {
            for (const c of mine.covers || []) toast(t('🛟 {by} cobriu {who}!', { by: c.byId === S.myId ? t('Você') : c.byName, who: c.forId === S.myId ? t('você') : c.forName }), 'gold');
            if (mine.meld) toast(t('🎺 Sintonia total: cada um cravou a própria aposta!'), 'gold');
          }
        }
        for (const sb of e.sideBets || []) {
          const who = sb.playerId === S.myId ? t('Você') : sb.name;
          const target = sb.targetId === S.myId ? t('você') : sb.targetName;
          if (sb.hit) {
            toast(t('🎯 {who} acertou o palpite: só {target} perdeu vida.', { who, target }) + (sb.bonus ? ' ' + t('+1 vida na próxima rodada!') : ''), 'gold');
            if (sb.playerId === S.myId) sfx('trickWin', { delay: 0.5 });
          } else {
            toast(t('🎯 {who} errou o palpite em {target}.', { who, target }));
          }
        }
        break;
      case 'jimbo': {
        const man = rankName(e.manilha);
        bigBanner(e.playerId === S.myId ? t('🃏 Você trocou a vira! Manilha agora: {man}', { man }) : t('🃏 {name} trocou a vira! Manilha agora: {man}', { name: e.name, man }), 'gold');
        toast(t('🃏 Jimbo: a vira virou {vira}; manilha agora é {man}', { vira: cardName(e.vira.rank, e.vira.suit), man }), 'gold');
        sfx('start');
        sfx('flip', { delay: 0.15 });
        break;
      }
      case 'chat': {
        const m = e.msg;
        if (!m) break;
        S.chat.push(m);
        if (S.chat.length > 200) S.chat.splice(0, S.chat.length - 200);
        appendChat(m);
        if (!S.chatOpen && m.playerId !== S.myId) {
          S.chatUnread += 1;
          updateChatBadge();
          toast(`💬 ${m.name}: ${m.text.length > 60 ? m.text.slice(0, 60) + '…' : m.text}`, 'chat');
          sfx('click');
        }
        break;
      }
      case 'sideBet':
        if (e.playerId === S.myId) toast(t('🎯 Palpite feito! O alvo fica em segredo até o fim da rodada.'), 'gold');
        else toast(t('🎯 {name} fez um palpite secreto', { name: e.name }));
        sfx('bet');
        break;
      case 'power': {
        const who = e.playerId === S.myId ? t('Você') : e.name;
        const banner = t('{icon} {who} usou {power}!', { icon: e.icon, who, power: e.powerName });
        // animação própria de cada poder (public/powerfx.js); sem ela, a faixa de texto de antes
        const user = S.room && S.room.game && S.room.game.players.find((p) => p.id === e.playerId);
        if (window.PowerFx) {
          try {
            window.PowerFx.play({ skin: user ? user.skin : 'classic', powerId: e.powerId, icon: e.icon, name: e.powerName, scope: e.scope, who });
          } catch {
            bigBanner(banner, e.scope === 'global' ? 'global' : 'gold');
          }
        } else {
          bigBanner(banner, e.scope === 'global' ? 'global' : 'gold');
        }
        toast(`${e.icon} ${e.powerName}${e.scope === 'global' ? ' (global)' : ''}: ${e.detail}`, e.scope === 'global' ? '' : 'gold');
        sfx('start');
        break;
      }
      case 'powerRestored': {
        const who = e.playerId === S.myId ? t('Você') : e.name;
        const whose = e.victimId === S.myId ? t('sua manilha') : t('a manilha de {name}', { name: e.victimName });
        toast(t('🔄 {who} atropelou {whose}: poder recuperado!', { who, whose }), 'gold');
        sfx('start', { delay: 0.3 });
        break;
      }
      case 'gameEnd':
        // duplas: winnerIds traz todos os vencedores (a dupla inteira; na Fusão, mais de uma dupla)
        if (Array.isArray(e.winnerIds)) {
          const iWon = e.winnerIds.includes(S.myId);
          if (e.merger) toast(t('🤝 Fusão! {name} dividem a vitória!', { name: e.winnerName }), 'gold');
          else toast(e.winnerName ? t('{name} venceu a partida!', { name: e.winnerName }) : t('A partida terminou empatada!'), 'gold');
          if (e.winnerIds.length) playWinMp3(() => sfx(iWon ? 'win' : 'lose'));
          else sfx('lose');
          break;
        }
        toast(e.winnerName ? t('{name} venceu a partida!', { name: e.winnerName }) : t('A partida terminou empatada!'), 'gold');
        if (e.winnerId) playWinMp3(() => sfx(e.winnerId === S.myId ? 'win' : 'lose'));
        else sfx('lose');
        break;
      case 'autopilot':
        // duplas: quem cai (ou sai) vira piloto automático até voltar
        if (e.on) toast(e.playerId === S.myId ? t('🤖 Você está no piloto automático') : t('🤖 {name} está no piloto automático', { name: e.name }));
        else toast(e.playerId === S.myId ? t('👋 Você voltou: o piloto automático saiu') : t('👋 {name} voltou', { name: e.name }), 'good');
        sfx(e.on ? 'leave' : 'join');
        break;
      case 'backToLobby':
        clearOverlay();
        if (!S.end) toast(t('De volta ao lobby'));
        break;
      case 'forfeit':
        toast(e.playerId === S.myId ? t('⏱️ Você não voltou a tempo e foi eliminado') : t('⏱️ {name} não voltou a tempo e foi eliminado', { name: e.name }), 'error');
        sfx('leave');
        break;
      case 'turnTimeout':
        toast(e.playerId === S.myId ? t('⏱️ Você demorou demais: o jogo jogou por você') : t('⏱️ {name} demorou demais: o jogo jogou por ele', { name: e.name }), 'error');
        break;
      case 'leaderStolen':
        toast(t('👑 {name} assumiu a liderança da sala', { name: e.name }), 'gold');
        sfx('start');
        break;
      default:
        break;
    }
  }

  // ---------- chat da sala ----------
  // Cada mensagem mostra onde foi mandada: rodada e vaza (ou apostas / fim da rodada / lobby).
  function chatWhere(m) {
    if (m.round == null) return t('Lobby');
    if (m.phase === 'gameEnd') return t('Rodada {n} · fim da partida', { n: m.round });
    if (m.phase === 'roundEnd') return t('Rodada {n} · fim da rodada', { n: m.round });
    if (m.phase === 'betting') return t('Rodada {n} · apostas', { n: m.round });
    return t('Rodada {n} · Vaza {trick}', { n: m.round, trick: m.trick });
  }
  function chatItem(m) {
    const li = el('li', 'chat-msg' + (m.playerId === S.myId ? ' mine' : ''));
    const time = new Date(m.at || Date.now()).toLocaleTimeString(timeLocale(), { hour: '2-digit', minute: '2-digit' });
    li.innerHTML =
      `<div class="chat-meta"><b style="--hue:${hue(m.name)}">${esc(m.playerId === S.myId ? t('Você') : m.name)}</b>` +
      `<span class="chat-where">${esc(chatWhere(m))}</span><span class="chat-time">${time}</span></div>` +
      `<div class="chat-text">${esc(m.text)}</div>`;
    return li;
  }
  function renderChat(scroll) {
    const list = $('#chat-list');
    if (!list) return;
    list.innerHTML = '';
    if (!S.chat.length) list.appendChild(el('li', 'chat-empty', t('Nenhuma mensagem ainda. Diga oi!')));
    for (const m of S.chat) list.appendChild(chatItem(m));
    if (scroll) list.scrollTop = list.scrollHeight;
    updateChatBadge();
  }
  function appendChat(m) {
    const list = $('#chat-list');
    if (!list) return;
    const empty = list.querySelector('.chat-empty');
    if (empty) empty.remove();
    // só rola até o fim se já estava no fim (não puxa quem está lendo mensagens antigas)
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    list.appendChild(chatItem(m));
    while (list.children.length > 200) list.firstChild.remove();
    if (atEnd || m.playerId === S.myId) list.scrollTop = list.scrollHeight;
  }
  function updateChatBadge() {
    const b = $('#chat-badge');
    if (!b) return;
    b.textContent = S.chatUnread > 9 ? '9+' : String(S.chatUnread);
    b.classList.toggle('hidden', !S.chatUnread);
  }
  function setChatOpen(open) {
    if (open && S.logOpen) setLogOpen(false);
    S.chatOpen = open;
    $('#chat-panel').classList.toggle('hidden', !open);
    $('#btn-chat').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('#btn-chat').classList.toggle('active', open);
    if (open) {
      S.chatUnread = 0;
      updateChatBadge();
      const list = $('#chat-list');
      list.scrollTop = list.scrollHeight;
      // no celular o teclado abriria por cima da mesa sem pedir: só foca no computador
      if (!isTouch()) $('#chat-input').focus();
    }
  }

  // Hora do servidor convertida para o relógio do navegador (corrige servidor com relógio errado).
  function clientTime(at, serverNow) {
    return at && serverNow ? at + (Date.now() - serverNow) : at;
  }

  // ---------- histórico de avisos ----------
  // O texto é montado aqui a partir do evento (cada um vê "Você" no lugar do próprio nome).
  function noticeLines(e) {
    const me = (id) => id && id === S.myId;
    const nm = (id, name) => (me(id) ? t('Você') : name);
    switch (e.kind) {
      case 'local':
        return [[e.text, e.tone]];
      case 'joined':
        return [[t('{name} entrou na sala', { name: e.name })]];
      case 'left':
        return [[t('{name} saiu', { name: e.name })]];
      case 'gameStart':
        return [[t('A partida começou!'), 'gold']];
      case 'roundStart': {
        const cards = plural(e.cardsCount, 'carta', 'cartas');
        const out = [[e.blind ? t('Rodada {n} começou: {cards}, às cegas', { n: e.roundNumber, cards }) : t('Rodada {n} começou: {cards}', { n: e.roundNumber, cards })]];
        if (e.mod) out.push([t('{icon} {name} está valendo nesta rodada (de {by})', { icon: e.mod.icon, name: e.mod.name, by: e.mod.byName }), 'global']);
        for (const b of e.bonus || []) out.push([me(b.id) ? t('🎯 Você ganhou +1 vida pelo palpite certeiro') : t('🎯 {name} ganhou +1 vida pelo palpite certeiro', { name: b.name }), 'gold']);
        return out;
      }
      case 'bet':
        // aposta secreta (Baile de Máscaras): o valor não vem no evento
        if (e.value == null) return [[t('🎭 {name} apostou em segredo', { name: nm(e.playerId, e.name) })]];
        return [[t('{name} apostou {value}', { name: nm(e.playerId, e.name), value: e.value })]];
      case 'betsRevealed':
        return [[t('🎭 Apostas: {list}', { list: (e.bets || []).map((b) => `${nm(b.playerId, b.name)} ${b.value}`).join(' · ') }), 'gold']];
      case 'sideBet':
        return [[t('🎯 {name} fez um palpite secreto', { name: nm(e.playerId, e.name) })]];
      case 'trick': {
        // duplas: parceiros se anularam (alegre, sem culpa)
        const jinx = e.jinx ? [[t('🤞 JINX! {names} se anularam', { names: jinxNames(e.jinx) }), 'gold']] : [];
        if (!e.winnerId) return jinx.concat([[t('Vaza empatada: ninguém levou'), 'bad']]);
        const out = jinx.concat([[t('{name} levou a vaza', { name: nm(e.winnerId, e.winnerName) }), me(e.winnerId) ? 'good' : '']]);
        if (e.clash && e.clash.victims) {
          const v = e.clash.victims.map((x) => (me(x.playerId) ? t('você') : x.name)).join(', ');
          out.push([t('💥 Manilha matou manilha: {who} passou por cima de {victims}', { who: nm(e.winnerId, e.winnerName), victims: v }), 'gold']);
        }
        return out;
      }
      case 'roundEnd': {
        const out = [];
        // duplas: uma linha por dupla (quem errou sozinho não aparece; só a soma da dupla conta)
        if (Array.isArray(e.teams)) {
          for (const tm of e.teams) {
            const { gain, loss } = lifeDelta(tm);
            const v = { team: `${tm.shape || ''} ${tm.name}`.trim(), bet: tm.bet, won: tm.won, lives: plural(loss || gain, 'vida', 'vidas') };
            if (loss) out.push([t('{team}: aposta {bet}, fez {won}, −{lives}', v), 'bad']);
            else if (gain) out.push([t('{team} cravou e ganhou {lives}: aposta {bet}, fez {won}', v), 'good']);
            else out.push([t('{team} cravou: aposta {bet}, fez {won}', v), 'good']);
            for (const c of tm.covers || []) out.push([t('🛟 {by} cobriu {who}', { by: nm(c.byId, c.byName), who: me(c.forId) ? t('você') : c.forName }), 'gold']);
            if (tm.meld) out.push([t('🎺 Sintonia total: {team} cravou cada aposta', v), 'gold']);
            if (tm.broke) out.push([t('💀 {team} zerou as vidas', v), 'bad']);
          }
          return out;
        }
        for (const s of e.summary || []) {
          const who = nm(s.id, s.name);
          const { gain, loss } = lifeDelta(s);
          const v = { who, lives: plural(loss || gain, 'vida', 'vidas'), bet: s.bet, won: s.won };
          if (gain > 0 && !loss) out.push([t('{who} cravou e ganhou {lives}: apostou {bet}, fez {won}', v), 'good']);
          else if (loss) out.push([s.eliminated ? t('{who} perdeu {lives} (apostou {bet}, fez {won}) e saiu da partida', v) : t('{who} perdeu {lives} (apostou {bet}, fez {won})', v), 'bad']);
          else out.push([t('{who} cravou: apostou {bet}, fez {won}', v), 'good']);
        }
        for (const sb of e.sideBets || []) {
          const who = nm(sb.playerId, sb.name);
          const target = me(sb.targetId) ? t('você') : sb.targetName;
          out.push(sb.hit
            ? [t('🎯 {who} acertou o palpite: só {target} perdeu vida.', { who, target }) + (sb.bonus ? ' ' + t('+1 vida na próxima rodada!') : ''), 'gold']
            : [t('🎯 {who} errou o palpite em {target}.', { who, target })]);
        }
        return out;
      }
      case 'jimbo': {
        const man = rankName(e.manilha);
        const vira = cardName(e.vira.rank, e.vira.suit);
        return [[t('🃏 {who} trocou a vira: agora é {vira}, manilha {man}', { who: nm(e.playerId, e.name), vira, man }), 'gold']];
      }
      case 'power':
        return [[t('{icon} {who} usou {power}{scope}: {detail}', { icon: e.icon, who: nm(e.playerId, e.name), power: e.powerName, scope: e.scope === 'global' ? ' (global)' : '', detail: e.detail }), e.scope === 'global' ? 'global' : 'gold']];
      case 'powerRestored': {
        const whose = me(e.victimId) ? t('sua manilha') : t('a manilha de {name}', { name: e.victimName });
        return [[t('🔄 {who} atropelou {whose}: poder recuperado!', { who: nm(e.playerId, e.name), whose }), 'gold']];
      }
      case 'gameEnd':
        // duplas: o nome do vencedor já é o da dupla (ou das duplas, na Fusão)
        if (Array.isArray(e.winnerIds)) {
          if (e.merger) return [[t('🤝 Fusão! {name} dividem a vitória!', { name: e.winnerName }), 'gold']];
          return [[e.winnerName ? t('🏆 {name} venceu a partida!', { name: e.winnerName }) : t('A partida terminou empatada!'), 'gold']];
        }
        return [[e.winnerName ? t('🏆 {name} venceu a partida!', { name: nm(e.winnerId, e.winnerName) }) : t('A partida terminou empatada!'), 'gold']];
      case 'autopilot':
        return [[e.on ? t('🤖 {name} está no piloto automático', { name: nm(e.playerId, e.name) }) : t('👋 {name} voltou', { name: nm(e.playerId, e.name) }), e.on ? 'bad' : 'good']];
      case 'backToLobby':
        return [[t('De volta ao lobby')]];
      case 'forfeit':
        return [[t('⏱️ {name} não voltou a tempo e foi eliminado', { name: nm(e.playerId, e.name) }), 'bad']];
      case 'turnTimeout':
        return [[t('⏱️ {name} demorou demais: o jogo jogou por ele', { name: nm(e.playerId, e.name) }), 'bad']];
      case 'leaderStolen':
        return [[t('👑 {name} assumiu a liderança da sala', { name: e.name }), 'gold']];
      default:
        return [];
    }
  }
  function logItem(e, text, tone) {
    const li = el('li', `chat-msg log-msg${tone ? ' log-' + tone : ''}`);
    const time = new Date((e.stamp && e.stamp.at) || Date.now()).toLocaleTimeString(timeLocale(), { hour: '2-digit', minute: '2-digit' });
    li.innerHTML =
      `<div class="chat-meta"><span class="chat-where">${esc(chatWhere(e.stamp || {}))}</span><span class="chat-time">${time}</span></div>` +
      `<div class="chat-text">${esc(text)}</div>`;
    return li;
  }
  function addNotice(e) {
    S.notices.push(e);
    if (S.notices.length > 300) S.notices.splice(0, S.notices.length - 300);
    // com o painel fechado não mexe na página: monta tudo de uma vez quando abrir
    if (!S.logOpen) {
      S.logDirty = true;
      return;
    }
    const list = $('#log-list');
    const empty = list.querySelector('.chat-empty');
    if (empty) empty.remove();
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    for (const [text, tone] of noticeLines(e)) list.appendChild(logItem(e, text, tone));
    while (list.children.length > 600) list.firstChild.remove();
    if (atEnd) list.scrollTop = list.scrollHeight;
  }
  function renderLog() {
    const list = $('#log-list');
    if (!list) return;
    const frag = document.createDocumentFragment();
    for (const e of S.notices) for (const [text, tone] of noticeLines(e)) frag.appendChild(logItem(e, text, tone));
    list.innerHTML = '';
    if (!frag.childNodes.length) list.appendChild(el('li', 'chat-empty', t('Nenhum aviso ainda.')));
    list.appendChild(frag);
    list.scrollTop = list.scrollHeight;
    S.logDirty = false;
  }
  function setLogOpen(open) {
    if (open && S.chatOpen) setChatOpen(false);
    S.logOpen = open;
    $('#log-panel').classList.toggle('hidden', !open);
    $('#btn-log').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('#btn-log').classList.toggle('active', open);
    if (open) renderLog();
  }

  // win.mp3 (sounds/) quando alguém ganha a partida. Sem o arquivo (ou se o navegador não
  // deixar tocar), não toca nada dele e fica o som sintetizado de sempre (fallback).
  function playWinMp3(fallback) {
    if (window.Sfx && window.Sfx.isMuted()) return;
    let done = false;
    const fail = () => {
      if (done) return;
      done = true;
      S.winAudio = null;
      fallback();
    };
    try {
      const a = new Audio('sounds/win.mp3');
      a.volume = 0.1;
      S.winAudio = a;
      a.addEventListener('error', fail, { once: true });
      a.addEventListener('playing', () => { done = true; }, { once: true });
      const p = a.play();
      if (p && p.catch) p.catch(fail);
    } catch {
      fail();
    }
  }

  // ---------- telas ----------
  // botão de voltar do topo esquerdo: cada tela diz o texto e qual ação ele faz
  const TOP_BACK = {
    name: ['Voltar', () => $('#btn-back-splash').click()],
    rooms: ['Voltar', () => $('#btn-back-rooms').click()],
    learn: ['Voltar para as salas', () => S.learnExit && S.learnExit()],
    lobby: ['Sair da sala', () => $('#btn-leave').click()],
  };
  // O botão fica dentro do painel da tela atual, no canto superior esquerdo, sem ocupar uma linha
  // (style.css). No lobby fica fora do painel, em cima à esquerda; no celular (painel em tela
  // cheia) fica numa linha pequena no topo do painel.
  const wideLobby = window.matchMedia('(min-width: 701px) and (min-height: 521px)');
  wideLobby.addEventListener('change', () => updateTopBack(S.screen));
  function updateTopBack(id) {
    const cfg = TOP_BACK[id];
    const b = $('#btn-top-back');
    b.classList.toggle('hidden', !cfg);
    if (!cfg) return;
    b.querySelector('.top-back-label').textContent = t(cfg[0]);
    const host = id === 'lobby' ? $(wideLobby.matches ? '.lobby-wrap' : '.panel-lobby') : $(`#screen-${id} .panel`);
    if (host && host.firstElementChild !== b) host.prepend(b);
  }

  function showScreen(id) {
    S.screen = id;
    updateTopBack(id);
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${id}`));
    document.body.classList.toggle('in-room', id === 'lobby' || id === 'game');
    document.body.classList.toggle('in-game', id === 'game');
    keepAwake(id === 'game'); // tela acesa só durante a partida
  }

  function render() {
    if (!S.joined || !S.room) {
      // fora da sala (sala excluída no meio da vez, joinError): nada de lembrete "ainda é a sua vez"
      clearInterval(S.idleTimer);
      S.idleTimer = null;
      S.lastTurnMine = false;
      setHeat(0);
      // só quando saiu de vez: caiu e está reconectando, a sala continua (aviso de conexão)
      if (S.connected && !S.joining) S.room = null;
      clearOverlay();
      if (S.end) hideEnd();
      showScreen(S.uiScreen);
      if (S.uiScreen === 'rooms') renderRooms();
      return;
    }
    const me = S.room.players.find((p) => p.id === S.myId);
    // fora da partida mas na sala com partida em andamento: assiste a mesa (S.spectating)
    if (S.room.phase === 'game' && me && S.room.game) {
      if (S.end && S.room.game.phase !== 'gameEnd') hideEnd(); // começou outra partida
      S.spectating = !me.inGame;
      showScreen('game');
      renderGame(S.room.game);
      fitHud();
      fitTeamTop();
    } else {
      S.spectating = false;
      S.handOrder = [];
      setHeat(0);
      // no lobby não tem vez nem modal do fim da partida
      clearInterval(S.idleTimer);
      S.idleTimer = null;
      S.lastTurnMine = false;
      clearOverlay();
      showScreen('lobby');
      renderLobby(S.room);
      fitLobbyHead();
    }
  }

  // Fundo pegando fogo (public/heat.js): depois que todos apostam, quanto mais a soma das apostas
  // se afasta do número de cartas, mais gente vai perder vida e mais o fundo pega fogo.
  // Só calcula enquanto as cartas estão sendo jogadas. No resumo da rodada o servidor já tirou
  // os eliminados de `alive`, então recalcular ali inventaria uma diferença (e o apocalipse
  // tocava no fim da partida): o resumo só repete o nível que a rodada já tinha.
  function heatOf(g) {
    if (['playing', 'trickWait', 'trickEnd'].includes(g.phase)) {
      const alive = g.players.filter((p) => p.alive);
      if (!alive.length || alive.some((p) => p.bet == null)) return null;
      // soma a aposta de todos que apostaram nesta rodada
      const sum = g.players.reduce((a, p) => a + (p.bet == null ? 0 : p.bet), 0);
      const info = { sum, cards: g.cardsCount, diff: Math.abs(sum - g.cardsCount) };
      S.heat = { round: g.roundNumber, info };
      return info;
    }
    if (g.phase === 'roundEnd' && S.heat && S.heat.round === g.roundNumber) return S.heat.info;
    return null;
  }
  function setHeat(level, info) {
    try {
      if (window.Heat) window.Heat.set(level, info);
    } catch {
      /* sem fogo */
    }
  }

  // ---------- tela 3: criar ou entrar numa sala ----------
  function forgetRoom() {
    S.token = null;
    S.roomId = null;
    sessionStorage.removeItem('oh_token');
    sessionStorage.removeItem('oh_room');
  }

  // Jogo em duplas: quem sai pelo botão deixa o lugar no piloto automático até voltar. O token
  // desse lugar fica guardado à parte (oh_seat), e não em oh_token/oh_room, que fariam a página
  // entrar sozinha de novo ao recarregar. Entrar nessa sala pela lista manda o token e o servidor
  // devolve o mesmo lugar (sem senha). Acabou a partida: o token não vale mais e a entrada é normal.
  function inTeamGame() {
    const g = S.room && S.room.game;
    return !!(g && g.teamMode && !S.spectating && g.players.some((p) => p.id === S.myId));
  }
  function saveSeat() {
    if (!S.token || !S.roomId) return;
    S.seat = { roomId: S.roomId, token: S.token };
    try {
      sessionStorage.setItem('oh_seat', JSON.stringify(S.seat));
    } catch {
      /* sem storage: vale só até recarregar */
    }
  }
  function seatFor(roomId) {
    return S.seat && S.seat.roomId === roomId ? S.seat : null;
  }
  function dropSeat() {
    S.seat = null;
    sessionStorage.removeItem('oh_seat');
  }
  function loadSeat() {
    try {
      const s = JSON.parse(sessionStorage.getItem('oh_seat') || 'null');
      return s && typeof s.roomId === 'string' && typeof s.token === 'string' ? s : null;
    } catch {
      return null;
    }
  }

  function roomsError(text) {
    $('#rooms-error').textContent = text || '';
  }

  function setRoomsView(view) {
    S.roomsView = view;
    S.pwRoom = null;
    roomsError('');
    renderRooms();
    if (view === 'join') send({ type: 'listRooms' });
    if (view === 'create') $('#create-name').focus();
  }

  // force: ação do próprio usuário (abrir/fechar um campo), redesenha mesmo com um campo em foco
  function renderRooms(force) {
    const v = S.roomsView;
    $('#rooms-title').textContent = v === 'create' ? t('Criar sala') : v === 'join' ? t('Salas abertas') : t('E agora?');
    $('#rooms-sub').textContent = S.joining ? t('Entrando na sala…') : v === 'choice' ? t('Jogando como {name}', { name: S.name }) : '';
    // enquanto o servidor responde (senha, criação): nada de cliques repetidos, e dá para ver que está indo
    $('.panel-rooms').classList.toggle('busy', !!S.joining);
    $('.panel-rooms').setAttribute('aria-busy', S.joining ? 'true' : 'false');
    $('#rooms-choice').classList.toggle('hidden', v !== 'choice');
    $('#rooms-join').classList.toggle('hidden', v !== 'join');
    $('#create-form').classList.toggle('hidden', v !== 'create');
    if (v !== 'join') return;

    const list = $('#room-list');
    // não redesenha enquanto alguém digita a senha (a lista chega de novo a cada mudança no servidor)
    const typing = document.activeElement && document.activeElement.matches('#room-list input');
    $('#room-empty').classList.toggle('hidden', S.rooms.length > 0);
    const sig = JSON.stringify([S.rooms, S.pwRoom, S.delRoom, S.seat && S.seat.roomId]);
    if (list.dataset.sig === sig || (typing && !force)) return;
    list.dataset.sig = sig;
    list.innerHTML = S.rooms
      .map((r) => {
        // duplas: o meu lugar guardado nesta sala conta entre os jogadores; cheia ou não, dá para voltar a ele
        const full = r.players >= r.maxPlayers && !seatFor(r.id);
        const status = full ? t('cheia') : r.phase === 'game' ? t('em partida') : t('no lobby');
        const pw =
          S.pwRoom === r.id
            ? `<form class="room-pw" data-room="${esc(r.id)}"><input type="password" maxlength="32" placeholder="${esc(t('Senha da sala'))}" data-pw="${esc(r.id)}" autocomplete="off">` +
              `<button class="btn btn-primary btn-sm" type="submit">${t('Confirmar')}</button></form>`
            : '';
        // excluir: pede a chave secreta (o servidor confere)
        const del =
          S.delRoom === r.id
            ? `<form class="room-pw room-del-form" data-room="${esc(r.id)}"><input type="password" placeholder="${esc(t('Chave secreta'))}" data-del="${esc(r.id)}" autocomplete="off" spellcheck="false">` +
              `<button class="btn btn-danger btn-sm" type="submit">${t('Excluir sala')}</button></form>`
            : '';
        const open = S.pwRoom === r.id ? ' open' : S.delRoom === r.id ? ' open del' : '';
        return (
          `<li class="${open.trim()}"><div class="room-row">` +
          `<button type="button" class="room-item" data-room="${esc(r.id)}" ${full ? 'disabled' : ''}>` +
          `<span class="room-name">${r.locked ? `<span class="room-lock" title="${t('Sala com senha')}">🔒</span>` : ''}${esc(r.name)}</span>` +
          `<span class="room-meta">${r.players}/${r.maxPlayers} · ${status}</span>` +
          '</button>' +
          `<button type="button" class="room-del" data-del-room="${esc(r.id)}" title="${esc(t('Excluir sala'))}" aria-label="${esc(t('Excluir sala'))}">🗑</button>` +
          `</div>${pw}${del}</li>`
        );
      })
      .join('');
    const inp = (S.pwRoom && list.querySelector(`[data-pw="${S.pwRoom}"]`)) || (S.delRoom && list.querySelector(`[data-del="${S.delRoom}"]`));
    if (inp) inp.focus();
  }

  function joinRoom(roomId, password) {
    roomsError('');
    if (!S.connected) return roomsError(t('Sem conexão com o servidor. Tentando reconectar…'));
    if (S.joining) return;
    S.joining = true;
    renderRooms(true);
    // duplas: o lugar deixado no piloto automático nesta sala volta para mim (o servidor reconhece o token)
    const seat = seatFor(roomId);
    S.seatJoin = seat ? roomId : null;
    send({ type: 'join', roomId, password: password || undefined, name: S.name, skin: S.skin, token: seat ? seat.token : undefined });
  }

  // ---------- tela 4: lobby ----------
  function buildSkinGrid() {
    const grid = $('#skin-grid');
    // remonta quando o idioma muda
    const key = I18N.lang;
    if (grid.childElementCount && grid.dataset.key === key) return;
    grid.dataset.key = key;
    // cada opção mostra o que dá para reconhecer de relance: o verso, o nome e os ícones dos poderes
    grid.innerHTML = SKINS.list
      .map(
        (s) =>
          `<button type="button" class="skin-tile${s.locked ? ' locked' : ''}" role="radio" aria-checked="false" data-skin="${s.id}" data-silent="1" ${s.locked ? 'disabled' : ''} title="${s.locked ? t('Em breve') : esc(t(s.name))}">` +
          `<span class="tile-art">${Cards.back({ skin: s.id })}</span>` +
          `<span class="skin-name">${esc(t(s.name))}</span>` +
          (s.powers ? `<span class="tile-icons" aria-hidden="true">${s.powers.personal.icon}${s.powers.global.icon}</span>` : '') +
          '</button>'
      )
      .join('');
    if (grid.dataset.bound) return;
    grid.dataset.bound = '1';
    grid.addEventListener('click', (e) => {
      const t = e.target.closest('.skin-tile');
      if (!t || t.disabled) return;
      chooseSkin(t.dataset.skin);
    });
  }

  function chooseSkin(id) {
    if (!SKINS.isSelectable(id)) return;
    S.skin = id;
    saveLocal('oh_skin', id);
    sfx('skin');
    send({ type: 'setSkin', skin: id });
    updateSkinGrid();
  }

  function updateSkinGrid() {
    // o lobby (fundo, painel, botões, destaques, rolagem) assume o estilo do baralho escolhido
    const lobby = $('#screen-lobby');
    if (lobby && lobby.dataset.skin !== S.skin) lobby.dataset.skin = S.skin;
    $('#skin-grid')
      .querySelectorAll('.skin-tile')
      .forEach((t) => {
        const on = t.dataset.skin === S.skin;
        t.classList.toggle('selected', on);
        t.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    renderDeckHero();
  }

  // baralho escolhido em destaque: cartas de verdade + os dois poderes explicados bem ao lado
  function renderDeckHero() {
    const hero = $('#deck-hero');
    const s = SKINS.byId[S.skin];
    if (!s) return;
    const heroKey = `${s.id}|${I18N.lang}`;
    if (hero.dataset.key === heroKey) return;
    hero.dataset.key = heroKey;
    const power = (kind, tag, who) => {
      const d = s.powers && s.powers[kind];
      if (!d) return '';
      return (
        `<div class="power-card ${kind}"><span class="pc-icon">${d.icon}</span><div>` +
        `<div class="pc-head"><b>${esc(t(d.name))}</b><span class="pc-tag">${tag} · ${who}</span></div>` +
        `<p>${esc(t(d.desc))}</p></div></div>`
      );
    };
    hero.innerHTML =
      '<div class="hero-cards" aria-hidden="true">' +
      `<div class="hc back">${Cards.back({ skin: s.id })}</div>` +
      `<div class="hc f1">${Cards.face({ rank: 1, suit: 'copas' }, { skin: s.id })}</div>` +
      `<div class="hc f2">${Cards.face({ rank: 3, suit: 'paus' }, { skin: s.id, manilha: true })}</div>` +
      '</div>' +
      '<div class="hero-info">' +
      `<div class="hero-name">${esc(t(s.name))}<span class="hero-badge">${t('✓ seu baralho')}</span></div>` +
      (s.powers
        ? '<div class="power-cards">' +
          power('personal', t('Pessoal'), t('só para você')) +
          power('global', t('Global'), t('todos, na rodada seguinte')) +
          `</div><p class="hero-note">${t('Durante a partida você usa <b>um</b> dos dois. O outro fica bloqueado.')}</p>`
        : '') +
      '</div>';
  }

  // Os botões fixos do topo (idioma, som, chat...) não podem cobrir o "Sair da sala": se o cabeçalho
  // do lobby passa por baixo deles, ganha um recuo à direita do tamanho exato da sobreposição.
  function fitLobbyHead() {
    const head = $('.lobby-head');
    const bar = $('.top-actions');
    if (!head || !bar || !head.offsetParent) return;
    head.style.paddingRight = '';
    const h = head.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const overlap = h.top < b.bottom && h.bottom > b.top && h.right > b.left;
    if (overlap) head.style.paddingRight = `${Math.ceil(h.right - b.left + 10)}px`;
  }

  // O mesmo para o placar do topo da mesa (rodada, vaza, apostas): no celular ele passa por baixo
  // dos botões fixos; ganha uma margem à direita do tamanho da sobreposição (e quebra linha).
  function fitHud() {
    const left = $('.hud-left');
    const bar = $('.top-actions');
    if (!left || !bar || !left.offsetParent) return;
    left.style.marginRight = '';
    const h = left.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    if (h.top < b.bottom && h.bottom > b.top && h.right > b.left) {
      const base = parseFloat(getComputedStyle(left).marginRight) || 0;
      left.style.marginRight = `${Math.ceil(base + h.right - b.left + 8)}px`;
    }
  }

  // Duplas: a barra das duplas é uma linha a mais no topo. Se alguma ficha cair embaixo dos botões
  // fixos (celular deitado, 3-4 duplas), a barra desce para logo abaixo deles. A faixa "Assistindo"
  // e o placar aberto (computador) começam embaixo do topo, para não tapar as fichas.
  // Sem duplas tudo volta ao CSS (os estilos postos aqui são limpos).
  function fitTeamTop() {
    const screen = $('#screen-game');
    const bar = $('#team-bar');
    const hud = $('.hud');
    const sb = $('#scoreboard');
    const spec = $('#spectator-bar');
    if (!screen || !bar || !hud) return;
    bar.style.marginTop = '';
    const on = screen.classList.contains('has-teams') && !!bar.offsetParent;
    if (!on) {
      if (sb) sb.style.top = '';
      if (spec) spec.style.top = '';
      return;
    }
    const btns = [...document.querySelectorAll('.top-actions > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
    let push = 0;
    for (const chip of bar.children) {
      const r = chip.getBoundingClientRect();
      for (const b of btns) {
        if (r.top < b.bottom && r.bottom > b.top && r.left < b.right && r.right > b.left) push = Math.max(push, b.bottom - r.top + 4);
      }
    }
    if (push) bar.style.marginTop = `${Math.ceil(push)}px`;
    const below = Math.ceil(hud.getBoundingClientRect().bottom - screen.getBoundingClientRect().top) + 6;
    if (spec) spec.style.top = `${below}px`;
    if (sb) sb.style.top = DESKTOP_SB.matches ? `${below}px` : '';
  }

  function renderLobby(r) {
    const isLeader = r.leaderId === S.myId;
    // excluir a sala por dentro: só o líder vê o botão
    $('#btn-delete-room').classList.toggle('hidden', !isLeader);
    // roubar a liderança: só aparece para quem não é o líder (pede a chave secreta)
    $('#btn-steal-leader').classList.toggle('hidden', isLeader);
    if (isLeader && !$('#lobby-steal').classList.contains('hidden')) toggleLobbySteal(false);
    if (!isLeader && !$('#lobby-delete').classList.contains('hidden')) toggleLobbyDelete(false);
    const me = r.players.find((p) => p.id === S.myId);
    if (me && me.skin && SKINS.isSelectable(me.skin) && me.skin !== S.skin) {
      S.skin = me.skin;
      saveLocal('oh_skin', me.skin);
    }
    buildSkinGrid();
    updateSkinGrid();

    $('#lobby-title').textContent = r.roomName || t('Sala');
    const leader = r.players.find((p) => p.isLeader);
    $('#lobby-count').textContent =
      t('{n} de {max} jogadores', { n: r.players.length, max: r.maxPlayers }) + (leader ? ' · ' + t('líder: {name}', { name: leader.id === S.myId ? t('você') : leader.name }) : '');

    // "partida em andamento" aparece só na frase do rodapé (sem repetir num banner no topo)
    $('#lobby-banner').classList.add('hidden');

    const list = $('#lobby-players');
    // jogo em duplas: cada linha ganha a cor e a forma da dupla
    const teamsOn = !!(r.options && r.options.teams === 'pairs');
    const lobbyTeams = teamsOn && Array.isArray(r.teams) ? r.teams : null;
    const html = r.players
      .map((p, i) => {
        const tm = lobbyTeams ? teamOf(lobbyTeams, p) : null;
        let status;
        if (p.bot) {
          // bot: o tipo (o líder troca clicando) e o botão de remover
          const kindLabel = (k) => (k === 'claude' ? t('✨ Claude') : t('🤖 Estático'));
          status = isLeader
            ? `<span class="bot-kind" role="radiogroup" aria-label="${esc(t('Tipo do bot'))}">` +
              ['static', 'claude']
                .map((k) => `<button type="button" class="${p.bot === k ? 'active' : ''}" data-bot-kind="${k}" data-bot="${esc(p.id)}" aria-checked="${p.bot === k}" role="radio">${kindLabel(k)}</button>`)
                .join('') +
              `</span><button type="button" class="bot-remove" data-remove-bot="${esc(p.id)}" title="${esc(t('Remover bot'))}" aria-label="${esc(t('Remover bot'))}">✕</button>`
            : `<span class="status bot">${kindLabel(p.bot)}</span>`;
        } else if (p.isLeader) status = `<span class="status leader">${t('Líder')}</span>`;
        else if (!p.connected) status = `<span class="status off">${t('Offline')}</span>`;
        else if (p.ready) status = `<span class="status ready">${t('Pronto ✓')}</span>`;
        else status = `<span class="status">${t('Aguardando')}</span>`;
        return (
          `<li class="${p.id === S.myId ? 'me' : ''}${S.lobbySeen.has(p.id) ? '' : ' enter'}${tm ? ' team' : ''}" style="--i:${i}${tm ? `;--tc:${teamColor(tm)}` : ''}">${avatar(p.name)}` +
          '<span class="pinfo">' +
          `<span class="pname">${teamShape(tm)}${esc(p.name)}${p.isLeader ? `<span class="crown" title="${t('Líder da sala')}">👑</span>` : ''}${p.id === S.myId ? ` <span class="muted">${t('(você)')}</span>` : ''}</span>` +
          `<span class="pdeck">${tm ? `<span class="pteam">${esc(tm.name)}</span><span class="sep">·</span>` : ''}<span class="pskin">${Cards.back({ skin: p.skin })}</span>${esc(skinName(p.skin))}</span>` +
          '</span>' +
          status +
          '</li>'
        );
      })
      .join('');
    if (list.dataset.html !== html) {
      list.dataset.html = html;
      list.innerHTML = html;
    }
    const botControls = $('#bot-controls');
    botControls.classList.toggle('hidden', !isLeader || r.gameInProgress);
    botControls.querySelectorAll('[data-add-bot]').forEach((b) => (b.disabled = r.players.length >= r.maxPlayers));
    $('#bot-claude-off').classList.toggle('hidden', r.claude !== 'off');
    for (const p of r.players) S.lobbySeen.add(p.id);
    // quem saiu da sala anima de novo se voltar
    for (const id of [...S.lobbySeen]) if (!r.players.some((p) => p.id === id)) S.lobbySeen.delete(id);

    // vidas: número livre (só o líder edita; os outros veem o valor)
    const canEditLives = isLeader && !r.gameInProgress;
    const livesInput = $('#lives-input');
    livesInput.min = r.livesMin;
    livesInput.max = r.livesMax;
    livesInput.disabled = !canEditLives;
    if (document.activeElement !== livesInput) livesInput.value = r.lives;
    $('#lives-stepper')
      .querySelectorAll('.step')
      .forEach((b) => {
        const step = Number(b.dataset.step);
        b.disabled = !canEditLives || (step < 0 ? r.lives <= r.livesMin : r.lives >= r.livesMax);
        b.classList.toggle('hidden', !isLeader);
      });
    $('#lives-stepper').title = isLeader ? t('De {min} a {max} vidas', { min: r.livesMin, max: r.livesMax }) : t('Só o líder escolhe as vidas');
    // em duplas as vidas são da dupla (uma pilha só para os dois parceiros)
    $('#lives-label').textContent = teamsOn ? t('Vidas da dupla') : t('Vidas por jogador');
    $('#lives-help').textContent = !isLeader
      ? t('Definido pelo líder')
      : teamsOn
        ? t('Sugestão: 8 (2 duplas), 6 (3), 5 (4)')
        : t('Você escolhe (de {min} a {max})', { min: r.livesMin, max: r.livesMax });
    renderMatchOptions(r, isLeader && !r.gameInProgress, isLeader);
    renderLobbyTeams(r, isLeader && !r.gameInProgress, isLeader);

    // uma ação principal por pessoa; a frase ao lado diz exatamente o que falta
    const ready = $('#btn-ready');
    const start = $('#btn-start');
    const hint = $('#start-hint');
    const waiting = r.players.filter((p) => !p.isLeader && !p.ready).map((p) => (p.id === S.myId ? t('você') : p.name));
    const names = (list) => list.map((n) => `<b>${esc(n)}</b>`).join(', ');
    // duplas: precisa de um número par de jogadores, 4 ou mais (bots contam). A frase vem do servidor.
    const teamOdd = teamsOn && (r.players.length % 2 === 1 || r.players.length < 4);
    const teamMsg = () =>
      esc(r.startBlock || t('Jogo em duplas precisa de um número par de jogadores (4, 6 ou 8). Adicione um bot.')) +
      (isLeader && r.players.length < r.maxPlayers ? ` <button type="button" class="btn btn-sm hint-bot" data-add-bot="static">${t('🤖 Adicionar bot')}</button>` : '');
    let msg;
    if (r.gameInProgress) {
      msg = t('Partida em andamento. Você entra assim que ela terminar.');
    } else if (isLeader) {
      if (r.players.length < r.minPlayers) msg = t('Chame mais gente: precisa de pelo menos <b>{n} jogadores</b>.', { n: r.minPlayers });
      else if (waiting.length) msg = t('Aguardando ficarem prontos: {names}', { names: names(waiting) });
      else if (teamOdd) msg = teamMsg();
      else msg = t('<b>Todos prontos!</b> Pode começar a partida.');
    } else if (me && me.ready) {
      msg = waiting.length
        ? t('Você está pronto. Aguardando {names}', { names: names(waiting) })
        : teamOdd
          ? teamMsg()
          : t('Você está pronto. Aguardando <b>{name}</b> começar…', { name: esc(leader ? leader.name : t('o líder')) });
    } else {
      msg = t('Escolha seu baralho e toque em <b>Estou pronto</b>.');
    }
    // só troca quando muda (o botão de bot da frase não pode sumir no meio do toque)
    if (hint.dataset.html !== msg) {
      hint.dataset.html = msg;
      hint.innerHTML = msg;
    }
    if (isLeader) {
      ready.classList.add('hidden');
      start.classList.remove('hidden');
      start.disabled = !!r.startBlock;
    } else {
      ready.classList.remove('hidden');
      start.classList.add('hidden');
      ready.disabled = r.gameInProgress;
      const isReady = !!(me && me.ready);
      ready.textContent = isReady ? t('✓ Pronto (tocar cancela)') : t('Estou pronto');
      ready.classList.toggle('active', isReady);
      ready.classList.toggle('btn-primary', !isReady);
    }
  }

  // opções da partida: máximo de cartas, sobe e desce / só sobe, começa com 1 ou 2 cartas
  function renderMatchOptions(r, canEdit, isLeader) {
    const o = r.options;
    if (!o) return;
    // o baralho tem 39 cartas para dar (40 menos a vira): com muita gente o máximo real é menor
    const real = Math.max(1, Math.min(o.maxHand, Math.floor(39 / Math.max(r.players.length, 2))));
    // steppers: valor e limites de cada botão (− e +)
    const stepper = (sel, valSel, value, lo, hi) => {
      $(valSel).textContent = value;
      $(sel)
        .querySelectorAll('.step')
        .forEach((b) => {
          const step = Number(b.dataset.step);
          b.disabled = !canEdit || (step < 0 ? value <= lo : value >= hi);
          b.classList.toggle('hidden', !isLeader);
        });
    };
    stepper('#opt-max-stepper', '#opt-max-value', o.maxHand, Math.max(r.handMin, o.minHand), r.handMax);
    stepper('#opt-min-stepper', '#opt-min-value', o.minHand, r.handMin, o.maxHand);
    stepper('#opt-blind-stepper', '#opt-blind-value', o.blindAt, o.minHand, o.maxHand);
    $('#opt-max-help').textContent =
      real < o.maxHand
        ? t('Com {n} jogadores o baralho dá até {max}', { n: r.players.length, max: real })
        : isLeader
          ? t('De {min} a {max}', { min: Math.max(r.handMin, o.minHand), max: r.handMax })
          : t('Definido pelo líder');
    $('#opt-min-help').textContent = isLeader ? t('De {min} a {max}', { min: r.handMin, max: o.maxHand }) : t('Definido pelo líder');
    const seg = (sel, value) =>
      $(sel)
        .querySelectorAll('button')
        .forEach((b) => {
          b.classList.toggle('active', b.dataset.value === String(value));
          b.setAttribute('aria-checked', b.dataset.value === String(value) ? 'true' : 'false');
          b.disabled = !canEdit;
        });
    seg('#opt-order', o.order);
    seg('#opt-end', o.atEnd);
    // rodada virada para baixo: Sim mostra o número; Não esconde (nenhuma rodada é cega)
    const blindOn = o.blind !== false;
    seg('#opt-blind-on', blindOn);
    $('#opt-blind-stepper').classList.toggle('hidden', !blindOn);
    const turnOn = o.turnLimit !== false;
    seg('#opt-turn-limit', turnOn);
    const turnSec = o.turnSeconds || 90;
    stepper('#opt-turn-stepper', '#opt-turn-value', turnSec, 5, 300);
    $('#opt-turn-value').textContent = `${Math.floor(turnSec / 60)}:${String(turnSec % 60).padStart(2, '0')}`;
    $('#opt-turn-stepper').classList.toggle('hidden', !turnOn);
    $('#opt-turn-help').textContent = turnOn ? t('Para apostar ou jogar') : t('Sem limite: a mesa espera quem está na vez');
    // exemplo da sequência com os valores escolhidos (ex.: 1 2 3 2 1 2…)
    const seq = [];
    let sq = o.order === 'down' ? o.maxHand : o.minHand;
    let dir = o.order === 'down' ? -1 : 1;
    for (let i = 0; i < 9; i++) {
      seq.push(sq);
      let n = sq + dir;
      if (n > o.maxHand || n < o.minHand) {
        if (o.atEnd === 'stay') n = sq;
        else if (o.atEnd === 'restart') n = dir > 0 ? o.minHand : o.maxHand;
        else {
          dir = -dir;
          n = sq + dir;
        }
      }
      sq = Math.max(o.minHand, Math.min(o.maxHand, n));
    }
    $('#opt-order-help').textContent =
      o.order === 'down' ? t('Do máximo ao mínimo: {seq}…', { seq: seq.slice(0, 5).join(' ') }) : t('Do mínimo ao máximo: {seq}…', { seq: seq.slice(0, 5).join(' ') });
    $('#opt-end-help').textContent = t('Rodadas: {seq}…', { seq: seq.join(' ') });
    $('#opt-blind-help').textContent = blindOn
      ? t('Com {cards} ninguém vê a própria mão, só as dos outros', { cards: plural(o.blindAt, 'carta', 'cartas') })
      : t('Nenhuma rodada: todos sempre veem a própria mão');

    // ambiente em volta da mesa
    const envs = [{ id: 'random', name: t('Sorteado'), icon: '🎲' }, { id: 'dark', name: t('Escuro'), icon: '🌑' }].concat(window.Env ? window.Env.list : []);
    const box = $('#opt-env');
    const envHtml = envs
      .map((e) => `<button type="button" data-value="${e.id}" class="${o.env === e.id ? 'active' : ''}" aria-checked="${o.env === e.id}" ${canEdit ? '' : 'disabled'}><span>${e.icon}</span>${esc(t(e.name))}</button>`)
      .join('');
    if (box.dataset.html !== envHtml) {
      box.dataset.html = envHtml;
      box.innerHTML = envHtml;
    }
    const cur = envs.find((e) => e.id === o.env);
    $('#opt-env-help').textContent =
      o.env === 'random'
        ? t('Cada partida cai num lugar diferente')
        : o.env === 'dark'
          ? t('O fundo escuro de sempre')
          : t('A mesa fica {where}', { where: cur && cur.where ? t(cur.where) : t('nesse lugar') });
  }

  // jogo em duplas no lobby: liga/desliga, cartões das duplas, sorteio e as opções das duplas
  function renderLobbyTeams(r, canEdit, isLeader) {
    const o = r.options || {};
    const on = o.teams === 'pairs';
    const n = r.players.length;
    const seg = (sel, value) =>
      $(sel)
        .querySelectorAll('button')
        .forEach((b) => {
          const act = b.dataset.value === String(value);
          b.classList.toggle('active', act);
          b.setAttribute('aria-checked', act ? 'true' : 'false');
          b.disabled = !canEdit;
        });
    seg('#opt-teams', on ? 'pairs' : 'off');
    $('#opt-teams-help').textContent = !on
      ? t('Vidas em comum e o parceiro sentado na sua frente')
      : n < 4 || n % 2
        ? t('Precisa de um número par de jogadores: 4, 6 ou 8 (bots contam)')
        : t('{n} duplas · parceiros sentam frente a frente', { n: n / 2 });
    $('#team-box').classList.toggle('hidden', !on);
    if (!on) return;

    const teamEnd = o.teamEnd === 'last' ? 'last' : 'first';
    seg('#opt-team-end', teamEnd);
    $('#opt-team-end-help').textContent =
      teamEnd === 'last'
        ? t('Dupla zerada sai junta e o jogo segue até sobrar uma (só muda algo com 3 ou mais duplas)')
        : t('Acaba quando a primeira dupla zera as vidas (só muda algo com 3 ou mais duplas)');
    const talk = TALK[o.teamTalk] ? o.teamTalk : 'open';
    seg('#opt-team-talk', talk);
    $('#opt-team-talk-help').textContent = t(TALK[talk][2]);
    const botHand = o.botPartnerHand !== false;
    seg('#opt-bot-hand', botHand);
    $('#opt-bot-hand-help').textContent = botHand
      ? t('Com um bot de parceiro, você vê a mão dele (menos na rodada às cegas)')
      : t('A mão do bot parceiro fica escondida, como a de todo mundo');
    const shuffle = $('#btn-shuffle-teams');
    shuffle.classList.toggle('hidden', !isLeader);
    shuffle.disabled = !canEdit;

    // cartões das duplas: forma + nome na cor da dupla e os parceiros
    const byId = new Map(r.players.map((p) => [p.id, p]));
    const html = (Array.isArray(r.teams) ? r.teams : [])
      .map((tm) => {
        const members = (tm.memberIds || []).map((id) => byId.get(id)).filter(Boolean);
        const rows = members
          .map((p) => `<li${p.id === S.myId ? ' class="me"' : ''}>${p.bot ? '🤖 ' : ''}${esc(p.name)}${p.id === S.myId ? ` <span class="muted">${t('(você)')}</span>` : ''}</li>`)
          .join('');
        const alone = members.length < 2 ? `<li class="tc-alone">${t('precisa de parceiro')}</li>` : '';
        return (
          `<div class="team-card${members.some((p) => p.id === S.myId) ? ' mine' : ''}" style="--tc:${teamColor(tm)}">` +
          `<div class="tc-head">${teamShape(tm)}<b>${esc(tm.name)}</b></div><ul>${rows}${alone}</ul></div>`
        );
      })
      .join('');
    const box = $('#team-cards');
    if (box.dataset.html !== html) {
      box.dataset.html = html;
      box.innerHTML = html;
    }
  }

  // ---------- tela 5: jogo ----------
  // Posições na mesa: eu embaixo (90°), os outros em sentido horário.
  function seatLayout(g) {
    const n = g.players.length;
    const myIdx = Math.max(0, g.players.findIndex((p) => p.id === S.myId));
    return g.players.map((p, i) => {
      // assistindo: ninguém fica no lugar de baixo (o "meu"), todos se espalham em volta da mesa
      const k = S.spectating ? i + 0.5 : (i - myIdx + n) % n;
      const ang = ((90 + (360 * k) / n) * Math.PI) / 180;
      return { p, k, cos: Math.cos(ang), sin: Math.sin(ang) };
    });
  }

  function renderGame(g) {
    // assistindo: um "eu" fora do jogo (sem mão, sem poderes, nunca na vez) para o resto do desenho
    const me = S.spectating
      ? { id: S.myId, name: S.name, alive: false, spectator: true, hand: [], powers: null, flags: {}, won: 0, lives: 0 }
      : g.players.find((p) => p.id === S.myId);
    if (!me) return;
    $('#screen-game').classList.toggle('spectating', !!S.spectating);
    // duplas: a barra das duplas ocupa uma linha a mais no topo (o CSS abre espaço para o crachá de
    // cima, o do parceiro). Antes de tableGeometry(), que lê os raios dos assentos do CSS.
    $('#screen-game').classList.toggle('has-teams', !!(g.teamMode && Array.isArray(g.teams) && g.teams.length));
    $('#spectator-bar').classList.toggle('hidden', !S.spectating);
    // brilho dourado discreto no rodapé enquanto for a minha vez (apostar ou jogar)
    $('#screen-game').classList.toggle('my-turn', g.turnId === S.myId && me.alive && ['betting', 'playing'].includes(g.phase));
    const seats = seatLayout(g);
    const dealing = !!(g.vira || g.viraHidden) && once(`deal-${g.roundNumber}`);
    const ctx = {
      g,
      me,
      seats,
      dealing,
      dealCards: [],
      badges: new Map(),
      alive: g.players.filter((p) => p.alive).length,
      geo: tableGeometry(),
    };
    renderHud(g, me);
    renderVira(ctx);
    renderSeats(ctx);
    fitSeats();
    renderMeBadge(ctx);
    renderHand(ctx);
    renderTrick(ctx);
    renderScoreboard(ctx);
    renderBetPrompt(g, me);
    renderActionPanel(g, me);
    renderOverlay(g, me);
    renderSideBet(g, me);
    fitScoreboard();
    renderPeek(g);
    try {
      if (window.Env) window.Env.set(g.options && g.options.env);
    } catch {
      /* sem ambiente */
    }
    if (g.roundFlags && g.roundFlags.poker && me.pokerHand && once(`poker-${g.roundNumber}`)) {
      setTimeout(() => toast(t('😐 Poker Face! Sua mão: {hand}', { hand: me.pokerHand }), 'gold'), 900);
      addNotice({ kind: 'local', text: t('😐 Poker Face! Sua mão: {hand}', { hand: me.pokerHand }), tone: 'gold', stamp: { at: Date.now(), round: g.roundNumber, trick: g.trickNumber, phase: g.phase } });
    }
    const heat = heatOf(g);
    setHeat(heat ? heat.diff : 0, heat);
    if (dealing) runDeal(ctx);

    const mine = g.turnId === me.id && me.alive && (g.phase === 'betting' || g.phase === 'playing');
    if (mine && !S.lastTurnMine) {
      sfx('yourTurn');
      buzz([40, 60, 40]);
    }
    S.lastTurnMine = mine;
    // a vez "é a mesma" enquanto não mudar a fase, a rodada, a vaza ou as cartas na mesa
    scheduleIdleReminder(mine ? [g.roundNumber, g.phase, g.trickNumber, g.trick.length, Object.keys(g.bets || {}).length].join('|') : null);
  }

  // Placar sempre aberto (telas a partir de 701x521) só quando não tapa nenhum crachá da mesa;
  // se tapar, vira o botão "Placar" no topo. A mesa continua no centro da tela.
  const DESKTOP_SB = window.matchMedia('(min-width: 701px) and (min-height: 521px)');
  function fitScoreboard() {
    const screen = $('#screen-game');
    const sb = $('#scoreboard');
    if (!screen || !sb) return;
    fitTeamTop(); // duplas: o placar começa embaixo da barra das duplas
    if (!DESKTOP_SB.matches) {
      screen.classList.remove('sb-collapsed');
      return;
    }
    // onde o placar fica quando aberto (a altura é a última medida com ele aberto)
    if (!screen.classList.contains('sb-collapsed') && sb.offsetHeight) S.sbHeight = sb.offsetHeight;
    const sbTop = parseFloat(sb.style.top) || 60;
    const area = { right: sb.offsetLeft + (sb.offsetWidth || 250) + 10, top: 52, bottom: sbTop + (S.sbHeight || 440) + 10 };
    const hit = [...document.querySelectorAll('#seats .seat-badge')].some((b) => {
      const r = b.getBoundingClientRect();
      return r.width && r.left < area.right && r.bottom > area.top && r.top < area.bottom;
    });
    screen.classList.toggle('sb-collapsed', hit);
  }
  window.addEventListener('resize', () => {
    clearTimeout(S.fitTimer);
    S.fitTimer = setTimeout(fitScoreboard, 150);
  });

  // ---------- poderes dos outros jogadores ----------
  // Tocar/clicar no crachá de alguém (na mesa, no placar ou o seu) abre um cartão com o baralho,
  // os dois poderes (o que fazem, quando valem e se estão disponíveis, usados ou bloqueados) e os
  // efeitos ativos dele agora. Fecha tocando fora, no × ou com Esc.
  function peekBox() {
    let box = $('#power-peek');
    if (!box) {
      box = el('div', 'power-peek hidden');
      box.id = 'power-peek';
      box.setAttribute('role', 'dialog');
      $('#screen-game').appendChild(box);
    }
    return box;
  }
  function peekAnchor(id) {
    if (id === S.myId) return $('#me-badge');
    return document.querySelector(`#seats .seat[data-id="${CSS.escape(id)}"] .seat-badge`) || document.querySelector(`#sb-list li[data-pid="${CSS.escape(id)}"]`);
  }
  function renderPeek(g) {
    const box = peekBox();
    const p = S.peekId && g && g.players.find((x) => x.id === S.peekId);
    if (!p) {
      box.classList.add('hidden');
      box.dataset.html = '';
      return;
    }
    const pw = p.powers;
    const row = (kind) => {
      const d = pw && pw[kind];
      if (!d) return '';
      let state, label;
      if (pw.used === kind) [state, label] = ['used', t('Usado')];
      else if (pw.used) [state, label] = ['locked', t('Bloqueado (usou o outro)')];
      else if (d.ready) [state, label] = ['ready', t('Pode usar agora')];
      else [state, label] = ['avail', t('Disponível')];
      return (
        `<div class="pk-power ${kind} ${state}">` +
        `<div class="pk-icon">${d.icon}</div>` +
        '<div class="pk-body">' +
        `<div class="pk-name">${esc(d.name)} <span class="pk-kind">${kind === 'global' ? t('global · próxima rodada') : t('pessoal')}</span></div>` +
        `<div class="pk-desc">${esc(d.desc)}</div>` +
        `<div class="pk-when">${esc(d.when)}</div>` +
        `<span class="pk-state">${label}</span>` +
        '</div></div>'
      );
    };
    const html =
      '<div class="pk-head">' +
      `<span class="pk-back">${Cards.back({ skin: p.skin })}</span>` +
      `<div class="pk-title"><b>${esc(p.id === S.myId ? t('Você') : p.name)}</b><small>${t('Baralho {name}', { name: esc(skinName(p.skin)) })}</small></div>` +
      `<button type="button" class="pk-x" data-peek-close="1" aria-label="${t('Fechar')}">×</button>` +
      '</div>' +
      (pw ? row('personal') + row('global') : `<p class="pk-none">${t('Esse baralho não tem poderes.')}</p>`) +
      `<p class="pk-rule">${t('Só um dos dois pode ser usado na partida. Quem atropela a manilha de outro recupera o poder.')}</p>` +
      (flagChips(p) ? `<div class="pk-flags"><span>${t('Agora:')}</span>${flagChips(p)}</div>` : '');
    if (box.dataset.html !== html) {
      box.dataset.html = html;
      box.innerHTML = html;
    }
    box.classList.remove('hidden');
    // ao lado do crachá (sem tapar quem foi clicado): quem senta no topo abre embaixo; os outros,
    // do lado de dentro da tela, centralizado na altura do crachá. Nunca sai da tela.
    const a = peekAnchor(p.id);
    const r = a ? a.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0, height: 0 };
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    let left;
    let top;
    if (r.top < innerHeight * 0.3) {
      left = r.left + r.width / 2 - w / 2;
      top = r.bottom + 8;
    } else {
      const onLeft = r.left + r.width / 2 < innerWidth / 2;
      left = onLeft ? r.right + 10 : r.left - w - 10;
      top = r.top + r.height / 2 - h / 2;
    }
    left = Math.max(8, Math.min(innerWidth - w - 8, left));
    top = Math.max(8, Math.min(innerHeight - h - 8, top));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  // Palpite (canto inferior direito): uma vez por partida, durante as apostas, escolhe quem vai
  // perder vida sozinho na rodada. Acertou: +1 vida na próxima rodada.
  function renderSideBet(g, me) {
    const box = $('#side-bet');
    const sb = g.sideBet;
    const nameOf = (id) => {
      const p = g.players.find((x) => x.id === id);
      return p ? p.name : '?';
    };
    let html = '';
    let cls = '';
    if (!sb || !me.alive || g.phase === 'gameEnd') {
      html = '';
    } else if (sb.bonusNext) {
      cls = 'done';
      html = `<div class="sb-line">${t('🎯 Palpite certeiro! <b>+1 vida</b> na próxima rodada')}</div>`;
    } else if (sb.targetId) {
      cls = 'placed';
      html = `<div class="sb-line">${t('🎯 Seu palpite: <b>{name}</b> perde vida sozinho', { name: esc(nameOf(sb.targetId)) })}</div>`;
    } else if (sb.can) {
      if (!S.sbOpen) {
        cls = 'closed';
        html = `<button type="button" class="sb-open" data-sb="open" title="${t('Palpite: quem vai perder vida nesta rodada?')}">${t('🎯 Palpite')}</button>`;
      } else {
        cls = 'open';
        const others = g.players.filter((p) => p.alive && p.id !== me.id);
        html =
          `<div class="sb-head"><b>${t('🎯 Quem vai perder vida?')}</b><button type="button" class="sb-x" data-sb="close" aria-label="${t('Fechar')}">×</button></div>` +
          `<p class="sb-desc">${t('Se ele for o <b>único</b> a perder vida nesta rodada, você ganha <b>+1 vida</b> na próxima. Só uma vez por partida.')}</p>` +
          '<div class="sb-list">' +
          others
            .map((p) => `<button type="button" class="sb-pick${S.sbPick === p.id ? ' active' : ''}" data-sb="pick" data-id="${esc(p.id)}">${avatar(p.name)}<span>${esc(p.name)}</span></button>`)
            .join('') +
          '</div>' +
          `<button type="button" class="btn btn-primary btn-sm sb-confirm" data-sb="confirm"${S.sbPick ? '' : ' disabled'}>${S.sbPick ? t('Confirmar: {name}', { name: esc(nameOf(S.sbPick)) }) : t('Escolha alguém')}</button>`;
      }
    }
    if (!sb || !sb.can) {
      S.sbOpen = false;
      S.sbPick = null;
    }
    box.className = `side-bet ${cls}${html ? '' : ' hidden'}`;
    if (box.dataset.html !== html) {
      box.dataset.html = html;
      box.innerHTML = html;
    }
  }

  // Sem limite de tempo: só um lembrete a cada 12 s parado na sua vez. Conta do começo da vez (outras
  // atualizações da tela não reiniciam) e para assim que você aposta ou joga (playPending / idleActed).
  const IDLE_MS = 12000;
  function scheduleIdleReminder(turnKey) {
    if (turnKey && turnKey === S.idleTurn) return; // a mesma vez: o relógio continua
    clearInterval(S.idleTimer);
    S.idleTimer = null;
    S.idleTurn = turnKey;
    S.idleActed = false;
    if (!turnKey) return;
    S.idleTimer = setInterval(() => {
      if (!S.lastTurnMine || S.idleActed || S.playPending || S.idleTurn !== turnKey) return;
      sfx('yourTurn');
      buzz([40, 60, 40]);
      toast(t('Ainda é a sua vez!'), 'gold');
    }, IDLE_MS);
  }

  function turnName(g) {
    const p = g.players.find((x) => x.id === g.turnId);
    return p ? p.name : '';
  }

  function phaseMessage(g) {
    const mine = g.turnId === S.myId;
    switch (g.phase) {
      case 'betting':
        return mine ? t('Sua vez de apostar!') : t('{name} está apostando…', { name: turnName(g) });
      case 'playing':
        return mine ? (isTouch() ? t('Sua vez! Toque numa carta') : t('Sua vez de jogar!')) : t('Vez de {name}', { name: turnName(g) });
      case 'trickWait':
        return t('Todas as cartas na mesa…');
      case 'trickEnd': {
        if (!g.lastTrick) return '';
        // duplas: parceiros se anularam
        const jinx = g.lastTrick.jinx ? '🤞 JINX! · ' : '';
        if (!g.lastTrick.winnerId) return jinx + t('Vaza empatada! Ninguém leva.');
        const w = g.players.find((p) => p.id === g.lastTrick.winnerId);
        return jinx + (g.lastTrick.winnerId === S.myId ? t('Você levou a vaza!') : t('{name} levou a vaza', { name: w ? w.name : '' }));
      }
      case 'roundEnd':
        return t('Fim da rodada {n}', { n: g.roundNumber });
      case 'gameEnd':
        return t('Fim de jogo');
      default:
        return '';
    }
  }

  function renderHud(g, me) {
    // apostas secretas (Baile de Máscaras): a soma só aparece quando todos apostarem
    const sumKnown = g.betSum != null;
    const betsCls = !sumKnown ? 'secret' : g.betSum > g.cardsCount ? 'over' : g.betSum < g.cardsCount ? 'under' : '';
    // uma linha discreta (rodada · cartas · vaza) + só o chip que muda a decisão: soma das apostas
    $('#hud-round').innerHTML =
      `<span class="hud-info"><b>${t('Rodada {n}', { n: g.roundNumber })}</b><span class="sep">·</span>` +
      `<span class="hi-cards">${plural(g.cardsCount, 'carta', 'cartas')}<span class="sep">·</span></span>` +
      `${t('Vaza {n}/{total}', { n: Math.min(g.trickNumber, g.cardsCount), total: g.cardsCount })}</span>` +
      `<span class="pill bets ${betsCls}" title="${sumKnown ? t('Soma das apostas / cartas da rodada') : t('Apostas secretas até todos apostarem')}">${t('Apostas {sum}/{total}', { sum: sumKnown ? g.betSum : '?', total: g.cardsCount })}</span>` +
      (g.roundMod
        ? `<span class="pill mod" title="${t('Poder global valendo nesta rodada: {name} (de {by})', { name: esc(g.roundMod.name), by: esc(g.roundMod.byName) })}">${g.roundMod.icon}<span class="mod-name"> ${esc(g.roundMod.name)}</span></span>`
        : '') +
      (g.queuedMods && g.queuedMods.length
        ? `<span class="pill mod next" title="${t('Próximos poderes globais, em ordem')}">${t('próx: {icons}', { icons: g.queuedMods.map((m) => m.icon).join(' ') })}</span>`
        : '') +
      // duplas: a regra de conversa na mesa (regra de honra)
      (g.teamMode && TALK[g.teamTalk]
        ? `<span class="pill talk" title="${esc(t(TALK[g.teamTalk][2]))}">${TALK[g.teamTalk][0]}<span class="talk-name"> ${esc(t(TALK[g.teamTalk][1]))}</span></span>`
        : '');
    const msg = $('#hud-msg');
    msg.textContent = phaseMessage(g);
    msg.classList.toggle('mine', g.turnId === S.myId && me.alive);
    renderTeamBar(g);

    // ordem de força fica no placar (botão "Placar"), não no topo
    // O Louco inverte a ordem das comuns; no Eclipse a manilha fica oculta até a 1ª vaza
    const reversed = !!(g.roundFlags && g.roundFlags.reversed);
    const order = RANK_ORDER.filter((r) => r !== g.manilha);
    if (reversed) order.reverse();
    $('#sb-order').innerHTML =
      `<span class="label">${t('Força das cartas')}${reversed ? ' 🃏' : ''}</span>` +
      `<span class="order">${t('fraca')} <span class="arrow">→</span> ${order.map((r) => `<i>${r}</i>`).join('')}` +
      (g.manilha != null
        ? ` <span class="arrow">→</span> <b title="${t('manilha')}">${g.manilha} ★</b>`
        : g.viraHidden
          ? ` <span class="arrow">→</span> <b title="${t('Manilha oculta')}">🌑 ?</b>`
          : '') +
      '</span>';
  }

  // Barra das duplas (topo): uma ficha por dupla, a minha primeiro. Forma + nome na cor da dupla,
  // as vidas da dupla e o que falta. A aposta somada só aparece quando a dos parceiros é conhecida.
  function renderTeamBar(g) {
    const bar = $('#team-bar');
    const teams = g.teamMode && Array.isArray(g.teams) ? g.teams.slice() : [];
    const mt = myTeam(g);
    if (mt) teams.sort((a, b) => (a.id === mt.id ? -1 : b.id === mt.id ? 1 : 0));
    const html = teams
      .map((tm) => {
        const ids = tm.memberIds || [];
        let cls;
        let status;
        // short: versão curta, para caber numa linha no celular (em pé: nas fichas das outras duplas;
        // deitado: em todas)
        let short;
        if (tm.alive === false) {
          cls = 'out';
          status = t('fora da partida');
          short = t('fora');
        } else if (tm.betsKnown && tm.need != null) {
          cls = tm.need > 0 ? 'under' : tm.need === 0 ? 'hit' : 'over';
          status =
            tm.need > 0
              ? t('aposta {bet} · fez {won} · faltam {need}', { bet: tm.bet, won: tm.won, need: tm.need })
              : tm.need === 0
                ? t('na meta ✓')
                : t('passou {n}, descarte!', { n: -tm.need });
          short = tm.need > 0 ? t('faltam {need}', { need: tm.need }) : tm.need === 0 ? '✓' : t('passou {n}', { n: -tm.need });
        } else {
          cls = 'wait';
          status = t('apostas: {n}/{total}', { n: tm.betsIn || 0, total: ids.length });
          short = status;
        }
        const title = `${tm.name}: ${ids.map(nameOf).join(', ')} · ${status}`;
        return (
          `<div class="team-chip ${cls}${mt && tm.id === mt.id ? ' mine' : ''}" style="--tc:${teamColor(tm)}" title="${esc(title)}">` +
          `${teamShape(tm)}<b class="tc-name">${esc(tm.name)}</b>` +
          hearts(Math.max(0, Number(tm.lives) || 0), tm.startLives || g.startLives) +
          `<span class="tc-status">${esc(status)}</span><span class="tc-short">${esc(short)}</span></div>`
        );
      })
      .join('');
    bar.classList.toggle('hidden', !html);
    if (bar.dataset.html !== html) {
      bar.dataset.html = html;
      bar.innerHTML = html;
    }
  }

  function renderVira({ g }) {
    const deck = $('#deck');
    if (deck && !deck.children.length) {
      deck.innerHTML = `<div class="deck-card">${Cards.back()}</div><div class="deck-card">${Cards.back()}</div><div class="deck-card">${Cards.back()}</div>`;
    }
    const slot = $('#vira-slot');
    // Eclipse: vira virada para baixo (sem vira/manilha no estado) até a 1ª vaza ser decidida
    const sig = g.vira ? `${g.roundNumber}-${g.vira.rank}-${g.vira.suit}-${g.manilha}` : g.viraHidden ? `${g.roundNumber}-hidden` : '';
    if (slot.dataset.sig === sig) return;
    const wasHidden = slot.dataset.sig === `${g.roundNumber}-hidden`;
    slot.dataset.sig = sig;
    slot.innerHTML = g.vira
      ? `<div class="vira-card">${Cards.face(g.vira)}</div><div class="vira-label">${t('Manilha <b>{rank}</b>', { rank: g.manilha })}</div>`
      : g.viraHidden
        ? `<div class="vira-card eclipse">${Cards.back()}</div><div class="vira-label">🌑 <b>${t('Manilha oculta')}</b></div>`
        : '';
    // a vira escondida se revela: vira a carta na hora
    if (g.vira && wasHidden) {
      const card = slot.querySelector('.vira-card');
      if (card) {
        card.style.setProperty('--delay', '0ms');
        card.classList.add('flip');
        sfx('flip');
      }
    }
  }

  // indicadores de poder do jogador: os dois ícones enquanto disponíveis, só o usado depois
  function powerTag(p) {
    const pw = p.powers;
    if (!pw) return '';
    const one = (kind) => {
      const d = pw[kind];
      if (!d) return '';
      if (pw.used && pw.used !== kind) return '';
      const state = pw.used ? 'used' : d.ready ? 'ready' : '';
      const title = `${kind === 'global' ? t('Global') : t('Pessoal')} · ${d.name}: ${pw.used ? t('já usado nesta partida') : d.ready ? t('pode usar agora') : t('disponível')}`;
      return `<span class="ult-tag ${kind} ${state}" title="${esc(title)}">${d.icon}</span>`;
    };
    return one('personal') + one('global');
  }

  // efeitos pessoais ativos (Mão de Ferro, Jimbo, Poker Face, Close the World, Alta Aposta,
  // Grande Onda, Relógio, Berserker, Hórus, Estrela Guia, Disfarce)
  function flagChips(p) {
    const f = p.flags || {};
    const chips = [];
    if (f.ironHand) chips.push(['🛡️', t('pode fechar a soma')]);
    if (f.jimbo) chips.push(['🃏', t('Jimbo: troca a vira ao apostar')]);
    if (p.pokerHand) chips.push(['😐', p.pokerHand]);
    if (f.peekOwn) chips.push(['👁️', t('vê a própria carta')]);
    if (f.highStakes) chips.push(['💎', t('cravou: +1 vida · errou: dobro')]);
    if (f.wave) chips.push(['🌊', t('próxima carta vence empates')]);
    if (f.deferred) chips.push(['⏱️', t('joga por último nesta vaza')]);
    if (f.berserk) chips.push(['🪓', t('vaza a mais não custa vida')]);
    if (f.horus) chips.push(['🧿', t('vê a mão do próximo')]);
    if (f.leadNext) chips.push(['⭐', t('começa a próxima vaza')]);
    if (f.disguise) chips.push(['🎩', t('próxima carta vai virada')]);
    // no celular só o ícone aparece; o texto fica no title
    return chips.length
      ? `<div class="flag-chips">${chips.map(([icon, text]) => `<span title="${text}">${icon}<i> ${text}</i></span>`).join('')}</div>`
      : '';
  }

  // Quem caiu no meio da partida tem um tempo para voltar (server/room.js): a etiqueta "off" conta
  // o que falta. O servidor manda os ms restantes; aqui vira um horário no relógio deste navegador.
  const fmtLeft = (ms) => {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  function offTag(p, g) {
    if (p.offLeftMs == null) return '<span class="off-tag">off</span>';
    const until = (S.stateAt || Date.now()) + p.offLeftMs;
    // duplas: ninguém é eliminado por cair; em poucos segundos o piloto automático assume
    if (g && g.teamMode) {
      return `<span class="off-tag auto-soon" data-until="${until}" data-auto="1" title="${esc(t('Caiu: o piloto automático joga por ele até ele voltar'))}">${autoSoon(until)}</span>`;
    }
    return `<span class="off-tag" data-until="${until}" title="${esc(t('Caiu: se não voltar a tempo, é eliminado'))}">off ${fmtLeft(until - Date.now())}</span>`;
  }
  // "piloto automático em 12s" (no celular só "🤖 12s": o texto longo some pelo CSS)
  function autoSoon(until) {
    const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    return `🤖<i> ${esc(t('piloto automático em {s}s', { s }))}</i><b> ${s}s</b>`;
  }
  // no piloto automático (duplas): o jogo joga por ele até ele voltar
  function autoTag() {
    return `<span class="auto-tag" title="${esc(t('Piloto automático: o jogo joga por ele até ele voltar'))}">🤖<i> ${esc(t('piloto automático'))}</i></span>`;
  }
  // tempo por vez (opção turnLimit): relógio no crachá de quem está na vez, mesmo esquema do "off"
  const turnUntil = (g) => (g && g.turnId && g.turnLeftMs != null ? (S.stateAt || Date.now()) + g.turnLeftMs : null);
  function turnTag(p, g) {
    const until = g.turnId === p.id ? turnUntil(g) : null;
    if (until == null) return '';
    const left = until - Date.now();
    return `<span class="turn-clock${left <= 15000 ? ' low' : ''}" data-until="${until}" title="${esc(t('Tempo para a vez: depois o jogo joga por ele'))}">⏱ ${fmtLeft(left)}</span>`;
  }
  // meu tempo, discreto, no painel de aposta / painel da vez: o HTML leva só o lugar
  // (MY_CLOCK, sem o horário, para o cache de HTML dos painéis não mudar a cada estado) e aqui
  // entram o horário e o texto
  const MY_CLOCK = '<span class="turn-clock mine" data-prefix="⏱"></span>';
  function fillMyClock(root, g) {
    const el = root.querySelector('.turn-clock.mine');
    if (!el) return;
    const until = turnUntil(g);
    el.classList.toggle('hidden', until == null);
    if (until == null) {
      delete el.dataset.until;
      return;
    }
    el.dataset.until = String(until);
    el.textContent = `⏱ ${fmtLeft(until - Date.now())}`;
    el.classList.toggle('low', until - Date.now() <= 15000);
  }
  setInterval(() => {
    document.querySelectorAll('.off-tag[data-until]').forEach((el) => {
      if (el.dataset.auto) el.innerHTML = autoSoon(Number(el.dataset.until));
      else el.textContent = `off ${fmtLeft(Number(el.dataset.until) - Date.now())}`;
    });
    document.querySelectorAll('.turn-clock[data-until]').forEach((el) => {
      const left = Number(el.dataset.until) - Date.now();
      el.textContent = `${el.dataset.prefix || '⏱'} ${fmtLeft(left)}`;
      el.classList.toggle('low', left <= 15000);
    });
  }, 1000);

  function badgeInner(p, g) {
    // duplas: forma da dupla antes do nome, etiqueta "parceiro" em cima do crachá e o piloto automático
    const tm = g.teamMode ? teamOf(g.teams, p) : null;
    const presence = p.autopilot ? autoTag() : p.connected ? '' : offTag(p, g);
    return (
      avatar(p.name) +
      (tm && isPartner(g, p) ? `<span class="partner-tag">${esc(t('parceiro'))}</span>` : '') +
      '<div class="seat-info">' +
      `<div class="seat-name">${teamShape(tm)}<span class="nm">${esc(p.name)}</span>${g.dealerId === p.id ? `<span class="chip" title="${t('Deu as cartas')}">D</span>` : ''}${powerTag(p)}${presence}${turnTag(p, g)}</div>` +
      hearts(Math.max(0, p.lives), g.startLives) +
      scorePill(p, g) +
      flagChips(p) +
      '</div>'
    );
  }

  function renderSeats(ctx) {
    const { g, seats, dealing, alive, geo } = ctx;
    const wrap = $('#seats');
    const seen = new Set();
    const isTrickEnd = g.phase === 'trickEnd' && g.lastTrick;
    for (const s of seats) {
      if (s.k === 0) continue;
      const p = s.p;
      seen.add(p.id);
      let seat = wrap.querySelector(`.seat[data-id="${p.id}"]`);
      if (!seat) {
        seat = el('div', 'seat', '<div class="seat-fan"></div><div class="seat-badge"></div>');
        seat.dataset.id = p.id;
        wrap.appendChild(seat);
      }
      seat.className =
        'seat' +
        (g.turnId === p.id ? ' turn' : '') +
        (!p.alive ? ' out' : '') +
        (!p.connected ? ' offline' : '') +
        (s.sin < -0.6 ? ' fan-side' : '') +
        (isTrickEnd && g.lastTrick.winnerId === p.id ? ' won' : '');
      seat.style.left = `${50 + geo.seatRx * s.cos}%`;
      seat.style.top = `${50 + (s.sin > 0.01 ? geo.seatRyBottom : geo.seatRy) * s.sin}%`;

      // leque virado para baixo, entre o jogador e o centro da mesa, com a skin dele
      const fan = seat.firstElementChild;
      fan.style.setProperty('--cx', (-s.cos).toFixed(3));
      fan.style.setProperty('--cy', (-s.sin).toFixed(3));
      fan.classList.toggle('open', p.hand.some(Boolean));
      const fanSig = JSON.stringify([g.roundNumber, p.hand, g.manilha, p.skin]);
      if (fan.dataset.sig !== fanSig) {
        fan.dataset.sig = fanSig;
        fan.innerHTML = '';
        const n = p.hand.length;
        p.hand.forEach((card, i) => {
          const c = el('div', 'mini-card' + (card ? ' revealed' : ''));
          c.style.setProperty('--mrot', `${(i - (n - 1) / 2) * 9}deg`);
          c.innerHTML = card ? Cards.face(card, { manilha: card.rank === g.manilha, skin: p.skin }) : Cards.back({ skin: p.skin });
          fan.appendChild(c);
          if (dealing) ctx.dealCards.push({ el: c, slot: i * alive + s.k });
        });
      }

      const badge = seat.lastElementChild;
      badge.innerHTML = badgeInner(p, g);
      teamRing(badge, g, p);
      ctx.badges.set(p.id, badge);
    }
    wrap.querySelectorAll('.seat').forEach((seat) => {
      if (!seen.has(seat.dataset.id)) seat.remove();
    });
  }

  // Tela estreita: crachá que encostaria na borda vem para dentro (o leque vai junto). Roda antes
  // das cartas da vaza, que usam a posição final do crachá para sair dele e voltar para ele.
  function fitSeats() {
    const W = document.documentElement.clientWidth;
    const m = 6;
    document.querySelectorAll('#seats .seat').forEach((seat) => {
      seat.style.translate = '';
      const r = seat.lastElementChild.getBoundingClientRect();
      if (!r.width) return;
      const dx = r.left < m ? m - r.left : r.right > W - m ? W - m - r.right : 0;
      if (dx) seat.style.translate = `${Math.round(dx)}px 0`;
    });
  }

  function renderMeBadge(ctx) {
    const { g, me } = ctx;
    const b = $('#me-badge');
    if (me.spectator) {
      b.innerHTML = '';
      return;
    }
    const isTrickEnd = g.phase === 'trickEnd' && g.lastTrick;
    b.className =
      'me-badge' +
      (g.turnId === me.id && me.alive ? ' turn' : '') +
      (!me.alive ? ' out' : '') +
      (isTrickEnd && g.lastTrick.winnerId === me.id ? ' won' : '');
    b.innerHTML = badgeInner(me, g);
    teamRing(b, g, me);
    ctx.badges.set(me.id, b);
    renderPowerButtons(me);
  }

  // duplas: anel na cor da dupla em volta do crachá (o parceiro ganha um anel mais forte)
  function teamRing(badge, g, p) {
    const tm = g.teamMode ? teamOf(g.teams, p) : null;
    badge.classList.toggle('team', !!tm);
    badge.classList.toggle('partner', !!tm && isPartner(g, p));
    if (tm) badge.style.setProperty('--tc', teamColor(tm));
    else badge.style.removeProperty('--tc');
  }

  // dois botões de poder ao lado do meu crachá: pessoal (dourado) e global (azul).
  // Só um dos dois pode ser usado na partida inteira.
  function renderPowerButtons(me) {
    const pw = me.powers;
    for (const kind of ['personal', 'global']) {
      const b = $(`#btn-pow-${kind}`);
      const d = pw && pw[kind];
      if (!d) {
        b.className = `ult-btn ${kind} none`;
        b.disabled = true;
        b.innerHTML = '<span class="ult-icon">✦</span><span class="ult-label">—</span>';
        continue;
      }
      let state;
      let label;
      if (pw.used === kind) {
        state = 'used';
        label = t('usado');
      } else if (pw.used) {
        state = 'locked';
        label = t('bloqueado');
      } else if (d.ready && me.alive) {
        state = 'ready';
        label = t('pronto!');
      } else {
        state = 'idle';
        label = t('aguardando');
      }
      if (state !== 'ready' && S.powOpen === kind) S.powOpen = null;
      b.className = `ult-btn ${kind} ${state}${S.powOpen === kind ? ' open' : ''}`;
      // continua tocável mesmo fora de hora: o toque explica o poder (no celular não há "hover")
      b.disabled = false;
      b.setAttribute('aria-disabled', state === 'ready' ? 'false' : 'true');
      b.title =
        `${kind === 'global' ? t('Poder global') : t('Poder pessoal')} · ${d.name}: ${d.desc} ${d.when}` +
        (state === 'locked' ? ' ' + t('(bloqueado: você já usou o outro poder nesta partida)') : '');
      b.innerHTML =
        `<span class="ult-kind">${kind === 'global' ? t('GLOBAL') : t('PESSOAL')}</span>` +
        `<span class="ult-icon">${d.icon}</span>` +
        `<span class="ult-label">${esc(d.name)}</span>` +
        `<span class="ult-state">${label}</span>`;
    }
  }

  function renderHand(ctx) {
    const { g, me, dealing, alive } = ctx;
    const wrap = $('#my-hand');
    const canPlay = g.phase === 'playing' && g.turnId === me.id && me.alive;
    wrap.classList.toggle('can-play', canPlay);
    wrap.classList.toggle('waiting', !canPlay && (g.phase === 'playing' || g.phase === 'trickWait'));
    // seleção do toque não pode sobreviver para a próxima vez (senão o 1º toque já jogaria)
    if (!canPlay) wrap.querySelectorAll('.hcard.selected').forEach((c) => c.classList.remove('selected'));
    const sig = me.alive ? JSON.stringify([g.roundNumber, me.hand, g.manilha, me.skin]) : 'out';
    if (wrap.dataset.sig === sig) return;
    wrap.dataset.sig = sig;
    S.playPending = false; // mão nova: a jogada que esperava resposta já foi aceita
    wrap.innerHTML = '';
    if (me.spectator) return;
    if (!me.alive) {
      wrap.appendChild(el('div', 'eliminated-note', t('Você foi eliminado. Fique para ver o final!')));
      return;
    }
    S.drag = null;
    // ordem escolhida pelo jogador (arrastando): só no cliente; data-index continua sendo o índice do servidor
    const keys = me.hand.map(cardKey);
    const canSort = keys.every(Boolean);
    let order = me.hand.map((_, i) => i);
    if (canSort) {
      const kept = S.handOrder.filter((k) => keys.includes(k));
      for (const k of keys) if (!kept.includes(k)) kept.push(k);
      S.handOrder = kept;
      order = kept.map((k) => keys.indexOf(k));
    }
    order.forEach((i, pos) => {
      const card = me.hand[i];
      const c = el('div', 'hcard' + (card ? '' : ' blind'));
      c.dataset.index = String(i);
      if (canSort) c.dataset.key = keys[i];
      c.innerHTML = card ? Cards.face(card, { manilha: card.rank === g.manilha, skin: me.skin }) : Cards.back({ skin: me.skin });
      c.title = card ? t('{card} · arraste para reorganizar ou solte na mesa para jogar', { card: cardName(card.rank, card.suit, true) }) : t('Rodada cega: você não vê sua carta');
      wrap.appendChild(c);
      if (dealing) ctx.dealCards.push({ el: c, slot: pos * alive });
    });
    layoutHand(wrap);
  }

  function cardKey(card) {
    return card ? `${card.rank}-${card.suit}` : null;
  }

  // leque da mão: inclinação, altura e empilhamento conforme a posição atual de cada carta
  function layoutHand(wrap) {
    const cards = wrap.querySelectorAll('.hcard');
    const n = cards.length;
    const mid = (n - 1) / 2;
    cards.forEach((c, i) => {
      c.style.setProperty('--rot', `${(i - mid) * Math.min(6, 36 / Math.max(n, 1))}deg`);
      c.style.setProperty('--lift', `${Math.abs(i - mid) * Math.min(7, 30 / Math.max(n, 1))}px`);
      c.style.setProperty('--i', String(i));
      c.style.zIndex = String(i + 1);
    });
  }

  // cartas saem do monte e voam até cada jogador
  function runDeal(ctx) {
    const deck = $('#deck');
    if (!deck || !ctx.dealCards.length) return;
    const d = deck.getBoundingClientRect();
    const dcx = d.left + d.width / 2;
    const dcy = d.top + d.height / 2;
    const total = Math.max(1, ctx.alive * ctx.g.cardsCount);
    const step = Math.min(80, 1700 / total);
    const every = Math.max(1, Math.ceil(total / 14)); // no máximo ~14 sons de distribuição
    const rects = ctx.dealCards.map(({ el: e }) => e.getBoundingClientRect());
    ctx.dealCards.forEach(({ el: e, slot }, i) => {
      const r = rects[i];
      e.style.setProperty('--dx', `${dcx - (r.left + r.width / 2)}px`);
      e.style.setProperty('--dy', `${dcy - (r.top + r.height / 2)}px`);
      e.style.setProperty('--delay', `${Math.round(slot * step)}ms`);
      e.classList.add('deal');
      e.addEventListener('animationend', () => e.classList.remove('deal'), { once: true });
      // garantia: se a animação não rodar (aba em 2º plano, economia de bateria), a carta não pode
      // ficar presa sem aceitar toque/clique
      setTimeout(() => e.classList.remove('deal'), slot * step + 900);
      if (slot % every === 0) sfx('deal', { delay: (slot * step) / 1000, pitch: 0.9 + Math.random() * 0.2 });
    });
    const vira = $('#vira-slot .vira-card');
    if (vira) {
      const delay = total * step + 200;
      vira.style.setProperty('--delay', `${Math.round(delay)}ms`);
      vira.classList.add('flip');
      sfx('flip', { delay: delay / 1000 });
    }
  }

  // Posição de cada carta na vaza, com as regras do servidor (server/cards.js):
  // manilha > comum; entre manilhas o naipe; iguais no topo se anulam e a próxima leva.
  const SUIT_ORDER = ['ouros', 'espadas', 'copas', 'paus'];
  const RANK_NAME = { 1: 'Ás', 10: 'Dama', 11: 'Valete', 12: 'Rei' };
  const rankName = (r) => (RANK_NAME[r] ? t(RANK_NAME[r]) : r);
  // "Ás de copas" / "Ace of hearts"; numeric = mostra o número (como no título da carta na mão)
  const cardName = (rank, suit, numeric) => t('{rank} de {suit}', { rank: numeric ? rank : rankName(rank), suit: t(Cards.NAMES[suit] || suit) });
  // reversed (O Louco): a ordem das cartas comuns se inverte; a manilha continua no topo
  function cardStrength(card, manilha, reversed) {
    if (manilha != null && card.rank === manilha) return 100 + SUIT_ORDER.indexOf(card.suit);
    const i = RANK_ORDER.indexOf(card.rank);
    return reversed ? RANK_ORDER.length - 1 - i : i;
  }
  // cartas viradas na mesa (Disfarce / Blecaute) chegam sem valor: ficam fora da classificação
  function trickRanking(g) {
    const reversed = !!(g.roundFlags && g.roundFlags.reversed);
    // Grande Onda (play.tieWin): vence o empate com a carta igual em vez de se anular
    const st = g.trick.filter((p) => p.card).map((p) => ({ id: p.playerId, s: cardStrength(p.card, g.manilha, reversed) + (p.tieWin ? 0.25 : 0) }));
    // cartas iguais se anulam e continuam anuladas mesmo que alguém jogue uma mais forte depois
    const cancelled = new Set(st.filter((x) => st.some((y) => y !== x && y.s === x.s)).map((x) => x.id));
    const valid = st.filter((x) => !cancelled.has(x.id));
    const leader = valid.length ? valid.reduce((a, b) => (b.s > a.s ? b : a)).id : null;
    const out = new Map();
    for (const x of st) {
      if (cancelled.has(x.id)) {
        out.set(x.id, { cancelled: true });
      } else {
        // posição de competição: 1 + quantas cartas válidas são mais fortes
        const rank = 1 + st.filter((y) => !cancelled.has(y.id) && y.s > x.s).length;
        out.set(x.id, { rank, leading: x.id === leader });
      }
    }
    return out;
  }

  function renderTrick(ctx) {
    const { g, seats, badges, geo } = ctx;
    const wrap = $('#trick');
    wrap.innerHTML = '';
    const table = $('#table').getBoundingClientRect();
    const isTrickEnd = g.phase === 'trickEnd' && g.lastTrick;
    const winnerBadge = isTrickEnd && g.lastTrick.winnerId ? badges.get(g.lastTrick.winnerId) : null;
    const wb = winnerBadge ? winnerBadge.getBoundingClientRect() : null;
    // quem está levando enquanto as cartas caem (some quando a vaza é decidida)
    // cartas viradas (Disfarce / Blecaute) ficam fora: as posições são só entre as cartas visíveis
    const ranking = g.trick.length && !isTrickEnd ? trickRanking(g) : null;

    for (const play of g.trick) {
      const s = seats.find((x) => x.p.id === play.playerId);
      if (!s) continue;
      const c = el('div', 'trick-card');
      const px = 0.5 + (geo.trickRx / 100) * s.cos;
      const py = 0.5 + (geo.trickRy / 100) * s.sin;
      c.style.left = `${px * 100}%`;
      c.style.top = `${py * 100}%`;
      const key = `${g.roundNumber}-${g.trickNumber}-${play.playerId}`;
      let h = 0;
      for (const ch of key) h = (h * 33 + ch.charCodeAt(0)) % 1000;
      c.style.setProperty('--rot', `${(h % 13) - 6}deg`);
      if (once(key)) {
        c.classList.add('drop');
        // sai de quem jogou: da minha mão (onde cliquei ou soltei) ou do crachá dos outros
        const cx = table.left + table.width * px;
        const cy = table.top + table.height * py;
        const from = play.playerId === S.myId && S.playFrom && Date.now() - S.playFrom.at < 4000 ? S.playFrom : null;
        const badge = !from && badges.get(play.playerId);
        if (from) {
          S.playFrom = null;
          c.style.setProperty('--dx', `${from.x - cx}px`);
          c.style.setProperty('--dy', `${from.y - cy}px`);
          c.style.setProperty('--rot0', `${from.rot}deg`);
          c.dataset.fromW = String(from.w);
          c.classList.add('from-hand');
        } else if (badge) {
          const b = badge.getBoundingClientRect();
          c.style.setProperty('--dx', `${b.left + b.width / 2 - cx}px`);
          c.style.setProperty('--dy', `${b.top + b.height / 2 - cy}px`);
          c.style.setProperty('--rot0', `${s.cos >= 0 ? 24 : -24}deg`);
        } else {
          c.style.setProperty('--dx', `${s.cos * 160}px`);
          c.style.setProperty('--dy', `${s.sin * 160}px`);
        }
        sfx('play', { pitch: 0.94 + Math.random() * 0.12 });
      }
      if (play.card) {
        c.innerHTML = Cards.face(play.card, { manilha: play.card.rank === g.manilha, skin: s.p.skin });
      } else {
        // virada para baixo até a vaza ser decidida: 🌃 no Blecaute, 🎩 no Disfarce
        const mark = g.roundFlags && g.roundFlags.blackout ? '🌃' : '🎩';
        c.innerHTML = Cards.back({ skin: s.p.skin }) + `<div class="trick-hidden" title="${t('Carta virada até a vaza ser decidida')}">${mark}</div>`;
        c.classList.add('hidden-card');
      }
      const r = ranking && ranking.get(play.playerId);
      if (r) {
        let tag;
        if (r.leading) {
          // quem está levando fica igual às outras cartas, só com o "1º" em cima
          tag = `<div class="trick-rank">${ordinal(1)}</div>`;
        } else if (r.cancelled) {
          c.classList.add('nulled');
          tag = `<div class="trick-rank nul">${t('✖ anulada')}</div>`;
        } else {
          tag = `<div class="trick-rank">${ordinal(r.rank)}</div>`;
        }
        c.insertAdjacentHTML('beforeend', tag);
      }
      if (isTrickEnd) {
        const clash = g.lastTrick.clash;
        if (clash) {
          // manilha matou manilha: a coleta espera a animação de 3 s
          c.classList.add('clash-hold');
          if (g.lastTrick.winnerId === play.playerId) c.classList.add('clash-win');
          else if (clash.victims.some((v) => v.playerId === play.playerId)) c.classList.add('clash-lose');
        }
        if (g.lastTrick.winnerId === play.playerId) c.classList.add('winner');
        else if (g.lastTrick.cancelledIds.includes(play.playerId)) c.classList.add('cancelled');
        else if (g.lastTrick.winnerId) c.classList.add('loser');
        // duplas: as cartas dos parceiros que se anularam ganham um 🤞
        if (g.lastTrick.jinx && (g.lastTrick.jinx.ids || []).includes(play.playerId)) {
          c.classList.add('jinx');
          c.insertAdjacentHTML('beforeend', `<div class="trick-jinx" title="${esc(t('🤞 JINX!'))}">🤞</div>`);
        }
        if (wb) {
          // voa até quem levou a vaza
          const cx = table.left + table.width * px;
          const cy = table.top + table.height * py;
          c.style.setProperty('--wx', `${wb.left + wb.width / 2 - cx}px`);
          c.style.setProperty('--wy', `${wb.top + wb.height / 2 - cy}px`);
          // antes de voar, as cartas se juntam embaixo da carta que levou
          const ws = seats.find((x) => x.p.id === g.lastTrick.winnerId);
          if (ws) {
            c.style.setProperty('--gx', `${(geo.trickRx / 100) * (ws.cos - s.cos) * table.width}px`);
            c.style.setProperty('--gy', `${(geo.trickRy / 100) * (ws.sin - s.sin) * table.height}px`);
          }
          c.classList.add('collect');
        } else if (!g.lastTrick.winnerId) {
          // empate: tremem e escorregam para o centro da mesa sumindo
          c.style.setProperty('--tx', `${(0.5 - px) * table.width * 0.7}px`);
          c.style.setProperty('--ty', `${(0.5 - py) * table.height * 0.7}px`);
          c.classList.add('tied');
        }
      }
      c.appendChild(el('div', 'trick-name', esc(s.p.id === S.myId ? t('você') : s.p.name)));
      wrap.appendChild(c);
      // carta vinda da mão começa no tamanho que tinha na mão
      if (c.dataset.fromW) c.style.setProperty('--s0', String(Number(c.dataset.fromW) / (c.offsetWidth || 1)));
    }
  }

  function renderScoreboard(ctx) {
    const { g, seats } = ctx;
    $('#sb-round').textContent = t('Rodada {n} · {cards}', { n: g.roundNumber, cards: plural(g.cardsCount, 'carta', 'cartas') });
    const list = $('#sb-list');
    const html = seats
      .map(({ p }) => {
        const tm = g.teamMode ? teamOf(g.teams, p) : null;
        const cls = (g.turnId === p.id ? 'turn ' : '') + (!p.alive ? 'out ' : '') + (p.id === S.myId ? 'me ' : '') + (tm ? 'team' : '');
        return (
          `<li class="${cls.trim()}" data-pid="${esc(p.id)}" title="${t('Ver os poderes')}"${tm ? ` style="--tc:${teamColor(tm)}"` : ''}>${avatar(p.name)}` +
          `<span class="sb-name">${teamShape(tm)}${esc(p.id === S.myId ? t('Você') : p.name)}${g.dealerId === p.id ? `<span class="chip" title="${t('Deu as cartas')}">D</span>` : ''}${powerTag(p)}${p.autopilot ? autoTag() : ''}</span>` +
          hearts(Math.max(0, p.lives), g.startLives) +
          scorePill(p, g, true) +
          '</li>'
        );
      })
      .join('');
    if (list.dataset.html !== html) {
      list.dataset.html = html;
      list.innerHTML = html;
    }
  }

  // painel de confirmação de poder (usa o mesmo lugar do painel de aposta)
  function renderPowerPrompt(bp, kind, d) {
    const body = `<button type="button" class="btn btn-primary ult-confirm" data-pow-confirm="1" data-silent="1">${t('Usar {icon}', { icon: d.icon })}</button>`;
    const warn = t('Você só pode usar <b>um</b> dos seus dois poderes na partida inteira.');
    const html =
      `<div class="bp-text"><div class="bp-title">${d.icon} ${esc(d.name)} <span class="bp-kind">${kind === 'global' ? t('global · próxima rodada') : t('pessoal')}</span></div>` +
      `<div class="bp-sub">${esc(d.desc)}</div><div class="bp-sub warn">${warn}</div></div>` +
      body +
      `<button type="button" class="btn btn-ghost btn-sm" data-pow-cancel="1">${t('Cancelar')}</button>`;
    if (bp.dataset.html !== html) {
      bp.dataset.html = html;
      bp.innerHTML = html;
      const fire = () => {
        if (!sendOrWarn({ type: 'ultimate', kind })) return false;
        S.powOpen = null;
        bp.classList.add('hidden');
        return true;
      };
      const confirm = bp.querySelector('[data-pow-confirm]');
      if (confirm) confirm.addEventListener('click', () => fire());
      const cancel = bp.querySelector('[data-pow-cancel]');
      if (cancel) {
        cancel.addEventListener('click', () => {
          S.powOpen = null;
          render();
        });
      }
    }
    bp.classList.toggle('global', kind === 'global');
    bp.classList.add('ult');
    bp.classList.remove('hidden', 'leaving');
  }

  // painel grande de aposta: centralizado acima da mão, longe da vira
  function renderBetPrompt(g, me) {
    const bp = $('#bet-prompt');
    const pw = me.powers;
    const open = S.powOpen && pw && !pw.used && pw[S.powOpen] && pw[S.powOpen].ready && me.alive ? S.powOpen : null;
    if (open) {
      renderPowerPrompt(bp, open, pw[open]);
      return;
    }
    S.powOpen = null;
    bp.classList.remove('ult', 'global');
    const mine = g.phase === 'betting' && g.turnId === me.id && me.alive;
    if (!mine) {
      if (!bp.classList.contains('hidden') && !bp.classList.contains('leaving')) {
        bp.classList.add('leaving');
        setTimeout(() => {
          if (!bp.classList.contains('leaving')) return;
          bp.classList.remove('leaving');
          bp.classList.add('hidden');
          bp.dataset.html = '';
        }, 220);
      }
      return;
    }
    const buttons = [];
    for (let v = 0; v <= g.cardsCount; v++) {
      const forbidden = g.forbiddenBet === v;
      buttons.push(`<button type="button" class="bet-btn" data-bet="${v}" data-silent="1" style="--i:${v}" ${forbidden ? `disabled title="${t('A soma das apostas não pode ser igual ao número de cartas')}"` : ''}>${v}</button>`);
    }
    // Baile de Máscaras: betSum/forbiddenBet chegam null (soma secreta, sem proibição)
    // Alinhamento: rodada cega, mas a própria mão chega aberta → vale a dica normal
    const handOpen = me.hand.some(Boolean);
    const hint =
      g.forbiddenBet != null
        ? t('Você é o último a apostar: <b>{n}</b> está proibido', { n: g.forbiddenBet })
        : g.betSum == null
          ? t('🎭 Apostas secretas: ninguém vê as apostas até todos apostarem · {hand}', { hand: plural(g.cardsCount, 'carta na mão', 'cartas na mão') })
          : g.blind && !(me.flags && me.flags.peekOwn) && !handOpen
            ? t('Rodada cega: ninguém vê a própria carta · soma das apostas: {sum} de {total}', { sum: g.betSum, total: g.cardsCount })
            : t('Soma das apostas: {sum} de {total} · {hand}', { sum: g.betSum, total: g.cardsCount, hand: plural(g.cardsCount, 'carta na mão', 'cartas na mão') });
    // Jimbo armado: antes de apostar, pode trocar a vira por uma carta da mão (a manilha muda)
    const jimbo = me.canJimbo
      ? `<div class="jimbo-row"><div class="jimbo-title">${t('🃏 Jimbo: troque a vira por uma carta sua')}</div><div class="jimbo-cards">` +
        me.hand
          .map((c, i) =>
            `<button type="button" class="jimbo-card" data-jimbo="${i}" data-silent="1" title="${t('Colocar esta carta no lugar da vira')}">${
              c ? Cards.face(c, { manilha: c.rank === g.manilha, skin: me.skin }) : Cards.back({ skin: me.skin })
            }</button>`
          )
          .join('') +
        '</div></div>'
      : '';
    const html =
      jimbo +
      `<div class="bp-text"><div class="bp-title">${t('Quantas vazas você vai fazer?')} ${MY_CLOCK}</div><div class="bp-sub">${hint}</div></div>` +
      `<div class="bet-buttons">${buttons.join('')}</div>`;
    if (bp.dataset.html !== html) {
      bp.dataset.html = html;
      bp.innerHTML = html;
      bp.querySelectorAll('[data-jimbo]').forEach((b) =>
        b.addEventListener('click', () => {
          if (!sendOrWarn({ type: 'jimbo', index: Number(b.dataset.jimbo) })) return;
          sfx('flip');
          bp.querySelectorAll('[data-jimbo]').forEach((x) => (x.disabled = true));
        })
      );
      bp.querySelectorAll('.bet-btn').forEach((b) =>
        b.addEventListener('click', () => {
          if (!sendOrWarn({ type: 'bet', value: Number(b.dataset.bet) })) return;
          sfx('bet');
          bp.querySelectorAll('.bet-btn').forEach((x) => (x.disabled = true));
          b.classList.add('chosen');
        })
      );
    }
    bp.classList.toggle('jimbo', !!jimbo);
    fillMyClock(bp, g);
    bp.classList.remove('hidden', 'leaving');
  }

  function renderActionPanel(g, me) {
    const wrap = $('#action-panel');
    let html = '';
    const mine = g.turnId === me.id;
    if (me.spectator) {
      html = `<div class="ap-title">${t('Assistindo')}</div><div class="ap-sub">${t('Você entra na próxima partida')}</div>`;
    } else if (!me.alive) {
      html = `<div class="ap-title">${t('Eliminado')}</div><div class="ap-sub">${t('Assistindo até o fim da partida')}</div>`;
    } else if (g.phase === 'betting') {
      if (mine) {
        html = `<div class="ap-title highlight">${t('Sua vez de apostar')} ${MY_CLOCK}</div><div class="ap-sub">${t('Escolha no painel acima da sua mão')}</div>`;
      } else {
        const sub = g.betSum == null
          ? t('Aguardando {name}… (apostas secretas)', { name: esc(turnName(g)) })
          : t('Aguardando {name}… ({sum} de {total})', { name: esc(turnName(g)), sum: g.betSum, total: g.cardsCount });
        html = `<div class="ap-title">${t('Apostas')}</div><div class="ap-sub">${sub}</div>`;
      }
    } else if (g.phase === 'playing') {
      html = mine
        ? `<div class="ap-title highlight">${t('Sua vez!')} ${MY_CLOCK}</div><div class="ap-sub">${g.blind && !me.hand.some(Boolean) ? t('Jogue sua carta às cegas') : t('Clique em uma carta para jogar')}</div>`
        : `<div class="ap-title">${t('Vez de {name}', { name: esc(turnName(g)) })}</div><div class="ap-sub">${t('Vaza {n} de {total}', { n: g.trickNumber, total: g.cardsCount })}</div>`;
    } else if (g.phase === 'trickWait') {
      html = `<div class="ap-title">${t('Todas as cartas na mesa')}</div><div class="ap-sub">${t('Quem leva essa?')}</div>`;
    } else if (g.phase === 'trickEnd') {
      html = `<div class="ap-title">${esc(phaseMessage(g))}</div><div class="ap-sub">${t('Próxima vaza em instantes…')}</div>`;
    } else {
      html = `<div class="ap-title">${esc(phaseMessage(g))}</div>`;
    }
    // jogador da vez caiu da conexão: a mesa espera; qualquer um na mesa pode jogar por ele
    const turnPlayer = g.players.find((p) => p.id === g.turnId);
    // duplas: no piloto automático o jogo já joga por ele (nada a esperar). Antes disso também não
    // tem "jogar por ele": a jogada forçada é burra (aposta 0, primeira carta) e um adversário
    // poderia usá-la contra a dupla; o piloto automático, que joga pela dupla, assume em segundos.
    if (turnPlayer && !turnPlayer.connected && !turnPlayer.autopilot && (g.phase === 'betting' || g.phase === 'playing')) {
      html =
        `<div class="ap-title">${t('{name} caiu da conexão', { name: esc(turnPlayer.name) })}</div>` +
        `<div class="ap-sub">${g.teamMode ? t('Em instantes o piloto automático joga por ele, até ele voltar.') : t('A mesa espera até 1min30 ele voltar; depois disso ele é eliminado.')}</div>` +
        (g.teamMode ? '' : `<button type="button" id="btn-force" class="btn btn-sm" style="margin-top:8px">${t('Jogar por ele agora')}</button>`);
    }
    // no celular o painel só aparece quando tem um botão (o topo já mostra o status)
    wrap.classList.toggle('has-action', html.includes('btn-force'));
    if (wrap.dataset.html === html) return fillMyClock(wrap, g);
    wrap.dataset.html = html;
    wrap.innerHTML = html;
    fillMyClock(wrap, g);
    const force = wrap.querySelector('#btn-force');
    if (force) force.addEventListener('click', () => send({ type: 'forceAct' }));
  }

  // linha do resumo da rodada: vidas perdidas (lost > 0) e ganhas (gained > 0 ou lost < 0)
  function lifeDelta(r) {
    const lost = Number(r.lost) || 0;
    const gain = Math.max(Number(r.gained) || 0, lost < 0 ? -lost : 0);
    return { gain, loss: Math.max(0, lost) };
  }

  // Resumo da rodada em duplas: uma linha por dupla (cor do resultado), os parceiros em cinza
  // embaixo e quem cobriu quem. Ninguém aparece como "o que errou": só a soma da dupla conta.
  function teamSummaryRows(g, me) {
    let i = 0;
    return g.teamSummary
      .map((ts) => {
        const { gain, loss } = lifeDelta(ts);
        const cls = ts.broke ? 'elim' : loss > 0 ? 'miss' : gain > 0 ? 'hit gain' : 'hit';
        const lostTxt = `−${plural(loss, 'vida', 'vidas')}`;
        const res = ts.broke
          ? (loss > 0 ? `${lostTxt} · ` : '') + t('zerou!')
          : loss > 0
            ? lostTxt
            : gain > 0
              ? t('Acertou ✓ +{lives}', { lives: plural(gain, 'vida', 'vidas') })
              : t('Acertou ✓');
        const meld = ts.meld ? ` <span class="meld-tag" title="${esc(t('Sintonia total: cada um cravou a própria aposta'))}">🎺</span>` : '';
        const after = Math.max(0, ts.lives);
        const lostShown = Math.max(0, Math.min(ts.lives + loss, g.startLives) - after);
        let html =
          `<tr class="team-row ${cls}" style="--i:${i++};--tc:${teamColor(ts)}"><td>${teamShape(ts)} ${esc(ts.name)}</td><td>${ts.bet}</td><td>${ts.won}</td>` +
          `<td class="res"><span class="res-tag">${res}</span>${meld}</td><td>${hearts(after, g.startLives, lostShown)}</td></tr>`;
        // parceiros (aposta e vazas de cada um), sem resultado próprio
        const team = (g.teams || []).find((x) => x.id === ts.teamId);
        const ids = team ? team.memberIds || [] : [];
        for (const r of g.roundSummary.filter((x) => (x.teamId != null ? x.teamId === ts.teamId : ids.includes(x.id)))) {
          html += `<tr class="member" style="--i:${i++}"><td>${esc(r.name)}</td><td>${r.bet}</td><td>${r.won}</td><td></td><td></td></tr>`;
        }
        for (const c of ts.covers || []) {
          const by = c.byId === me.id ? t('Você') : c.byName;
          const who = c.forId === me.id ? t('você') : c.forName;
          html += `<tr class="cover" style="--i:${i++}"><td colspan="5">🛟 ${esc(t('{by} cobriu {who}', { by, who }))}</td></tr>`;
        }
        return html;
      })
      .join('');
  }

  function renderOverlay(g, me) {
    const ov = $('#overlay');
    if (g.phase === 'roundEnd' && g.roundSummary) {
      // o idioma entra na chave: trocar de idioma redesenha o resumo (os sons tocam uma vez só)
      const teamView = !!g.teamMode && Array.isArray(g.teamSummary) && g.teamSummary.length > 0;
      const key = `round-${g.roundNumber}-${I18N.lang}-${teamView ? 'teams' : 'ffa'}`;
      if (ov.dataset.key === key) return;
      ov.dataset.key = key;
      const rows = teamView
        ? teamSummaryRows(g, me)
        : g.roundSummary
            .map((r, i) => {
              // Alta Aposta / Lua Cheia: cravar pode dar +1 vida (gained > 0 ou lost < 0)
              const { gain, loss } = lifeDelta(r);
              const cls = r.eliminated ? 'elim' : loss > 0 ? 'miss' : gain > 0 ? 'hit gain' : 'hit';
              const res = r.eliminated
                ? t('Eliminado')
                : loss > 0
                  ? `−${plural(loss, 'vida', 'vidas')}`
                  : gain > 0
                    ? t('Acertou ✓ +{lives}', { lives: plural(gain, 'vida', 'vidas') })
                    : t('Acertou ✓');
              const after = Math.max(0, r.lives);
              const lostShown = Math.max(0, Math.min(r.lives + loss, g.startLives) - after);
              return `<tr class="${cls}" style="--i:${i}"><td>${esc(r.name)}</td><td>${r.bet}</td><td>${r.won}</td><td class="res"><span class="res-tag">${res}</span></td><td>${hearts(after, g.startLives, lostShown)}</td></tr>`;
            })
            .join('');
      ov.innerHTML =
        `<div class="modal${teamView ? ' teams' : ''}"><h2>${t('Fim da rodada {n}', { n: g.roundNumber })}</h2>` +
        `<table><thead><tr><th>${teamView ? t('Dupla') : t('Jogador')}</th><th>${t('Apostou')}</th><th>${t('Fez')}</th><th>${t('Resultado')}</th><th>${t('Vidas')}</th></tr></thead><tbody>${rows}</tbody></table>` +
        `<p class="muted">${t('Próxima rodada em instantes…')}</p></div>`;
      ov.classList.remove('hidden', 'leaving');
      const mine = g.roundSummary.find((r) => r.id === me.id);
      if (once(`round-sfx-${g.roundNumber}`)) {
        if (mine && mine.eliminated) sfx('eliminated', { delay: 1.1 });
        else if (mine && lifeDelta(mine).loss > 0) sfx('lifeLost', { delay: 1.0 });
        else if (mine && lifeDelta(mine).gain > 0) sfx('trickWin', { delay: 1.0 });
      }
    } else if (g.phase === 'gameEnd' && g.result) {
      clearOverlay();
      showEnd(g);
    } else {
      ov.dataset.key = '';
      if (!ov.classList.contains('hidden') && !ov.classList.contains('leaving')) {
        ov.classList.add('leaving');
        setTimeout(() => {
          if (!ov.classList.contains('leaving')) return;
          ov.classList.remove('leaving');
          ov.classList.add('hidden');
        }, 280);
      }
    }
  }

  // ---------- fim da partida: classificação e estatísticas ----------
  // Tela própria por cima de tudo. A sala volta ao lobby logo em seguida (server/game.js), mas a
  // tela fica até o jogador tocar em "Voltar ao lobby", para dar tempo de ler.
  function showEnd(g) {
    const key = `${g.roundNumber}-${g.result.winnerId}-${g.result.ranking.map((r) => r.id).join(',')}`;
    const teamGame = Array.isArray(g.result.teams) && g.result.teams.length > 0;
    if (S.end && S.end.key === key) {
      // duplas: trocou o idioma e o servidor mandou o resultado de novo (nomes das duplas traduzidos)
      if (teamGame && JSON.stringify(S.end.result) !== JSON.stringify(g.result)) {
        S.end.result = g.result;
        renderEnd();
      }
      return;
    }
    S.end = { key, result: g.result };
    renderEnd();
    if (once(`confetti-${key}`)) {
      // duplas: confete nas cores de quem venceu; quem está na dupla vencedora ganha uma segunda leva
      const winners = teamGame ? g.result.teams.filter((tm) => (g.result.winnerTeamIds || []).includes(tm.id)) : [];
      const palette = winners.map(teamColor);
      confetti($('#end-screen'), palette);
      if (teamGame && (g.result.winnerIds || []).includes(S.myId)) setTimeout(() => S.end && confetti($('#end-screen'), palette), 900);
    }
  }

  // cabeçalho do fim em duplas: a(s) dupla(s) vencedora(s) com os parceiros e o placar das duplas
  function endTeamHead(result, winnerIds) {
    const names = new Map(result.ranking.map((r) => [r.id, r.name]));
    const members = (tm) => (tm.memberIds || []).map((id) => (id === S.myId ? t('você') : names.get(id) || nameOf(id))).join(' & ');
    const winners = result.teams.filter((tm) => (result.winnerTeamIds || []).includes(tm.id));
    const merger = !!result.merger || winners.length > 1;
    const iWon = winnerIds.includes(S.myId);
    const title = merger
      ? t('🤝 Fusão! Vitória dividida')
      : winners.length
        ? t('Vitória da dupla {name}!', { name: esc(winners[0].name) })
        : result.winnerName
          ? t('{name} venceu!', { name: esc(result.winnerName) })
          : t('Empate!');
    const chip = (tm, win) =>
      `<li class="end-team${win ? ' win' : ''}" style="--tc:${teamColor(tm)}">${teamShape(tm)}<b>${esc(tm.name)}</b>` +
      `<small>${esc(members(tm))}</small><span class="et-lives">${esc(plural(Math.max(0, Number(tm.lives) || 0), 'vida', 'vidas'))}</span></li>`;
    const others = result.teams.filter((tm) => !winners.includes(tm)).sort((a, b) => b.lives - a.lives);
    return (
      `<div class="end-head teams"><div class="trophy" aria-hidden="true">${merger ? '🤝' : '🏆'}</div><h2>${title}</h2>` +
      (iWon ? `<p class="end-you">${merger ? t('Sua dupla divide a vitória! 🎉') : t('Sua dupla venceu! 🎉')}</p>` : '') +
      `<ul class="end-teams">${winners.map((tm) => chip(tm, true)).join('')}${others.map((tm) => chip(tm, false)).join('')}</ul></div>`
    );
  }

  function hideEnd() {
    S.end = null;
    const box = $('#end-screen');
    box.classList.add('hidden');
    box.innerHTML = '';
  }

  function renderEnd() {
    if (!S.end) return;
    const { result } = S.end;
    const rows = result.ranking;
    const pct = (st) => (st.rounds ? Math.round((st.hits / st.rounds) * 100) : 0);
    // destaques: quem foi melhor em cada coisa (empate fica com quem terminou melhor colocado)
    const best = (val) => {
      let top = null;
      for (const r of rows) if (val(r) > 0 && (!top || val(r) > val(top))) top = r;
      return top;
    };
    // duplas: as vidas são da dupla, então nada de "quem mais perdeu vidas" (ninguém é o culpado);
    // no lugar entram quem mais cobriu o parceiro e o rei do JINX
    const teamGame = Array.isArray(result.teams) && result.teams.length > 0;
    const winnerIds = Array.isArray(result.winnerIds) ? result.winnerIds : result.winnerId ? [result.winnerId] : [];
    const highlights = [
      ['🎯', 'Mais certeiro', best((r) => (r.stats.rounds ? pct(r.stats) + r.stats.hits / 1000 : 0)), (r) => `${pct(r.stats)}%`],
      ['🃏', 'Mais vazas', best((r) => r.stats.tricks), (r) => r.stats.tricks],
      ['⚔️', 'Matador de manilhas', best((r) => r.stats.kills), (r) => r.stats.kills],
      teamGame
        ? ['🛟', 'Quem mais cobriu o parceiro', best((r) => r.stats.covers || 0), (r) => r.stats.covers]
        : ['💔', 'Mais vidas perdidas', best((r) => r.stats.livesLost), (r) => r.stats.livesLost],
      teamGame ? ['🤞', 'Rei do JINX', best((r) => r.stats.jinxes || 0), (r) => r.stats.jinxes] : null,
    ]
      .filter((h) => h && h[2])
      .map(([icon, label, r, v]) => `<li><span class="end-hl-icon" aria-hidden="true">${icon}</span><span class="end-hl-label">${esc(t(label))}</span><b>${esc(r.name)}</b><span class="end-hl-val">${esc(String(v(r)))}</span></li>`)
      .join('');
    const guess = (g) => (g === 'hit' ? t('Acertou') : g === 'miss' ? t('Errou') : '—');
    const cards = rows
      .map((r, i) => {
        const st = r.stats;
        let j = 0;
        const stat = (label, value) => `<div class="end-stat" style="--j:${i * 9 + j++}"><span>${esc(t(label))}</span><b>${value}</b></div>`;
        if (teamGame) {
          // duplas: parceiros dividem a posição e as vidas; sem vidas perdidas/ganhas por pessoa
          const tm = teamOf(result.teams, r);
          return (
            `<article class="end-card team${r.id === S.myId ? ' me' : ''}${winnerIds.includes(r.id) ? ' first' : ''}" style="--i:${i};--tc:${teamColor(tm)}">` +
            `<header><span class="pos">${ordinal(r.position)}</span><span class="end-name">${teamShape(tm)} ${esc(r.name)}${r.id === S.myId ? ` <small>(${esc(t('você'))})</small>` : ''}</span>` +
            `<span class="end-lives">${r.alive ? esc(tm ? tm.name : plural(Math.max(0, r.lives), 'vida', 'vidas')) : esc(t('eliminado'))}</span></header>` +
            '<div class="end-stats">' +
            stat('Apostas certas', `${st.hits}/${st.rounds} <small>${pct(st)}%</small>`) +
            stat('Vazas', st.tricks) +
            stat('Manilhas jogadas', st.manilhas) +
            stat('Manilhas matadas', st.kills) +
            stat('Coberturas', st.covers || 0) +
            stat('JINX', st.jinxes || 0) +
            stat('Poderes usados', st.powers) +
            (st.timeouts ? stat('Tempo esgotado', st.timeouts) : '') +
            '</div></article>'
          );
        }
        return (
          `<article class="end-card${r.id === S.myId ? ' me' : ''}${i === 0 && result.winnerId ? ' first' : ''}" style="--i:${i}">` +
          `<header><span class="pos">${ordinal(r.position)}</span><span class="end-name">${esc(r.name)}${r.id === S.myId ? ` <small>(${esc(t('você'))})</small>` : ''}</span>` +
          `<span class="end-lives">${r.alive ? esc(plural(r.lives, 'vida', 'vidas')) : esc(t('eliminado'))}</span></header>` +
          '<div class="end-stats">' +
          stat('Apostas certas', `${st.hits}/${st.rounds} <small>${pct(st)}%</small>`) +
          stat('Vazas', st.tricks) +
          stat('Manilhas jogadas', st.manilhas) +
          stat('Manilhas matadas', st.kills) +
          stat('Vidas perdidas', st.livesLost) +
          stat('Vidas ganhas', st.livesGained) +
          stat('Poderes usados', st.powers) +
          stat('Palpite', esc(guess(st.guess))) +
          (st.timeouts ? stat('Tempo esgotado', st.timeouts) : '') +
          '</div></article>'
        );
      })
      .join('');
    const box = $('#end-screen');
    box.innerHTML =
      '<div class="end-inner">' +
      (teamGame
        ? endTeamHead(result, winnerIds)
        : `<div class="end-head"><div class="trophy" aria-hidden="true">🏆</div><h2>${result.winnerName ? t('{name} venceu!', { name: esc(result.winnerName) }) : t('Empate!')}</h2></div>`) +
      (highlights ? `<ul class="end-highlights">${highlights}</ul>` : '') +
      `<div class="end-cards">${cards}</div>` +
      `<div class="end-foot"><button type="button" class="btn btn-primary end-back" id="btn-end-back">${esc(t('Voltar ao lobby'))}</button></div>` +
      '</div>';
    box.classList.remove('hidden');
    $('#btn-end-back').addEventListener('click', () => {
      hideEnd();
      render();
    });
  }

  // some na hora com o modal (fim da partida): senão ele ficava escondido no DOM e piscava no
  // começo da próxima partida
  function clearOverlay() {
    const ov = $('#overlay');
    if (!ov.dataset.key && ov.classList.contains('hidden')) return;
    ov.dataset.key = '';
    ov.classList.remove('leaving');
    ov.classList.add('hidden');
    ov.innerHTML = '';
  }

  // ---------- tela 1: cartas flutuando ----------
  function renderSplashCards() {
    const wrap = $('#splash-cards');
    const picks = [
      { rank: 3, suit: 'paus', x: 6, y: 12, rot: -14, manilha: true },
      { rank: 1, suit: 'copas', x: 12, y: 74, rot: 10, skin: 'neon' },
      { back: true, x: 36, y: 8, rot: -6 },
      { rank: 7, suit: 'ouros', x: 62, y: 76, rot: 8 },
      { rank: 12, suit: 'espadas', x: 78, y: 14, rot: 14 },
      { back: true, x: 88, y: 58, rot: -10, skin: 'neon' },
    ];
    wrap.innerHTML = '';
    picks.forEach((c, i) => {
      const d = el('div', 'float-card');
      d.style.left = `${c.x}%`;
      d.style.top = `${c.y}%`;
      d.style.setProperty('--i', String(i));
      d.style.setProperty('--rot', `${c.rot}deg`);
      d.innerHTML = c.back ? Cards.back({ skin: c.skin }) : Cards.face(c, { manilha: !!c.manilha, skin: c.skin });
      wrap.appendChild(d);
    });
  }

  // ---------- eventos de UI ----------
  function chooseName(name) {
    $('#name-error').textContent = '';
    if (!name) {
      $('#name-error').textContent = t('Digite um nome para entrar.');
      return;
    }
    S.name = name.replace(/\s+/g, ' ').slice(0, 16);
    sessionStorage.setItem('oh_name', S.name);
    S.uiScreen = 'rooms';
    S.roomsView = 'choice';
    roomsError('');
    render();
  }

  function updateMuteButton() {
    const b = $('#btn-mute');
    const muted = !!(window.Sfx && window.Sfx.isMuted());
    b.textContent = muted ? '🔇' : '🔊';
    b.title = muted ? t('Ativar som') : t('Silenciar');
  }

  // desbloqueia o áudio a cada gesto do usuário (não só no primeiro): o navegador pode suspender
  // o áudio de novo (tela bloqueada, troca de app ou de aba) e só um gesto consegue retomá-lo
  const unlockAudio = () => {
    try {
      if (window.Sfx) window.Sfx.unlock();
    } catch {
      /* sem áudio */
    }
  };
  document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  document.addEventListener('touchend', unlockAudio, { capture: true, passive: true }); // iOS
  document.addEventListener('keydown', unlockAudio, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') unlockAudio();
  });

  // clique genérico de botão (os botões com som próprio levam data-silent)
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('button');
      if (b && !b.disabled && !b.dataset.silent) sfx('click');
    },
    true
  );

  $('#btn-play').addEventListener('click', () => {
    S.uiScreen = 'name';
    render();
    const input = $('#name-input');
    input.value = S.name || '';
    input.focus();
    input.select();
  });
  $('#btn-back-splash').addEventListener('click', () => {
    S.uiScreen = 'splash';
    render();
  });
  $('#name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    chooseName($('#name-input').value.trim());
  });
  // seletor de idioma (topo, em todas as telas)
  function updateLangSwitch() {
    document.querySelectorAll('#lang-switch [data-lang]').forEach((b) => {
      const on = b.dataset.lang === I18N.lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  $('#lang-switch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b) I18N.setLang(b.dataset.lang);
  });
  I18N.onChange(() => {
    updateLangSwitch();
    send({ type: 'lang', lang: I18N.lang }); // o servidor reenvia o estado da sala no idioma novo
    // as partes que só redesenham quando o conteúdo muda precisam redesenhar com o texto novo
    document.querySelectorAll('[data-sig]').forEach((el) => (el.dataset.sig = ''));
    S.logDirty = true;
    if (S.logOpen) renderLog();
    renderEnd();
    updateTopBack(S.screen);
    renderChat(false);
    updateMuteButton();
    showReplaced();
    render();
  });
  // textos que o CSS mostra (content:) e precisam do idioma atual
  const cssTexts = () => document.documentElement.style.setProperty('--tap-play', JSON.stringify(t('toque p/ jogar')));
  I18N.onChange(cssTexts);
  cssTexts();
  I18N.apply();
  updateLangSwitch();

  // tutorial interativo: volta para a escolha de criar/entrar
  $('#btn-learn').addEventListener('click', () => {
    S.uiScreen = 'learn';
    render();
    S.learnExit = () => {
      S.uiScreen = 'rooms';
      setRoomsView('choice');
      render();
    };
    window.Learn.start($('#learn-body'), S.learnExit);
  });
  I18N.onChange(() => {
    if (S.uiScreen === 'learn' && window.Learn) window.Learn.refresh();
  });

  $('#btn-show-join').addEventListener('click', () => setRoomsView('join'));
  $('#btn-show-create').addEventListener('click', () => setRoomsView('create'));
  $('#btn-back-rooms').addEventListener('click', () => {
    if (S.roomsView !== 'choice') return setRoomsView('choice');
    S.uiScreen = 'name';
    render();
    $('#name-input').value = S.name || '';
    $('#name-input').focus();
  });
  $('#room-list').addEventListener('click', (e) => {
    const d = e.target.closest('.room-del');
    if (d) {
      roomsError('');
      S.pwRoom = null;
      S.delRoom = S.delRoom === d.dataset.delRoom ? null : d.dataset.delRoom;
      return renderRooms(true);
    }
    const b = e.target.closest('.room-item');
    if (!b || b.disabled) return;
    const r = S.rooms.find((x) => x.id === b.dataset.room);
    if (!r) return;
    // sem senha, ou voltando ao meu lugar guardado (o servidor dispensa a senha de quem volta)
    if (!r.locked || seatFor(r.id)) return joinRoom(r.id);
    // sala com senha: abre (ou fecha) o campo de senha logo abaixo dela
    roomsError('');
    S.delRoom = null;
    S.pwRoom = S.pwRoom === r.id ? null : r.id;
    renderRooms(true);
  });
  $('#room-list').addEventListener('submit', (e) => {
    const f = e.target.closest('.room-pw');
    if (!f) return;
    e.preventDefault();
    if (f.classList.contains('room-del-form')) {
      roomsError('');
      if (!S.connected) return roomsError(t('Sem conexão com o servidor. Tentando reconectar…'));
      return send({ type: 'deleteRoom', roomId: f.dataset.room, key: f.querySelector('input').value });
    }
    const pass = f.querySelector('input').value;
    if (!pass) return roomsError(t('Digite a senha da sala.'));
    joinRoom(f.dataset.room, pass);
  });
  $('#create-form').addEventListener('submit', (e) => {
    e.preventDefault();
    roomsError('');
    const roomName = $('#create-name').value.trim();
    if (!roomName) return roomsError(t('Dê um nome para a sala.'));
    if (!S.connected) return roomsError(t('Sem conexão com o servidor. Tentando reconectar…'));
    if (S.joining) return;
    S.joining = true;
    renderRooms(true);
    send({ type: 'createRoom', roomName, password: $('#create-pass').value, key: $('#create-key').value, name: S.name, skin: S.skin });
  });
  $('#btn-ready').addEventListener('click', () => {
    const me = S.room && S.room.players.find((p) => p.id === S.myId);
    sfx('ready');
    send({ type: 'ready', ready: !(me && me.ready) });
  });
  $('#btn-start').addEventListener('click', () => send({ type: 'start' }));

  // vidas livres: − / + e digitação (envia ao terminar de digitar)
  const livesBounds = () => ({ min: (S.room && S.room.livesMin) || 1, max: (S.room && S.room.livesMax) || 30 });
  const sendLives = (v) => {
    const { min, max } = livesBounds();
    if (!Number.isFinite(v)) return;
    const lives = Math.max(min, Math.min(max, Math.round(v)));
    $('#lives-input').value = lives;
    if (S.room && lives !== S.room.lives) send({ type: 'setLives', lives });
  };
  $('#lives-stepper')
    .querySelectorAll('.step')
    .forEach((b) =>
      b.addEventListener('click', () => {
        const cur = (S.room && S.room.lives) || 3;
        sendLives(cur + Number(b.dataset.step));
      })
    );
  let livesTimer = null;
  $('#lives-input').addEventListener('input', (e) => {
    clearTimeout(livesTimer);
    const v = parseInt(e.target.value, 10);
    livesTimer = setTimeout(() => sendLives(v), 600);
  });
  $('#lives-input').addEventListener('change', (e) => {
    clearTimeout(livesTimer);
    sendLives(parseInt(e.target.value, 10));
  });
  $('#lives-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.target.blur();
  });
  // opções da partida (só o líder; o servidor valida)
  const sendOptions = (options) => send({ type: 'setOptions', options });
  $('#opt-max-stepper')
    .querySelectorAll('.step')
    .forEach((b) =>
      b.addEventListener('click', () => {
        const cur = (S.room && S.room.options && S.room.options.maxHand) || 7;
        sendOptions({ maxHand: cur + Number(b.dataset.step) });
      })
    );
  $('#opt-order').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (b && !b.disabled) sendOptions({ order: b.dataset.value });
  });
  $('#opt-end').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (b && !b.disabled) sendOptions({ atEnd: b.dataset.value });
  });
  // Sim/Não: rodada virada para baixo e tempo por vez
  for (const [sel, key] of [['#opt-blind-on', 'blind'], ['#opt-turn-limit', 'turnLimit']]) {
    $(sel).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (b && !b.disabled) sendOptions({ [key]: b.dataset.value === 'true' });
    });
  }
  for (const [sel, key, def] of [['#opt-min-stepper', 'minHand', 1], ['#opt-blind-stepper', 'blindAt', 1], ['#opt-turn-stepper', 'turnSeconds', 90]]) {
    $(sel)
      .querySelectorAll('.step')
      .forEach((b) =>
        b.addEventListener('click', () => {
          const cur = (S.room && S.room.options && S.room.options[key]) || def;
          sendOptions({ [key]: cur + Number(b.dataset.step) });
        })
      );
  }
  $('#opt-env').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (b && !b.disabled) sendOptions({ env: b.dataset.value });
  });
  // jogo em duplas: liga/desliga e as opções das duplas (só o líder; o servidor valida)
  for (const [sel, key] of [['#opt-teams', 'teams'], ['#opt-team-end', 'teamEnd'], ['#opt-team-talk', 'teamTalk']]) {
    $(sel).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (b && !b.disabled) sendOptions({ [key]: b.dataset.value });
    });
  }
  $('#opt-bot-hand').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (b && !b.disabled) sendOptions({ botPartnerHand: b.dataset.value === 'true' });
  });
  // sortear as duplas de novo (o servidor evita repetir os parceiros das últimas partidas)
  $('#btn-shuffle-teams').addEventListener('click', (e) => {
    if (e.currentTarget.disabled) return;
    sfx('flip');
    send({ type: 'shuffleTeams' });
  });
  // duplas com número ímpar de jogadores: a frase do rodapé traz um botão para adicionar um bot
  $('#start-hint').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add-bot]');
    if (b && !b.disabled) send({ type: 'addBot', kind: b.dataset.addBot });
  });

  // palpite: botões gerados em renderSideBet (delegação)
  $('#side-bet').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sb]');
    if (!b) return;
    const act = b.dataset.sb;
    if (act === 'open') S.sbOpen = true;
    else if (act === 'close') {
      S.sbOpen = false;
      S.sbPick = null;
    } else if (act === 'pick') S.sbPick = b.dataset.id;
    else if (act === 'confirm' && S.sbPick) {
      send({ type: 'sideBet', targetId: S.sbPick });
      S.sbOpen = false;
      S.sbPick = null;
    }
    render();
  });

  $('#btn-leave').addEventListener('click', () => send({ type: 'leave' }));
  $('#btn-top-back').addEventListener('click', () => {
    const cfg = TOP_BACK[S.screen];
    if (cfg) cfg[1]();
  });
  $('#btn-tutorial').addEventListener('click', () => $('#tutorial-dialog').showModal());
  // clique fora do quadro (no fundo escuro) também fecha
  $('#tutorial-dialog').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });
  $('#btn-quit').addEventListener('click', () => {
    const d = $('#quit-dialog');
    d.classList.toggle('spectator', !!S.spectating);
    // duplas: quem sai não é eliminado, o lugar fica no piloto automático (só para quem ainda joga;
    // a dupla que já está fora da partida não tem o que deixar no piloto automático)
    const mine = myGamePlayer();
    d.classList.toggle('team', !!(S.room && S.room.game && S.room.game.teamMode && mine && mine.alive));
    d.returnValue = '';
    d.showModal();
  });
  $('#quit-dialog').addEventListener('close', () => {
    if ($('#quit-dialog').returnValue === 'quit') sendOrWarn({ type: 'leave' });
  });
  $('#bot-controls').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add-bot]');
    if (b && !b.disabled) send({ type: 'addBot', kind: b.dataset.addBot });
  });
  $('#lobby-players').addEventListener('click', (e) => {
    const kind = e.target.closest('[data-bot-kind]');
    if (kind) return send({ type: 'setBotKind', botId: kind.dataset.bot, kind: kind.dataset.botKind });
    const rm = e.target.closest('[data-remove-bot]');
    if (rm) send({ type: 'removeBot', botId: rm.dataset.removeBot });
  });
  function toggleLobbyDelete(open) {
    $('#lobby-delete').classList.toggle('hidden', !open);
    $('#lobby-delete-error').textContent = '';
    $('#lobby-delete-key').value = '';
    if (open) $('#lobby-delete-key').focus();
  }
  $('#btn-delete-room').addEventListener('click', () => toggleLobbyDelete($('#lobby-delete').classList.contains('hidden')));
  $('#lobby-delete-cancel').addEventListener('click', () => toggleLobbyDelete(false));
  $('#lobby-delete').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#lobby-delete-error').textContent = '';
    send({ type: 'deleteRoom', roomId: S.roomId, key: $('#lobby-delete-key').value });
  });
  function toggleLobbySteal(open) {
    $('#lobby-steal').classList.toggle('hidden', !open);
    $('#lobby-steal-error').textContent = '';
    $('#lobby-steal-key').value = '';
    if (open) $('#lobby-steal-key').focus();
  }
  $('#btn-steal-leader').addEventListener('click', () => toggleLobbySteal($('#lobby-steal').classList.contains('hidden')));
  $('#lobby-steal-cancel').addEventListener('click', () => toggleLobbySteal(false));
  $('#lobby-steal').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#lobby-steal-error').textContent = '';
    if (!sendOrWarn({ type: 'stealLeader', key: $('#lobby-steal-key').value })) return;
  });
  $('#btn-scoreboard').addEventListener('click', () => $('#scoreboard').classList.toggle('toggled'));
  for (const kind of ['personal', 'global']) {
    $(`#btn-pow-${kind}`).addEventListener('click', () => {
      const me = myGamePlayer();
      const pw = me && me.powers;
      const d = pw && pw[kind];
      if (!d) return;
      sfx('click');
      // fora de hora o toque só explica o poder
      if (pw.used === kind) return toast(t('{icon} {name}: você já usou nesta partida', { icon: d.icon, name: d.name }));
      if (pw.used) return toast(t('{icon} {name} bloqueado: você já usou o outro poder nesta partida', { icon: d.icon, name: d.name }), 'error');
      if (!me.alive) return;
      if (!d.ready) return toast(t('{icon} {name}: {desc} Quando: {when}', { icon: d.icon, name: d.name, desc: d.desc, when: d.when }));
      S.powOpen = S.powOpen === kind ? null : kind;
      render();
    });
  }

  // tela cheia: Android/desktop; no iPhone o jeito é "Adicionar à Tela de Início" (manifest)
  const docEl = document.documentElement;
  const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  if (!fsSupported) $('#btn-fullscreen').classList.add('hidden');
  $('#btn-fullscreen').addEventListener('click', () => {
    try {
      const inFs = document.fullscreenElement || document.webkitFullscreenElement;
      const p = inFs
        ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
        : (docEl.requestFullscreen || docEl.webkitRequestFullscreen).call(docEl, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => {});
    } catch {
      /* navegador sem tela cheia */
    }
  });
  $('#btn-chat').addEventListener('click', () => {
    sfx('click');
    setChatOpen(!S.chatOpen);
  });
  $('#chat-close').addEventListener('click', () => setChatOpen(false));
  $('#btn-log').addEventListener('click', () => {
    sfx('click');
    setLogOpen(!S.logOpen);
  });
  $('#log-close').addEventListener('click', () => setLogOpen(false));
  $('#chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    if (!S.joined) return toast(t('Entre na sala para conversar'), 'error');
    send({ type: 'chat', text });
    input.value = '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.chatOpen) setChatOpen(false);
    if (e.key === 'Escape' && S.logOpen) setLogOpen(false);
  });
  renderChat(true);
  $('#btn-mute').addEventListener('click', () => {
    if (window.Sfx) {
      window.Sfx.toggle();
      if (window.Sfx.isMuted() && S.winAudio) {
        S.winAudio.pause();
        S.winAudio = null;
      }
      if (!window.Sfx.isMuted()) sfx('click');
    }
    updateMuteButton();
  });
  // jogar carta: um único ouvinte para a mão inteira.
  // Mouse: um clique joga. Toque: o 1º toque seleciona (a carta sobe), o 2º na mesma carta joga.
  $('#my-hand').addEventListener('click', (e) => {
    const wrap = e.currentTarget;
    const card = e.target.closest('.hcard');
    if (!card || !wrap.classList.contains('can-play')) return;
    if ((S.drag && S.drag.active) || Date.now() - S.dragEndedAt < 250) return;
    if (isTouch() && !card.classList.contains('selected')) {
      wrap.querySelectorAll('.hcard.selected').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      sfx('click');
      buzz(15);
      return;
    }
    wrap.querySelectorAll('.hcard.selected').forEach((c) => c.classList.remove('selected'));
    if (!sendOrWarn({ type: 'play', index: Number(card.dataset.index) })) return;
    S.playPending = true;
    S.playFrom = playOrigin(card, 1.04, -10);
    wrap.classList.remove('can-play');
    card.classList.add('flying');
  });
  // Arrastar livre, como nos card games digitais: a carta segue o mouse/dedo em qualquer
  // direção e balança com o movimento. Na faixa da mão ela reorganiza a ordem (só na tela: cada
  // carta guarda o índice do servidor em data-index). Na sua vez, soltar em cima da mesa joga a
  // carta; fora da vez (ou fora da mesa) ela volta para a mão.
  const DRAG_START = 6; // px antes de virar arrasto (abaixo disso é clique/toque normal)
  const handWrap = $('#my-hand');
  const tableEl = $('#table');
  // dentro da elipse da mesa (com uma folga)
  const overTable = (x, y) => {
    const r = tableEl.getBoundingClientRect();
    const nx = (x - (r.left + r.width / 2)) / (r.width / 2);
    const ny = (y - (r.top + r.height / 2)) / (r.height / 2);
    return nx * nx + ny * ny <= 1.1;
  };
  // ainda na altura da mão: aí o arrasto reorganiza em vez de mirar a mesa
  const inHandBand = (y) => y > handWrap.getBoundingClientRect().top - 20;
  const setDropState = (state) => {
    // o texto do aviso vem daqui (traduzido); o CSS mostra com content: attr(data-drop-text)
    if (state) tableEl.dataset.dropText = state === 'ready' ? t('Solte para jogar') : t('Ainda não é sua vez');
    tableEl.classList.toggle('drop-ready', state === 'ready');
    tableEl.classList.toggle('drop-no', state === 'no');
  };

  handWrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (S.drag && S.drag.active)) return;
    const card = e.target.closest('.hcard');
    if (!card || card.classList.contains('flying') || card.classList.contains('deal')) return;
    S.drag = {
      card,
      pointerId: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      left0: card.offsetLeft,
      active: false,
      canSort: !!card.dataset.key && handWrap.querySelectorAll('.hcard').length > 1,
      tilt: 0,
      raf: 0,
    };
  });

  // balanço: a inclinação acompanha a velocidade horizontal e volta ao centro quando para
  function swing() {
    const d = S.drag;
    if (!d || !d.active) return;
    d.tilt *= 0.86;
    d.card.style.rotate = `${d.tilt.toFixed(2)}deg`;
    d.raf = requestAnimationFrame(swing);
  }

  handWrap.addEventListener('pointermove', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.active) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      d.active = true;
      try {
        d.card.setPointerCapture(e.pointerId);
      } catch {
        /* ponteiro já liberado */
      }
      handWrap.querySelectorAll('.hcard.selected').forEach((c) => c.classList.remove('selected'));
      d.card.classList.add('dragging');
      handWrap.classList.add('sorting');
      d.raf = requestAnimationFrame(swing);
    }
    e.preventDefault();
    d.tilt = Math.max(-24, Math.min(24, d.tilt + (e.clientX - d.x) * 0.6));
    d.x = e.clientX;
    d.y = e.clientY;

    const inHand = inHandBand(e.clientY);
    if (d.canSort && inHand) {
      const others = [...handWrap.querySelectorAll('.hcard')].filter((c) => c !== d.card);
      // posição de onde a carta arrastada está agora vs. o centro das outras
      const center = d.left0 + dx + d.card.offsetWidth / 2;
      const target = others.filter((c) => c.offsetLeft + c.offsetWidth / 2 < center).length;
      const current = others.filter((c) => c.compareDocumentPosition(d.card) & Node.DOCUMENT_POSITION_FOLLOWING).length;
      if (target !== current) {
        // FLIP: as outras cartas deslizam para o novo lugar em vez de pular
        const before = new Map(others.map((c) => [c, c.offsetLeft]));
        // move as outras em volta da arrastada: mover a própria carta no DOM soltaria o ponteiro
        for (const c of others.slice(0, target)) handWrap.insertBefore(c, d.card);
        for (const c of others.slice(target)) handWrap.appendChild(c);
        layoutHand(handWrap);
        d.card.style.zIndex = '200';
        for (const c of others) {
          const shift = before.get(c) - c.offsetLeft;
          if (shift) c.animate([{ translate: `${shift}px 0` }, { translate: '0 0' }], { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
        }
        sfx('click');
        buzz(8);
      }
    }
    // a carta vai para onde o ponteiro está (descontando o lugar que ela ocupa na mão agora)
    d.card.style.translate = `${d.left0 + dx - d.card.offsetLeft}px ${dy}px`;

    // mirando a mesa: brilha se dá para jogar, fica vermelha se não é sua vez
    const aiming = !inHand && overTable(e.clientX, e.clientY);
    const canPlay = handWrap.classList.contains('can-play');
    const state = aiming ? (canPlay ? 'ready' : 'no') : '';
    if (state !== d.state) {
      d.state = state;
      setDropState(state);
      d.card.classList.toggle('armed', state === 'ready');
      if (state === 'ready') buzz(10);
    }
  });

  const endDrag = (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    S.drag = null;
    if (!d.active) return;
    cancelAnimationFrame(d.raf);
    S.dragEndedAt = Date.now();
    setDropState('');
    const card = d.card;
    handWrap.classList.remove('sorting');
    const canPlay = handWrap.classList.contains('can-play');
    if (canPlay && !inHandBand(d.y) && overTable(d.x, d.y) && sendOrWarn({ type: 'play', index: Number(card.dataset.index) })) {
      // soltou na mesa na sua vez: joga a carta (ela some onde foi solta e cai na mesa pelo render)
      // fica onde foi solta (sem sumir) até a carta da mesa nascer ali e deslizar
      S.playFrom = playOrigin(card, 1.25, 0, 0);
      S.playPending = true;
      card.classList.add('dropped');
      handWrap.classList.remove('can-play');
      sfx('play');
      buzz(20);
      S.handOrder = [...handWrap.querySelectorAll('.hcard')].filter((c) => c !== card).map((c) => c.dataset.key).filter(Boolean);
      return;
    }
    // volta para a mão com uma molinha
    const from = card.style.translate || '0 0';
    const rot = card.style.rotate || '0deg';
    card.style.translate = '';
    card.style.rotate = '';
    card.classList.remove('dragging', 'armed');
    layoutHand(handWrap);
    card.animate([{ translate: from, rotate: rot }, { translate: '0 0', rotate: '0deg' }], { duration: 260, easing: 'cubic-bezier(0.3, 1.4, 0.4, 1)' });
    if (d.state === 'no') toast(t('Ainda não é sua vez de jogar'));
    S.handOrder = [...handWrap.querySelectorAll('.hcard')].map((c) => c.dataset.key).filter(Boolean);
  };
  handWrap.addEventListener('pointerup', endDrag);
  handWrap.addEventListener('pointercancel', endDrag);
  // no toque o navegador captura o ponteiro no SVG de dentro da carta; ao passarmos a captura
  // para a carta ele "perde" a do SVG: só a perda da captura da própria carta encerra o arrasto
  handWrap.addEventListener('lostpointercapture', (e) => {
    if (S.drag && e.target === S.drag.card) endDrag(e);
  });

  // cartão de poderes: crachá na mesa, linha do placar ou o meu crachá
  document.addEventListener('click', (e) => {
    if (!S.room || !S.room.game) return;
    if (e.target.closest('[data-peek-close]')) {
      S.peekId = null;
      return renderPeek(S.room.game);
    }
    if (e.target.closest('#power-peek')) return;
    // os botões de poder do meu crachá continuam fazendo o que já faziam
    if (e.target.closest('.ult-btn')) return;
    const seat = e.target.closest('#seats .seat');
    const row = e.target.closest('#sb-list li[data-pid]');
    const mine = e.target.closest('#me-badge');
    const id = seat ? seat.dataset.id : row ? row.dataset.pid : mine ? S.myId : null;
    if (id) {
      S.peekId = S.peekId === id ? null : id;
      sfx('click');
    } else if (S.peekId) {
      S.peekId = null;
    } else return;
    renderPeek(S.room.game);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.peekId) {
      S.peekId = null;
      if (S.room && S.room.game) renderPeek(S.room.game);
    }
  });

  // tocar fora da mão desfaz a seleção
  document.addEventListener('click', (e) => {
    if (e.target.closest('#my-hand')) return;
    document.querySelectorAll('#my-hand .hcard.selected').forEach((c) => c.classList.remove('selected'));
  });
  // segurar o dedo numa carta não abre menu nem lupa
  $('#screen-game').addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && $('#screen-splash').classList.contains('active')) $('#btn-play').click();
  });

  // apostar pelo teclado: com o painel de aposta aberto, a tecla do número aposta (0–9)
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || secretOn()) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable], dialog')) return;
    const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (!m) return;
    const b = document.querySelector(`#bet-prompt:not(.hidden) .bet-btn[data-bet="${m[1]}"]:not(:disabled)`);
    if (!b) return;
    e.preventDefault();
    b.click();
  });

  // ---------- atalho secreto: animações de manilha matou manilha ----------
  // Segurando \\ + Espaço: 1..9 e 0 tocam a animação do 1º ao 10º baralho, - o 11º e = o 12º.
  // Só toca no seu navegador: não mexe na partida.
  const secret = { keys: new Set(), timer: null };
  const secretOn = () => secret.keys.has('\\') && secret.keys.has(' ');
  const isBackslash = (e) => e.code === 'Backslash' || e.code === 'IntlBackslash' || e.key === '\\';
  const secretDecks = () => SKINS.list.filter((sk) => !sk.locked);
  // a animação desenha na tela da mesa: fora da partida, mostra a mesa só enquanto ela toca
  function secretStage(ms) {
    if (!$('#screen-game').classList.contains('active')) {
      document.querySelectorAll('.screen').forEach((sc) => sc.classList.toggle('active', sc.id === 'screen-game'));
      clearTimeout(secret.timer);
      secret.timer = setTimeout(render, ms);
    }
  }
  function secretClash(skin) {
    secretStage(3400);
    try {
      if (window.Clash) window.Clash.play({ skin: skin.id, winnerName: S.name || t('Você'), victimNames: [t('alguém')], mine: false });
    } catch {
      /* sem animação */
    }
    sfx(`clash_${window.Clash && window.Clash.themes.includes(skin.id) ? skin.id : 'classic'}`);
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
      if (isBackslash(e)) secret.keys.add('\\');
      if (e.code === 'Space') secret.keys.add(' ');
      if (!secretOn()) return;
      // com o atalho segurado, nenhuma tecla vaza para o jogo (Espaço clicaria botões)
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || isBackslash(e) || e.code === 'Space') return;
      // 1..9 e 0 (= 10º), do teclado numérico também; - (= 11º) e = (= 12º)
      const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      const extra = { Minus: 11, NumpadSubtract: 11, Equal: 12 }[e.code];
      if (!m && !extra) return;
      const n = extra || Number(m[1]) || 10;
      const skin = secretDecks()[n - 1];
      if (skin) secretClash(skin);
    },
    true
  );
  document.addEventListener(
    'keyup',
    (e) => {
      const was = secretOn();
      if (isBackslash(e)) secret.keys.delete('\\');
      if (e.code === 'Space') secret.keys.delete(' ');
      // soltar o Espaço depois do atalho não pode clicar o botão em foco
      if (was) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );
  window.addEventListener('blur', () => secret.keys.clear());

  // girar o celular ou redimensionar: reposiciona assentos e cartas
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (S.room && S.room.phase === 'game') render();
      fitLobbyHead();
      fitHud();
      fitTeamTop();
    }, 120);
  });
  // o painel do lobby entra com animação de escala: mede de novo quando ela termina
  $('#screen-lobby').addEventListener('animationend', fitLobbyHead);
  $('#screen-game').addEventListener('animationend', (e) => {
    if (e.target.classList && e.target.classList.contains('hud')) {
      fitHud();
      fitTeamTop();
    }
  });

  // voltar ao app (celular bloqueado, troca de aba): reconecta na hora e reacende a tela
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    // aberto em outra aba: só volta quando o jogador tocar no aviso
    // CLOSING (2) também reconecta: connect() solta os ouvintes do socket velho antes de trocar
    if (!S.replaced && (!S.ws || S.ws.readyState > 1)) connect();
    if ($('#screen-game').classList.contains('active')) keepAwake(true);
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onVisible);
  window.addEventListener('online', onVisible);

  renderSplashCards();
  updateMuteButton();
  render();
  connect();
})();
