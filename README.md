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

## Live on Solana devnet

- Program: [`6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F`](https://explorer.solana.com/address/6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F?cluster=devnet)
- Demo USD mint (test token, no freeze authority): `2Ggp9rj4jrsFZaHVgyQoiaj7F8Cgy9wfxb64diSigrA1`
- Proof of a full success and a full failure-with-refunds lifecycle: [`docs/EVIDENCE.md`](docs/EVIDENCE.md)

From `app/`:

| Command | What it does |
|---|---|
| `npm run devnet:demo` | Runs both spec scenarios on devnet and prints an Explorer link per transaction |
| `npm run devnet:faucet -- <wallet>` | Sends 500 Demo USD and 0.2 SOL to your Phantom/Solflare (devnet) |
| `npx tsx scripts/devnet/publish-sample.mts` | Publishes a described project the same way the Launch wizard does |
| `npm run test:siws` | End-to-end check of Sign in with Solana (needs the site running) |

The deployer key lives in `.keys/deployer.json` (git-ignored). Project descriptions for live projects
are stored in `app/data/` (git-ignored) after being checked against the on-chain metadata hash.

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

## Contributors

- [@M-POPSY](https://github.com/M-POPSY)

## License

TBD
