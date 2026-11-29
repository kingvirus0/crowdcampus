"use client";

import dynamic from "next/dynamic";

// three.js is ~600 KB: load it after the page, never on the server.
const VaultScene = dynamic(() => import("./VaultScene"), { ssr: false, loading: () => <Placeholder /> });

// Kept here (not imported from VaultScene) so three.js stays out of the main bundle.
function Placeholder() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-40 w-32 animate-pulse rounded-xl border-2 border-brand/40 bg-brand-soft/40" />
    </div>
  );
}

export function HeroVault() {
  return (
    <figure data-build="frame" className="relative">
      <div className="aspect-[5/4] w-full overflow-hidden rounded-3xl border border-line">
        <VaultScene />
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber align-middle" />
          Backers fund the vault
        </span>
        <span>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand align-middle" />
          Votes pass, one milestone&apos;s share goes to the team
        </span>
        <span className="hidden sm:inline">Drag to rotate</span>
      </figcaption>
    </figure>
  );
}
