"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { shortAddress } from "@/lib/siws";
import { useAuth } from "./WalletProviders";

/** The sign-in card on /auth/login and /auth/register. */
export function WalletSignIn({ title, subtitle }: { title: string; subtitle: string }) {
  const { publicKey, wallet, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const { address, busy, error, signIn, signOut } = useAuth();

  return (
    <div className="rounded-2xl border border-line bg-card p-8">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>

      {address ? (
        <div className="mt-6 space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-brand-soft p-4 text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" aria-hidden />
            <p>
              Signed in as <span className="font-mono font-semibold">{shortAddress(address)}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/explore" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">
              Explore projects
            </Link>
            <button type="button" onClick={() => void signOut()} className="rounded-lg border border-line px-5 py-2.5 text-sm font-semibold">
              Sign out
            </button>
          </div>
        </div>
      ) : (
        <ol className="mt-6 space-y-3">
          <li className="rounded-xl border border-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 1</p>
            {publicKey ? (
              <p className="mt-1 text-sm">
                <CheckCircle2 className="mr-1 inline h-4 w-4 text-brand" aria-hidden />
                {wallet?.adapter.name ?? "Wallet"} connected: <span className="font-mono">{shortAddress(publicKey.toBase58())}</span>
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setVisible(true)}
                disabled={connecting}
                className="mt-2 inline-flex items-center gap-2 rounded-lg bg-night px-5 py-2.5 text-sm font-semibold text-white hover:bg-night-soft disabled:opacity-60"
              >
                <Wallet className="h-4 w-4" aria-hidden /> {connecting ? "Connecting…" : "Connect a Solana wallet"}
              </button>
            )}
          </li>
          <li className={`rounded-xl border border-line p-4 ${publicKey ? "" : "opacity-50"}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 2</p>
            <button
              type="button"
              onClick={() => void signIn()}
              disabled={!publicKey || busy}
              className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden /> {busy ? "Check your wallet…" : "Sign the message to sign in"}
            </button>
          </li>
        </ol>
      )}

      {error && <p className="mt-4 rounded-lg bg-rose-soft p-3 text-sm text-rose">{error}</p>}

      <p className="mt-6 text-xs leading-relaxed text-muted">
        Signing proves you own the wallet. It is free, sends no transaction and can&apos;t move your funds. No wallet yet?
        Install{" "}
        <a href="https://phantom.com" target="_blank" rel="noreferrer" className="underline">
          Phantom
        </a>{" "}
        or{" "}
        <a href="https://solflare.com" target="_blank" rel="noreferrer" className="underline">
          Solflare
        </a>{" "}
        and switch it to Devnet.
      </p>
    </div>
  );
}
