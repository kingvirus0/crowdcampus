import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { CrewToggleButton, ReplayBuildButton } from "@/swarm/SwarmBuild";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          CrowdCampus
        </Link>
        <nav className="flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-2">
          <Link href="/explore" className="rounded-md px-3 py-2 text-ink-soft hover:text-ink">
            Explore
          </Link>
          <Link href="/projects/create" className="hidden rounded-md px-3 py-2 text-ink-soft hover:text-ink sm:inline-block">
            Launch a project
          </Link>
          <Link href="/auth/login" className="hidden rounded-md px-3 py-2 sm:inline-block text-ink-soft hover:text-ink">
            Log in
          </Link>
          <Link href="/auth/register" className="rounded-lg bg-night px-3.5 py-2 text-white hover:bg-night-soft">
            Sign up
          </Link>
          <span className="ml-1">
            <ThemeSwitcher />
          </span>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-lg font-bold">CrowdCampus</p>
          <p className="mt-2 text-sm text-ink-soft">Turning Campus Ideas Into Reality.</p>
        </div>
        <div className="text-sm text-ink-soft">
          <p className="font-semibold text-ink">Platform</p>
          <ul className="mt-2 space-y-1">
            <li><Link href="/explore" className="hover:text-ink">Explore projects</Link></li>
            <li><Link href="/projects/create" className="hover:text-ink">Launch a project</Link></li>
            <li><Link href="/#how-it-works" className="hover:text-ink">How it works</Link></li>
            <li><Link href="/#faq" className="hover:text-ink">FAQ</Link></li>
            <li><ReplayBuildButton /></li>
            <li><CrewToggleButton /></li>
          </ul>
        </div>
        <div className="text-xs leading-relaxed text-muted">
          CrowdCampus runs on Solana Devnet with a test token (Demo USD). Support is donation-style: backers receive no
          equity, returns or guarantees. The escrow program is unaudited.
        </div>
      </div>
    </footer>
  );
}
