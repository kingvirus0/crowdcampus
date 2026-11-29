import "server-only";
import { Connection } from "@solana/web3.js";
import { PROGRAM_ID, RPC_URL } from "./program";

export interface Activity {
  signature: string;
  action: string;
  time: number | null; // unix seconds
  ok: boolean;
}

// Anchor logs "Instruction: <Name>" for every call into the program.
const LABELS: Record<string, string> = {
  InitializeConfig: "Config initialized",
  UpdateConfig: "Config updated",
  CreateProject: "Project created",
  FundProject: "Project funded",
  CloseFunding: "Funding closed",
  SubmitMilestone: "Milestone evidence submitted",
  ResubmitMilestone: "Evidence resubmitted",
  VoteOnMilestone: "Backer voted",
  FinalizeVote: "Vote counted",
  ReleaseFunds: "Tranche released to team",
  MarkProjectFailed: "Project marked failed",
  RefundBacker: "Backer refunded",
};

/** The program's most recent transactions on devnet, newest first. Empty on any RPC failure. */
export async function recentActivity(limit = 8): Promise<Activity[]> {
  try {
    const conn = new Connection(RPC_URL, "confirmed");
    const sigs = await conn.getSignaturesForAddress(PROGRAM_ID, { limit });
    if (!sigs.length) return [];
    const txs = await conn.getTransactions(
      sigs.map((s) => s.signature),
      { maxSupportedTransactionVersion: 0, commitment: "confirmed" }
    );
    return sigs.map((s, i) => {
      const logs = txs[i]?.meta?.logMessages ?? [];
      const ix = logs.map((l) => l.match(/Instruction: (\w+)/)?.[1]).find(Boolean);
      return {
        signature: s.signature,
        action: (ix && LABELS[ix]) || "Program call",
        time: s.blockTime ?? null,
        ok: !s.err,
      };
    });
  } catch {
    return [];
  }
}
