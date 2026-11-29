// Shared helpers for the devnet scripts (run with `npx tsx`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as anchor from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const APP = path.resolve(here, "../..");
export const REPO = path.resolve(APP, "..");
export const IDL_PATH = path.join(APP, "src/lib/chain/crowdcampus.json");
export const DEVNET_PATH = path.join(APP, "src/lib/chain/devnet.json");
export const RPC = process.env.RPC_URL || "https://api.devnet.solana.com";
export const DECIMALS = 6;
export const UNIT = 10 ** DECIMALS;

// The public devnet RPC rate-limits bursts (HTTP 429). Space every request
// at least MIN_GAP_MS apart through one shared queue.
const MIN_GAP_MS = Number(process.env.RPC_MIN_GAP_MS || 260);
let nextSlot = 0;
async function pacedFetch(input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + MIN_GAP_MS;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
  // Retry dropped connections. Safe for transactions too: a resent signed
  // transaction has the same signature, so the cluster never applies it twice.
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (e) {
      if (attempt >= 6) throw e;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

export const connection = new Connection(RPC, { commitment: "confirmed", fetch: pacedFetch as typeof fetch });

export function loadKeypair(p: string): Keypair {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
}

export const deployer = loadKeypair(process.env.DEPLOYER || path.join(REPO, ".keys/deployer.json"));

export function programFor(signer: Keypair): anchor.Program {
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(signer), { commitment: "confirmed" });
  return new anchor.Program(JSON.parse(fs.readFileSync(IDL_PATH, "utf8")), provider);
}

export const program = programFor(deployer);
export const PROGRAM_ID = program.programId;

export interface DevnetInfo {
  programId: string;
  mint: string;
  config: string;
  decimals: number;
  mintLabel: string;
}

export function readDevnet(): DevnetInfo | null {
  try {
    return JSON.parse(fs.readFileSync(DEVNET_PATH, "utf8"));
  } catch {
    return null;
  }
}

export function writeDevnet(info: DevnetInfo) {
  fs.writeFileSync(DEVNET_PATH, JSON.stringify(info, null, 2) + "\n");
}

// --- PDAs (must match programs/crowdcampus/src/lib.rs) ---
const pda = (seeds: Array<Buffer | Uint8Array>) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
const u64le = (n: anchor.BN | number) => new anchor.BN(n).toArrayLike(Buffer, "le", 8);

export const configPda = () => pda([Buffer.from("config")]);
export const projectPda = (creator: PublicKey, id: anchor.BN) => pda([Buffer.from("project"), creator.toBuffer(), u64le(id)]);
export const vaultPda = (project: PublicKey) => pda([Buffer.from("vault"), project.toBuffer()]);
export const backerPda = (project: PublicKey, backer: PublicKey) => pda([Buffer.from("backer"), project.toBuffer(), backer.toBuffer()]);
export const milestonePda = (project: PublicKey, index: number) => pda([Buffer.from("milestone"), project.toBuffer(), Buffer.from([index])]);
export const votePda = (project: PublicKey, index: number, attempt: number, voter: PublicKey) =>
  pda([Buffer.from("vote"), project.toBuffer(), Buffer.from([index]), Buffer.from([attempt]), voter.toBuffer()]);

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: PublicKey | string) => `https://explorer.solana.com/address/${a.toString()}?cluster=devnet`;

/** Fund a fresh wallet from the deployer (avoids devnet airdrop limits). */
export async function fundSol(to: PublicKey, sol: number) {
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: to, lamports: Math.round(sol * LAMPORTS_PER_SOL) })
  );
  return sendAndConfirmTransaction(connection, tx, [deployer], { commitment: "confirmed" });
}

/** Current cluster time (the program's clock), not this machine's. */
export async function clusterTime(): Promise<number> {
  const t = await connection.getBlockTime(await connection.getSlot("confirmed"));
  return t ?? Math.floor(Date.now() / 1000);
}

/** Sleep until the cluster clock passes `deadline`, plus a margin. */
export async function waitUntil(deadline: number, label: string) {
  for (;;) {
    const now = await clusterTime();
    const left = deadline - now;
    if (left < 0) return;
    process.stdout.write(`   … waiting ${left + 3}s for ${label}\r`);
    await new Promise((r) => setTimeout(r, Math.min(10, left + 3) * 1000));
  }
}

export const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
