// Live devnet demo (spec §10). Two projects, every step a real transaction:
//   A  success: 3 backers fund → close → milestone 1 vote+release → milestone 2 vote+release → Completed
//   B  failure: 33/33/34 → close → M1 passes & releases 50% → M2 rejected twice → failed → pro-rata refunds
// Prints a Solana Explorer link for every transaction and checks the escrow
// invariants after each phase.
//   npx tsx scripts/devnet/demo.mts
import * as anchor from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { createAssociatedTokenAccount, getAccount, mintTo, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  UNIT,
  backerPda,
  configPda,
  connection,
  deployer,
  explorerAddr,
  explorerTx,
  fundSol,
  milestonePda,
  programFor,
  projectPda,
  readDevnet,
  sha256,
  vaultPda,
  votePda,
  waitUntil,
} from "./common.mts";

const info = readDevnet();
if (!info) throw new Error("Run setup.mts first.");
const mint = new PublicKey(info.mint);
const FUNDING_SECS = 90; // headroom for a rate-limited public RPC

let failures = 0;
const log = (s: string) => console.log(s);
async function tx(label: string, p: Promise<string>) {
  const sig = await p;
  log(`  ✓ ${label.padEnd(34)} ${explorerTx(sig)}`);
  return sig;
}
function check(label: string, ok: boolean) {
  log(`  ${ok ? "✓" : "✗"} check: ${label}`);
  if (!ok) failures++;
}

interface Wallet {
  kp: Keypair;
  ata: PublicKey;
  name: string;
}

async function newWallet(name: string, demoUsd: number): Promise<Wallet> {
  const kp = Keypair.generate();
  await fundSol(kp.publicKey, 0.03);
  const ata = await createAssociatedTokenAccount(connection, deployer, mint, kp.publicKey);
  if (demoUsd > 0) await mintTo(connection, deployer, mint, ata, deployer, BigInt(demoUsd * UNIT));
  return { kp, ata, name };
}

const balance = async (a: PublicKey) => Number((await getAccount(connection, a)).amount) / UNIT;

class ProjectRun {
  id = new anchor.BN(Date.now()).add(new anchor.BN(Math.floor(Math.random() * 1000)));
  project: PublicKey;
  vault: PublicKey;
  constructor(public creator: Wallet) {
    this.project = projectPda(creator.kp.publicKey, this.id);
    this.vault = vaultPda(this.project);
  }
  state() {
    return programFor(this.creator.kp).account.project.fetch(this.project) as Promise<any>;
  }
  async create(goal: number, bps: number[], meta: string) {
    const p = programFor(this.creator.kp);
    await tx(
      `create_project (goal ${goal})`,
      p.methods
        .createProject(this.id, new anchor.BN(goal * UNIT), new anchor.BN(FUNDING_SECS), [...bps, 0, 0, 0, 0, 0].slice(0, 5), await sha256(meta))
        .accountsPartial({ creator: this.creator.kp.publicKey, config: configPda(), mint, project: this.project, vault: this.vault })
        .rpc()
    );
  }
  fund(b: Wallet, amount: number) {
    return tx(
      `fund_project ${b.name} ${amount}`,
      programFor(b.kp)
        .methods.fundProject(new anchor.BN(amount * UNIT))
        .accountsPartial({
          backer: b.kp.publicKey,
          project: this.project,
          mint,
          vault: this.vault,
          backerToken: b.ata,
          backerRecord: backerPda(this.project, b.kp.publicKey),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc()
    );
  }
  async close() {
    const s = await this.state();
    await waitUntil(s.fundingDeadline.toNumber(), "the funding deadline");
    return tx("close_funding", programFor(deployer).methods.closeFunding().accountsPartial({ project: this.project }).rpc());
  }
  async submit(evidence: string, resubmit = false) {
    const s = await this.state();
    const idx = s.releasedCount;
    const p = programFor(this.creator.kp);
    const accts = { creator: this.creator.kp.publicKey, project: this.project, milestone: milestonePda(this.project, idx) };
    const m = resubmit ? p.methods.resubmitMilestone(await sha256(evidence), evidence) : p.methods.submitMilestone(await sha256(evidence), evidence);
    return tx(`${resubmit ? "resubmit" : "submit"}_milestone #${idx + 1}`, m.accountsPartial(accts).rpc());
  }
  async vote(b: Wallet, approve: boolean) {
    const s = await this.state();
    const idx = s.releasedCount;
    const m = (await programFor(b.kp).account.milestone.fetch(milestonePda(this.project, idx))) as any;
    return tx(
      `vote ${approve ? "approve" : "reject "} ${b.name}`,
      programFor(b.kp)
        .methods.voteOnMilestone(approve)
        .accountsPartial({
          voter: b.kp.publicKey,
          project: this.project,
          milestone: milestonePda(this.project, idx),
          backerRecord: backerPda(this.project, b.kp.publicKey),
          voteRecord: votePda(this.project, idx, m.attempt, b.kp.publicKey),
        })
        .rpc()
    );
  }
  async finalize() {
    const s = await this.state();
    return tx(
      "finalize_vote",
      programFor(deployer).methods.finalizeVote().accountsPartial({ project: this.project, milestone: milestonePda(this.project, s.releasedCount) }).rpc()
    );
  }
  async release() {
    const s = await this.state();
    return tx(
      `release_funds #${s.releasedCount + 1}`,
      programFor(deployer)
        .methods.releaseFunds()
        .accountsPartial({
          project: this.project,
          milestone: milestonePda(this.project, s.releasedCount),
          mint,
          vault: this.vault,
          creatorToken: this.creator.ata,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc()
    );
  }
  markFailed() {
    return tx("mark_project_failed", programFor(deployer).methods.markProjectFailed().accountsPartial({ project: this.project }).rpc());
  }
  refund(b: Wallet) {
    return tx(
      `refund_backer ${b.name}`,
      programFor(b.kp)
        .methods.refundBacker()
        .accountsPartial({
          backer: b.kp.publicKey,
          project: this.project,
          backerRecord: backerPda(this.project, b.kp.publicKey),
          mint,
          vault: this.vault,
          backerToken: b.ata,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc()
    );
  }
  /** Spec §4.6: vault == raised - released - refunded (no stray tokens in a fresh vault). */
  async invariant(label: string) {
    const s = await this.state();
    const held = await balance(this.vault);
    const expected = (s.raised.toNumber() - s.releasedTotal.toNumber() - s.refundedTotal.toNumber()) / UNIT;
    check(`${label}: vault ${held} == raised − released − refunded (${expected})`, Math.abs(held - expected) < 1e-9);
  }
}

const statusName = (s: any) => Object.keys(s.status)[0];

log(`CrowdCampus devnet demo · program ${info.programId}\nPreparing wallets…`);
// One at a time: parallel setup bursts past the public RPC's rate limit.
const creatorA = await newWallet("creatorA", 0);
const creatorB = await newWallet("creatorB", 0);
const backers: Wallet[] = [];
for (const n of ["ada", "bayo", "chidi"]) backers.push(await newWallet(n, 200));
const [b1, b2, b3] = backers;

const A = new ProjectRun(creatorA);
const B = new ProjectRun(creatorB);

log(`\n▶ Project A (success) ${explorerAddr(A.project)}`);
await A.create(300, [5000, 5000], "Solar Drip Irrigation · demo A");
log(`\n▶ Project B (failure) ${explorerAddr(B.project)}`);
await B.create(100, [5000, 5000], "Hostel Biogas · demo B");

log("\n— Funding —");
await A.fund(b1, 100);
await A.fund(b2, 100);
await A.fund(b3, 100);
await B.fund(b1, 33);
await B.fund(b2, 33);
await B.fund(b3, 34);
await A.invariant("A funded");
await B.invariant("B funded");

log("\n— Closing funding (waits for the on-chain deadline) —");
await A.close();
await B.close();
check("A is Active", statusName(await A.state()) === "active");
check("B is Active", statusName(await B.state()) === "active");

log("\n— Project A: two milestones, both approved —");
for (let i = 0; i < 2; i++) {
  await A.submit(`https://example.org/evidence/a/m${i + 1}`);
  await A.vote(b1, true);
  await A.vote(b2, true); // 200 of 300 > half: early pass
  await A.finalize();
  await A.release();
  await A.invariant(`A after release ${i + 1}`);
}
const a = await A.state();
check(`A Completed, creator received ${await balance(creatorA.ata)} of 300`, statusName(a) === "completed" && (await balance(creatorA.ata)) === 300);

log("\n— Project B: milestone 1 passes, milestone 2 rejected twice —");
await B.submit("https://example.org/evidence/b/m1");
await B.vote(b2, true);
await B.vote(b3, true); // 67 of 100
await B.finalize();
await B.release();
check(`B released 50% to creator (${await balance(creatorB.ata)})`, (await balance(creatorB.ata)) === 50);
await B.submit("https://example.org/evidence/b/m2");
await B.vote(b1, false);
await B.vote(b2, false); // 66 rejects: 66*2 >= 100, early reject
await B.finalize();
await B.submit("https://example.org/evidence/b/m2-v2", true);
await B.vote(b1, false);
await B.vote(b3, false); // 67 rejects
await B.finalize();
await B.markFailed();
await B.invariant("B failed");
const before = await Promise.all(backers.map((b) => balance(b.ata)));
for (const b of backers) await B.refund(b);
const after = await Promise.all(backers.map((b) => balance(b.ata)));
const got = after.map((v, i) => +(v - before[i]).toFixed(6));
check(`B refunds ${got.join(" / ")} (pro-rata of 50, last claimant takes the dust)`, got.reduce((x, y) => x + y, 0) === 50);
check(`B vault drained to ${await balance(B.vault)}`, (await balance(B.vault)) === 0);

log(failures ? `\n✗ ${failures} check(s) failed` : "\n✓ All checks passed. Every step above is a real devnet transaction.");
process.exit(failures ? 1 : 0);
