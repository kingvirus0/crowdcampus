"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BN } from "@coral-xyz/anchor";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { ExternalLink } from "lucide-react";
import { MINT, UNIT, configPda, explorerTx, methods, projectPda, vaultPda } from "@/lib/chain/program";
import type { ProjectDraft } from "@/lib/schema";
import { useCrowd } from "@/components/chain/useCrowd";

const hexToBytes = (h: string) => Array.from({ length: 32 }, (_, i) => parseInt(h.slice(i * 2, i * 2 + 2), 16));

/** Creates the project on devnet, then publishes its description (verified against the on-chain hash). */
export function PublishPanel({ draft, hash, onPublished }: { draft: ProjectDraft; hash: string; onPublished: () => void }) {
  const { wallet, run, busy, error, setError } = useCrowd();
  const { setVisible } = useWalletModal();
  const router = useRouter();
  const [demoTiming, setDemoTiming] = useState(true);
  const [sig, setSig] = useState<string | null>(null);

  if (!MINT) {
    return <p className="rounded-lg bg-amber-soft p-3 text-sm">Devnet isn&apos;t set up on this server yet (run <code>npm run devnet:setup</code>).</p>;
  }
  if (!wallet) {
    return (
      <button type="button" onClick={() => setVisible(true)} className="w-full rounded-lg bg-night px-5 py-3 font-semibold text-white">
        Connect wallet to publish
      </button>
    );
  }

  const publish = async () => {
    if (hash.length !== 64) return setError("Still computing the metadata hash. Try again in a second.");
    const id = new BN(Date.now());
    const creator = wallet.publicKey;
    const project = projectPda(creator, id);
    const bps = [...draft.milestones.map((m) => m.percent * 100), 0, 0, 0, 0, 0].slice(0, 5);
    const fundingSecs = demoTiming ? 120 : draft.durationDays * 86_400;

    const signature = await run("Create project on devnet", (prog) =>
      methods(prog)
        .createProject(id, new BN(draft.goal).mul(new BN(UNIT)), new BN(fundingSecs), bps, hexToBytes(hash))
        .accountsPartial({ creator, config: configPda(), mint: MINT, project, vault: vaultPda(project) })
        .rpc()
    );
    if (!signature) return;
    setSig(signature);

    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: project.toBase58(), draft }),
    }).then((r) => r.json());
    if (res.error) return setError(`Created on-chain, but the description wasn't saved: ${res.error}`);
    onPublished();
    router.push(`/projects/${project.toBase58()}`);
  };

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm">
        <input type="checkbox" checked={demoTiming} onChange={(e) => setDemoTiming(e.target.checked)} className="mt-1" />
        <span>
          <span className="font-semibold">Demo timing</span>: funding closes after 2 minutes instead of {draft.durationDays} days,
          so you can walk the whole lifecycle in one sitting.
        </span>
      </label>
      <button
        type="button"
        onClick={publish}
        disabled={!!busy}
        className="w-full rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? "Confirm in your wallet…" : "Publish to Solana devnet"}
      </button>
      {sig && (
        <a href={explorerTx(sig)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-dark underline">
          View the create transaction <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      )}
      {error && <p className="rounded-lg bg-rose-soft p-3 text-sm text-rose">{error}</p>}
      <p className="text-xs text-muted">
        Publishing costs a small amount of devnet SOL for account rent. The goal, milestone shares and the hash above are
        written on-chain and can&apos;t be changed afterwards.
      </p>
    </div>
  );
}
