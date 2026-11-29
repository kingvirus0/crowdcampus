// Publish a real, described project to devnet exactly as the Launch wizard
// does: create_project with the canonical metadata hash, then POST the
// description to the site, which verifies it against the chain. Also checks
// that a tampered description is refused.
//   npx tsx scripts/devnet/publish-sample.mts [baseUrl] [fundingDays=7]
import fs from "node:fs";
import path from "node:path";
import * as anchor from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { canonicalMetadataHash } from "../../src/lib/canonical";
import { hashPayload, projectDraftSchema } from "../../src/lib/schema";
import { REPO, UNIT, configPda, explorerTx, fundSol, programFor, projectPda, readDevnet, vaultPda } from "./common.mts";

const [base = "http://localhost:3001", days = "7"] = process.argv.slice(2);
const info = readDevnet();
if (!info) throw new Error("Run setup.mts first.");

// A persistent creator wallet, so you can act as this project's team later.
const keyPath = path.join(REPO, ".keys", "sample-creator.json");
let creator: Keypair;
if (fs.existsSync(keyPath)) {
  creator = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, "utf8"))));
} else {
  creator = Keypair.generate();
  fs.writeFileSync(keyPath, JSON.stringify(Array.from(creator.secretKey)), { mode: 0o600 });
  console.log(`Funding new sample creator ${creator.publicKey.toBase58()}: ${explorerTx(await fundSol(creator.publicKey, 0.05))}`);
}

const draft = projectDraftSchema.parse({
  title: "Solar Drip Irrigation for Campus Farms",
  summary: "Low-cost solar pumps and drip lines so the agric faculty farm can grow through the dry season.",
  category: "Agriculture",
  university: "Federal University of Technology, Minna",
  problem:
    "The teaching farm loses most of its vegetable plots between November and March because the borehole pump runs on a generator the department cannot afford to fuel.",
  solution:
    "Install two solar pump kits with drip lines on half a hectare, log soil moisture with cheap sensors, and publish a build guide other campuses can copy.",
  goal: 500,
  durationDays: Number(days),
  team: "Aisha Bello\nIbrahim Musa\nGrace Ojo",
  links: "",
  milestones: [
    { title: "Pump kits bought and installed", description: "", deliverable: "Receipts plus photos of both pumps running", percent: 60 },
    { title: "Drip lines across the plot", description: "", deliverable: "Site walkthrough video and layout map", percent: 40 },
  ],
});

const hash = await canonicalMetadataHash(hashPayload(draft));
const id = new anchor.BN(Date.now());
const project = projectPda(creator.publicKey, id);
const sig = await programFor(creator)
  .methods.createProject(
    id,
    new anchor.BN(draft.goal * UNIT),
    new anchor.BN(draft.durationDays * 86_400),
    [6000, 4000, 0, 0, 0],
    Array.from({ length: 32 }, (_, i) => parseInt(hash.slice(i * 2, i * 2 + 2), 16))
  )
  .accountsPartial({ creator: creator.publicKey, config: configPda(), mint: new PublicKey(info.mint), project, vault: vaultPda(project) })
  .rpc();
console.log(`✓ create_project ${explorerTx(sig)}`);

const post = (body: object) =>
  fetch(`${base}/api/projects`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const tampered = await post({ address: project.toBase58(), draft: { ...draft, title: "Totally different project" } });
console.log(`${tampered.status === 409 ? "✓" : "✗"} tampered description refused (HTTP ${tampered.status})`);

const ok = await post({ address: project.toBase58(), draft });
console.log(`${ok.status === 200 ? "✓" : "✗"} matching description accepted (HTTP ${ok.status})`);

const page = await (await fetch(`${base}/projects/${project.toBase58()}`)).text();
console.log(`${page.includes(draft.title) ? "✓" : "✗"} live page shows the verified title`);
console.log(`\nLive project: ${base}/projects/${project.toBase58()}`);
process.exit(tampered.status === 409 && ok.status === 200 && page.includes(draft.title) ? 0 : 1);
