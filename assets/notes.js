/* Behaviour for the IAL notes pages (P1, P2, S1, M1).
   Each feature runs on its own through safe(), so one failure (for example the KaTeX CDN
   not loading) cannot stop the others. Shared pieces (anchors, the revision record,
   the theme toggle, search, the Units menu) live in assets/site.js. */
(function(){
  'use strict';

  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[notes] ' + name + ' failed', e); } };
  const MN = window.MathsNotes || null;

  // This page's unit, read from the Units menu (the link marked aria-current).
  function pageUnit(){
    const here = (location.pathname.split('/').pop() || '').toLowerCase();
    const units = MN ? MN.units : [];
    return units.find(u => u.href.toLowerCase() === here) ||
      units.find(u => { const a = document.querySelector('.unit-menu a[aria-current="page"]'); return a && a.getAttribute('href') === u.href; }) || null;
  }
  const topicTitle = h2 => h2.textContent.replace(/\s+/g, ' ').trim().replace(/^\d+\.\s*/, '');
  const topics = () => Array.from(document.querySelectorAll('#contentroot h2.topic-title[id]')).filter(h => !h.closest('.formula-sheet'));

  /* ---------- Anchors for sub-headings and worked examples (before KaTeX changes the text) ---------- */
  function initAnchors(){ if (MN) MN.assignAnchors(document); }

  /* ---------- Maths ---------- */
  function initMath(){
    if (typeof window.renderMathInElement !== 'function') {
      document.documentElement.classList.add('math-unavailable');
      const main = document.querySelector('.main');
      if (main) {
        const notice = document.createElement('p');
        notice.className = 'math-notice';
        notice.setAttribute('role', 'status');
        notice.textContent = 'Maths formatting could not load, so formulas are shown as plain LaTeX. Check your connection and reload the page.';
        main.prepend(notice);
      }
      return;
    }
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }

  /* ---------- Topics drawer (phones and tablets) ---------- */
  function initMenu(){
    const menuBtn = document.getElementById('menuBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    if (!menuBtn || !sidebar || !overlay) return;
    menuBtn.setAttribute('aria-controls', 'sidebar');
    menuBtn.setAttribute('aria-expanded', 'false');
    const isDrawer = () => window.matchMedia('(max-width: 1023px)').matches;
    const open = () => {
      sidebar.classList.add('open'); overlay.classList.add('show'); menuBtn.setAttribute('aria-expanded', 'true');
      const first = sidebar.querySelector('.nav-link.active') || sidebar.querySelector('a, button');
      if (first) setTimeout(() => first.focus(), 50);
    };
    const close = (refocus) => {
      sidebar.classList.remove('open'); overlay.classList.remove('show'); menuBtn.setAttribute('aria-expanded', 'false');
      if (refocus) menuBtn.focus();
    };
    menuBtn.addEventListener('click', () => sidebar.classList.contains('open') ? close(true) : open());
    overlay.addEventListener('click', () => close(true));
    sidebar.querySelectorAll('.nav-link').forEach(l => l.addEventListener('click', () => { if (isDrawer()) close(false); }));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) close(true);
      // keep Tab inside the open drawer
      if (e.key === 'Tab' && sidebar.classList.contains('open') && isDrawer()) {
        const items = Array.from(sidebar.querySelectorAll('a[href], button:not([hidden])')).filter(x => x.offsetParent !== null);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.addEventListener('resize', () => { if (!isDrawer() && sidebar.classList.contains('open')) close(false); });
  }

  /* ---------- Scrollspy, and "where you left off" ---------- */
  function initScrollspy(){
    const links = Array.from(document.querySelectorAll('.nav-link'));
    const sections = links.map(l => document.getElementById((l.getAttribute('href') || '').slice(1)));
    const unit = pageUnit();
    let current = -1, saveTimer = null;
    function onScroll(){
      let idx = -1;
      sections.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top <= 140) idx = i; });
      if (idx === current) return;
      current = idx;
      links.forEach((l, i) => {
        l.classList.toggle('active', i === idx);
        if (i === idx) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
      });
      if (unit && MN && idx >= 0 && sections[idx]) {
        clearTimeout(saveTimer);
        const sec = sections[idx];
        saveTimer = setTimeout(() => {
          const title = sec.matches('h2') ? topicTitle(sec) : 'Formula sheet';
          MN.progress.setLast({ unit: unit.id, unitLabel: unit.id + ' · ' + unit.name, title: title, href: unit.href + '#' + sec.id });
        }, 1500);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Worked solutions: show all, or one step at a time ---------- */
  function setHeight(panel){ panel.style.maxHeight = 'none'; }

  function openPanel(btn, panel, instant){
    panel.classList.add('is-open');
    btn.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    btn.querySelector('.toggle-label').textContent = 'Hide worked solution';
    if (instant) { setHeight(panel); return; }
    panel.style.maxHeight = panel.scrollHeight + 'px';
    const done = () => { if (btn.classList.contains('open')) setHeight(panel); };
    panel.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 450); // reduced motion: no transitionend
  }
  function closePanel(btn, panel){
    panel.style.maxHeight = panel.scrollHeight + 'px';
    requestAnimationFrame(() => { panel.style.maxHeight = '0px'; });
    panel.classList.remove('is-open');
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.querySelector('.toggle-label').textContent = 'Show worked solution';
  }

  // The pieces revealed one at a time: each .step, and the final answer; any other element
  // (a paragraph, a diagram) travels with the step before it.
  function revealGroups(body){
    const groups = [];
    Array.from(body.children).forEach(child => {
      if (child.matches('.step, .example-answer') || !groups.length) groups.push([child]);
      else groups[groups.length - 1].push(child);
    });
    return groups;
  }

  const controllers = [];
  function initToggles(){
    document.querySelectorAll('.example').forEach((example, i) => {
      const btn = example.querySelector('.solution-toggle');
      const panel = example.querySelector('.example-solution');
      if (!btn || !panel) return;
      if (!panel.id) panel.id = 'solution-' + (i + 1);
      btn.setAttribute('aria-controls', panel.id);
      btn.setAttribute('aria-expanded', 'false');

      const actions = document.createElement('div');
      actions.className = 'example-actions';
      btn.before(actions);
      actions.append(btn);

      const body = panel.querySelector('.example-body');
      const groups = body ? revealGroups(body) : [];
      const steps = body ? body.querySelectorAll(':scope > .step').length : 0;
      let stepBtn = null, shown = 0;

      const showAll = () => { groups.flat().forEach(n => n.classList.remove('is-hidden', 'is-new')); shown = groups.length; updateStep(); };
      function updateStep(){
        if (!stepBtn) return;
        if (shown >= groups.length) { stepBtn.disabled = true; stepBtn.textContent = 'All steps shown'; }
        else { stepBtn.disabled = false; stepBtn.textContent = shown ? 'Next step (' + (shown + 1) + ' of ' + groups.length + ')' : 'Step by step'; }
      }

      if (steps >= 2) {
        stepBtn = document.createElement('button');
        stepBtn.type = 'button';
        stepBtn.className = 'step-btn';
        stepBtn.setAttribute('aria-controls', panel.id);
        actions.append(stepBtn);
        stepBtn.addEventListener('click', () => {
          if (!btn.classList.contains('open')) {
            groups.flat().forEach(n => n.classList.add('is-hidden'));
            shown = 0;
            openPanel(btn, panel, true);
          }
          const group = groups[shown];
          if (group) group.forEach(n => n.classList.remove('is-hidden'));
          if (group && group[0]) group[0].classList.add('is-new');
          shown++;
          updateStep();
          if (shown >= groups.length) btn.focus(); // the step button is now disabled, so keep focus on a live control
        });
        updateStep();
      }

      // "Show worked solution" opens everything, so the step button steps aside until it closes again
      const openAll = () => { showAll(); if (stepBtn) stepBtn.hidden = true; openPanel(btn, panel); };
      const closeAll = () => { closePanel(btn, panel); setTimeout(() => { showAll(); shown = 0; if (stepBtn) stepBtn.hidden = false; updateStep(); }, 360); };
      btn.addEventListener('click', () => { if (btn.classList.contains('open')) closeAll(); else openAll(); });
      controllers.push({ btn, panel, open: openAll, close: closeAll });
    });
  }

  /* ---------- Expand all / collapse all ---------- */
  function initExpandAll(){
    const all = document.getElementById('toggleAllBtn');
    if (!all) return;
    all.setAttribute('aria-pressed', 'false');
    all.addEventListener('click', () => {
      const anyClosed = controllers.some(c => !c.btn.classList.contains('open'));
      controllers.forEach(c => {
        const isOpen = c.btn.classList.contains('open');
        if (anyClosed) c.open(); else if (isOpen) c.close();
      });
      all.textContent = anyClosed ? 'Collapse All Examples' : 'Expand All Examples';
      all.setAttribute('aria-pressed', String(anyClosed));
    });
  }

  /* ---------- Revised topics: checkbox at the end of each topic, ticks in the sidebar ---------- */
  function initProgress(){
    const unit = pageUnit();
    if (!unit || !MN) return;
    const list = topics();
    const navFor = id => document.querySelector('.nav-link[href="#' + id + '"]');

    // the sidebar summary
    const header = document.querySelector('.sidebar-header');
    let bar = null, label = null;
    if (header) {
      const wrap = document.createElement('div');
      wrap.className = 'progress sidebar-progress';
      const track = document.createElement('span'); track.className = 'progress-track';
      bar = document.createElement('span'); bar.className = 'progress-fill';
      track.append(bar);
      label = document.createElement('span');
      wrap.append(track, label);
      const toggleAll = header.querySelector('#toggleAllBtn');
      if (toggleAll) toggleAll.before(wrap); else header.append(wrap);
    }

    list.forEach((h2, i) => {
      const title = topicTitle(h2);
      // the topic ends where the next unit marker, topic or the formula sheet begins
      let end = h2.nextElementSibling, last = h2;
      while (end && !end.matches('.unit-marker, h2.topic-title, .formula-sheet')) { last = end; end = end.nextElementSibling; }
      const box = document.createElement('div');
      box.className = 'topic-end';
      const lab = document.createElement('label');
      lab.className = 'revise-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.topic = h2.id;
      lab.append(cb, document.createTextNode("I've revised this topic"));
      cb.setAttribute('aria-describedby', h2.id);
      box.append(lab);
      const next = list[i + 1];
      const sheet = document.querySelector('.formula-sheet[id]');
      const target = next || sheet;
      if (target) {
        const a = document.createElement('a');
        a.className = 'next-topic';
        a.href = '#' + target.id;
        a.textContent = 'Next: ' + (next ? topicTitle(next) : 'Formula sheet') + ' →';
        box.append(a);
      }
      last.after(box);
      cb.addEventListener('change', () => MN.progress.setRevised(unit.id, h2.id, cb.checked));

      const nav = navFor(h2.id);
      if (nav) {
        const tick = document.createElement('span');
        tick.className = 'tick';
        tick.setAttribute('aria-hidden', 'true');
        tick.textContent = '✓';
        const sr = document.createElement('span');
        sr.className = 'sr-only';
        nav.append(tick, sr);
      }
    });

    function draw(){
      let done = 0;
      list.forEach(h2 => {
        const on = MN.progress.isRevised(unit.id, h2.id);
        if (on) done++;
        const cb = document.querySelector('.revise-check input[data-topic="' + h2.id + '"]');
        if (cb) { cb.checked = on; cb.closest('.topic-end').classList.toggle('is-done', on); }
        const nav = navFor(h2.id);
        if (nav) {
          const tick = nav.querySelector('.tick'); if (tick) tick.classList.toggle('on', on);
          const sr = nav.querySelector('.sr-only'); if (sr) sr.textContent = on ? ' (revised)' : '';
        }
      });
      if (bar) bar.style.width = (list.length ? 100 * done / list.length : 0) + '%';
      if (label) label.textContent = done + ' of ' + list.length + ' revised';
    }
    draw();
    window.addEventListener('mn:progress', draw);
  }

  /* ---------- "Continue" link on the cover ---------- */
  function initResume(){
    const unit = pageUnit();
    if (!unit || !MN || location.hash) return;
    const last = MN.progress.getLast();
    if (!last || last.unit !== unit.id) return;
    const id = (last.href.split('#')[1] || '');
    const target = id && document.getElementById(id);
    const first = topics()[0];
    if (!target || (first && first.id === id)) return;
    const cover = document.querySelector('.cover');
    if (!cover) return;
    const a = document.createElement('a');
    a.className = 'resume';
    a.href = '#' + id;
    const text = document.createElement('span'); text.className = 'resume-text';
    const k = document.createElement('span'); k.className = 'resume-kicker'; k.textContent = 'Continue where you left off';
    const t = document.createElement('span'); t.className = 'resume-title'; t.textContent = last.title;
    text.append(k, t);
    const arrow = document.createElement('span'); arrow.className = 'resume-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→';
    a.append(text, arrow);
    a.addEventListener('click', e => { e.preventDefault(); history.pushState(null, '', '#' + id); MN.goTo(target); });
    cover.append(a);
  }

  /* ---------- Formula sheet: colour the "Booklet" and "Learn" labels ---------- */
  function initFormulaLabels(){
    document.querySelectorAll('.fs-card .flabel').forEach(l => {
      const t = l.textContent.trim().toLowerCase();
      if (t.startsWith('booklet')) l.classList.add('is-booklet');
      else if (t === 'learn') l.classList.add('is-learn');
    });
  }

  /* ---------- Formulas and tables that scroll sideways get tabindex="0" ---------- */
  // Boxes inside a collapsed worked solution stay out of the tab order until it opens.
  function initScrollBoxes(){
    const boxes = Array.from(document.querySelectorAll('.katex-display, .main table'));
    if (!boxes.length) return;
    function update(){
      boxes.forEach(el => {
        const panel = el.closest('.example-solution');
        const toggle = panel && panel.closest('.example') && panel.closest('.example').querySelector('.solution-toggle');
        const hidden = toggle && !toggle.classList.contains('open');
        if (!hidden && el.scrollWidth > el.clientWidth + 1) el.setAttribute('tabindex', '0');
        else el.removeAttribute('tabindex');
      });
    }
    let timer;
    const later = ms => { clearTimeout(timer); timer = setTimeout(update, ms); };
    update();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
    window.addEventListener('load', update);
    window.addEventListener('resize', () => later(150));
    document.addEventListener('click', e => { if (e.target.closest('.solution-toggle, .step-btn, #toggleAllBtn')) later(400); });
  }

  /* ---------- Arriving with a #fragment (from search or a shared link) ---------- */
  // Sub-heading and example ids are added by script, so the browser could not scroll to them on load.
  function initHash(){
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const go = () => { const t = document.getElementById(id); if (t && MN) MN.goTo(t); };
    go();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(go, 50));
  }

  document.addEventListener('DOMContentLoaded', () => {
    safe('initAnchors', initAnchors);
    safe('initMath', initMath);
    safe('initMenu', initMenu);
    safe('initToggles', initToggles);
    safe('initExpandAll', initExpandAll);
    safe('initProgress', initProgress);
    safe('initFormulaLabels', initFormulaLabels);
    safe('initScrollspy', initScrollspy);
    safe('initResume', initResume);
    safe('initScrollBoxes', initScrollBoxes);
    safe('initHash', initHash);
  });
})();
