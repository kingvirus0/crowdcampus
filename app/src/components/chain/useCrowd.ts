"use client";

import { useCallback, useMemo, useState } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { walletProgram, type CrowdProgram } from "@/lib/chain/program";
import idl from "@/lib/chain/crowdcampus.json";

export interface TxRecord {
  label: string;
  signature: string;
  at: number;
}

const PROGRAM_ERRORS: Record<number, string> = Object.fromEntries(
  (idl.errors as Array<{ code: number; msg: string }>).map((e) => [e.code, e.msg])
);

/** Turn wallet, RPC and program failures into a sentence a person can act on. */
export function explainError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const code = msg.match(/custom program error: 0x([0-9a-f]+)/i);
  if (code) return PROGRAM_ERRORS[parseInt(code[1], 16)] ?? msg;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anchorMsg = (e as any)?.error?.errorMessage;
  if (anchorMsg) return anchorMsg;
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled the transaction in your wallet.";
  if (/insufficient (funds|lamports)|0x1\b|debit an account/i.test(msg)) return "Not enough SOL or Demo USD in this wallet. Use “Get test tokens”.";
  if (/blockhash|expired/i.test(msg)) return "The network was slow and the transaction expired. Nothing was charged; try again.";
  if (/fetch|network|timeout/i.test(msg)) return "Couldn't reach Solana devnet. Check your connection and retry.";
  return msg.length > 220 ? msg.slice(0, 220) + "…" : msg;
}

/** Program bound to the connected wallet, plus a runner that records each transaction. */
export function useCrowd() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const program: CrowdProgram | null = useMemo(() => (wallet ? walletProgram(connection, wallet) : null), [connection, wallet]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<TxRecord[]>([]);

  /** Run one transaction. Returns the signature, or null if it failed (error is set). */
  const run = useCallback(async (label: string, send: (p: CrowdProgram) => Promise<string>) => {
    if (!program) {
      setError("Connect your wallet first.");
      return null;
    }
    setBusy(label);
    setError(null);
    try {
      const signature = await send(program);
      setLog((l) => [{ label, signature, at: Date.now() }, ...l]);
      return signature;
    } catch (e) {
      console.error(e);
      setError(explainError(e));
      return null;
    } finally {
      setBusy(null);
    }
  }, [program]);

  return { connection, wallet, program, run, busy, error, setError, log };
}
