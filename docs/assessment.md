# CrowdCampus — Technical / Security Assessment (Phase 1)

**Date:** 2026-11-28  
**Scope:** Pre-build assessment for greenfield implementation of Master Build Spec v3 + §14.

## Context

- No existing CrowdCampus repository or prototype `lib.rs` was found on this machine. Spec §0’s “untrusted prototype” path does not apply; we build from scratch.
- Workspace root for the project: `/home/virus/crowdcampus`.

## Environment

| Item | Finding |
|------|---------|
| OS | Kali GNU/Linux Rolling, x86_64, glibc 2.43 |
| Rust | 1.100.1 stable |
| Node | 24.19.0 |
| Solana CLI | 4.4.2 (Agave stable) |
| Anchor CLI | 0.32.1 (prebuilt) |
| pnpm | 10.18.3 (corepack) |
| GitHub | `gh` authenticated as `kingvirus0` |

## Risks

1. **Toolchain skew:** Anchor 0.32.x historically pairs with Solana CLI 2.x; we have 4.4.2. First `anchor build` must be verified early (Task 1–3). If platform-tools conflict, pin Solana CLI per AVM/`Anchor.toml` and record in DECISIONS.
2. **LiteSVM version matrix:** `anchor-litesvm` / `litesvm` must match Solana crate era of Anchor 0.32. Smoke test before committing to a harness (D2).
3. **Devnet airdrops:** rate-limited; fund test wallets from deployer (spec §9).
4. **Supabase:** not provisioned yet; Phase 3 needs URL/anon/service-role keys (never in git).
5. **Key material:** program keypair and `.keys/` must stay gitignored; only pubkeys/program IDs in docs.
6. **No audit:** program will be unaudited; `docs/security.md` must state limits (Sybil, upgrade authority, freeze authority on third-party mints).

## Security posture (design)

- Money only on-chain; DB is metadata.
- Classic SPL Token only; reject Token-2022.
- Governance snapshot on Project at create.
- PDA seeds + `has_one` + explicit status asserts.
- No `init_if_needed` on Milestone.
- Refunds via program accounting (`refund_pool`), not live vault balance for math.

## Recommendation

Proceed with plan Tasks 1–12 (Phase 1 + Phase 2) under native/inline execution. Gate: `anchor build && anchor test` green before any frontend/Supabase work.
