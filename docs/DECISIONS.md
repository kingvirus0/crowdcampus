# DECISIONS

Format: **D#** — decision, reason, alternative rejected.

## D1 — Anchor / client stack pin: 0.32.1

- **Decision:** Anchor CLI + `anchor-lang` + `anchor-spl` + `@coral-xyz/anchor` all on **0.32.1**. Solana CLI 4.4.2 installed (stable channel at scaffold time).
- **Reason:** Spec requires one compatible set including `@coral-xyz/anchor`. That package’s latest published version is **0.32.1**. Anchor 1.x renamed the TypeScript package to `@anchor-lang/core`, breaking the specified stack.
- **Alternative rejected:** Anchor 1.2.2 + `@anchor-lang/core` (latest stable, but violates the `@coral-xyz/anchor` requirement and changes wallet-adapter integration surface).

## D2 — LiteSVM test harness (pending)

- **Decision:** _To be filled after Task 1 Step 2 smoke test._
- **Candidate:** TypeScript `litesvm` + `anchor-litesvm` with `@coral-xyz/anchor`, wired via `Anchor.toml` `[scripts] test`, clock warp via `setClock`.
- **Fallback:** Raw `litesvm` + manual instruction encoding if `anchor-litesvm` cannot load the `.so`.
- **Alternative rejected:** Rust-only LiteSVM suite without Anchor TS client (harder to share IDL with app later).

## D3 — `milestone_count` derivation

- **Decision:** `milestone_count` = length of the **contiguous nonzero prefix** of `milestone_bps[5]`. Slots after the prefix must be `0`. Active tranches each `>= 500` bps; sum of active = `10_000`.
- **Reason:** Spec allows 1–5 milestones with unused slots `0`; contiguous prefix avoids ambiguous holes like `[5000, 0, 5000, 0, 0]`.
- **Alternative rejected:** Sparse/nonzero-anywhere count (ambiguous, easy to mis-validate).

## D4 — Program ID at scaffold

- **Decision:** Temporary program ID `HdC3u771yvJzw8mxaBxDtiGri7Dzx7KaSEm2XLhzQbwN` from `anchor init` keypair. Regenerated/confirmed at Devnet deploy (Phase 6) and recorded in `EVIDENCE.md`.
- **Reason:** Need a declare_id before first build; deploy will set the real ID.
- **Alternative rejected:** Hardcoding a random ID without a keypair (breaks local tests).
