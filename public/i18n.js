/* Idiomas do Oh Hell: português (padrão) e inglês.
   Compartilhado entre o navegador (window.I18N) e o servidor (require).

   O texto em português continua escrito direto no código e é a própria chave da tradução:
     t('Rodada {n}', { n: 3 })  →  "Rodada 3" em PT, "Round 3" em EN
   As traduções ficam em public/lang/en-*.js ({ 'texto em PT': 'texto em EN' }). Uma tradução pode
   ser uma função (vars) => string, para plurais e frases que mudam de ordem.
   Texto sem tradução cai no português.

   No HTML: data-i18n traduz o conteúdo do elemento (innerHTML original vira a chave) e
   data-i18n-attr="placeholder,title,aria-label" traduz esses atributos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else root.I18N = factory(root);
})(typeof self !== 'undefined' ? self : this, function (win) {
  'use strict';

  const LANGS = ['pt', 'en'];
  const KEY = 'oh_lang';
  const EN = {};

  function add(dict) {
    if (dict) Object.assign(EN, dict);
  }

  // Texto montado no servidor: guarda a frase em PT e as variáveis, e só vira string no idioma
  // de quem recebe (server/index.js chama localize antes de mandar).
  class Text {
    constructor(pt, vars) {
      this.pt = pt;
      this.vars = vars;
    }
    toString() {
      return translate('pt', this.pt, this.vars);
    }
    toJSON() {
      return this.toString();
    }
  }
  const tx = (pt, vars) => new Text(pt, vars);

  function translate(lang, pt, vars) {
    if (pt instanceof Text) return translate(lang, pt.pt, pt.vars);
    if (typeof pt !== 'string') return pt;
    const v = {};
    if (vars) for (const k of Object.keys(vars)) v[k] = vars[k] instanceof Text ? translate(lang, vars[k]) : vars[k];
    let s = pt;
    if (lang === 'en' && EN[pt] != null) s = typeof EN[pt] === 'function' ? EN[pt](v) : EN[pt];
    return s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
  }

  // troca todo Text de um objeto pelo texto no idioma pedido. String pura fica como está (pode ser
  // nome de jogador, de sala ou mensagem de chat): texto do servidor para traduzir usa tx().
  function localize(lang, value) {
    if (value instanceof Text) return translate(lang, value);
    if (Array.isArray(value)) return value.map((x) => localize(lang, x));
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      const out = {};
      for (const k of Object.keys(value)) out[k] = localize(lang, value[k]);
      return out;
    }
    return value;
  }

  const api = { LANGS, add, tx, Text, translate, localize, normalize: (l) => (LANGS.includes(l) ? l : 'pt') };

  // ---------- servidor ----------
  if (!win) {
    // o servidor conhece todas as traduções (as mensagens dele usam as mesmas chaves)
    for (const f of ['en-server', 'en-ui', 'en-app']) {
      try {
        add(require(`./lang/${f}.js`));
      } catch {
        /* arquivo ainda não existe */
      }
    }
    return api;
  }

  // ---------- navegador ----------
  for (const d of win.OH_EN || []) add(d);
  win.OH_EN = { push: add }; // dicionários carregados depois deste arquivo entram direto

  let lang = 'pt';
  try {
    lang = api.normalize(win.localStorage.getItem(KEY));
  } catch {
    /* sem storage: português */
  }
  const listeners = [];

  const t = (pt, vars) => translate(lang, pt, vars);

  function apply(rootEl) {
    const scope = rootEl || win.document;
    scope.querySelectorAll('[data-i18n]').forEach((el) => {
      if (!el.dataset.i18n) el.dataset.i18n = el.innerHTML.trim();
      el.innerHTML = t(el.dataset.i18n);
    });
    scope.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      for (const attr of el.dataset.i18nAttr.split(',').map((a) => a.trim())) {
        const store = `i18n${attr.replace(/(^|-)(\w)/g, (m, d, c) => c.toUpperCase())}`;
        // o title pode já ter virado data-tip (public/tooltip.js tira o title para mostrar a dica dele)
        if (el.dataset[store] == null) el.dataset[store] = el.getAttribute(attr) || (attr === 'title' && el.dataset.tip) || '';
        el.setAttribute(attr, t(el.dataset[store]));
      }
    });
    win.document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  }

  function setLang(next) {
    next = api.normalize(next);
    if (next === lang) return;
    lang = next;
    try {
      win.localStorage.setItem(KEY, lang);
    } catch {
      /* sem storage */
    }
    apply();
    for (const fn of listeners) {
      try {
        fn(lang);
      } catch (e) {
        console.error(e);
      }
    }
  }

  Object.assign(api, { t, apply, setLang, onChange: (fn) => listeners.push(fn) });
  // getter de verdade (Object.assign copiaria só o valor do momento)
  Object.defineProperty(api, 'lang', { get: () => lang, enumerable: true });
  return api;
});
