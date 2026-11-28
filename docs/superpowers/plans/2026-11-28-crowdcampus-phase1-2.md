# CrowdCampus Phase 1–2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Install a pinned Solana/Anchor toolchain, scaffold the CrowdCampus repo, and ship a green `anchor build && anchor test` for the full milestone-escrow program (Phase 2a + 2b) with LiteSVM clock-warp tests and invariants.

**Architecture:** Greenfield Anchor workspace at `/home/virus/crowdcampus`. Modular program (`state/`, `instructions/`, `math.rs`, `events.rs`, `errors.rs`). Money and lifecycle live only on-chain; TypeScript app/backend come in later phases (separate plans). Tests are TypeScript LiteSVM suites driven by `Anchor.toml` `[scripts] test`, with `setClock` for exact deadline boundaries.

**Tech Stack:** Anchor **0.32.1** (`anchor-lang`, `anchor-spl`, CLI, `@coral-xyz/anchor`), Solana CLI **2.2.x** (AVM-resolved for 0.32), `@solana/web3.js` **1.x**, `@solana/spl-token`, `litesvm` + `anchor-litesvm` (versions pinned in Task 1 after a smoke test), pnpm, TypeScript strict, mocha/chai for program tests.

**Spec:** Master Build Spec v3 + §14 Amendments (inline in the user message). This plan argues only Phase 1 + Phase 2 (§14.5). Phases 3–8 get their own plans after this green bar.

**Execution:** Native (inline) via superpowers:executing-plans.

## Global Constraints

- Devnet only; no mainnet; no real funds; no audit claims.
- Classic SPL Token only (`Program<'info, Token>`); reject Token-2022 mints.
- One accepted mint in `Config`; demo mint is 6-decimal “Demo USD”, `freezeAuthority = null`.
- All money math: `u128` intermediates, `checked_*` in `math.rs`.
- Never `init_if_needed` on `Milestone`.
- Snapshot governance on `Project` at `create_project` (§14.1); downstream reads from `Project`, not `Config`.
- `fund_project`: `amount >= project.min_contribution`.
- `submit_milestone` only when `current_attempt == 0` && `milestone_state == AwaitingSubmission`.
- `resubmit_milestone` separate; requires `1 <= current_attempt <= max_resubmissions` and state `Rejected|Expired`.
- Status machine: `Funding → Active → Completed`, and `Funding|Active → Failed` only; terminals never revert.
- Tranche final index: `raised - released_total` (dust absorbed).
- Refund: `floor(amount * refund_pool / raised)`; last claimant (`refunded_count+1 == backer_count`) gets remainder; zero refund skips CPI but still marks refunded.
- Early pass: `approve*2 > raised`; early reject: `reject*2 >= raised`; at/after deadline: quorum `(a+r)*10_000 >= quorum_bps*raised` then strict majority (ties reject), else `Expired`.
- `mark_project_failed` per §14.2 (no `Milestone` account required; `Voting`/`Passed` exempt from timeout).
- Terminal statuses never revert; every instruction asserts exact required status.
- No secrets/`.keys/` in git; `.gitignore` from Task 1.
- Do not claim “done” without command output in `docs/EVIDENCE.md`.
- Spec stop-loss: two failed fix attempts → flag + `PROGRESS.md` + move on.

## Review Focus

1. **Deadline boundaries (`timestamp == deadline` vs `deadline - 1`)** — fund/vote/submit must use `<` vs `>=` exactly as spec; pin with `setClock` tests in Tasks 6 and 8.
2. **Last-claimant dust sweep + zero-floor refunds** — integer remainder and `refund == 0` skip-CPI paths; pin in Task 11 with uneven `33/33/34`-style amounts.
3. **Double vote / double refund / re-init** — PDA existence and `refunded` flip; pin Tasks 8 and 11.
4. **Creator self-fund / self-vote / wrong mint / Token-2022** — pin Tasks 6, 8.
5. **Snapshot vs Config drift** — after `update_config`, an in-flight project must keep old rules; pin Task 8.

---

### Task 1: Toolchain, repo scaffold, Phase 1 docs

**Files:**
- Create: `/home/virus/crowdcampus/` (git repo root)
- Create: `docs/versions.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/EVIDENCE.md`, `docs/assessment.md`
- Create: `.gitignore`, `.env.example`
- Create: Anchor workspace via `anchor init` then adapt layout to spec §2

**Interfaces:**
- Produces: repo root; `anchor --version` / `solana --version` recorded; `pnpm` available; `docs/DECISIONS.md` entry **D1** (version pin).

- [ ] **Step 1: Install Solana CLI + Anchor 0.32.1 + pnpm**

```bash
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
cargo install --git https://github.com/coral-xyz/anchor avm --force
avm install 0.32.1 && avm use 0.32.1
corepack enable && corepack prepare pnpm@latest --activate
# Record exact `solana --version`, `anchor --version`, `rustc --version`, `node --version`, `pnpm --version`
```

Expected: all four commands print versions; paste into `docs/versions.md`.

- [ ] **Step 2: Choose LiteSVM pair and prove it loads a hello program**

In a throwaway dir under `/tmp/opencode`, create a minimal Anchor 0.32 program, `anchor build`, then add TS deps until `new LiteSVM()` + `addProgramFromFile` + a trivial tx succeeds. Pin exact versions of `litesvm`, `anchor-litesvm`, `@coral-xyz/anchor`, `@solana/web3.js`, `@solana/spl-token` in `docs/versions.md`.

Expected: one successful in-process tx; versions written down. If `anchor-litesvm` fails to load the `.so`, fall back to raw `litesvm` + manual instruction encoding and record **D2**.

- [ ] **Step 3: Scaffold `/home/virus/crowdcampus`**

```bash
mkdir -p /home/virus/crowdcampus && cd /home/virus/crowdcampus
git init
anchor init crowdcampus --no-git   # then flatten: program name `crowdcampus`
# Restructure to spec §2:
# programs/crowdcampus/src/{lib.rs,state/,instructions/,errors.rs,math.rs,events.rs}
# tests/  app/  supabase/{migrations,seed.sql}  scripts/devnet/  docs/
# .keys/ gitignored; target/ gitignored
```

Write `.gitignore`: `target/`, `node_modules/`, `.keys/`, `.env`, `.env.local`, `test-ledger/`, `.anchor/`.

Write `.env.example` keys (no values): `RPC_URL`, `PROGRAM_ID`, `ACCEPTED_MINT`, `NEXT_PUBLIC_*`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL`.

- [ ] **Step 4: Phase 1 documentation**

- `docs/assessment.md`: greenfield; no prototype `lib.rs`; risks (toolchain install, Devnet airdrops, Supabase not yet provisioned).
- `docs/DECISIONS.md` **D1**: Anchor/`@coral-xyz/anchor` **0.32.1** + Solana CLI 2.2.x — reason: spec requires one compatible set including `@coral-xyz/anchor`; that package’s latest is 0.32.1. Alternative rejected: Anchor 1.2.2 (TS moved to `@anchor-lang/core`, breaks specified stack).
- `docs/DECISIONS.md` **D2**: (fill from Step 2).
- `docs/PROGRESS.md`: Phase 1 status, commands run, next = Phase 2a.
- `docs/EVIDENCE.md`: paste version command outputs.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore(phase1): scaffold repo, pin toolchain, init docs"
```

---

### Task 2: Program skeleton — IDs, errors, events, Config/Project types

**Files:**
- Create: `programs/crowdcampus/src/lib.rs` (declare_id, `#[program]` module wiring stubs)
- Create: `programs/crowdcampus/src/errors.rs`
- Create: `programs/crowdcampus/src/events.rs`
- Create: `programs/crowdcampus/src/state/mod.rs`, `config.rs`, `project.rs`, `milestone.rs`, `backer.rs`, `vote.rs`
- Create: `programs/crowdcampus/src/math.rs` (empty public API shell)
- Create: `Anchor.toml` update (`[programs]`, `[scripts] test`)
- Test: `programs/crowdcampus/Cargo.toml` unit test stub for math

**Interfaces:**

Produces (exact names later tasks import):

```rust
// errors.rs
#[error_code]
pub enum CrowdError {
    Unauthorized,            // 6000
    InvalidConfigBounds,     // 6001
    UnsupportedMint,         // 6002
    InvalidGoal,             // 6003
    InvalidMilestoneCount,   // 6004
    InvalidMilestoneBps,     // 6005
    FundingDurationOutOfRange, // 6006
    ProjectNotFunding,       // 6007
    FundingClosed,           // 6008
    FundingDeadlinePassed,   // 6009
    BelowMinContribution,    // 6010
    CreatorCannotFund,       // 6011
    ProjectNotActive,       // 6012
    ProjectTerminal,         // 6013
    NotCreator,              // 6014
    InvalidSubmissionState,  // 6015
    EvidenceUriTooLong,      // 6016
    MilestonesExhausted,     // 6017
    ResubmissionLimit,       // 6018
    VotingNotOpen,           // 6019
    VotingDeadlinePassed,    // 6020
    NotABacker,              // 6021
    CreatorCannotVote,       // 6022
    VoteNotFinalizable,      // 6024
    MilestoneNotPassed,      // 6025
    AlreadyReleased,         // 6026
    InvalidCreatorToken,     // 6027
    CannotMarkFailed,        // 6028
    NotFailed,               // 6029
    AlreadyRefunded,         // 6030
    NothingToRefund,         // 6031
    InvalidVaultMint,        // 6032
    ArithmeticOverflow,      // 6033
}

pub enum ProjectStatus { Funding, Active, Completed, Failed }           // u8 0..3
pub enum MilestoneState { AwaitingSubmission, Voting, Passed, Rejected, Expired } // 0..4
pub enum MilestoneStatus { Pending, Voting, Passed, Rejected, Expired, Released } // 0..5

// events.rs — one #[event] per instruction:
// ConfigInitialized, ConfigUpdated, ProjectCreated, ProjectFunded, FundingClosed,
// MilestoneSubmitted, MilestoneResubmitted, VoteCast, VoteFinalized,
// FundsReleased, ProjectMarkedFailed, RefundClaimed
```

```rust
// state/config.rs — seeds ["config"]
pub struct Config {
    pub admin: Pubkey,
    pub accepted_mint: Pubkey,
    pub min_funding_secs: i64,
    pub max_funding_secs: i64,
    pub milestone_submission_secs: i64,
    pub voting_secs: i64,
    pub quorum_bps: u16,
    pub max_resubmissions: u8,
    pub min_contribution: u64,
    pub bump: u8,
}

// state/project.rs — seeds ["project", creator.as_ref(), &id.to_le_bytes()]
pub struct Project {
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub id: u64,
    pub goal: u64,
    pub raised: u64,
    pub released_total: u64,
    pub refunded_total: u64,
    pub refund_pool: u64,
    pub refunded_count: u32,
    pub backer_count: u32,
    pub funding_deadline: i64,
    pub next_milestone_deadline: i64,
    pub milestone_count: u8,
    pub milestone_bps: [u16; 5],
    pub released_count: u8,
    pub current_attempt: u8,
    pub status: ProjectStatus,
    pub milestone_state: MilestoneState,
    pub metadata_hash: [u8; 32],
    pub min_contribution: u64,
    pub milestone_submission_secs: i64,
    pub voting_secs: i64,
    pub quorum_bps: u16,
    pub max_resubmissions: u8,
    pub bump: u8,
}

// backer.rs — seeds ["backer", project, backer]
pub struct BackerRecord { pub amount: u64, pub refunded: bool, pub bump: u8 }

// milestone.rs — seeds ["milestone", project, &index.to_le_bytes()]
pub struct Milestone {
    pub evidence_hash: [u8; 32],
    pub evidence_uri: String,
    pub voting_deadline: i64,
    pub approve_weight: u64,
    pub reject_weight: u64,
    pub attempt: u8,
    pub status: MilestoneStatus,
    pub bump: u8,
}

// vote.rs — seeds ["vote", project, &index.to_le_bytes(), &attempt.to_le_bytes(), voter]
pub struct VoteRecord { pub approve: bool, pub weight: u64, pub bump: u8 }
```

- [ ] **Step 1:** Write `errors.rs`, enums, events, state modules
- [ ] **Step 2:** Wire `lib.rs` with `declare_id!` and `#[program]`
- [ ] **Step 3:** `cargo check -p crowdcampus` OK (full `anchor build` after Task 3)
- [ ] **Step 4:** Commit `feat(program): state types, errors, events skeleton`

---

### Task 3: `math.rs` with unit + property tests (TDD)

**Files:**
- Create/Modify: `programs/crowdcampus/src/math.rs`
- Test: same file `#[cfg(test)] mod tests`

**Interfaces:**

```rust
pub fn tranche_amount(raised: u64, bps: u16, index: u8, milestone_count: u8, released_total: u64) -> Result<u64, CrowdError>;
pub fn pro_rata_refund(backer_amount: u64, refund_pool: u64, raised: u64) -> Result<u64, CrowdError>;
pub fn sum_bps(bps: &[u16]) -> Result<u16, CrowdError>;
```

- [ ] Step 1: failing tests (tranche edges, overflow, sum_bps)
- [ ] Step 2: run → FAIL
- [ ] Step 3: implement with `u128` + `checked_*`
- [ ] Step 4: run → PASS
- [ ] Step 5: commit

---

### Task 4: Phase 2a — `initialize_config`, `update_config`

**Files:**
- Create: `instructions/mod.rs`, `initialize_config.rs`, `update_config.rs`
- Modify: `lib.rs`
- Test: `tests/common/mod.ts` (LiteSVM harness), `tests/config.ts`

**Interfaces:**
- Produces: `initialize_config`, `update_config` (`has_one = admin` on update).
- Validation: mint owner == `spl_token::ID`; `min_funding_secs > 0`; `max >= min`; `milestone_submission_secs > 0`; `voting_secs > 0`; `1 <= quorum_bps <= 10_000`; `min_contribution >= 1`.

Harness exports:

```ts
export function createContext(): {
  svm: LiteSVM; program: Program<Crowdcampus>; admin: Keypair;
  mint: PublicKey; setUnixTimestamp(t: number): void;
  createAta(owner: PublicKey): PublicKey; mintTo(ata: PublicKey, amount: bigint): void;
}
```

Demo test defaults: `min_funding_secs=60`, `max_funding_secs=86400`, `milestone_submission_secs=300`, `voting_secs=60`, `quorum_bps=2000`, `max_resubmissions=1`, `min_contribution=1_000_000`.

- [ ] Steps: failing tests → FAIL → implement → PASS → commit

---

### Task 5: Phase 2a — `create_project`

```rust
pub fn create_project(ctx: Context<CreateProject>, id: u64, goal: u64, funding_secs: i64, milestone_bps: [u16; 5], metadata_hash: [u8; 32]) -> Result<()>
// seeds project=["project", creator, id_le]; vault=["vault", project]
```

Rules: `goal > 0`; milestone_count = contiguous nonzero prefix of bps; sum `== 10_000`; each active `>= 500`; funding duration from Config; snapshot governance onto Project; `status=Funding`.

- [ ] Steps: failing tests → FAIL → implement → PASS → commit

---

### Task 6: Phase 2a — `fund_project` + `close_funding`

```rust
pub fn fund_project(ctx: Context<FundProject>, amount: u64) -> Result<()>
// amount >= project.min_contribution; backer != creator; now < funding_deadline
// backer_count++ only when prior amount == 0

pub fn close_funding(ctx: Context<CloseFunding>) -> Result<()>
// permissionless; now >= funding_deadline
// raised >= goal → Active + next deadline; else Failed + refund_pool = raised
```

- [ ] Steps: failing tests (boundaries, self-fund, min contribution) → FAIL → implement → PASS → Phase 2a gate `anchor build && anchor test` → commit

---

### Task 7: Phase 2b — `submit_milestone` + `resubmit_milestone`

```rust
pub fn submit_milestone(...) // first only: attempt==0, AwaitingSubmission, init Milestone
pub fn resubmit_milestone(...) // attempt in 1..=max, state Rejected|Expired, mut existing
```

- [ ] Steps: TDD → commit

---

### Task 8: Phase 2b — `vote_on_milestone` + `finalize_vote`

```rust
pub fn vote_on_milestone(ctx, approve: bool) // VoteRecord PDA blocks dupes; weight = backer.amount
pub fn finalize_vote(ctx) // early pass/reject; quorum+majority at deadline; sync milestone_state
```

- [ ] Steps: TDD including snapshot-drift test → commit

---

### Task 9: Phase 2b — `release_funds`

- Tranche via `math::tranche_amount`; final absorbs dust; PDA sign vault→creator; Completed on last.

- [ ] Steps: TDD → commit

---

### Task 10: Phase 2b — `mark_project_failed`

- §14.2 rules; no Milestone account; Voting/Passed exempt from timeout.

- [ ] Steps: TDD → commit

---

### Task 11: Phase 2b — `refund_backer` + full lifecycle + boundary suite

- Last-claimant dust; zero refund skips CPI; lifecycle A/B; boundaries.

- [ ] Steps: TDD → full `anchor build && anchor test` green → commit

---

### Task 12: Phase 2 exit gate + docs

- Full gates; EVIDENCE.md; PROGRESS.md; security.md stub; commit.

---

## Out of Scope (later plans)

Phases 3–8 (Supabase, frontend, integration, Devnet deploy, demo, P1/P2).
