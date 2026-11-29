# CrowdCampus

CrowdCampus is a crowdfunding app for student projects on Solana. Backers deposit contributions into a vault instead of sending the whole budget straight to the team. When the team finishes a milestone, backers review the evidence and vote on whether to release that milestone's share.

**Devnet demo:** Demo USD is a test token with no monetary value. The escrow program is unaudited; do not use real funds.

[Run locally](#run-locally) | [See the on-chain evidence](docs/EVIDENCE.md) | [Three-minute demo script (PDF)](docs/presentation/CrowdCampus-3min-Demo.pdf)

![CrowdCampus landing page with the interactive escrow vault and links to explore or launch a project](docs/screenshots/home.webp)

## Follow a project

1. **Launch.** A team sets a funding goal, a deadline, and a budget share for each milestone. The program records those terms and a hash of the project description.
2. **Back.** Supporters deposit Demo USD into the project's vault. If the funding period ends below goal, backers can reclaim their contributions.
3. **Vote.** The team submits evidence for the next milestone. Each backer's vote is weighted by their contribution. A passing vote unlocks only that milestone's share for the team.
4. **Settle.** If all milestones pass, the team receives the full budget. If the project fails after an earlier payout, backers can claim a proportional share of what remains.

On **Explore**, filter by campus, category, or funding status. **Live on devnet** identifies projects backed by on-chain accounts; **Demo data** identifies examples you can browse without a wallet.

![Explore board showing a live campus irrigation project alongside sample speech recognition and STEM projects](docs/screenshots/explore.webp)

Sample project pages also let you **Offer resources** instead of money: choose API credits or a gifted software subscription. These pledges stay in your browser. They do not contact the team, move tokens, or count toward the funding goal.

## Check the escrow on devnet

The activity panel links each event to Solana Explorer. The screenshot below is a snapshot; the linked accounts show the on-chain record. Two projects illustrate the difference between a payout and a refund:

| Recorded project | Result |
| --- | --- |
| [Both milestones approved](https://explorer.solana.com/address/ADZHPrz1aiBXQfm8G9Zu7ELpfJ4xBvyJ8n69rmd4b4jX?cluster=devnet) | Three backers contributed 100 Demo USD each. The team received two payouts of 150; the vault ended empty. |
| [Second milestone rejected](https://explorer.solana.com/address/B1aa3yazFEtst4R53cJ4EW7q8AtzkZXu83n7ekQhptRb?cluster=devnet) | The team received 50 of 100 Demo USD for the first milestone. After the project failed, the backers reclaimed 16.5, 16.5, and 17. |

![Devnet activity panel with escrow totals and recent funding, project failure, and refund transactions](docs/screenshots/devnet-activity.webp)

[Escrow program](https://explorer.solana.com/address/6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F?cluster=devnet) | [Demo USD mint](https://explorer.solana.com/address/2Ggp9rj4jrsFZaHVgyQoiaj7F8Cgy9wfxb64diSigrA1?cluster=devnet) | [Deployment receipt and test results](docs/EVIDENCE.md)

## Run locally

With Node.js 24 and npm installed, run these commands from the repository root:

```sh
cd app
npm ci
npm run dev
```

Open <http://localhost:3001>. No wallet, deployer key, or Solana CLI is needed to browse. To publish, fund, or vote on a live project, connect a devnet wallet with test SOL for transaction fees. Funding also requires Demo USD.

The [Next.js app](app/) reads balances and votes from Solana. It stores project descriptions in `app/data/` after checking them against the on-chain hash. That directory is local to each server and isn't in Git, so a fresh checkout may not list the same live projects as the screenshots. The [Rust escrow program](programs/crowdcampus/) uses Anchor 0.32.1.

### Development checks

| Where | Command | What it checks |
| --- | --- | --- |
| `app/` | `npm run typecheck` or `npm run build` | TypeScript or a production build |
| `app/` | `npx playwright install chromium`, then `npm test` | Browser flows; set `CHROMIUM_PATH` instead to use an existing Chromium executable |
| `app/` | `npm run test:siws` | Sign in with Solana against the running local site |
| Repository root | `cargo test -p crowdcampus --lib` | Escrow calculations and voting rules |

The [devnet operator scripts](app/scripts/devnet/) are separate from these checks. With a configured, funded devnet signer, `npm run devnet:demo` submits transactions for both outcomes above. `npm run devnet:faucet -- <wallet>` supplies test tokens and test SOL; `npx tsx scripts/devnet/publish-sample.mts` publishes a sample project. Run these from `app/`, not as part of normal setup.

## Project notes

- [Product specification](docs/SPEC.md), [design decisions](docs/DECISIONS.md), and [toolchain versions](docs/versions.md)
- [Presentation guide (PDF)](docs/presentation/CrowdCampus-Presentation-Guide.pdf) and [project cover photo credits](docs/PHOTO_CREDITS.md)
- [Original build plan](docs/superpowers/plans/2026-11-28-crowdcampus-phase1-2.md), [early progress notes](docs/PROGRESS.md), and [project assessment](docs/assessment.md)

## Contributors

- [@M-POPSY](https://github.com/M-POPSY)
- [@Ms-blueprint](https://github.com/Ms-blueprint)

## License

No project-wide license has been specified. The project cover photos retain the licenses listed in the [photo credits](docs/PHOTO_CREDITS.md).
