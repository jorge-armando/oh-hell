/* Oh Hell — tutorial interativo (tela "Tutorial", aberta pela tela de salas).
   Ensina as regras de "Como jogar" (o "?" do topo) em perguntas curtas, uma por vez, com cartas de
   verdade na tela. Errou: a opção fica vermelha e dá para tentar de novo. Acertou: explicação e "Próxima".
   Não fala com o servidor.

   API (window.Learn):
     Learn.start(container, onExit)  — começa do zero dentro de container
     Learn.refresh()                 — redesenha no idioma atual (troca de idioma) */
(function (root) {
  'use strict';
  const t = (s, v) => (root.I18N ? root.I18N.t(s, v) : s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const sfx = (name) => {
    try {
      if (root.Sfx) root.Sfx.play(name);
    } catch {
      /* sem som */
    }
  };

  const C = (rank, suit) => ({ rank, suit });
  // carta desenhada (com rótulo opcional embaixo, ex.: o nome de quem jogou)
  const card = (c, o = {}) => ({ card: c, manilha: !!o.manilha, label: o.label || '', back: !!o.back });

  // Cada passo: tópico, cartas na mesa, pergunta, opções e o porquê (a regra só aparece depois de acertar).
  // Opção: { text } ou { card } (carta clicável); `ok` marca a certa.
  const STEPS = [
    {
      topic: 'O baralho',
      ask: 'Toque na carta que NÃO existe no jogo.',
      options: [{ card: C(7, 'copas') }, { card: C(9, 'espadas'), ok: true }, { card: C(12, 'paus') }],
      why: 'Isso! O jogo usa 40 cartas: os 8, 9 e 10 saem do baralho.',
    },
    {
      topic: 'Quem é mais forte',
      ask: 'Toque na carta mais forte.',
      options: [{ card: C(5, 'copas') }, { card: C(3, 'espadas'), ok: true }],
      why: 'Isso! Da mais fraca para a mais forte: 4 · 5 · 6 · 7 · 10 · 11 · 12 · 1 · 2 · 3.',
    },
    {
      topic: 'Quem é mais forte',
      ask: 'Toque na carta mais forte.',
      options: [{ card: C(12, 'paus') }, { card: C(1, 'ouros'), ok: true }],
      why: 'Isso! O 1 vem depois do 12 na fila, então ganha dele.',
    },
    {
      topic: 'A manilha',
      table: [card(C(7, 'copas'), { label: 'vira' })],
      ask: 'A vira é 7. Toque na manilha.',
      options: [{ card: C(6, 'paus') }, { card: C(7, 'espadas') }, { card: C(10, 'ouros'), ok: true }],
      why: 'Isso! Vira-se uma carta, e a carta logo acima dela é a manilha. Depois do 7 vem o 10.',
    },
    {
      topic: 'A manilha',
      table: [card(C(3, 'paus'), { label: 'vira' })],
      ask: 'A vira é 3. Toque na manilha.',
      options: [{ card: C(1, 'espadas') }, { card: C(2, 'copas') }, { card: C(4, 'ouros'), ok: true }],
      why: 'Isso! Depois do 3 a fila volta para o 4. Então os 4 são manilhas.',
    },
    {
      topic: 'A manilha',
      ask: 'Os 4 são manilhas. Toque na carta que ganha.',
      options: [{ card: C(3, 'espadas') }, { card: C(4, 'ouros'), manilha: true, ok: true }],
      why: 'Isso! A manilha ganha de qualquer carta comum, até do 3.',
    },
    {
      topic: 'Manilha contra manilha',
      ask: 'As duas são manilhas. Toque na que ganha.',
      options: [{ card: C(10, 'ouros'), manilha: true }, { card: C(10, 'paus'), manilha: true, ok: true }],
      why: 'Isso! Entre manilhas vale o naipe: ♦ Ouros < ♠ Espadas < ♥ Copas < ♣ Paus.',
    },
    {
      topic: 'A jogada',
      ask: 'Quem ganha a vaza? Toque na carta.',
      options: [{ card: C(5, 'copas'), label: 'Ana' }, { card: C(3, 'espadas'), label: 'Bob', ok: true }],
      why: 'Isso! A carta mais forte ganha a vaza: o 3 bate o 5.',
    },
    {
      topic: 'Cartas gêmeas',
      ask: 'Quem ganha a vaza? Toque na carta.',
      options: [{ card: C(3, 'copas'), label: 'Ana' }, { card: C(3, 'paus'), label: 'Bob' }, { card: C(7, 'ouros'), label: 'Cai', ok: true }],
      why: 'Isso! Cartas gêmeas se anulam, e a próxima mais forte ganha: o 7 do Cai.',
    },
    {
      topic: 'Sua vez!',
      table: [card(C(2, 'copas'), { label: 'mesa' })],
      ask: 'Os 6 são manilhas e na mesa tem um 2. Toque na carta da sua mão que ganha.',
      options: [{ card: C(4, 'paus') }, { card: C(3, 'ouros'), ok: true }, { card: C(1, 'espadas') }],
      why: 'Isso! O 3 é mais forte que o 2. A vaza é sua!',
    },
    {
      topic: 'As vidas',
      lives: { have: 5, bet: 1, won: 1 },
      ask: 'Você apostou 1 e ganhou 1. Com quantas vidas fica?',
      options: [{ hearts: 4 }, { hearts: 5, ok: true }],
      why: 'Isso! Acertou a aposta, não perde nada. Cada vaza de diferença custaria uma vida. Ganha quem ficar vivo por último.',
    },
  ];

  // traduções (o texto em português é a chave, como no resto do jogo: public/i18n.js)
  (root.OH_EN = root.OH_EN || []).push({
    Tutorial: 'Tutorial',
    'Você leu o "Como jogar" (o ? no canto superior direito)?': 'Did you read "How to play" (the ? at the top right)?',
    'Ainda não': 'Not yet',
    'Sim, já li': 'Yes, I read it',
    'Leia primeiro: as perguntas são sobre ele.': 'Read it first: the questions are about it.',
    'Aprenda a jogar': 'Learn to play',
    'Pergunta {n} de {total}': 'Question {n} of {total}',
    'Quase! Tente de novo.': 'Almost! Try again.',
    Próxima: 'Next',
    'Ver resultado': 'See result',
    'Você aprendeu a jogar!': 'You learned how to play!',
    'Acertou de primeira {n} de {total}.': 'Right on the first try: {n} of {total}.',
    'Agora é só entrar numa sala e jogar com os amigos.': 'Now just join a room and play with your friends.',
    'Fazer de novo': 'Try again',
    vira: 'turn-up',
    mesa: 'table',
    'O baralho': 'The deck',
    'Isso! O jogo usa 40 cartas: os 8, 9 e 10 saem do baralho.': 'Right! The game uses 40 cards: the 8s, 9s and 10s are removed.',
    'Quem é mais forte': 'Who is stronger',
    'Isso! Da mais fraca para a mais forte: 4 · 5 · 6 · 7 · 10 · 11 · 12 · 1 · 2 · 3.': 'Right! From weakest to strongest: 4 · 5 · 6 · 7 · 10 · 11 · 12 · 1 · 2 · 3.',
    'Isso! O 1 vem depois do 12 na fila, então ganha dele.': 'Right! The 1 comes after the 12 in the line, so it beats it.',
    'A manilha': 'The trump',
    'Isso! Vira-se uma carta, e a carta logo acima dela é a manilha. Depois do 7 vem o 10.': 'Right! One card is turned up, and the rank right above it is the trump. After the 7 comes the 10.',
    'Isso! Depois do 3 a fila volta para o 4. Então os 4 são manilhas.': 'Right! After the 3 the line goes back to the 4. So the 4s are trumps.',
    'Isso! A manilha ganha de qualquer carta comum, até do 3.': 'Right! A trump beats any regular card, even the 3.',
    'Manilha contra manilha': 'Trump against trump',
    'Isso! Entre manilhas vale o naipe: ♦ Ouros < ♠ Espadas < ♥ Copas < ♣ Paus.': 'Right! Between trumps the suit decides: ♦ Diamonds < ♠ Spades < ♥ Hearts < ♣ Clubs.',
    'A jogada': 'The play',
    'Isso! A carta mais forte ganha a vaza: o 3 bate o 5.': 'Right! The strongest card wins the trick: the 3 beats the 5.',
    'Cartas gêmeas': 'Twin cards',
    'Isso! Cartas gêmeas se anulam, e a próxima mais forte ganha: o 7 do Cai.': 'Right! Twin cards cancel out, and the next strongest wins: Cai’s 7.',
    'Sua vez!': 'Your turn!',
    'Os 6 são manilhas e na mesa tem um 2. Toque na carta da sua mão que ganha.': 'The 6s are trumps and there is a 2 on the table. Tap the card in your hand that wins.',
    'Isso! O 3 é mais forte que o 2. A vaza é sua!': 'Right! The 3 is stronger than the 2. The trick is yours!',
    'As vidas': 'Lives',
    'Voltar para as salas': 'Back to room selector',
    '{n} vidas': '{n} lives',
    'Aposta {n}': 'Bid {n}',
    'Ganhou {n}': 'Won {n}',
    'Toque na carta que NÃO existe no jogo.': 'Tap the card that is NOT in the game.',
    'Toque na carta mais forte.': 'Tap the strongest card.',
    'A vira é 7. Toque na manilha.': 'The turn-up card is a 7. Tap the trump.',
    'A vira é 3. Toque na manilha.': 'The turn-up card is a 3. Tap the trump.',
    'Os 4 são manilhas. Toque na carta que ganha.': 'The 4s are trumps. Tap the card that wins.',
    'As duas são manilhas. Toque na que ganha.': 'Both are trumps. Tap the one that wins.',
    'Quem ganha a vaza? Toque na carta.': 'Who wins the trick? Tap the card.',
    'Você apostou 1 e ganhou 1. Com quantas vidas fica?': 'You bid 1 and won 1. How many lives do you have left?',
    'Isso! Acertou a aposta, não perde nada. Cada vaza de diferença custaria uma vida. Ganha quem ficar vivo por último.': 'Right! You hit your bid, so you lose nothing. Each trick off would cost one life. The last one alive wins.',
    'Ana': 'Ana',
    'Bob': 'Bob',
    'Cai': 'Cai',
  });

  let host = null;
  let exit = null;
  // gate: ainda na pergunta de entrada ("leu o Como jogar?"); reading: lendo o "Como jogar" dentro do
  // tutorial; i: passo atual; picked: opções já tentadas; solved: acertou; firstTry: acertos de primeira
  const st = { gate: true, reading: false, i: 0, picked: [], solved: false, firstTry: 0 };

  function cardHtml(c) {
    const art = c.back || !c.card ? root.Cards.back({}) : root.Cards.face(c.card, { manilha: c.manilha });
    return `<div class="lrn-card">${art}${c.label ? `<span>${esc(t(c.label))}</span>` : ''}</div>`;
  }

  // Antes das perguntas: só segue quem já leu o "Como jogar" (o "?" do canto superior direito).
  // "Ainda não" mostra o mesmo texto do "Como jogar" aqui mesmo, com um botão para a primeira pergunta.
  function renderGate() {
    host.innerHTML =
      '<div class="lrn-gate">' +
      `<p class="lrn-ask">${esc(t('Você leu o "Como jogar" (o ? no canto superior direito)?'))}</p>` +
      '<div class="lrn-opts">' +
      `<button type="button" class="lrn-opt" data-act="read">${esc(t('Ainda não'))}</button>` +
      `<button type="button" class="lrn-opt" data-act="go">${esc(t('Sim, já li'))}</button>` +
      '</div>' +
      `<p class="lrn-feedback muted">${esc(t('Leia primeiro: as perguntas são sobre ele.'))}</p>` +
      '</div>';
  }

  // o texto é copiado do modal (#tutorial-dialog): PT e EN vão juntos e o CSS mostra o do idioma atual
  function renderRead() {
    const d = document.getElementById('tutorial-dialog');
    const bodies = d ? [...d.querySelectorAll('.tut-body')].map((b) => b.outerHTML.replace(/\sid="[^"]*"/g, '')).join('') : '';
    host.innerHTML =
      `<div class="lrn-read">${bodies}</div>` +
      '<div class="lrn-actions">' +
      `<button type="button" class="btn btn-primary" data-act="go">${esc(t('Próxima'))}</button></div>`;
    host.scrollTop = 0;
  }

  function render() {
    if (!host) return;
    if (st.reading) return renderRead();
    if (st.gate) return renderGate();
    if (st.i >= STEPS.length) return renderEnd();
    const s = STEPS[st.i];
    const opts = s.options
      .map((o, k) => {
        const state = st.picked.includes(k) ? (o.ok ? ' right' : ' wrong') : '';
        const off = st.solved || (st.picked.includes(k) && !o.ok) ? ' disabled' : '';
        const body = o.card
          ? `<span class="lrn-hand-card">${root.Cards.face(o.card, { manilha: !!o.manilha })}</span>${o.label ? `<span class="lrn-name">${esc(t(o.label))}</span>` : ''}`
          : o.hearts
            ? `<span class="lrn-hearts" aria-label="${esc(t('{n} vidas', { n: o.hearts }))}">${'❤'.repeat(o.hearts)}</span>`
            : esc(t(o.text));
        return `<button type="button" class="lrn-opt${o.card ? ' is-card' : ''}${o.hearts ? ' is-hearts' : ''}${state}" data-k="${k}"${off}>${body}</button>`;
      })
      .join('');
    const wrongNow = !st.solved && st.picked.length > 0;
    host.innerHTML =
      `<div class="lrn-top"><span class="lrn-topic">${esc(t(s.topic))}</span>` +
      `<span class="lrn-count">${esc(t('Pergunta {n} de {total}', { n: st.i + 1, total: STEPS.length }))}</span></div>` +
      `<div class="lrn-bar"><i style="width:${(st.i / STEPS.length) * 100}%"></i></div>` +
      (s.table ? `<div class="lrn-table">${s.table.map(cardHtml).join('')}</div>` : '') +
      (s.lives
        ? '<div class="lrn-lives">' +
          `<span class="lrn-hearts" aria-label="${esc(t('{n} vidas', { n: s.lives.have }))}">${'❤'.repeat(s.lives.have)}</span>` +
          `<span class="lrn-chip">${esc(t('Aposta {n}', { n: s.lives.bet }))}</span><span class="lrn-chip">${esc(t('Ganhou {n}', { n: s.lives.won }))}</span>` +
          '</div>'
        : '') +
      `<p class="lrn-ask">${esc(t(s.ask))}</p>` +
      `<div class="lrn-opts${s.options.some((o) => o.card) ? ' hand' : ''}">${opts}</div>` +
      `<p class="lrn-feedback${st.solved ? ' ok' : wrongNow ? ' bad' : ''}" aria-live="polite">` +
      (st.solved ? esc(t(s.why)) : wrongNow ? esc(t('Quase! Tente de novo.')) : '') +
      '</p>' +
      '<div class="lrn-actions">' +
      (st.solved ? `<button type="button" class="btn btn-primary" data-act="next">${esc(t(st.i + 1 < STEPS.length ? 'Próxima' : 'Ver resultado'))}</button>` : '') +
      '</div>';
    const next = host.querySelector('[data-act="next"]');
    if (next) next.focus();
  }

  function renderEnd() {
    host.innerHTML =
      '<div class="lrn-end">' +
      '<div class="lrn-trophy" aria-hidden="true">🏆</div>' +
      `<h2>${esc(t('Você aprendeu a jogar!'))}</h2>` +
      `<p class="muted">${esc(t('Acertou de primeira {n} de {total}.', { n: st.firstTry, total: STEPS.length }))}</p>` +
      `<p>${esc(t('Agora é só entrar numa sala e jogar com os amigos.'))}</p>` +
      `<div class="lrn-actions"><button type="button" class="btn btn-primary" data-act="again">${esc(t('Fazer de novo'))}</button></div>` +
      '</div>';
  }

  function onClick(e) {
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'back') return exit && exit();
      if (act.dataset.act === 'again') {
        // fazer de novo: já respondeu que leu o "Como jogar", vai direto às perguntas
        start(host, exit);
        st.gate = false;
        return render();
      }
      if (act.dataset.act === 'read') {
        st.reading = true;
        return render();
      }
      if (act.dataset.act === 'go') {
        st.gate = false;
        st.reading = false;
        return render();
      }
      if (act.dataset.act === 'next') {
        st.i += 1;
        st.picked = [];
        st.solved = false;
        return render();
      }
    }
    const b = e.target.closest('.lrn-opt');
    if (!b || b.disabled || st.solved) return;
    const k = Number(b.dataset.k);
    const ok = !!STEPS[st.i].options[k].ok;
    if (ok && !st.picked.length) st.firstTry += 1;
    st.picked.push(k);
    st.solved = ok;
    sfx(ok ? 'trickWin' : 'error');
    render();
  }

  function start(container, onExit) {
    if (host !== container) {
      if (host) host.removeEventListener('click', onClick);
      host = container;
      host.addEventListener('click', onClick);
    }
    exit = onExit;
    Object.assign(st, { gate: true, reading: false, i: 0, picked: [], solved: false, firstTry: 0 });
    render();
  }

  root.Learn = { start, refresh: render, steps: STEPS.length };
})(window);
