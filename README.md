# Greenlight

**Live demo:** https://barnascript.github.io/greenlight/

Greenlight is a compliance dashboard I built to show one thing well: which security controls pass, which fail, and what to do about the ones that fail.

A control is a rule like "every staff account uses 2-step sign-in" or "no storage bucket is public". A tool checks each control against live settings every day. This screen is where the team looks at the result.

The company in the demo, Kola Pay, is made up. So are the people, accounts and results.

## What you can do

- **See the state in one look.** Four tiles show how many controls are failing, how many have evidence that is about to expire, how many are not tested yet, and how many pass. Click a tile to filter the table.
- **See each framework's readiness.** One control often counts for SOC 2, ISO 27001 and PCI DSS at the same time. The bars show how ready each framework is, and a click filters the table to it.
- **Start with what has failed the longest.** The "Failing the longest" list sorts failing controls by how many days in a row they have failed.
- **Filter, search and sort the table.** Search matches control names, systems, people and even the account that failed (try `esi.ansah`). Each status button shows how many controls it would show.
- **Open a control** to see what failed, on which account, why, and the steps to fix it. The panel also shows the last 30 days and the evidence file.
- **Check the evidence has not changed.** The app hashes the evidence with SHA-256 in the browser. Change one result and check again, and the hashes no longer match.
- **Share any view.** Filters, sorting and the open control live in the address bar, so a link opens the same screen.
- **Download CSV or print a report** of the current view. The CSV export puts a `'` in front of cells that start with `=`, `+`, `-` or `@`, so a spreadsheet cannot run them as formulas.
- **Light and dark themes**, following the system setting unless you pick one.

## How I built it

- React 19, TypeScript (strict) and Vite. No UI or chart library: the history strips and readiness bars are plain SVG and CSS.
- All the rules live in one file of pure functions, [`src/logic.ts`](src/logic.ts): what counts as failing or expiring, readiness percentages, filtering, sorting, CSV and the address bar. The screens only display what those functions return.
- Readiness rounds **down**, so a framework never looks more ready than it is.
- The sample data is built from today's date with a seeded random number generator, so it looks fresh every day but is the same on every load.

## Accessibility

- Status is always an icon **and** a word, never colour alone.
- Every chart has a text label that a screen reader reads out, for example "Last 30 days: passed 27, failed 3".
- The table uses real table markup with a caption, and sortable headers report `aria-sort`.
- The detail panel is a modal dialog: focus moves into it, Tab stays inside, Escape closes it, and focus goes back to the row you opened.
- The result count is a live region, so screen readers hear "Showing 9 of 36 controls" after each filter.
- A skip link jumps to the table, and animations turn off when the system asks for reduced motion.
- The tests run axe on the page, with and without the panel open.

## Tests

```bash
npm install
npm test          # Vitest: rules, sample data, screens and axe checks
npm run typecheck
npm run lint
npm run dev       # http://localhost:5173
```

GitHub Actions runs the type check, lint, tests and build on every push, then deploys `main` to GitHub Pages.
