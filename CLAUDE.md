# Notes for Claude Code

This file travels with the repository, so these rules apply on every machine.

## Where things stand

- The working plan is [docs/seo-geo-plan.md](docs/seo-geo-plan.md), section 10 (roadmap). Each finished step is marked ✅ with a date and a short note on what was built. "Mache mit dem Plan weiter" means: take the next open step there.
- Decisions are in section 11 of that plan (E1–E15) and in [docs/vision-assessment.md](docs/vision-assessment.md). Don't reopen them.
- [TODO.md](TODO.md) holds the short list of open points.

## Who writes what

- **Editorial texts are the owner's to write**: country and resource background texts (`src/content/editorial/`), stories, insights. Don't write them unless asked. Build the code, data and pipelines that let them be written (see `src/content/editorial/README.md`).
- Catalogue goods, trade and production data (goods.json, HS codes, BACI, USGS, EIA) are data work and fine to add.
- Every figure on a page names its year and source; template sentences appear only when the data carries them.

## Workflow

- Branch `claude/<topic>` from `main`, one pull request per step, merge commits (not squash).
- Before a PR: `npm test`, `npm run validate:data`, `npm run build`, `npm run check:seo`. CI runs the same plus Lighthouse.
- Update the plan entry (✅, date, what was built) in the same PR.
- Docs and plans are in German, code, comments and page texts in English.

## Machine setup

- Node ≥ 22.23 (CI uses 24), then `npm ci`.
- `.claude/launch.json` starts `dev` (port 4321) and `preview` (port 4330).
- Raw data for the pipelines is not in git (`data-raw/`, about 800 MB). The README section "Rebuilding the data" lists every file and where to download it. The generated data in `public/data/` is committed, so the site builds without it.
- Local only, never committed: `docs/private/` (press list), `.indexnow/`.
- **Keep the clone outside iCloud Drive** (e.g. `~/Projects`, not `~/Documents` with iCloud sync). iCloud creates copies like `index 2.astro`, `main 2` inside `.git` and `[slug] 2.astro`; Astro then builds them as extra pages and git reports `bad object refs/heads/main 2`. If such files appear: compare them with git (`git hash-object <file>` against `git rev-list --all --objects`), move the pure copies away, and rebuild with `rm -rf dist && npm run build`.
