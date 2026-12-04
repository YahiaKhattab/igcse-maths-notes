/* Maths Notes: shared behaviour for the portal, the IAL notes pages and the archive.
   - window.MathsNotes: the unit list, anchors for sections and examples, and the
     revision record kept in this browser (localStorage, wrapped in try/catch).
   - Theme toggle, search dialog, Units-menu enhancements, and the portal's
     "Continue" card and unit-card progress.
   Every feature runs on its own through safe(), and the pages work without it. */
(function(){
  'use strict';

  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[site] ' + name + ' failed', e); } };
  // The site root, from this script's own address (assets/site.js), so links built here also work
  // from the 404 page, which Vercel serves at whatever path was requested.
  const ROOT = (() => {
    try { return new URL('..', document.currentScript.src).href; } catch (e) { return new URL('.', location.href).href; }
  })();
  const fromRoot = href => new URL(href, ROOT).href;

  /* ---------- Units: the single list used by search and the portal ---------- */
  // Add a unit here when its notes page goes live (and to every Units menu).
  const UNITS = [
    { id: 'P1', code: 'WMA11', name: 'Pure Mathematics 1', href: 'pure-mathematics-1.html', topics: 12 },
    { id: 'P2', code: 'WMA12', name: 'Pure Mathematics 2', href: 'pure-mathematics-2.html', topics: 12 },
    { id: 'S1', code: 'WST01', name: 'Statistics 1', href: 'statistics-1.html', topics: 8 },
    { id: 'M1', code: 'WME01', name: 'Mechanics 1', href: 'mechanics-1.html', topics: 7 }
  ];

  /* ---------- Storage ---------- */
  const KEY = 'mn-progress-v1';
  let memory = null; // used when localStorage is blocked, so the page still behaves within one visit
  function read(){
    if (memory) return memory;
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '{}');
      return (v && typeof v === 'object') ? v : {};
    } catch (e) { return {}; }
  }
  function write(state){
    try { localStorage.setItem(KEY, JSON.stringify(state)); memory = null; }
    catch (e) { memory = state; }
    window.dispatchEvent(new CustomEvent('mn:progress'));
  }
  window.addEventListener('storage', e => { if (e.key === KEY) window.dispatchEvent(new CustomEvent('mn:progress')); });

  const progress = {
    isRevised(unit, topic){ const r = read().revised || {}; return !!(r[unit] && r[unit][topic]); },
    setRevised(unit, topic, on){
      const s = read(); s.revised = s.revised || {}; s.revised[unit] = s.revised[unit] || {};
      if (on) s.revised[unit][topic] = Date.now(); else delete s.revised[unit][topic];
      write(s);
    },
    revisedCount(unit){ const r = (read().revised || {})[unit]; return r ? Object.keys(r).length : 0; },
    getLast(){ const l = read().last; return (l && typeof l.href === 'string' && typeof l.title === 'string') ? l : null; },
    setLast(last){ const s = read(); s.last = Object.assign({}, last, { t: Date.now() }); write(s); },
    getPaper(key){ const p = (read().papers || {})[key]; return p && typeof p === 'object' ? p : null; },
    setPaper(key, value){
      const s = read(); s.papers = s.papers || {};
      if (value) s.papers[key] = Object.assign({}, value, { t: Date.now() }); else delete s.papers[key];
      write(s);
    }
  };

  /* ---------- Anchors for sections and worked examples ---------- */
  // Notes pages give ids to topics (h2) but not to every sub-heading (h3) or worked example.
  // This gives each one a stable id derived from the page's own markup, so search results and
  // shared links can point at it. notes.js runs it on the live page before KaTeX renders, and
  // search runs it on the fetched HTML, so both produce the same ids.
  function slug(text){
    return String(text).toLowerCase()
      .replace(/\\[a-z]+/g, ' ')
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'section';
  }
  function assignAnchors(doc){
    const root = doc.getElementById('contentroot');
    if (!root) return;
    const used = new Set(Array.from(doc.querySelectorAll('[id]'), el => el.id));
    const unique = base => { let id = base, n = 2; while (used.has(id)) id = base + '-' + n++; used.add(id); return id; };
    let topic = 'top', example = 0;
    root.querySelectorAll('h2.topic-title, h3, .example').forEach(el => {
      if (el.matches('h2.topic-title')) { if (el.id) topic = el.id; return; }
      if (el.matches('.example')) { example++; if (!el.id) el.id = unique('ex-' + example); return; }
      if (el.id || el.closest('.example, .fs-card, .formula-sheet')) return;
      el.id = unique(topic + '--' + slug(el.textContent));
    });
  }

  /* ---------- Text helpers ---------- */
  const SYMBOLS = { theta:'θ', pi:'π', mu:'μ', sigma:'σ', alpha:'α', beta:'β', lambda:'λ', phi:'φ', Phi:'Φ', times:'×', le:'≤', ge:'≥', leq:'≤', geq:'≥', ne:'≠', neq:'≠', approx:'≈', infty:'∞', sqrt:'√', pm:'±', to:'→', rightarrow:'→', Rightarrow:'⇒', circ:'°', cdot:'·', ldots:'…', dots:'…', Sigma:'Σ', Delta:'Δ', delta:'δ', omega:'ω', rho:'ρ' };
  // Plain-text version of a heading that may contain $…$ LaTeX.
  function plain(text){
    return String(text).replace(/\s+/g, ' ').replace(/\$+([^$]*)\$+/g, (m, tex) => tex
      .replace(/\\(?:d?frac|tfrac)\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
      .replace(/\\(mathbf|mathrm|text|textbf|operatorname|mathit)\{([^{}]*)\}/g, '$2')
      .replace(/\\([A-Za-z]+)/g, (mm, w) => SYMBOLS[w] !== undefined ? SYMBOLS[w] : w)
      .replace(/\^\{?2\}?/g, '²').replace(/\^\{?3\}?/g, '³')
      .replace(/[{}_^\\]/g, '').replace(/\s+/g, ' ')).trim();
  }
  const fold = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const words = s => fold(s).split(/[^a-z0-9²³θπμσαβλφδω]+/).filter(Boolean);

  function el(tag, cls, text){
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function svgIcon(paths){
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    paths.forEach(d => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.append(p); });
    return s;
  }
  const ICON_SEARCH = ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'];
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Scroll to an element on this page and move focus there (used by search and by notes.js).
  function goTo(target){
    if (!target) return;
    const closedPanel = target.closest && target.closest('.sidebar.open');
    if (closedPanel) closedPanel.classList.remove('open');
    target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
    target.focus({ preventScroll: true });
  }

  /* ---------- Theme toggle ---------- */
  function initTheme(){
    const buttons = document.querySelectorAll('[data-theme-toggle]');
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const current = () => document.documentElement.getAttribute('data-theme') === 'dark';
    const sync = () => buttons.forEach(b => b.setAttribute('aria-pressed', String(current())));
    const apply = dark => {
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#161c26' : '#fffefb');
      sync();
    };
    buttons.forEach(b => {
      b.hidden = false;
      b.addEventListener('click', () => {
        const dark = !current();
        apply(dark);
        try { localStorage.setItem('mn-theme', dark ? 'dark' : 'light'); } catch (e) { /* this visit only */ }
      });
    });
    if (media && media.addEventListener) media.addEventListener('change', e => {
      let choice = null; try { choice = localStorage.getItem('mn-theme'); } catch (err) { /* ignore */ }
      if (!choice) apply(e.matches);
    });
    sync();
  }

  /* ---------- Units menu: Escape, click outside, close after following a link ---------- */
  function initUnitMenus(){
    document.querySelectorAll('details.unit-menu').forEach(menu => {
      const summary = menu.querySelector('summary');
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && menu.open) { menu.open = false; if (summary) summary.focus(); }
      });
      document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
      menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { menu.open = false; }));
    });
  }

  /* ---------- Search ---------- */
  let index = null, indexPromise = null, failedUnits = [];

  async function loadUnit(unit){
    const res = await fetch(fromRoot(unit.href), { credentials: 'same-origin' });
    if (!res.ok) throw new Error(unit.href + ' answered ' + res.status);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    assignAnchors(doc);
    const out = [];
    let topic = null, order = 0;
    const root = doc.getElementById('contentroot');
    if (!root) return out;
    root.querySelectorAll('h2.topic-title[id], h3[id], .example[id]').forEach(node => {
      if (node.closest('.formula-sheet')) return;
      if (node.matches('h2')) {
        const title = plain(node.textContent).replace(/^\d+\.\s*/, '');
        const meta = node.nextElementSibling && node.nextElementSibling.matches('.topic-meta') ? plain(node.nextElementSibling.textContent) : '';
        topic = title;
        out.push({ type: 'topic', unit, id: node.id, title, crumb: unit.id + ' · ' + unit.name, keys: meta, order: order++ });
      } else if (node.matches('h3')) {
        if (node.closest('.example')) return;
        out.push({ type: 'section', unit, id: node.id, title: plain(node.textContent), crumb: unit.id + ' · ' + (topic || unit.name), keys: '', order: order++ });
      } else {
        const tag = node.querySelector('.example-header .tag');
        const head = node.querySelector('.example-header');
        const q = node.querySelector('.example-question');
        const label = head ? plain(Array.from(head.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')) : 'Worked Example';
        out.push({
          type: 'example', unit, id: node.id,
          title: tag ? plain(tag.textContent) : label,
          crumb: unit.id + ' · ' + (topic || unit.name) + ' · ' + (label || 'Worked Example'),
          keys: q ? plain(q.textContent).slice(0, 240) : '', order: order++
        });
      }
    });
    const sheet = doc.querySelector('.formula-sheet[id]');
    if (sheet) out.push({ type: 'topic', unit, id: sheet.id, title: 'Formula sheet', crumb: unit.id + ' · ' + unit.name, keys: 'formulae formulas booklet learn summary cheat sheet', order: order++ });
    out.forEach(e => { e.titleWords = words(e.title); e.keyWords = words(e.keys + ' ' + e.crumb + ' ' + e.unit.code); e.titleFold = fold(e.title); });
    return out;
  }

  // The IGCSE pages (1H, 2H) are never edited, so their entries come from a file generated by
  // scripts/build-igcse-index.cjs: section ids that already exist, plus a text fragment for each card.
  function loadIgcse(){
    return new Promise(resolve => {
      const done = () => {
        const data = window.IGCSE_INDEX;
        if (!data || !Array.isArray(data.entries)) { failedUnits.push('IGCSE'); resolve([]); return; }
        const pages = {};
        (data.pages || []).forEach(p => { pages[p.id] = p; });
        let order = 0;
        const out = data.entries.filter(e => pages[e.unit]).map(e => {
          const unit = pages[e.unit];
          // a text fragment scrolls to the card; browsers without them fall back to the section id
          const frag = e.text ? ':~:text=' + encodeURIComponent(e.text).replace(/-/g, '%2D') : '';
          return { type: e.type, unit, id: e.section, href: fromRoot(encodeURI(unit.href)) + '#' + e.section + frag, title: e.title, crumb: e.crumb, keys: e.keys || '', order: order++ };
        });
        out.forEach(e => { e.titleWords = words(e.title); e.keyWords = words(e.keys + ' ' + e.crumb + ' igcse ' + e.unit.code); e.titleFold = fold(e.title); });
        resolve(out);
      };
      if (window.IGCSE_INDEX) { done(); return; }
      const tag = document.createElement('script');
      tag.src = fromRoot('assets/igcse-index.js');
      tag.onload = done;
      tag.onerror = done;
      document.head.append(tag);
    });
  }

  function buildIndex(){
    if (indexPromise) return indexPromise;
    failedUnits = [];
    const ial = UNITS.map(u => loadUnit(u).catch(err => { console.warn('[site] search could not read', u.href, err); failedUnits.push(u.id); return []; }));
    indexPromise = Promise.all(ial.concat(loadIgcse()))
      .then(lists => {
        index = [].concat(...lists);
        if (!index.length) { indexPromise = null; throw new Error('no notes could be read'); }
        return index;
      });
    return indexPromise;
  }

  const TYPE_WEIGHT = { topic: 6, section: 3, example: 0 };
  function query(q){
    const tokens = words(q);
    if (!tokens.length || !index) return [];
    const phrase = fold(q.trim());
    const hits = [];
    index.forEach(e => {
      let score = 0;
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (e.titleWords.some(w => w === t)) score += 14;
        else if (e.titleWords.some(w => w.startsWith(t))) score += 10;
        else if (t.length > 2 && e.titleFold.includes(t)) score += 5;
        else if (e.keyWords.some(w => w.startsWith(t))) score += 3;
        else return; // every word must match somewhere
      }
      if (phrase.length > 2 && e.titleFold.includes(phrase)) score += 12;
      if (e.titleWords[0] && e.titleWords[0].startsWith(tokens[0])) score += 4;
      score += TYPE_WEIGHT[e.type] || 0;
      hits.push({ e, score });
    });
    const rank = u => { const i = UNITS.indexOf(u); return i < 0 ? UNITS.length + (u.id === '2H' ? 1 : 0) : i; };
    hits.sort((a, b) => b.score - a.score || rank(a.e.unit) - rank(b.e.unit) || a.e.order - b.e.order);
    return hits.slice(0, 40).map(h => h.e);
  }

  // Title with the matched word starts highlighted, built from text nodes (no innerHTML).
  function highlighted(title, q){
    const tokens = words(q).filter(t => t.length > 0);
    const frag = document.createDocumentFragment();
    if (!tokens.length) { frag.append(title); return frag; }
    const parts = title.split(/(\s+)/);
    parts.forEach(part => {
      const f = fold(part);
      const lead = f.match(/^[^a-z0-9²³θπμσαβλφδω]*/)[0].length;
      const tok = tokens.find(t => f.slice(lead).startsWith(t));
      if (tok && part.length >= lead + tok.length) {
        frag.append(part.slice(0, lead));
        frag.append(el('mark', '', part.slice(lead, lead + tok.length)));
        frag.append(part.slice(lead + tok.length));
      } else frag.append(part);
    });
    return frag;
  }

  const TYPE_LABEL = { topic: 'Topic', section: 'Section', example: 'Example' };
  const SUGGESTIONS = ['surds', 'circle theorems', 'differentiation', 'binomial', 'quartiles', 'normal distribution', 'moments', 'friction'];

  function initSearch(){
    const launchers = document.querySelectorAll('[data-search-open]');
    if (!launchers.length || typeof HTMLDialogElement !== 'function') return;
    let dialog, input, body, status, list, lastFocus;

    function build(){
      dialog = el('dialog', 'search-dialog');
      dialog.setAttribute('aria-labelledby', 'search-title');
      const head = el('div', 'search-head');
      const label = el('label', 'sr-only', 'Search the notes'); label.id = 'search-title'; label.htmlFor = 'search-input';
      input = el('input', 'search-input');
      Object.assign(input, { type: 'search', id: 'search-input', placeholder: 'Search topics, methods, worked examples…', autocomplete: 'off', spellcheck: false });
      input.setAttribute('enterkeyhint', 'go');
      input.setAttribute('aria-describedby', 'search-status');
      const close = el('button', 'search-close', 'Esc'); close.type = 'button'; close.setAttribute('aria-label', 'Esc, close search'); // the name contains the visible text (WCAG 2.5.3)
      close.addEventListener('click', () => dialog.close());
      head.append(svgIcon(ICON_SEARCH), label, input, close);
      body = el('div', 'search-body');
      status = el('p', 'search-status'); status.id = 'search-status'; status.setAttribute('role', 'status');
      list = el('ul', 'search-results'); list.setAttribute('aria-label', 'Results');
      body.append(status, list);
      const foot = el('div', 'search-foot');
      [['↑ ↓', 'move'], ['Enter', 'open'], ['Esc', 'close']].forEach(([k, t]) => { const s = el('span'); s.append(el('kbd', '', k), ' ' + t); foot.append(s); });
      foot.append(el('span', '', 'Searches the IGCSE 1H and 2H notes and the IAL P1, P2, S1 and M1 notes'));
      dialog.append(head, body, foot);
      document.body.append(dialog);

      input.addEventListener('input', render);
      input.addEventListener('keydown', e => {
        // a type="search" field would otherwise spend the first Escape clearing its text
        if (e.key === 'Escape') { e.preventDefault(); dialog.close(); return; }
        const first = list.querySelector('a');
        if (e.key === 'ArrowDown' && first) { e.preventDefault(); first.focus(); }
        if (e.key === 'Enter' && first) { e.preventDefault(); first.click(); }
      });
      list.addEventListener('keydown', e => {
        const links = Array.from(list.querySelectorAll('a'));
        const i = links.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && i < links.length - 1) { e.preventDefault(); links[i + 1].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? links[i - 1] : input).focus(); }
      });
      dialog.addEventListener('close', () => { if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); });
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); }); // click on the backdrop
    }

    function suggestions(){
      list.replaceChildren();
      const li = el('li');
      const row = el('div', 'search-suggest');
      row.append(el('span', 'search-scope', 'Try: '));
      SUGGESTIONS.forEach(s => {
        const b = el('button', 'chip', s); b.type = 'button';
        b.addEventListener('click', () => { input.value = s; render(); input.focus(); });
        row.append(b);
      });
      li.append(row); list.append(li);
    }

    function render(){
      const q = input.value;
      list.replaceChildren();
      if (!q.trim()) { status.textContent = index ? 'Type to search ' + index.length + ' topics, sections and worked examples.' : ''; suggestions(); return; }
      if (!index) { status.textContent = 'Loading the notes…'; return; }
      const results = query(q);
      status.textContent = results.length
        ? results.length + (results.length === 40 ? '+' : '') + ' result' + (results.length === 1 ? '' : 's')
        : 'No results for “' + q.trim() + '”. Try a shorter word, such as “deriv” or “prob”.';
      if (failedUnits.length) status.textContent += ' (' + failedUnits.join(', ') + ' could not be searched.)';
      results.forEach(r => {
        const li = el('li');
        const a = el('a', 'search-result');
        a.href = r.href || fromRoot(r.unit.href + '#' + r.id);
        a.append(el('span', 'r-type t-' + r.type, TYPE_LABEL[r.type]));
        const t = el('span', 'r-title'); t.append(highlighted(r.title, q));
        a.append(t, el('span', 'r-crumb', r.crumb));
        a.addEventListener('click', e => {
          const here = location.pathname.split('/').pop() || 'index.html';
          if (!r.href && here === r.unit.href) {
            e.preventDefault();
            dialog.close();
            history.pushState(null, '', '#' + r.id);
            goTo(document.getElementById(r.id));
          }
        });
        li.append(a); list.append(li);
      });
    }

    function open(){
      if (!dialog) build();
      if (dialog.open) return;
      lastFocus = document.activeElement;
      dialog.showModal();
      input.select();
      render();
      if (!index) {
        status.textContent = 'Loading the notes…';
        buildIndex().then(render).catch(() => {
          status.textContent = 'Search could not load the notes. Check your connection, then close and reopen search.';
        });
      }
    }

    launchers.forEach(b => { b.hidden = false; b.addEventListener('click', open); });
    document.addEventListener('keydown', e => {
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open(); }
      else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); open(); }
    });
  }

  /* ---------- Portal: Continue card and unit progress ---------- */
  function timeAgo(t){
    const mins = Math.round((Date.now() - t) / 60000);
    const rtf = (typeof Intl !== 'undefined' && Intl.RelativeTimeFormat) ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }) : null;
    if (!rtf || !isFinite(mins)) return '';
    if (mins < 60) return rtf.format(-Math.max(mins, 0), 'minute');
    if (mins < 60 * 24) return rtf.format(-Math.round(mins / 60), 'hour');
    return rtf.format(-Math.round(mins / 1440), 'day');
  }

  function initPortal(){
    const slot = document.querySelector('[data-continue]');
    if (slot) {
      const draw = () => {
        const last = progress.getLast();
        slot.replaceChildren();
        if (!last) { slot.hidden = true; return; }
        // only follow links to this site's own pages
        if (!/^[\w.\- ]+\.html(#[\w-]+)?$/.test(last.href)) { slot.hidden = true; return; }
        const a = el('a', 'continue-link');
        a.href = last.href;
        a.append(el('span', 'continue-kicker', 'Continue where you left off'));
        a.append(el('span', 'continue-title', last.title));
        const when = last.t ? timeAgo(last.t) : '';
        a.append(el('span', 'continue-meta', (last.unitLabel || '') + (when ? (last.unitLabel ? ' · ' : '') + when : '')));
        a.append(el('span', 'continue-arrow', '→'));
        slot.append(a);
        slot.hidden = false;
      };
      draw();
      window.addEventListener('mn:progress', draw);
    }
    document.querySelectorAll('[data-remember]').forEach(a => a.addEventListener('click', () => {
      progress.setLast({ title: a.getAttribute('data-remember'), unitLabel: 'International GCSE', href: a.getAttribute('href') });
    }));
    const cards = document.querySelectorAll('.unit-card[data-unit-id]');
    const drawCards = () => cards.forEach(card => {
      const unit = UNITS.find(u => u.id === card.getAttribute('data-unit-id'));
      const box = card.querySelector('[data-progress]');
      if (!unit || !box) return;
      const done = Math.min(progress.revisedCount(unit.id), unit.topics);
      box.replaceChildren();
      if (!done) { box.hidden = true; return; }
      const track = el('span', 'progress-track'); const fill = el('span', 'progress-fill');
      fill.style.width = (100 * done / unit.topics) + '%'; track.append(fill);
      box.append(track, el('span', '', done + ' of ' + unit.topics + ' topics revised'));
      box.hidden = false;
    });
    drawCards();
    window.addEventListener('mn:progress', drawCards);
  }

  window.MathsNotes = { units: UNITS, slug, assignAnchors, plain, progress, goTo, el };

  function start(){
    safe('theme', initTheme);
    safe('unitMenus', initUnitMenus);
    safe('search', initSearch);
    safe('portal', initPortal);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
