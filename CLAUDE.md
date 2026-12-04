# CLAUDE.md

Project context for working on this repository.

## What this is

- **Edexcel International Mathematics — Revision Portal**: a static site of plain HTML, CSS and JavaScript. There is no framework, bundler, `package.json` or build step.
- Deployed by Vercel's Git integration from the repository root to https://igcse-maths-notes.vercel.app/.
- There are two separate tracks, and they must stay separate (codes, headings, cards and navigation):
  - **International GCSE Mathematics A (4MA1), Higher**: `Final revision 1H notes.html`, `Final_revision_2H_notes -1.html`.
  - **International A Level Mathematics (2018 spec)**: P1 (WMA11), P2 (WMA12), S1 (WST01), M1 (WME01) and the past-paper archive, which covers all four units.
- The IGCSE pages (1H and 2H) belong to a co-author. They are **out of scope unless a task explicitly says otherwise**: do not open, edit, rename or reformat them. Their SHA-256 must keep starting `83e3d18263ded7f7` (1H) and `06f9ae3b55b47ecc` (2H). The IGCSE section of `index.html` uses the shared design, but its wording, links and the commented-out Foundation placeholders must not change without the owner's approval.

## Design system

Every page except 1H and 2H shares one design system (redesign of December 2026).

- `assets/site.css`: the tokens (colours, type, spacing, radii) in `:root`, with the dark theme as one `:root[data-theme="dark"]` block. Components use tokens only; never hard-code a colour in a component. Also the app bar, buttons, Units menu, search dialog, progress bar and site footer.
- Fonts are self-hosted in `assets/fonts/` (Latin subsets, SIL OFL; see `assets/fonts/OFL.txt`): Bricolage Grotesque (headings and interface), Source Serif 4 (reading text), IBM Plex Mono (codes). No Google Fonts. Body text is at least 16 px; nothing readable is under 12 px.
- `assets/theme.js` is loaded without `defer` in every `<head>`: it sets `data-theme` (`light` or `dark`, from the saved choice or the system) and adds the `js` class before the page paints.
- `assets/site.js` (deferred) provides `window.MathsNotes`:
  - `units`: the IAL units with notes pages (id, code, name, href, topic count). **Add a unit here when its notes page goes live.** Search and the portal's progress bars read this list.
  - `assignAnchors(doc)`: gives every `h3` in `#contentroot` without an id the id `<topic-id>--<slug of its text>`, and every worked example without an id `ex-<n>` (document order). notes.js runs it on the live page before KaTeX; search runs it on the fetched HTML, so the ids match. These ids are derived from the text: editing a sub-heading changes its id.
  - `progress`: the visitor's record in `localStorage` key `mn-progress-v1` (`revised`, `last`, `papers`), always wrapped in try/catch, with an in-memory fallback. It fires a `mn:progress` window event on change.
  - The theme toggle (`[data-theme-toggle]`), search (`[data-search-open]`, `/` and Ctrl/⌘ K), the Units-menu enhancements (Escape, click outside, close after following a link) and the portal's Continue card and unit progress.
- Search fetches the notes pages listed in `MathsNotes.units` the first time it opens and parses them with `DOMParser`. There is no generated index to keep in sync. It needs HTTP (not `file://`).
- Buttons that only work with JavaScript (search, theme) are in the markup with `hidden` and are shown by site.js.

## File map

- `index.html`: the portal, with its own page styles in an inline `<style>`.
  - Each available unit is `<article class="unit-card" data-qualification data-unit data-unit-id data-status="available">` whose title is `<h4><a class="card-link" href="…">`; the link's `::after` covers the card, and the "Past papers" link sits above it. The footer line gives the topic count, duration and marks.
  - Planned units are `<article class="unit-card planned" data-status="planned">` with a "Planned" badge and no link; they must not be clickable.
  - The only hand-edited text that depends on availability: each card's topic count and the archive card's unit list ("P1, P2, S1 and M1"). There are no hero counters.
  - `data-progress` inside an IAL card is filled by site.js; `data-continue` in the hero shows the Continue card.
- `pure-mathematics-1.html` (P1), `pure-mathematics-2.html` (P2), `statistics-1.html` (S1) and `mechanics-1.html` (M1): the notes pages.
  - Each loads, in order: `assets/theme.js`, the KaTeX CSS, `assets/site.css`, `assets/notes.css`, then deferred KaTeX, `assets/site.js`, `assets/notes.js`. Keep every notes page free of inline `<style>` and `<script>`.
  - **Shell and content.** The shell is everything outside `<main>`: the skip link, the `header.appbar` (menu button for the topics drawer, brand link to the portal, the Units menu and Past papers link in `nav.doc-switcher`, then search and theme buttons), the overlay, and the sidebar (with a `.sidebar-foot` theme switch shown on phones). Everything inside `<main class="main" id="main">` is the notes content; a design change must leave it byte-identical.
  - `notes.js` runs each feature through a `safe()` wrapper, so one failure cannot stop the others: `initAnchors`, `initMath`, `initMenu` (drawer below 1024 px, with focus trap and Escape), `initToggles` (wraps each `.solution-toggle` in `.example-actions` and adds a "Step by step" button when the solution has two or more `.step`s), `initExpandAll`, `initProgress` (the "I've revised this topic" checkbox and next-topic link after each topic, sidebar ticks and progress bar), `initFormulaLabels` (colours "Booklet"/"Learn" labels), `initScrollspy` (also records "where you left off"), `initResume`, `initScrollBoxes`, `initHash`. Maths is KaTeX 0.16.9 from jsdelivr, with `$…$` inline and `$$…$$` display.
  - Worked solutions are hidden (`max-height:0`, `visibility:hidden`) only under `html.js`; without JavaScript they are simply shown. A closed solution is out of the Tab order and the accessibility tree.
  - Topic IDs: P1 uses semantic IDs (`#surds`, `#trig`, `#integration`, …), P2 uses `#t1`–`#t12`, S1 uses semantic IDs (`#models`, `#location-spread`, `#coding`, `#representations`, `#probability`, `#correlation-regression`, `#discrete-random-variables`, `#normal-distribution`, `#formula-sheet`), and M1 uses semantic IDs (`#models`, `#vectors`, `#kinematics`, `#dynamics`, `#momentum-impulse`, `#statics`, `#moments`, `#formula-sheet`). Cross-page links depend on them, so **never rename them**.
  - Each page has one `<h1>` (the cover) and a `<main class="main" id="main">`.
  - The Units menu:
    - It is a native `<details class="unit-menu">` in the app bar, so it opens and closes with no JavaScript; site.js adds Escape (close and refocus the summary), click-outside and close-after-follow.
    - The `<summary>` shows the page's own unit id, then `<span class="unit-name"> · <name></span>` (hidden on phones). The list is P1, P2, S1, M1, in that order.
    - **The `<ul>` markup must be identical on every notes page and in the archive's app bar.** Only `aria-current="page"` moves, to the page's own link (the archive has none). When a unit is added, add its `<li>` everywhere.
    - "Past papers" (`a.papers-link`) links to `past-papers.html?unit=<id>` for that page.
    - The panel opens downward under the app bar; at `max-width:600px` it spans the screen width.
  - S1 and M1:
    - Worked examples are numbered in the markup and carry `id="ex-1"` onwards (26 on S1, 23 on M1). P1 and P2 examples get the same kind of id from `assignAnchors` at run time, so the rule in "S1 and M1 additions" that adds space around stacked inline fractions now applies on every notes page. That section also styles S1's stem-and-leaf table (`table.stem-leaf`).
    - Every diagram is an inline SVG computed from the worked example's data, with `role="img"` and an `aria-label` that states the values. On M1, angles are drawn at their true size with equal scales on both axes.
- Archive:
  - `past-papers.html`: the page and its inline styles, using the shared app bar (Notes menu, Past papers, All courses). The unit buttons are generated into `.units`.
  - `past-papers.js`: filtering, validation, sorting and rendering. It makes no network requests. When site.js is present it adds each paper's "Done" checkbox and mark field (0–75, validated, kept with `MathsNotes.progress.setPaper` under the key `<code>/<variant> <session> <year>`) and the unit's record summary (`#record`).
  - `past-papers-data.js`: `window.PAST_PAPERS = { checked, checkedLabel, catalogue, units, papers }`.
    - `units`: `[{ id, code, name, notes }]`. The first one is the default unit.
    - `papers[]`: `{ unit, code, year, session: January|June|October|Specimen, variant: 01|01A|01R, status, qp?, ms?, msBroken?, evidence?, note? }`.
    - Statuses:
      - `public`, `assessment`, `specimen`: need `qp` and `ms`.
      - `ms-unavailable`: has `qp` and `msBroken`, and no `ms`.
      - `restricted` ("Centres only"), `cancelled`, `not-offered`, `upcoming`: no `qp` or `ms`.
      - `unverified`: shows a link to Pearson's catalogue.
    - `msBroken` keeps a dead official mark-scheme URL so it can be restored later.
    - Entries are ordered by year (newest first), then session (October, June, January, Specimen), then variant (01, 01A, 01R), then unit (P1, P2, S1, M1).
  - Pearson's catalogue (`catalogue` in the data file):
    - It is drawn by JavaScript, so read it in a browser: choose Exam materials, then EXPAND ALL. The page's own total ("Exam materials (N)") tells you whether every item loaded.
    - It sometimes lists the same file twice with different case (`WST01_01_…` and `wst01-01-…`), and one copy may redirect to `/en/campaigns/404.html`. Use a listed copy that returns the PDF.
    - Restricted files are still listed, often with a `?<number>` query string, but the file URL answers 401. Mark those `restricted`; do not try to get past the login.
    - The 2013-specification catalogue has been withdrawn. S1's June 2019, October 2019 and January 2020 papers are not in the 2018 catalogue. Pearson's past-papers search (`/en/support/support-topics/exams/past-papers.html`, filtered to IAL Mathematics and the exam series) lists them in the `/Mathematics/2013/Exam materials/` folder. These are the only 2013-folder URLs allowed in the archive: they are 2018-specification sittings, and each entry carries the note "Pearson files this paper under its 2013 folder; it was sat in the 2018-specification series." Do not add earlier 2013-specification sessions.
- `vercel.json`: the security headers. `.vercelignore`: keeps `scripts/`, `docs/`, `README.md`, `CLAUDE.md` and `*.code-workspace` out of the deployed site.
- `scripts/test-past-papers.cjs`: archive data checks (Node 18+, no dependencies; `--live` sends a HEAD request to every Pearson URL).
- `docs/past-paper-link-audit.md`: dated link-audit records and the maintenance procedure.

## Rules

- Archive links must be official `https://qualifications.pearson.com` URLs. Never infer a URL from a filename pattern, never pair a QP and MS by filename alone, and never host, proxy or commit the PDFs. Do not bypass Pearson's access restrictions.
- Planned units stay non-clickable until their notes are complete.
- No frameworks, CDNs or new dependencies without a stated reason.
- For maths changes, state the original, the correction and the reason, and recompute every number that depends on it.
- Build DOM with `createElement` and `textContent`, not `innerHTML`.
- Use the design-system tokens in `assets/site.css`; check every change in both themes. No new fonts, CDNs or frameworks.
- Interactive targets are at least 44 px tall where they stand alone (40 px for app-bar items); visible focus on everything.

## S1 conventions

Checked against the 2018 specification (Issue 3), the formulae booklet (Issue 2) and a WST01 front cover.

- **Content**: S1 is models, data, probability, correlation and regression, discrete random variables (including the discrete uniform distribution) and the Normal distribution. The binomial distribution is S2: keep it out of the S1 page.
- **Quartiles**: use the n/4 rule. For a list, work out n/4, n/2 and 3n/4; if the result is a whole number take the mean of that value and the next, otherwise round up. For grouped data, interpolate at n/4, n/2 and 3n/4 using class boundaries. Do not use the (n+1)/4 rule.
- **Variance**: divisor n, written σ². S<sub>xx</sub> = Σx² − (Σx)²/n, so σ² = S<sub>xx</sub>/n.
- **Normal values**: use the booklet's tables. Round z to 2 d.p. and quote Φ(z) to 4 d.p.; quote percentage points in full (1.2816, 1.6449, 1.9600, 2.3263, 2.5758). The Φ table lists every z to 2 d.p. only up to 2.00, so keep example z values at or below 2.00 (or on a listed value). Label any calculator value as such.
- **Accuracy**: inexact answers to 3 significant figures, showing the unrounded value first (for example `1.3301…`).
- **Booklet or learn**: mark each formula as "in the formulae booklet" or "learn this". The booklet gives the probability laws, E(X), Var(X), E(g(X)), S<sub>xx</sub>, S<sub>yy</sub>, S<sub>xy</sub>, r, b, a and the Normal tables. It does not give the mean, the variance of a data set, the coding rules, E(aX + b), Var(aX + b), F(x), Z = (X − μ)/σ or the discrete uniform mean and variance.
- **No `$` characters in content**: KaTeX reads `$` as a maths delimiter. Use £ or another currency.
- **Numbers**: every number on the page was produced by a script from the example's data. When an example changes, recompute all of its values and redraw its diagram from the new data.

## M1 conventions

Checked against the 2018 specification (Issue 3), the formulae booklet (Issue 2), a WME01 front cover and the June 2024 examiners' report.

- **Content**: M1 is models, vectors, kinematics in a straight line, dynamics (Newton's laws, friction, connected particles, momentum and impulse), statics of a particle and moments. Work and energy, power, projectiles, the coefficient of restitution, centres of mass of laminas, calculus-based kinematics and non-parallel forces on rigid bodies (ladders) are M2: keep them out. Lami's theorem is not in the specification.
- **g**: use g = 9.8 m s⁻² throughout.
- **Accuracy**: after using g, give final answers to 2 or 3 significant figures, showing the unrounded value first (for example `2.978…`). More accurate answers are penalised in the exam; exact multiples of g are usually accepted. Answers that do not use g can be exact.
- **Booklet or learn**: the booklet gives no formulae for M1, so every M1 formula is "Learn". The one exception on the page is the cosine rule, which the booklet lists under P1.
- **No `$` characters in content.** Write vectors as `\mathbf{i}`, `\mathbf{j}` and units inside the maths, for example `5\text{ m s}^{-1}`.
- **Physics checks** when an example changes: friction never exceeds μR; tensions are positive wherever a string is taut; support reactions are not negative (zero only when about to tilt); every equilibrium sums to zero in both directions; momentum is conserved.
- **Numbers**: every number on the page was produced by a script from the example's givens. Recompute all of an example's values, and redraw its diagram, when it changes.

## Before committing

- `node scripts/test-past-papers.cjs` passes.
- No horizontal scroll at 320 px or 390 px: `document.documentElement.scrollWidth === document.documentElement.clientWidth`.
- The notes pages still work with `cdn.jsdelivr.net` blocked (the maths notice appears; toggles and the menu still work).
- All internal links and `#anchors` resolve, including the P1↔P2 cross-links and S1's link to `pure-mathematics-1.html#lines` and M1's links to `pure-mathematics-1.html#trig`, `#quadratics` and `#simultaneous`.
- No console errors on `index.html`, P1, P2, S1, M1 or `past-papers.html`.
- The Units menu list is identical on every notes page and the archive, and the open menu stays inside the viewport at 320 px.
- axe-core reports 0 violations on every page in both themes, with the Units menu open, the topics drawer open and the search dialog open.
- After a design change, the `<main>` block of each notes page is byte-identical to before, and 1H/2H hashes are unchanged.

## Adding an IAL unit

1. Confirm the unit code, duration, marks and content from the current Pearson specification.
2. Create `<subject>-<n>.html` (for example `mechanics-1.html`) from the newest notes page's markup (`mechanics-1.html`): the same `<head>`, app bar, sidebar and cover structure, with semantic topic IDs and `id="ex-<n>"` on worked examples.
3. Add the unit to `units` in `past-papers-data.js`.
4. Add archive entries only after opening both PDF covers (see `docs/past-paper-link-audit.md`).
5. In `index.html`, change the unit's planned card to an available `unit-card` (copy the P2 card: `data-unit-id`, `h4 > a.card-link`, the `data-progress` slot, the topic count, and a past-papers link only once the archive has the unit). Add the unit to `UNITS` in `assets/site.js`, with its topic count.
6. Add the unit to the Units menu on every IAL notes page and in the archive's app bar (identical list everywhere). Update the archive card's unit list in `index.html` once the archive has its entries.
7. Run the checks above.
8. Update `README.md` and this file.
