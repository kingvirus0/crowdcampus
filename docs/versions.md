# Toolchain versions

Pinned for CrowdCampus Phase 1–2. Record any change here with a DECISIONS.md entry.

| Tool | Version | Notes |
|------|---------|-------|
| Solana CLI | `solana-cli 4.4.2 (src:1def29ed; feat:9fd5a0b5, client:Agave)` | `release.anza.xyz/stable` |
| Anchor CLI | `anchor-cli 0.32.1` | Prebuilt binary from otter-sec/anchor v0.32.1 release |
| anchor-lang / anchor-spl | `0.32.1` | Matches CLI; `@coral-xyz/anchor` ^0.32.1 |
| @coral-xyz/anchor | `^0.32.1` | Latest of this package name (1.x uses `@anchor-lang/core`) |
| Rust | `rustc 1.100.1 (20ddd0171 2026-11-25)` | stable |
| Cargo | `cargo 1.100.1 (3acc79c0c 2026-11-05)` | |
| Node.js | `v24.19.0` | |
| pnpm | `10.18.3` | via corepack shims |
| LiteSVM / anchor-litesvm | _pending Task 1 Step 2 smoke test_ | See DECISIONS D2 |

## Evidence (2026-11-28T15:31:42Z)

```
solana: solana-cli 4.4.2 (src:1def29ed; feat:9fd5a0b5, client:Agave)
anchor: anchor-cli 0.32.1
rustc: rustc 1.100.1 (20ddd0171 2026-11-25)
cargo: cargo 1.100.1 (3acc79c0c 2026-11-05)
node: v24.19.0
pnpm: 10.18.3
```
