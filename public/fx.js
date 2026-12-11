/* Oh Hell — qualidade de efeitos compartilhada (animações de manilha matou manilha e fogo).
   Começa por um palpite sobre o aparelho (celular, poucos núcleos ou pouca memória começam no
   meio), aprende com o tempo real dos quadros de cada animação e guarda o valor na sessão.
   Quando a qualidade fica baixa, liga a classe `lowfx` no <html> para o CSS desligar os efeitos
   mais caros (filtros e sombras animados).

   API (window.FX):
     FX.q                — qualidade atual, de 0,3 (aparelho fraco) a 1
     FX.learn(avgSec)    — informa o tempo médio de quadro (s) medido por uma animação
     FX.scale(base)      — fator de resolução para um canvas, já limitado pela densidade da tela */
(function (root) {
  'use strict';

  const KEY = 'oh_fxq';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  function guess() {
    try {
      const saved = parseFloat(root.sessionStorage.getItem(KEY));
      if (saved >= 0.3 && saved <= 1) return saved;
    } catch (e) { /* sem storage */ }
    let q = 1;
    const coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
    if (coarse) q = 0.6;
    const cores = root.navigator && root.navigator.hardwareConcurrency;
    const mem = root.navigator && root.navigator.deviceMemory;
    if ((cores && cores <= 4) || (mem && mem <= 4)) q = Math.min(q, 0.6);
    return q;
  }

  let q = guess();

  function apply() {
    try { root.sessionStorage.setItem(KEY, q.toFixed(2)); } catch (e) { /* sem storage */ }
    if (root.document && root.document.documentElement) root.document.documentElement.classList.toggle('lowfx', q < 0.65);
  }

  function learn(avg) {
    if (!(avg > 0)) return;
    // ~60 FPS sobe devagar; abaixo de 40 FPS cai; abaixo de 25 FPS cai bastante
    if (avg > 0.04) q = clamp(q * 0.6, 0.3, 1);
    else if (avg > 0.025) q = clamp(q - 0.15, 0.3, 1);
    else if (avg < 0.019) q = clamp(q + 0.1, 0.3, 1);
    apply();
  }

  // resolução de um canvas: base (fração do pixel CSS) vezes a densidade da tela, limitada
  function scale(base) {
    const dpr = clamp(root.devicePixelRatio || 1, 1, 2);
    return base * Math.min(dpr, q >= 0.9 ? 1.5 : q >= 0.6 ? 1 : 0.75);
  }

  apply();
  root.FX = {
    get q() { return q; },
    learn,
    scale,
  };
})(window);
