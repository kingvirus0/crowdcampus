# EVIDENCE

Rule: never claim done/passing/deployed without command output or a signature here.

## 2026-11-28 — Toolchain (Phase 1)

```
$ solana --version
solana-cli 4.4.2 (src:1def29ed; feat:9fd5a0b5, client:Agave)

$ anchor --version
anchor-cli 0.32.1

$ rustc --version
rustc 1.100.1 (20ddd0171 2026-11-25)

$ cargo --version
cargo 1.100.1 (3acc79c0c 2026-11-05)

$ node --version
v24.19.0

$ pnpm --version
10.18.3
```

## 2026-11-28 — anchor init

```
$ anchor init crowdcampus-init --no-git --no-install --package-manager pnpm
crowdcampus-init initialized
EXIT:0
```

Program ID from scaffold keypair (temporary until Devnet deploy):  
`HdC3u771yvJzw8mxaBxDtiGri7Dzx7KaSEm2XLhzQbwN`

## Pending

- LiteSVM smoke test output
- `anchor build` / `anchor test` output
- Devnet deploy signatures (Phase 6)
