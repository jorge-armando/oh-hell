/* Dica (popover) no lugar do title padrão do navegador, em qualquer elemento com title, inclusive
   os criados depois (delegação no documento).

   Ao passar o mouse ou focar pelo teclado, o title vira data-tip (assim o navegador não mostra o
   dele) e a dica aparece centralizada embaixo do elemento, ou em cima se não couber. Ela nunca sai
   da tela: é empurrada para dentro da margem e a setinha continua apontando para o meio do elemento.
   O title também vira o aria-label (nome acessível) de quem não tem um próprio. A conversão
   acontece assim que o title aparece (MutationObserver), então vale também para leitor de tela. */
(function () {
  'use strict';

  const MARGIN = 8; // distância mínima da borda da tela
  const GAP = 8; // distância entre o elemento e a dica
  const DELAY = 50; // espera antes de aparecer

  let tip = null;
  let arrow = null;
  let current = null;
  let timer = null;

  function box() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('role', 'tooltip');
    tip.id = 'tip';
    arrow = document.createElement('span');
    arrow.className = 'tip-arrow';
    document.body.appendChild(tip);
    return tip;
  }

  // pega o texto do title (o app pode ter trocado o title depois da última vez) e tira o title
  function textOf(el) {
    const title = el.getAttribute('title');
    if (title != null) {
      if (title) {
        el.dataset.tip = title;
        // tipLabel: o aria-label veio daqui, então acompanha o title (troca de idioma, por ex.)
        if (!el.hasAttribute('aria-label') || el.dataset.tipLabel) {
          el.setAttribute('aria-label', title);
          el.dataset.tipLabel = '1';
        }
      }
      el.removeAttribute('title');
    }
    return el.dataset.tip || '';
  }

  function place(el) {
    const t = box();
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    t.style.maxWidth = `${Math.min(280, vw - MARGIN * 2)}px`;
    t.style.left = '0px';
    t.style.top = '0px';
    const w = t.offsetWidth;
    const h = t.offsetHeight;
    const cx = r.left + r.width / 2;
    // embaixo por padrão; em cima quando não cabe embaixo e cabe em cima
    const below = r.bottom + GAP + h <= vh - MARGIN || r.top - GAP - h < MARGIN;
    const top = below ? Math.min(r.bottom + GAP, vh - MARGIN - h) : r.top - GAP - h;
    const left = Math.max(MARGIN, Math.min(cx - w / 2, vw - MARGIN - w));
    t.style.left = `${Math.round(left)}px`;
    t.style.top = `${Math.round(Math.max(MARGIN, top))}px`;
    t.classList.toggle('above', !below);
    // a seta fica no centro do elemento, mas sem sair dos cantos arredondados da dica
    arrow.style.left = `${Math.round(Math.max(10, Math.min(cx - left, w - 10)))}px`;
  }

  function show(el) {
    const text = textOf(el);
    if (!text) return;
    const t = box();
    t.textContent = text;
    t.appendChild(arrow);
    current = el;
    el.setAttribute('aria-describedby', 'tip');
    t.classList.add('on');
    place(el);
  }

  function hide() {
    clearTimeout(timer);
    timer = null;
    if (current) current.removeAttribute('aria-describedby');
    current = null;
    if (tip) tip.classList.remove('on');
  }

  const target = (node) => (node && node.closest ? node.closest('[title], [data-tip]') : null);

  document.addEventListener('mouseover', (e) => {
    const el = target(e.target);
    if (el === current) return;
    hide();
    if (!el) return;
    textOf(el); // tira o title já, senão o do navegador aparece antes do nosso
    timer = setTimeout(() => {
      if (el.isConnected) show(el);
    }, DELAY);
  });
  document.addEventListener('mouseout', (e) => {
    const el = target(e.target);
    if (el && el.contains(e.relatedTarget)) return;
    if (el === current || (el && timer)) hide();
  });
  // teclado: aparece no foco (só quando o foco veio do teclado, não do clique)
  document.addEventListener('focusin', (e) => {
    const el = target(e.target);
    if (el && el === e.target && el.matches(':focus-visible')) {
      hide();
      show(el);
    }
  });
  document.addEventListener('focusout', hide);
  // clicou, rolou, apertou Esc ou a janela mudou: some (a posição ficaria errada)
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
  // converte todo title que aparecer (HTML inicial, telas desenhadas depois, title trocado pelo app)
  const convertAll = (root) => {
    if (root.nodeType !== 1) return;
    if (root.hasAttribute('title')) textOf(root);
    root.querySelectorAll('[title]').forEach(textOf);
  };
  // <title> de SVG não é atributo, e o title do <html>/<head> não interessa: só o body
  convertAll(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') {
        if (!m.target.hasAttribute('title')) continue;
        textOf(m.target);
        if (m.target === current) show(current); // a dica aberta acompanha o texto novo
      } else m.addedNodes.forEach(convertAll);
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
})();
