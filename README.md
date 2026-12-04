# Edexcel International Mathematics — Revision Portal

A combined study portal for **International GCSE Mathematics A (4MA1), Higher tier**, and **International AS/A Level Mathematics (2018 specification)**. Built with plain HTML, CSS and JavaScript and hosted on **Vercel**.

## Available resources

| Track | Paper / unit | Notes file |
| --- | --- | --- |
| International GCSE Mathematics A · Higher | 1H | `Final revision 1H notes.html` |
| International GCSE Mathematics A · Higher | 2H | `Final_revision_2H_notes -1.html` |
| International AS/A Level Mathematics | P1 · WMA11 | `pure-mathematics-1.html` |
| International AS/A Level Mathematics | P2 · WMA12 | `pure-mathematics-2.html` |
| International AS/A Level Mathematics | S1 · WST01 | `statistics-1.html` |
| International AS/A Level Mathematics | M1 · WME01 | `mechanics-1.html` |

Open `index.html` to choose a track. P3 and P4 notes are planned, not yet available.

## Features

- **Search** (press `/` or Ctrl/⌘ K on any page except 1H and 2H): finds topics, sub-sections and worked examples across the IAL notes, and topics and cards in the IGCSE 1H and 2H notes. The IAL pages are read in the browser when search first opens. The IGCSE entries come from `assets/igcse-index.js`: if 1H or 2H changes, run `node scripts/build-igcse-index.cjs` (and `--check` to confirm it is current).
- **A friendly 404 page** with search and links to each course, link previews (Open Graph) for sharing, a favicon, `robots.txt` and `sitemap.xml`.
- **Worked examples** open in full or one step at a time ("Step by step").
- **Revision progress**: each IAL topic ends with an "I've revised this topic" checkbox. Ticks show in the sidebar and as progress bars on the portal, which also offers "Continue where you left off".
- **Past-paper record**: tick a paper as done and enter a mark out of 75; the archive shows the count, average and best mark for the unit.
- **Light and dark themes**, following the device setting until the visitor chooses. Diagrams keep their light panel in the dark theme.
- **Print layout** for the notes pages: navigation hidden and every worked solution open.

Progress, marks and the theme choice are stored only in the visitor's browser (`localStorage`). Nothing is sent anywhere.

Foundation papers are **not currently offered**. Their portal placeholders are intentionally commented out and retained for possible future use.

## P1, P2, S1 and M1 past papers

Open `past-papers.html` from the portal or any IAL notes page. The archive covers all four IAL units: P1 (WMA11), P2 (WMA12), S1 (WST01) and M1 (WME01). It groups question papers and matching mark schemes by unit, year and session, starting with the sample assessment materials for the 2018 specification. Pearson's 2018-specification catalogue lists S1 papers from October 2020 onwards; the June 2019 and January 2020 S1 papers come from Pearson's past-papers search, which files them in its 2013 folder, and the October 2019 S1 question paper is for registered centres only. M1 is the same apart from January 2020, which is in the 2018 catalogue: its June 2019 paper comes from the 2013 folder and its October 2019 question paper is for registered centres only.

Links point to Pearson's official website; the repository does not host copies of exam papers. Recent or otherwise unavailable materials are labelled separately from verified public PDF links: sessions Pearson restricts to registered centres are marked **Centres only**, and papers whose official mark-scheme link is broken are marked **Mark scheme offline at Pearson** (the question paper is still linked). Always check the paper code and variant against your centre's entry information.

The reviewed links and the list of units are stored in `past-papers-data.js`, with filtering in `past-papers.js`. See [the link audit](docs/past-paper-link-audit.md) for coverage, source checks, known PDF identifier inconsistencies and maintenance instructions.

With Node.js 18 or later installed, check the archive data before publishing:

```bash
node scripts/test-past-papers.cjs          # offline checks: schema, statuses, duplicates, filenames, dates
node scripts/test-past-papers.cjs --live   # also asks Pearson whether every link still works
```

The script has no dependencies, and Node is not needed to serve the site.

## Run locally

No package installation or build step is required. Open `index.html` directly, or run this command from the repository folder if Python is installed:

```bash
python3 -m http.server 8000
```

Then visit [localhost:8000](http://localhost:8000). An internet connection is needed for Pearson PDFs and for KaTeX, which loads from jsdelivr. The fonts are self-hosted in `assets/fonts/`. Search needs the site to be served over HTTP (it reads the notes pages with `fetch`), so it does not work when `index.html` is opened directly as a file.

## Deployment

The site is hosted on **Vercel**, deployed by the project's Git integration from the repository root with no build step. Keep the HTML pages and their supporting files (including `assets/`) together at the site root, and check the Vercel dashboard after publishing changes.

- `vercel.json` sets the security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) and a long cache lifetime for `assets/fonts/`.
- `.vercelignore` keeps maintenance files (`scripts/`, `docs/`, `README.md`, `CLAUDE.md`, the workspace file) out of the deployed site.

The old Netlify configuration has been removed.

## Maintaining the portal

- Keep IGCSE papers and IAL units in their separate tracks, with the correct qualification and paper codes.
- Add a new notes file only when it is ready, then link it from `index.html`.
- Every page except 1H and 2H uses the shared design system in `assets/site.css` (tokens, fonts, app bar, search, themes) and `assets/site.js`. The IAL notes pages add `assets/notes.css` and `assets/notes.js`. Change those files rather than adding inline styles or scripts to a single notes page.
- Every IAL notes page, and the archive, has the same Units menu in its app bar (P1, P2, S1, M1). When a unit is added, add it to every Units menu so the lists stay identical, and add it to the `UNITS` list at the top of `assets/site.js` so search and the portal progress bars include it.
- Archive units come from the `units` list in `past-papers-data.js`. Adding a unit there (with its entries) adds its button and filters; no change to `past-papers.js` is needed.
- Keep unfinished cards non-clickable. Do not enable Foundation placeholders unless that scope is deliberately added.
- For archive updates, verify both PDF covers: unit, session, year and variant must match. Do not infer a working link from a filename pattern or bypass Pearson's access restrictions. Run the archive checks and update the checked date.
- Check navigation and mobile layout before publishing. Stage only files intended for the update.

## Credits and corrections

These are independent, personal revision notes, not official Pearson teaching materials or a replacement for the specification. Exam papers and mark schemes remain Pearson's materials. If you find an error, open an issue with the page, section or paper/session and the proposed correction.
