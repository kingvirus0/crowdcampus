# CrowdCampus

**Turning Campus Ideas Into Reality.** Student crowdfunding on Solana with program-controlled milestone escrow.

> Status: **Phase 1 WIP** — Anchor program scaffold + planning docs. Not audited. Devnet only.

## Stack

- Anchor 0.32.1 · Solana CLI 4.4.2 · `@coral-xyz/anchor` 0.32.1
- Next.js demo in `app/` (Supabase integration is planned)
- LiteSVM program tests (in progress)

## Website demo

From `app/`, run `npm ci` and `npm run dev`, then open <http://localhost:3001>.
On a project page, **Offer resources** lets you pledge API credits or a gifted
subscription. Pledges stay in that browser; nothing is sent to the team or added
to the funding total. No wallet or API keys are needed.

For browser tests, run `npx playwright install chromium` once and then `npm test`
from `app/`. To use an existing Chromium installation, set `CHROMIUM_PATH` to its
executable instead.

## Docs

- Plan: `docs/superpowers/plans/2026-11-28-crowdcampus-phase1-2.md`
- Decisions: `docs/DECISIONS.md`
- Progress: `docs/PROGRESS.md`
- Evidence: `docs/EVIDENCE.md`
- Assessment: `docs/assessment.md`
- Versions: `docs/versions.md`

## Quick start (once Phase 2 is green)

```bash
pnpm install
anchor build
anchor test
```

## License

TBD
