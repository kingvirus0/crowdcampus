"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { LogOut, Wallet } from "lucide-react";
import { shortAddress } from "@/lib/siws";
import { useAuth } from "./WalletProviders";

/** Header control: Connect wallet → Sign in → address pill with sign out. */
export function WalletButton() {
  const { publicKey, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const { address, loading, busy, signIn, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const base = "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold";

  if (loading) return <span className={`${base} bg-line text-transparent`}>Connect wallet</span>;

  if (address) {
    return (
      <div className="relative" ref={menu}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`${base} border border-line bg-card text-ink hover:border-ink-soft`}
          aria-expanded={open}
        >
          <span className="h-2 w-2 rounded-full bg-brand" aria-hidden />
          <span className="font-mono">{shortAddress(address)}</span>
        </button>
        {open && (
          <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line bg-card p-2 text-sm shadow-lg">
            <p className="px-2 py-1.5 text-xs text-muted">Signed in with your wallet on Devnet</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void signOut();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-ink hover:bg-paper"
            >
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </div>
        )}
      </div>
    );
  }

  if (publicKey) {
    return (
      <button type="button" onClick={() => void signIn()} disabled={busy} className={`${base} bg-brand text-white hover:bg-brand-dark disabled:opacity-60`}>
        <Wallet className="h-4 w-4" aria-hidden />
        {busy ? "Check your wallet…" : "Sign in"}
      </button>
    );
  }

  return (
    <button type="button" onClick={() => setVisible(true)} disabled={connecting} className={`${base} bg-night text-white hover:bg-night-soft disabled:opacity-60`}>
      <Wallet className="h-4 w-4" aria-hidden />
      {connecting ? "Connecting…" : "Connect wallet"}
    </button>
  );
}
