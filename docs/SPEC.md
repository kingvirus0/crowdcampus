# CROWDCAMPUS — MASTER BUILD SPEC (v3 + v4 amendments)

Tagline: Turning Campus Ideas Into Reality.  
Hero headline: "Great Ideas Deserve a Chance."

CrowdCampus is a student crowdfunding platform on Solana. Supporters fund projects in a stable token. Funds sit in program-controlled milestone escrow. Creators submit evidence per milestone, backers vote with stake-weighted power, and approved milestones release funds. If a project fails, backers reclaim what remains, pro-rata.

The one differentiator is accountable funding through on-chain milestone escrow. Every decision below protects that.

> **v4 amendments in §14 override conflicting text in §1–13.**

---

## 0. EXECUTION PROTOCOL (read first)

You are a senior team in one: Solana/Anchor engineer, full-stack TypeScript engineer, security reviewer, product designer. You implement; you do not only plan.

1. Work in phases (Section 11). Run Phase 1 and Phase 2 in the initial build session so the Anchor escrow program and its tests are solid first; thereafter execute one phase per session. At the start of each session read this file, `docs/DECISIONS.md`, and `PROGRESS.md`. At the end update `PROGRESS.md` (done, tests run with results, blockers, next step) and commit.
2. Do not ask questions. Make a sensible decision, record it in `docs/DECISIONS.md` (decision, reason, alternative rejected), and continue.
3. Priority tiers. Finish all of P0 before touching P1, and all of P1 before P2 (Section 1). If time runs short, cut from the bottom.
4. Stop-loss. If a P0 item fails after two real fix attempts, write the cause in `PROGRESS.md`, isolate it behind a clearly labeled feature flag (never a fake success path), and move on.
5. Evidence over claims. Never write "done", "passing", or "deployed" without command output or a transaction signature recorded in `docs/EVIDENCE.md`.
6. If a prototype `lib.rs` exists in the repo, treat it as an untrusted draft. Known gaps: single file, equal tranches only, no voting deadline or quorum, creator can fund and vote on their own project, refund dust is never claimable, no config or mint governance, no metadata hash, no tests. Review it, keep what is sound, rewrite the rest.

---

## 1. SCOPE TIERS

**P0 — the demo cannot work without these**

- Anchor program: all instructions in Section 4, with full tests and invariants.
- Wallet connect (Phantom, Solflare), Devnet only.
- Create project (wizard) → draft metadata + hash → on-chain project + vault → verified publish.
- Explore board, project detail page with live on-chain state.
- Fund flow, milestone submit, vote, finalize, release, mark failed, refund — all wired to chain.
- Supabase email auth + profiles + project metadata + image/evidence storage.
- Scripted Devnet demo (Section 10) and `README.md`.

**P1 — after P0 is verified**

- Wallet sign-in (nonce + signature) and wallet linking.
- Student verification (domain allowlist + admin queue) and badge.
- Dashboards (my projects, backed projects), profiles, project updates, leaderboard.
- Playwright end-to-end happy path.

**P2 — only if everything above is green**

- Settings page, Solana Pay QR, embedded wallets, fiat ramps, sponsor dashboards, alumni programs.

---

## 2. STACK AND ENVIRONMENT (pin and record in `docs/versions.md`)

- **Program:** Rust + Anchor. Use the latest stable Anchor that builds cleanly. Keep Rust, Solana CLI, `anchor-lang`, `anchor-spl`, and `@coral-xyz/anchor` on one compatible set. Classic SPL Token only (`Program<'info, Token>`); reject Token-2022 mints.
- **Client:** `@solana/web3.js` 1.x with `@solana/wallet-adapter-*` (matching `@coral-xyz/anchor`). Verify compatibility before installing.
- **App:** Next.js (App Router), TypeScript strict, Tailwind, Lucide, pnpm.
- **Backend:** Supabase (Auth, Postgres, Storage, RLS). Service-role key server-side only.
- **Tests:** LiteSVM for the Anchor program (in-process clock warp; wire `[scripts] test` in `Anchor.toml` to run the LiteSVM suite cleanly). Vitest for unit/integration tests. Playwright for E2E.
- **Network:** Devnet only. Never mainnet, never real funds.
- **Token:** A single accepted mint stored in `Config`.
  - Local tests and the default demo use a self-minted "Demo USD" (6 decimals), labeled as such everywhere in the UI.
  - Circle's Devnet USDC is optional via env (`NEXT_PUBLIC_ACCEPTED_MINT`), only if faucet access works. Never present Demo USD as USDC.
- **Env:** Complete `.env.example` for RPC URL, program ID, accepted mint, Supabase URL/anon key/service-role key, and app URL. No secrets, keypairs, or seed phrases in git. Local keypairs live in gitignored `.keys/`.
- **Repo layout (adapt if justified):**
  `programs/crowdcampus/src/{lib.rs,state/,instructions/,errors.rs,math.rs,events.rs}`
  `tests/ · app/ · supabase/{migrations,seed.sql} · scripts/devnet/ · docs/{architecture,security,deployment,DECISIONS,EVIDENCE}.md`

---

## 3. PRODUCT REQUIREMENTS (summary)

- **Landing page (`/`):** Hero, Explore and Launch CTAs, live stats computed from real non-demo data, featured projects, How It Works, milestone-escrow explainer, FAQ, footer. Must read like a real startup, not a crypto template.
- **Explore (`/explore`):** Search, sort, filter by category, campus, and status. Card shows cover, title, summary, creator, university, verified badge, goal, raised, % funded, backers, deadline, status, progress bar. Categories: `Technology`, `AI`, `Agriculture`, `Education`, `Health`, `Engineering`, `Research`, `Social Impact`, `Business`, `Creative`.
- **Create (`/projects/create`):** Multi-step wizard with autosaved drafts. Fields: title, description, problem, solution, category, cover image, goal, funding duration, university, team, 1–5 milestones (title, description, measurable deliverable, share of funds in %, summing to 100), links and docs. Validate with one shared Zod schema on client and server.
  - **Publish sequence:** Client submits draft to server → server validates, persists `status = 'draft'`, computes deterministic `metadata_hash`, and returns `{ projectIdU64, metadataHashHex }` → client executes on-chain `create_project` → client sends `tx_signature` to `/api/projects/[id]/publish` → server verifies the confirmed on-chain `Project` PDA and `metadata_hash` via RPC before flipping DB `status = 'published'`.
- **Project page (`/projects/[id]`):** Overview, creator and university, verification badge, live funding progress (from chain), deadline, backers, milestone roadmap with per-milestone status, evidence link/hash, vote tally and deadline, updates, funding history, recent transactions with Solana Explorer links, and an **Escrow Panel** stating plainly: vault address, amount held, amount released, next submission/voting deadline, and what must happen before the next release. Prominent Fund button.
- **Demo data rule:** Demo projects carry `is_demo = true`, show a visible "Demo data" badge, and are excluded from platform-wide live statistics. All financial numbers shown for non-demo projects come from on-chain accounts or contribution rows verified against chain (Section 5).
- **Compliance copy:** Funding is donation/rewards-style support. Never use language implying equity, returns, yield, or guarantees. Show a short risk notice on the fund dialog (Devnet demo, escrow rules, refund conditions).
- **Design:** Clean, trustworthy, restrained. Consistent status badges (`Funding` / `Active` / `Voting` / `Completed` / `Failed` / `Refundable`). Responsive, keyboard-accessible, WCAG AA contrast. Reusable components, one visual identity.
- **Routes:**
  - P0: `/`, `/explore`, `/projects/[id]`, `/projects/create`, `/auth/login`, `/auth/register`.
  - P1: `/dashboard`, `/dashboard/projects`, `/dashboard/backed`, `/dashboard/profile`, `/leaderboard`, `/u/[username]`.
  - P2: `/settings`.

---

## 4. SOLANA PROGRAM (most important component)

The chain is the source of truth for all money. The frontend and Supabase never decide balances, votes, or releases.

### 4.1 Accounts (all PDAs, typed Anchor accounts)

- **Config** `["config"]`: `admin` (Pubkey), `accepted_mint` (Pubkey), `min_funding_secs` (i64), `max_funding_secs` (i64), `milestone_submission_secs` (i64), `voting_secs` (i64), `quorum_bps` (u16), `max_resubmissions` (u8), `bump` (u8).
  - Production defaults: `quorum_bps = 2000` (20% of raised weight), `max_resubmissions = 1`, `milestone_submission_secs = 30 days`, `voting_secs = 7 days`. Devnet demo config uses `60–180` seconds.
- **Project** `["project", creator, id_le]`: `creator`, `mint`, `vault`, `id` (u64), `goal` (u64), `raised` (u64), `released_total` (u64), `refunded_total` (u64), `refund_pool` (u64), `refunded_count` (u32), `backer_count` (u32), `funding_deadline` (i64), `next_milestone_deadline` (i64), `milestone_count` (u8), `milestone_bps: [u16; 5]` (sum `10_000`), `released_count` (u8), `current_attempt` (u8), `status` (enum), `metadata_hash: [u8; 32]`, `bump` (u8).
- **Vault** `["vault", project]`: Classic SPL token account, `authority = Project PDA`, `mint = accepted_mint`.
- **BackerRecord** `["backer", project, backer]`: `amount` (u64), `refunded` (bool), `bump` (u8).
- **Milestone** `["milestone", project, index]`: `evidence_hash: [u8; 32]`, `evidence_uri` (String, ≤ 200 chars), `voting_deadline` (i64), `approve_weight` (u64), `reject_weight` (u64), `attempt` (u8), `status` (`Pending` / `Voting` / `Passed` / `Rejected` / `Expired`), `bump` (u8). Initialized on first submission (`attempt == 0`) for `index == project.released_count`.
- **VoteRecord** `["vote", project, index, attempt, backer]`: `approve` (bool), `weight` (u64), `bump` (u8). Its PDA existence blocks a second vote in that `(index, attempt)`.

### 4.2 Status machine

`Funding → Active → Completed`, and `Funding | Active → Failed`. A terminal status (`Completed` or `Failed`) never reverts. Every instruction asserts the exact status it requires.

### 4.3 Instructions & Events

Emit typed Anchor `#[event]` logs on every state-changing instruction.

1. `initialize_config(params)` — admin only, once (`init`). Validates `accepted_mint` is owned by classic SPL Token (`spl_token::ID`), `min_funding_secs > 0`, `max_funding_secs >= min_funding_secs`, `milestone_submission_secs > 0`, `voting_secs > 0`, `1 <= quorum_bps <= 10_000`.
2. `update_config(params)` — `has_one = admin` on `Config`; updates timing/quorum/resubmission parameters (and optionally `accepted_mint` for future projects) with the same bounds checks.
3. `create_project(id, goal, funding_secs, milestone_bps, metadata_hash)` — validates `goal > 0`, `1 <= milestone_count <= 5`, active `milestone_bps` sum to `10_000` with each active tranche `>= 500` (and unused slots `0`), `min_funding_secs <= funding_secs <= max_funding_secs`. Initializes `Project` (`status = Funding`) and `Vault`.
4. `fund_project(amount)` — requires `status == Funding`, `clock.unix_timestamp < funding_deadline`, `amount > 0`, `backer != project.creator`. Executes `token::transfer_checked` from backer's token account to `Vault`. Initializes or updates `BackerRecord` (incrementing `backer_count` only when `backer_record.amount == 0` prior to deposit) using checked math.
5. `close_funding` — permissionless when `status == Funding` and `clock.unix_timestamp >= funding_deadline`. If `raised >= goal`: sets `status = Active`, `current_attempt = 0`, and `next_milestone_deadline = clock.unix_timestamp + config.milestone_submission_secs`. Else: sets `status = Failed` and `refund_pool = raised`.
6. `submit_milestone(evidence_hash, evidence_uri)` — `has_one = creator`, requires `status == Active`, `evidence_uri.len() <= 200`, `released_count < milestone_count`. Operates on milestone `index = project.released_count`:
   - If `current_attempt == 0`: initializes `Milestone` PDA (`attempt = 0`).
   - If `current_attempt > 0`: requires existing `Milestone.status` is `Rejected` or `Expired` and `current_attempt <= config.max_resubmissions`; updates `Milestone` (`attempt = current_attempt`).
   - Sets `status = Voting`, resets `approve_weight = 0`, `reject_weight = 0`, sets `voting_deadline = clock.unix_timestamp + config.voting_secs`.
7. `vote_on_milestone(approve)` — requires `project.status == Active`, `milestone.status == Voting`, `clock.unix_timestamp < milestone.voting_deadline`, `voter != project.creator`, `backer_record.amount > 0`. Initializes `VoteRecord` PDA (`["vote", project, released_count, milestone.attempt, voter]`) and adds `backer_record.amount` to `approve_weight` or `reject_weight`. Weights are final once funding closes.
8. `finalize_vote` — permissionless when `project.status == Active` and `milestone.status == Voting`. Evaluates rules in Section 4.4 (early pass/reject allowed before deadline; quorum/majority evaluated at or after `voting_deadline`). If `Rejected` or `Expired`, increments `project.current_attempt` and refreshes `next_milestone_deadline = clock.unix_timestamp + config.milestone_submission_secs`.
9. `release_funds` — permissionless when `project.status == Active` and `milestone.status == Passed` (and not yet released). Validates `creator_token_account.mint == project.mint` and `creator_token_account.owner == project.creator`. Computes tranche `i = released_count`, signs with `Project` PDA seeds, transfers tranche via `transfer_checked`, updates `released_total`, increments `released_count`, resets `current_attempt = 0`. If `released_count == milestone_count`, sets `project.status = Completed`; else sets `next_milestone_deadline = clock.unix_timestamp + config.milestone_submission_secs`.
10. `mark_project_failed` — permissionless when `project.status == Active` and either:
    - `(milestone.status == Rejected || milestone.status == Expired)` and `project.current_attempt > config.max_resubmissions`, OR
    - `milestone` is not currently `Voting` and `clock.unix_timestamp > project.next_milestone_deadline` (creator missed submission/resubmission deadline).
    Sets `project.status = Failed` and `project.refund_pool = raised - released_total`.
11. `refund_backer` — requires `project.status == Failed`, `backer_record.amount > 0`, `!backer_record.refunded`. Computes refund via Section 4.5. Marks `backer_record.refunded = true`, updates `refunded_total` and `refunded_count`. If `refund_amount > 0`, transfers from `Vault` to backer's token account (`mint == project.mint`, `owner == backer`) signed by `Project` PDA.

### 4.4 Voting rules (configurable)

- **Early pass:** `approve_weight * 2 > raised` → `Passed` immediately (even before `voting_deadline`).
- **Early reject:** `reject_weight * 2 >= raised` → `Rejected` immediately (even before `voting_deadline`).
- **At or after `voting_deadline`:** If `(approve_weight + reject_weight) * 10_000 >= quorum_bps * raised`, strict majority of votes cast decides (`approve_weight > reject_weight` → `Passed`, else `Rejected` so ties reject). Otherwise `Expired`.
- **Resubmission:** On `Rejected` or `Expired`, creator may resubmit while `current_attempt <= max_resubmissions`. Setting `max_resubmissions = 0` reproduces strict "single rejection fails the project" behavior. Record this rationale in `docs/DECISIONS.md`.

### 4.5 Tranches and refunds

- **Tranche `i`:** `floor(raised * milestone_bps[i] / 10_000)`. Final milestone (`i == milestone_count - 1`) releases `raised - released_total` so rounding dust is never stranded.
- **Backer refund:** `floor(backer.amount * refund_pool / raised)`. The last claimant (`refunded_count + 1 == backer_count`) receives `refund_pool - refunded_total`, absorbing all integer dust. If `refund_amount == 0`, skip the SPL transfer CPI while still recording `refunded = true` and incrementing `refunded_count`.
- Use `refund_pool` and program accounting only—never live `vault.amount`. Stray direct transfers to the vault are non-refundable; document this in `docs/security.md`.
- All math uses `u128` intermediates with `checked_*` in `math.rs` with Rust unit and property tests.

### 4.6 Invariants (assert in tests after every step)

- `vault.amount >= raised - released_total - refunded_total` (strict `==` when no stray tokens are sent)
- `released_total + refunded_total <= raised`
- Every backer receives at most one refund (`refunded` flips `false → true` once).
- Released tranches are never refunded.
- Status transitions follow Section 4.2 exclusively.

### 4.7 Security checklist (review every item; tests prove each one)

PDA seeds and bumps; account ownership; signer checks; `has_one` and address constraints; classic SPL Token program ID enforcement (Token-2022 rejected); mint and decimals validation; vault authority; creator-only instructions; duplicate vote and double refund; out-of-order milestone progression; repeated finalize or release; deadline boundaries (`timestamp == deadline` vs `deadline - 1`); arithmetic overflow; init and re-init; rounding dust; wrong-project accounts substituted; creator self-funding and self-voting; creator abandonment timeout.

Document known limits in `docs/security.md`: Sybil wallets can split stake across accounts; upgrade authority and `Config.admin` are trust assumptions; the program is unaudited. Never claim otherwise.

---

## 5. BACKEND AND DATA (Supabase)

- **Tables:** `profiles`, `universities`, `student_verifications`, `projects`, `milestones`, `contributions`, `project_updates`, `project_teams`, `user_roles`, `wallet_nonces`. Foreign keys, indexes, unique constraints (`contributions.tx_signature`, `projects.project_pda`, `(projects.creator_wallet, projects.onchain_id)`).
- **RLS:** Enabled on every table. Public `SELECT` on published `projects`, `milestones`, `contributions`, `project_updates`, `project_teams`, `universities`, and public `profiles`. Authenticated users can manage their own `draft` projects and profile fields; all chain-verified state (`status = 'published'`, `contributions`, `student_verifications` approval, `user_roles`) is written exclusively by server routes using `SUPABASE_SERVICE_ROLE_KEY`.
- **Storage:** Buckets `project-covers` (images `<= 5 MB`) and `milestone-evidence` (`<= 20 MB`) with MIME type allowlists and RLS policies.
- **Migrations & Seed:** Migrations in `supabase/migrations/`; realistic campus demo projects in `supabase/seed.sql` marked `is_demo = true`.
- **Chain/DB trust model:**
  - Read money and lifecycle status from chain first. Supabase supplies descriptive metadata only.
  - **Canonical hash rule:** Shared TypeScript utility (`canonicalMetadataHash(payload)`) recursively sorts all object keys lexicographically, trims strings, serializes with `JSON.stringify`, and computes `SHA-256` (32 bytes). `projects.metadata_hash` must equal the on-chain `metadata_hash`. The UI displays a "Metadata verified" badge or a mismatch warning.
  - **Contribution indexing:** `/api/contributions/sync` accepts `tx_signature`, fetches the finalized/confirmed transaction from Solana RPC, verifies program ID, `fund_project` instruction discriminator, `Project` PDA, `Vault`, mint, and transferred token amount, then idempotently upserts `contributions`. Include `scripts/devnet/reconcile.ts` to rebuild rows from on-chain `BackerRecord` accounts.
  - Rate-limit mutating server routes and re-validate all payloads server-side with Zod.

---

## 6. AUTH AND CAMPUS VERIFICATION

- **Email auth (P0):** Supabase email OTP or magic link. Gates profile creation, project drafts, and publishing. Transactions always require a connected Solana wallet signature; in P0, record the verified `creator_wallet` from the on-chain `create_project` transaction.
- **Wallet auth (P1):** Server-issued single-use nonce (`wallet_nonces`), wallet signs message, server verifies Ed25519 signature and links wallet to `profiles`. Never trust an unsigned client wallet address.
- **Student verification (P1):** Per-university domain allowlist (seed with configurable Nigerian and global universities including `.edu.ng` domains such as `futminna.edu.ng`, `abu.edu.ng`, `unilag.edu.ng`, `ui.edu.ng`), OTP to institutional email, plus manual admin review queue gated by `user_roles`. Verification documents stay in private storage and are never publicly exposed.

---

## 7. TRANSACTION UX (reliability rules)

- Simulate transactions before sending. Handle blockhash expiry with one safe retry using a fresh blockhash; never double-submit.
- Map errors to plain messages: wallet rejected, insufficient SOL for fees/rent, insufficient Demo USD balance, wrong network (non-Devnet), RPC failure, and all custom Anchor error codes mapped to readable explanations.
- Show `Pending → Confirmed → Finalized` states with a Devnet Solana Explorer link. Refetch on-chain accounts after confirmation; never optimistically fake balances or statuses.
- Detect wrong wallet network and prompt clearly. Display live SOL and Demo USD balances in the wallet pill.

---

## 8. TESTING

**Program (mandatory, LiteSVM with clock warp):** Cover:

- `initialize_config` & `update_config` (valid, unauthorized, invalid bounds, Token-2022 mint rejected).
- `create_project` (valid, zero goal, invalid bps sum, tranche `< 500` bps, out-of-range duration).
- `fund_project` (single backer, multiple backers, repeat backer top-up, wrong mint, at/after deadline, creator self-fund rejected).
- `close_funding` (goal met → `Active`, goal missed → `Failed`, before deadline rejected).
- `submit_milestone` (valid, non-creator rejected, out-of-order rejected, while already voting rejected).
- `vote_on_milestone` (approve, reject, duplicate vote rejected, at/after deadline rejected, non-backer rejected, creator self-vote rejected).
- `finalize_vote` (early pass, early reject, quorum met pass, quorum missed expired, exact tie rejects).
- `release_funds` (exact tranche math, double release rejected, unapproved milestone rejected, final milestone absorbs dust, transitions to `Completed`).
- Resubmission within limit, exhaustion beyond `max_resubmissions`, and abandonment past `next_milestone_deadline`.
- `mark_project_failed` & `refund_backer` (full refund on missed goal, partial pro-rata refund after mid-project failure, double refund rejected, last claimant sweeps dust, zero-floor tiny backer handled cleanly).
- Assert Section 4.6 invariants after every state transition and test exact boundary timestamps (`deadline - 1` vs `deadline`).

**App:** Vitest for shared Zod schemas, canonical `metadata_hash` determinism, tranche/refund preview math, and Anchor error mapping. One Playwright happy path (`connect → create → fund → submit → vote → release`) using a test-only keypair wallet adapter enabled via `NEXT_PUBLIC_E2E_WALLET=true`. Verify responsive layout at `375px` mobile viewport.

**Quality gates before "done":** `anchor build`, `anchor test`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` all pass. Fix root causes; never silence errors.

---

## 9. DEVNET DEPLOYMENT

Deploy the program to Devnet, run `initialize_config` with the Demo USD mint and short demo timings (`min_funding_secs = 30`, `milestone_submission_secs = 300`, `voting_secs = 60`, `quorum_bps = 2000`, `max_resubmissions = 1`), and record the Program ID, Config PDA, Demo USD Mint, and transaction signatures in `docs/EVIDENCE.md`. Use a deploy keypair in `.keys/` funded via faucet/airdrop, and fund test wallets from the deployer wallet to avoid Devnet airdrop rate limits.

---

## 10. DEMO MODE AND SCRIPT

- `scripts/devnet/mint-demo-usd.ts`: Creates the 6-decimal Demo USD mint (or reuses existing from `.env`) and mints test balances to creator and backer keypairs in `.keys/`.
- `scripts/devnet/demo.ts`: Uses unique `u64` project IDs and waits dynamically (`deadline - clusterTime + 5s`) so runs never fail on clock skew or PDA collisions. Prints Explorer links for two live scenarios:
  1. **Project A (Success):** Create 2-milestone project → 3 backers fund to goal → `close_funding` → Milestone 1 submit, vote pass, release → Milestone 2 submit, vote pass, release → `Completed`.
  2. **Project B (Failure & Pro-Rata Dust Refund):** Create 2-milestone project → 3 backers fund with uneven amounts (`33, 33, 34` units) → Milestone 1 passes & releases 50% → Milestone 2 rejected past `max_resubmissions` → `mark_project_failed` → all 3 backers refund pro-rata, proving last claimant sweeps rounding dust and vault drains to `0`.
- Write `docs/DEMO.md`: A 3-minute pitch script (problem, live funding, milestone evidence, stake-weighted vote, tranche release, failed project pro-rata refund) plus a fallback plan with pre-recorded Explorer signatures.

---

## 11. PHASES

1. **Assess:** Inspect repo, produce short technical/security assessment, pin versions in `docs/versions.md`, initialize `docs/DECISIONS.md` and `PROGRESS.md`.
2. **Program:** Implement `state/`, `instructions/`, `math.rs`, `events.rs`, `errors.rs`, and full LiteSVM test suite with invariants. Nothing downstream starts until `anchor build && anchor test` passes.
3. **Backend:** Supabase migrations, RLS policies, storage buckets, shared Zod + canonical hash library, server API routes, reconcile script.
4. **Frontend:** App shell, design system, `/`, `/explore`, `/projects/[id]`, `/projects/create`, `/auth/*`.
5. **Integration:** Typed Anchor client, wallet provider, transaction reliability layer, live on-chain state and Escrow Panel in UI.
6. **Verify & Deploy:** Run all gates, deploy to Devnet, initialize config, execute multi-wallet lifecycle, record proof in `docs/EVIDENCE.md`.
7. **Demo:** `mint-demo-usd.ts`, `demo.ts`, `seed.sql`, `docs/DEMO.md`, `docs/security.md`, `README.md`.
8. **P1 / P2:** Implement in priority order if time remains.

---

## 12. HARD RULES

1. No fake transactions, signatures, or balances. No hardcoded stats.
2. No non-functional buttons. Unbuilt P1/P2 features are hidden or explicitly labeled "Coming soon", never faked.
3. No security-sensitive code without tests.
4. No secrets, `.keys/`, or service-role keys in git or client bundles.
5. No incompatible SDK versions. No silent error swallowing.
6. No mainnet. No audit or production-safety claims.
7. Do not claim deployment or test success without recorded command output or signatures in `docs/EVIDENCE.md`.
8. Typed, modular, documented code.

---

## 13. DEFINITION OF DONE (each item verifiable)

- [ ] `anchor build && anchor test` green; all Section 8 cases pass with invariants asserted.
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` green.
- [ ] Program deployed to Devnet; Program ID, Config PDA, Mint, and deploy signature in `docs/EVIDENCE.md`.
- [ ] `pnpm demo:devnet` completes both Project A and Project B scenarios and prints Explorer links.
- [ ] In the UI: register, connect wallet, create project (real PDA), fund with Demo USD, submit evidence, vote, finalize, release, and refund a failed project.
- [ ] UI numbers match on-chain accounts (spot-checked and recorded in `docs/EVIDENCE.md`).
- [ ] `README.md` covers setup, env, test, deploy, and demo; `docs/security.md` lists limits and the unaudited notice.
- [ ] Any remaining limitations are documented honestly in `PROGRESS.md`.

---

## 14. SPEC AMENDMENTS (v4 — OVERRIDES EARLIER SECTIONS)

All rules in this section supersede conflicting text in Sections 1–13.

### 14.1 Program State & Rule Snapshotting

- **Config (`["config"]`):** Add `min_contribution: u64` (must be `>= 1`; demo default `1_000_000` = `1.00 Demo USD`).
- **Project (`["project", creator, id_le]`):**
  - Add `milestone_state: MilestoneState` (`AwaitingSubmission`, `Voting`, `Passed`, `Rejected`, `Expired`).
  - Snapshot governance rules at `create_project`: `min_contribution: u64`, `milestone_submission_secs: i64`, `voting_secs: i64`, `quorum_bps: u16`, `max_resubmissions: u8`. All downstream instructions (`fund_project`, `close_funding`, `submit_milestone`, `resubmit_milestone`, `finalize_vote`, `release_funds`, `mark_project_failed`) read these fields from `Project` rather than `Config`.
- **Milestone (`["milestone", project, index]`):** Add `Released` to `MilestoneStatus` (`Voting`, `Passed`, `Rejected`, `Expired`, `Released`). Keep `Project.milestone_state` and `Milestone.status` synchronized on every transition:
  - `close_funding` (goal met): `Project.milestone_state = AwaitingSubmission`.
  - `submit_milestone` / `resubmit_milestone`: `Milestone.status = Voting`, `Project.milestone_state = Voting`.
  - `finalize_vote`: sets both `Milestone.status` and `Project.milestone_state` to `Passed`, `Rejected`, or `Expired`.
  - `release_funds`: sets `Milestone.status = Released`, increments `released_count`, resets `current_attempt = 0`, and sets `Project.milestone_state = AwaitingSubmission` (or marks `Project.status = Completed` on the final milestone).

### 14.2 Instruction Updates

- **`fund_project(amount)`:** Require `amount >= project.min_contribution` (blocks 1-unit dust Sybils from inflating `backer_count` and vote records).
- **`submit_milestone(evidence_hash, evidence_uri)`:** For first submission only (`project.current_attempt == 0` and `project.milestone_state == AwaitingSubmission`). Uses Anchor `init` on `Milestone` (`["milestone", project, released_count]`). Never uses `init_if_needed`.
- **`resubmit_milestone(evidence_hash, evidence_uri)`:** Separate instruction for retries (`project.current_attempt >= 1`, `project.current_attempt <= project.max_resubmissions`, and `project.milestone_state` is `Rejected` or `Expired`). Uses `#[account(mut)]` on the existing `Milestone` PDA.
- **`mark_project_failed`:** Permissionless when `project.status == Active` and either:
  1. `project.milestone_state` is `Rejected` or `Expired` AND `project.current_attempt > project.max_resubmissions`, OR
  2. `project.milestone_state` is `AwaitingSubmission`, `Rejected`, or `Expired` AND `clock.unix_timestamp > project.next_milestone_deadline`.
  `Voting` and `Passed` are both exempt from timeout failure so approved milestones cannot be griefed before `release_funds`. Does not require passing a `Milestone` account.

### 14.3 Mint Freeze Authority

- `scripts/devnet/mint-demo-usd.ts` MUST create the Demo USD mint with `freezeAuthority = null`.
- `docs/security.md` must document that third-party stablecoins with a freeze authority (such as Circle Devnet USDC) carry external freeze risk on the escrow vault.

### 14.4 Canonical Hashing, Draft Locking & Evidence Manifests

- **Canonical JSON (`canonicalSerialize`):**
  1. Normalize all strings with `String.prototype.normalize("NFC")` and trim outer whitespace where specified by schema.
  2. Reject floating-point numbers, `NaN`, and `Infinity` (only safe integers or decimal strings allowed; all `u64` fields such as `projectIdU64` and base-unit amounts MUST be encoded as decimal strings).
  3. Recursively sort object keys lexicographically by UTF-16 code units; preserve array order; omit `undefined` object properties.
  4. Serialize with compact `JSON.stringify` (no extra whitespace) and hash UTF-8 bytes with `SHA-256`.
  5. Ship shared test vectors in `tests/fixtures/canonical-hash-vectors.json` verified by both Vitest and Rust/Anchor tests.
- **Draft Lock & Publish Verification:**
  - Issuing `{ projectIdU64, metadataHashHex }` sets `projects.status = 'locked'` so the draft cannot be mutated before chain creation. Provide `POST /api/projects/[id]/unlock` (verifying no on-chain `Project` PDA exists) if the creator needs to edit before publishing.
  - `POST /api/projects/[id]/publish` fetches the confirmed on-chain `Project` account via RPC and verifies `creator`, `mint`, `goal`, `milestone_count`, `milestone_bps`, and `metadata_hash` all match the locked DB record before flipping `status = 'published'`.
- **Evidence Manifest:**
  - Uploaded evidence files are hashed individually (`sha256`), stored in `milestone-evidence`, and bundled into a canonical JSON manifest `{ projectPda, milestoneIndex, attempt, summary, files: [{ path, sha256, sizeBytes, mimeType }] }`.
  - The server recomputes `evidence_hash = SHA256(canonicalSerialize(manifest))` and persists the manifest alongside the `milestones` row so anyone can verify `evidence_hash` against `evidence_uri`.

### 14.5 Phase 2 Split

- **Phase 2a (Core Escrow & Funding):** `state/`, `math.rs` (with unit + property tests), `errors.rs`, `events.rs`, `initialize_config`, `update_config`, `create_project`, `fund_project`, `close_funding`, plus LiteSVM tests and invariants. Commit once green.
- **Phase 2b (Milestones, Governance & Refunds):** `submit_milestone`, `resubmit_milestone`, `vote_on_milestone`, `finalize_vote`, `release_funds`, `mark_project_failed`, `refund_backer`, plus full LiteSVM lifecycle, boundary, and invariant tests. Commit once `anchor build && anchor test` passes.
