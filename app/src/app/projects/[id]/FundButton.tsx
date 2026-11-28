"use client";

import { useEffect, useRef } from "react";
import { ShieldAlert, X } from "lucide-react";

export function FundButton({ project, open }: { project: string; open: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    const close = (e: MouseEvent) => {
      if (e.target === d) d?.close();
    };
    d?.addEventListener("click", close);
    return () => d?.removeEventListener("click", close);
  }, []);

  if (!open) {
    return (
      <p className="rounded-lg bg-paper px-4 py-3 text-center text-sm text-ink-soft">This project is no longer accepting funds.</p>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="w-full rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-dark"
      >
        Fund this project
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl bg-card p-0 text-ink backdrop:bg-night/60"
        aria-labelledby="fund-title"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="fund-title" className="font-display text-xl font-bold">
              Fund {project}
            </h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="text-muted hover:text-ink">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 flex gap-3 rounded-lg bg-amber-soft p-4 text-sm text-ink">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber" aria-hidden />
            <div className="space-y-2">
              <p>
                <strong>Devnet demo.</strong> Funding uses Demo USD, a test token with no real value.
              </p>
              <p>Your contribution goes into escrow, not to the team. It is released one milestone at a time, after backers vote.</p>
              <p>If the goal is missed or the project fails, you can reclaim your share of what remains.</p>
              <p>This is donation-style support. There is no equity, interest or guaranteed return.</p>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="mt-5 w-full cursor-not-allowed rounded-lg bg-line px-5 py-3 font-semibold text-ink-soft"
          >
            Connect wallet to fund · Coming soon
          </button>
          <p className="mt-2 text-center text-xs text-muted">Wallet funding goes live when the escrow program is on Devnet.</p>
        </div>
      </dialog>
    </>
  );
}
