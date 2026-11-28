# CrowdCampus — Continuation Guide

This repo is at **Phase 1 WIP** after first public push. To continue:

## 1. Read the plan
- `docs/superpowers/plans/2026-11-28-crowdcampus-phase1-2.md` — full task list (1–12) with exact interfaces.
- `docs/DECISIONS.md` — version pins + rulings (D1–D4).

## 2. Read the state
- `PROGRESS.md` — current progress + blockers.
- `SPEC.md` — full Master Build Spec v3 + §14 amendments (this is the design authority).

## 3. Environment (already set)
| Tool | Version |
|------|---------|
| Solana CLI | `4.4.2` (stable) |
| Anchor CLI | `0.32.1` (prebuilt) |
| Rust | `1.100.1` |
| Node | `24.19.0` |
| pnpm | `10.18.3` |
| Types | `@coral-xyz/anchor` `^0.32.1` |

Run these to confirm:
```bash
anchor --version
solana --version
pnpm --version
```

## 4. Next executable task (from the plan)
**Task 1, Step 2:** LiteSVM smoke test.

In `/tmp/opencode` or a temp dir:
```bash
export PATH="$HOME/.local/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
# minimal Anchor 0.32 program + LiteSVM TS test
# verify `new LiteSVM()` + addProgramFromFile + setClock works with `@coral-xyz/anchor` 0.32.1
# pin D2 versions and write results to `docs/versions.md`
```

**Task 2 onward** — continue the plan (program skeleton, math.rs, LiteSVM tests, full lifecycle).

## 5. Key files to not lose
- `docs/superpowers/plans/2026-11-28-crowdcampus-phase1-2.md` (plan)
- `docs/SPEC.md` (spec — your single source of truth)
- `docs/DECISIONS.md` (rulings)
- `PROGRESS.md` (progress + next step)
- `docs/versions.md` (toolchain)
- `programs/crowdcampus/` (program scaffold)
- `tests/` (will be populated per plan)

## 6. When ready to resume
Run `anchor build && anchor test` after each phase. Record output in `docs/EVIDENCE.md`. Commit per `PROGRESS.md`.

