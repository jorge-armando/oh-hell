/* Oh Hell — animação de uso de poder.
   Quando alguém usa um poder, uma carta do poder entra girando no centro da mesa, na cor do
   baralho de quem usou, com o ícone grande, o nome e quem usou. Cada poder tem o seu movimento
   (o ícone bate, varre, gira, amassa...) e as suas partículas. Só elementos de página com
   transform/opacity (leve); some sozinha em ~1,7 s. Em aparelho fraco (lowfx), menos partículas.

   API (window.PowerFx):
     PowerFx.play({ skin, powerId, icon, name, scope, who }) */
(function (root) {
  'use strict';
  const t = (s, v) => (root.I18N ? root.I18N.t(s, v) : s);

  // cor de cada baralho (a mesma do lobby)
  const COLORS = {
    classic: '#f3b63b', neon: '#ff3d81',
    deco: '#d4af37', ukiyo: '#c8402e', tarot: '#e8c76a', steam: '#c08a3e',
    norse: '#7fd1c7', egito: '#e3b94a', astro: '#8fa8ff', noir: '#e8e8e8',
    poquer: '#f0c040', terminal: '#19ff6a',
  };

  // movimento do ícone (classe CSS pfx-m-*) e partículas de cada poder; burst: radial | up | side | rain
  const FX = {
    maoDeFerro: { m: 'slam', p: '🛡️✨', burst: 'radial' },
    mesaLimpa: { m: 'sweep', p: '💨✨🧹', burst: 'side' },
    recarga: { m: 'charge', p: '⚡🔋✨', burst: 'up' },
    glitch: { m: 'glitch', p: '👾▦▧▨', burst: 'radial' },
    closeWorld: { m: 'open', p: '👁️✨', burst: 'radial' },
    layer13: { m: 'waves', p: '📡〰️', burst: 'radial' },
    jimbo: { m: 'flip', p: '🃏✨🎭', burst: 'radial' },
    pokerFace: { m: 'fan', p: '🂡♠️♥️♦️♣️', burst: 'radial' },
    altaAposta: { m: 'stamp', p: '💎✨🥂', burst: 'radial' },
    baileMascaras: { m: 'flip', p: '🎭🎭✨', burst: 'side' },
    grandeOnda: { m: 'sweep', p: '🌊💧〰️', burst: 'side' },
    luaCheia: { m: 'expand', p: '🌕✨❤️', burst: 'rain' },
    rodaFortuna: { m: 'spin', p: '🎡✨🃏', burst: 'radial' },
    oLouco: { m: 'tilt', p: '🃏🔄✨', burst: 'radial' },
    relogio: { m: 'shake', p: '⏱️⚙️⌛', burst: 'side' },
    engrenagem: { m: 'spin', p: '⚙️🔩💨', burst: 'up' },
    berserker: { m: 'punch', p: '🪓💥🛡️', burst: 'radial' },
    ragnarok: { m: 'slam', p: '🔥⚡💀', burst: 'up' },
    olhoHorus: { m: 'open', p: '🧿✨𓂀', burst: 'radial' },
    eclipse: { m: 'expand', p: '🌑🌘🌒', burst: 'radial' },
    estrelaGuia: { m: 'zap', p: '⭐✨🌟', burst: 'up' },
    alinhamento: { m: 'waves', p: '🪐🌍✨', burst: 'radial' },
    disfarce: { m: 'flip', p: '🎩🕶️💨', burst: 'side' },
    blecaute: { m: 'glitch', p: '🌃🕯️🌑', burst: 'rain' },
  };

  let current = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function play(o) {
    const screen = document.getElementById('screen-game');
    const table = document.getElementById('table');
    if (!screen || !o) return;
    if (current) current.remove();
    const fx = FX[o.powerId] || { m: 'slam', p: '✨', burst: 'radial' };
    const color = COLORS[o.skin] || COLORS.classic;
    const low = document.documentElement.classList.contains('lowfx');

    const r = table ? table.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const wrap = document.createElement('div');
    wrap.className = `pfx pfx-m-${fx.m} ${o.scope === 'global' ? 'pfx-global' : 'pfx-personal'}`;
    wrap.style.setProperty('--pc', color);
    wrap.style.left = `${r.left + r.width / 2}px`;
    wrap.style.top = `${r.top + r.height * 0.45}px`;

    // partículas do poder
    const chars = Array.from(fx.p).filter((ch) => ch.trim() && ch !== '️');
    const n = low ? 6 : 12;
    let parts = '';
    for (let i = 0; i < n; i++) {
      let dx, dy;
      const k = 120 + Math.random() * 120;
      if (fx.burst === 'up') { dx = (Math.random() - 0.5) * 220; dy = -k - 40; }
      else if (fx.burst === 'side') { dx = (i % 2 ? 1 : -1) * (k + 60); dy = (Math.random() - 0.5) * 120; }
      else if (fx.burst === 'rain') { dx = (Math.random() - 0.5) * 360; dy = k * 0.6; }
      else { const a = (i / n) * Math.PI * 2 + Math.random() * 0.4; dx = Math.cos(a) * k; dy = Math.sin(a) * k * 0.8; }
      parts += `<span class="pfx-p" style="--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--r:${((Math.random() - 0.5) * 120).toFixed(0)}deg;animation-delay:${(0.28 + i * 0.03).toFixed(2)}s">${esc(chars[i % chars.length])}</span>`;
    }

    wrap.innerHTML =
      '<div class="pfx-ring"></div><div class="pfx-ring pfx-ring2"></div>' +
      parts +
      '<div class="pfx-card">' +
      `<div class="pfx-icon"><span>${esc(o.icon || '✨')}</span></div>` +
      `<div class="pfx-name">${esc(t(o.name || ''))}</div>` +
      `<div class="pfx-who">${esc(o.who || '')} · ${o.scope === 'global' ? t('global') : t('pessoal')}</div>` +
      '</div>';
    screen.appendChild(wrap);
    current = wrap;
    setTimeout(() => {
      if (current === wrap) current = null;
      wrap.remove();
    }, 1800);
  }

  root.PowerFx = { play, list: Object.keys(FX) };
})(window);
