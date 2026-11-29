# PROGRESS

## Status (2026-11-29): program live on devnet, site wired end to end

### Done
- Anchor escrow program, all 12 instructions (SPEC §4 + §14), deployed to devnet: `6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F`
- Demo USD mint + Config initialized; full success and failure lifecycles verified on-chain (see `EVIDENCE.md`)
- Website: landing (swarm build intro, 3D vault hero, 3 themes), explore, project pages, launch wizard
- Sign in with Solana (nonce + ed25519 verification, session cookie)
- Live project pages: fund, close, submit/resubmit, vote, finalize, release, mark failed, refund from the visitor's wallet
- Launch wizard publishes on-chain; server verifies the description against the on-chain hash
- Test-token faucet route for visitors

### Tests run
- `cargo test -p crowdcampus --lib`: 6 passed (local + CI)
- `npm run test:siws`: 8/8
- `npm run devnet:demo`: all checks passed (log in `docs/evidence/`)
- `publish-sample.mts`: tampered description refused (409), matching accepted, live page renders

### Known gaps / next
- No LiteSVM integration test suite yet; program behaviour is verified on devnet by `devnet:demo`
- Supabase (email auth, storage) not started; live descriptions use a local JSON file (not suitable for serverless hosting)
- Program built in GitHub Actions (local platform-tools download stalls on this network)
- Program is unaudited; devnet only
