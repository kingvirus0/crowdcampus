# PROGRESS

## Status: Phase 1 in progress (WIP push)

**Plan:** `docs/superpowers/plans/2026-11-28-crowdcampus-phase1-2.md`  
**Ledger:** `.superpowers/sdd/2026-11-28-crowdcampus-phase1-2/progress.md` (gitignored)

### Done
- [x] Plan written (Phase 1 + Phase 2a/2b, Tasks 1–12)
- [x] Solana CLI 4.4.2, Anchor CLI 0.32.1, pnpm 10.18.3, rustc 1.100.1, node 24.19.0
- [x] `anchor init` scaffold assembled at repo root; program renamed `crowdcampus`
- [x] Phase 1 docs skeletons + `.gitignore` + `.env.example`
- [x] First public GitHub push (this commit)

### Not done (blocked / next)
- [ ] Task 1 Step 2: LiteSVM smoke test → pin D2 versions
- [ ] Task 1 Step 4: full evidence paste for toolchain
- [ ] Task 2+: program state/instructions/tests
- [ ] `anchor build && anchor test` green
- [ ] Supabase, frontend, Devnet deploy, demo (Phases 3–8)

### Tests run
- None yet for the program (scaffold only).

### Blockers
- None critical. LiteSVM pair selection still open (D2).

### Next step
1. Finish Task 1: LiteSVM smoke test in `/tmp/opencode`, record versions, commit Phase 1 complete.
2. Task 2: program skeleton (errors, events, state types).

### Remote
- GitHub: https://github.com/kingvirus0/crowdcampus (public)
- Branch: `main` → `origin/main`
- First commit: `d426a81` `chore(phase1): WIP scaffold, plan, toolchain docs`
