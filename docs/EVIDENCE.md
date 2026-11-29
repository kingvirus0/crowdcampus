# EVIDENCE

Everything here is a real Solana **devnet** transaction or account. Devnet only; test tokens; the program is unaudited.

## Deployment (2026-11-29)

| What | Value |
|---|---|
| Program ID | [`6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F`](https://explorer.solana.com/address/6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F?cluster=devnet) |
| Deploy transaction | [`4y6sVvzn…`](https://explorer.solana.com/tx/4y6sVvzn3YJFEX6WERYPui24UxSzyXFaFmiNck6B6BapZ2TmCJHf6jmCssNff1b4CdgSj7aspPZ95Rr21eNJnomS?cluster=devnet) |
| Program binary | `crowdcampus.so`, 386,280 bytes, sha256 `381b91ecbf58547a462ceecf57bc61b94985f00f5b39ceb51c0e77501122d1d7` (built by GitHub Actions run 46190482715 from commit d3bc070) |
| Upgrade authority | `AmfpjiyX66VznrhgswDaxijWDWQLWheGxe2uETU436XH` (deployer, key kept locally in `.keys/`) |
| Demo USD mint | [`2Ggp9rj4jrsFZaHVgyQoiaj7F8Cgy9wfxb64diSigrA1`](https://explorer.solana.com/address/2Ggp9rj4jrsFZaHVgyQoiaj7F8Cgy9wfxb64diSigrA1?cluster=devnet), 6 decimals, **no freeze authority** |
| Config PDA | [`CVF3BQCRudRqy4c3NpmeM2Kzyfuqm1b245fDFZccCWQg`](https://explorer.solana.com/tx/4aYnGez9MvLo91F4SNZcio5nfWfg88eWTy8QLZxcBbA8pDFYJuReVoyjtJi73v7shhc4YKR1PTJ3wZn6z2m7eLNn?cluster=devnet): min funding 30 s, voting 60 s, submission window 300 s, quorum 20%, 1 resubmission, min contribution 1 Demo USD |

## Tests

- `cargo test -p crowdcampus --lib`: 6 passed (milestone layout, tranche sums, refund drain, zero-floor backer, vote rules). Also green in CI.
- `npm run test:siws` (Sign in with Solana, against a running server): 8/8 pass.

## Live lifecycle demo: `npm run devnet:demo`

Full log: [`evidence/devnet-demo-2026-11-29.log`](evidence/devnet-demo-2026-11-29.log). Every line is a devnet transaction link.

- **Project A (success)**: https://explorer.solana.com/address/ADZHPrz1aiBXQfm8G9Zu7ELpfJ4xBvyJ8n69rmd4b4jX?cluster=devnet
  3 backers × 100 → close funding → milestone 1 vote + release 150 → milestone 2 vote + release 150 → **Completed**, creator received 300/300, vault 0.
- **Project B (failure, pro-rata refund)**: https://explorer.solana.com/address/B1aa3yazFEtst4R53cJ4EW7q8AtzkZXu83n7ekQhptRb?cluster=devnet
  33 / 33 / 34 → close → milestone 1 passes, 50 released → milestone 2 rejected, resubmitted, rejected again → **mark_project_failed** → refunds **16.5 / 16.5 / 17** (last claimant takes the dust) → vault **0**.
- Invariant checked after every phase: vault balance == raised − released − refunded.

Result: `✓ All checks passed.`
