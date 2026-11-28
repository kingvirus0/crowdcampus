// Server-only: descriptive metadata for live devnet projects, keyed by the
// Project PDA. The chain holds money, rules and the metadata hash; this file
// holds the text. Every record is verified against the on-chain hash before
// it is saved, so the page can't show text the creator didn't commit to.
//
// Local JSON file for the hackathon build (gitignored app/data/). Swap for
// Supabase/KV when deploying to a host without a writable disk.
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { PublicKey } from "@solana/web3.js";
import type { ProjectDraft } from "@/lib/schema";
import { accounts, decodeProject, readOnlyProgram, type ChainProject } from "./program";

const FILE = path.join(process.cwd(), "data", "live-projects.json");

export interface LiveMeta {
  draft: ProjectDraft;
  createdAt: string;
}

async function readAll(): Promise<Record<string, LiveMeta>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

export async function getMeta(address: string): Promise<LiveMeta | null> {
  return (await readAll())[address] ?? null;
}

export async function saveMeta(address: string, meta: LiveMeta) {
  const all = await readAll();
  all[address] = meta;
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}

export async function fetchChainProject(address: string): Promise<ChainProject | null> {
  try {
    const pk = new PublicKey(address);
    const acc = await accounts(readOnlyProgram(), "project").fetchNullable(pk);
    return acc ? decodeProject(pk, acc) : null;
  } catch {
    return null;
  }
}

export interface LiveProject {
  chain: ChainProject;
  meta: LiveMeta | null;
}

/** All projects on devnet for this program, newest first, with their metadata. */
export async function listLiveProjects(): Promise<LiveProject[]> {
  const all = await readAll();
  try {
    const list = await accounts(readOnlyProgram(), "project").all();
    return list
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((a: any) => ({ chain: decodeProject(a.publicKey, a.account), meta: all[a.publicKey.toBase58()] ?? null }))
      .sort((x: LiveProject, y: LiveProject) => Number(BigInt(y.chain.id) - BigInt(x.chain.id)));
  } catch {
    return [];
  }
}
