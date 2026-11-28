# Project instructions

Read `HANDOFF.md` for implementation status, expected checks and the next pilot milestone.

- Keep `demo/` static and browser-local. Use ordinary JavaScript modules that serve with standard MIME types. The CLI and UI share the same scorer.
- Keep the rubric independent of the synthetic candidate logic. Compare observed ledger events and exact currency amounts in integer cents. A critical policy violation holds the release regardless of all other scores.
- Keep labels and exported trace data free of raw customer text and personal information. Optional provider capture takes only bundled synthetic cases and needs explicit network opt-in and user-supplied prices.
- Use Node 22+. Run `node --test`, `node scripts/evaluate.mjs` and `node scripts/evaluate.mjs --variant candidate-fast` before pushing. The last command must exit `1` and hold on `R22`.
- The public GitHub Pages demo is served from `main` at `/demo/`. Keep the README, screenshot, tests, docs and case labels synchronized when making material product changes.
