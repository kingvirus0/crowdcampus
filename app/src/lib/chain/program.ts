// Browser- and server-safe access to the CrowdCampus program on devnet.
import { AnchorProvider, BN, Program, type AccountClient, type Idl } from "@coral-xyz/anchor";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import { Connection, PublicKey, clusterApiUrl } from "@solana/web3.js";
import idl from "./crowdcampus.json";
import devnet from "./devnet.json";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || clusterApiUrl("devnet");
export const PROGRAM_ID = new PublicKey(idl.address);
export const DECIMALS = devnet.decimals;
export const UNIT = 10 ** DECIMALS;
export const MINT_LABEL = devnet.mintLabel;
/** Empty until `npm run devnet:setup` has run. */
export const MINT: PublicKey | null = devnet.mint ? new PublicKey(devnet.mint) : null;

// Untyped account/method namespaces: the IDL is loaded as JSON at runtime.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CrowdProgram = Program<any>;

export function readOnlyProgram(connection = new Connection(RPC_URL, "confirmed")): CrowdProgram {
  return new Program(idl as Idl, { connection });
}

type AccountName = "config" | "project" | "backerRecord" | "milestone" | "voteRecord";
/** Typed handle on an account namespace (the JSON IDL gives Anchor no names). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const accounts = (p: CrowdProgram, name: AccountName) => (p.account as any)[name] as AccountClient<any>;
/** Instruction builders, untyped for the same reason. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const methods = (p: CrowdProgram) => p.methods as any;

export function walletProgram(connection: Connection, wallet: AnchorWallet): CrowdProgram {
  return new Program(idl as Idl, new AnchorProvider(connection, wallet, { commitment: "confirmed" }));
}

// --- PDAs (must match programs/crowdcampus/src/lib.rs) ---
const pda = (seeds: Array<Uint8Array>) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
const enc = (s: string) => new TextEncoder().encode(s);
const u64le = (n: BN) => Uint8Array.from(n.toArray("le", 8));

export const configPda = () => pda([enc("config")]);
export const projectPda = (creator: PublicKey, id: BN) => pda([enc("project"), creator.toBytes(), u64le(id)]);
export const vaultPda = (project: PublicKey) => pda([enc("vault"), project.toBytes()]);
export const backerPda = (project: PublicKey, backer: PublicKey) => pda([enc("backer"), project.toBytes(), backer.toBytes()]);
export const milestonePda = (project: PublicKey, index: number) => pda([enc("milestone"), project.toBytes(), Uint8Array.of(index)]);
export const votePda = (project: PublicKey, index: number, attempt: number, voter: PublicKey) =>
  pda([enc("vote"), project.toBytes(), Uint8Array.of(index), Uint8Array.of(attempt), voter.toBytes()]);

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: PublicKey | string) => `https://explorer.solana.com/address/${a.toString()}?cluster=devnet`;

export function isPubkey(s: string): boolean {
  try {
    return PublicKey.isOnCurve(new PublicKey(s).toBytes()) || new PublicKey(s).toBase58() === s;
  } catch {
    return false;
  }
}

/** Plain-JSON view of an on-chain Project account. Amounts in whole Demo USD. */
export interface ChainProject {
  address: string;
  creator: string;
  vault: string;
  mint: string;
  id: string;
  goal: number;
  raised: number;
  released: number;
  refunded: number;
  refundPool: number;
  refundedCount: number;
  backerCount: number;
  fundingDeadline: number; // unix seconds
  nextMilestoneDeadline: number;
  milestoneCount: number;
  milestoneBps: number[];
  releasedCount: number;
  currentAttempt: number;
  status: "funding" | "active" | "completed" | "failed";
  milestoneState: "awaitingSubmission" | "voting" | "passed" | "rejected" | "expired";
  metadataHash: string; // hex
  maxResubmissions: number;
  quorumBps: number;
  minContribution: number;
}

const amt = (b: BN) => b.toNumber() / UNIT;
const key = (o: object) => Object.keys(o)[0];
const hex = (a: number[]) => a.map((b) => b.toString(16).padStart(2, "0")).join("");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function decodeProject(address: PublicKey, a: any): ChainProject {
  return {
    address: address.toBase58(),
    creator: a.creator.toBase58(),
    vault: a.vault.toBase58(),
    mint: a.mint.toBase58(),
    id: a.id.toString(),
    goal: amt(a.goal),
    raised: amt(a.raised),
    released: amt(a.releasedTotal),
    refunded: amt(a.refundedTotal),
    refundPool: amt(a.refundPool),
    refundedCount: a.refundedCount,
    backerCount: a.backerCount,
    fundingDeadline: a.fundingDeadline.toNumber(),
    nextMilestoneDeadline: a.nextMilestoneDeadline.toNumber(),
    milestoneCount: a.milestoneCount,
    milestoneBps: Array.from(a.milestoneBps as number[]),
    releasedCount: a.releasedCount,
    currentAttempt: a.currentAttempt,
    status: key(a.status) as ChainProject["status"],
    milestoneState: key(a.milestoneState) as ChainProject["milestoneState"],
    metadataHash: hex(Array.from(a.metadataHash as number[])),
    maxResubmissions: a.maxResubmissions,
    quorumBps: a.quorumBps,
    minContribution: amt(a.minContribution),
  };
}

export interface ChainMilestone {
  index: number;
  attempt: number;
  status: "voting" | "passed" | "rejected" | "expired" | "released";
  approve: number;
  reject: number;
  votingDeadline: number;
  evidenceUri: string;
  evidenceHash: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function decodeMilestone(a: any): ChainMilestone {
  return {
    index: a.index,
    attempt: a.attempt,
    status: key(a.status) as ChainMilestone["status"],
    approve: amt(a.approveWeight),
    reject: amt(a.rejectWeight),
    votingDeadline: a.votingDeadline.toNumber(),
    evidenceUri: a.evidenceUri,
    evidenceHash: hex(Array.from(a.evidenceHash as number[])),
  };
}

/** UI status badge for a live project (spec §3 statuses). */
export function uiStatus(p: ChainProject): "Funding" | "Active" | "Voting" | "Completed" | "Failed" | "Refundable" {
  if (p.status === "funding") return "Funding";
  if (p.status === "completed") return "Completed";
  if (p.status === "failed") return p.refundedCount < p.backerCount ? "Refundable" : "Failed";
  return p.milestoneState === "voting" ? "Voting" : "Active";
}
