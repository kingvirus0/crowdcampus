import { ArrowRight, CheckCircle2, FileCheck2, Lock, RotateCcw, Vote } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ProjectCard } from "@/components/ProjectCard";
import { HeroVault } from "@/components/vault/HeroVault";
import { DEMO_PROJECTS } from "@/lib/demo-data";
import { liveCards } from "@/lib/chain/cards";

// Live stats come from devnet; refresh every 30 seconds.
export const revalidate = 30;
import { usd } from "@/lib/format";

const STEPS = [
  {
    icon: FileCheck2,
    title: "Students pitch with milestones",
    body: "Every project splits its goal into 1 to 5 milestones, each with a measurable deliverable and a share of the funds.",
  },
  {
    icon: Lock,
    title: "Backers fund into escrow",
    body: "Contributions go to a vault controlled by the CrowdCampus program on Solana. The creator cannot withdraw them directly.",
  },
  {
    icon: Vote,
    title: "Backers vote on the evidence",
    body: "When a milestone is done, the team posts evidence. Backers vote, weighted by how much they put in.",
  },
  {
    icon: CheckCircle2,
    title: "Approved work unlocks funds",
    body: "A passed vote releases exactly that milestone's share. If the project fails, backers reclaim what is left, pro-rata.",
  },
];

const FAQ = [
  {
    q: "Is this an investment?",
    a: "No. Support is donation-style. Backers get no equity, interest or returns, and nothing is guaranteed beyond the escrow rules.",
  },
  {
    q: "What stops a creator from taking the money and disappearing?",
    a: "The money never sits in the creator's wallet. It is released one milestone at a time, and only after backers approve the evidence. If a team misses its deadline, anyone can mark the project failed and backers can claim refunds.",
  },
  {
    q: "What happens if a milestone is rejected?",
    a: "The team gets one chance to resubmit better evidence. If that is rejected too, the project fails and the remaining funds are refunded to backers in proportion to what they gave.",
  },
  {
    q: "What token do backers use?",
    a: "This version runs on Solana Devnet with a test token called Demo USD. It has no real-world value.",
  },
  {
    q: "Who can launch a project?",
    a: "Students. Verification by university email is part of the next release.",
  },
];

export default async function Home() {
  const live = await liveCards(); // real devnet projects only, never demo data
  const featured = [...live.filter((p) => p.title !== "On-chain project"), ...DEMO_PROJECTS]
    .filter((p) => ["Funding", "Voting", "Active"].includes(p.status))
    .slice(0, 3);

  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6 sm:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="max-w-3xl">
          <p data-build="type" className="text-sm font-semibold uppercase tracking-widest text-brand">Turning Campus Ideas Into Reality</p>
          <h1 data-build="type" className="mt-4 font-display text-5xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Great Ideas Deserve a Chance.
          </h1>
          <p data-build="frame" className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            CrowdCampus is crowdfunding for student projects where the money is held in escrow and released one milestone
            at a time, only when backers approve the work.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/explore">
              Explore projects <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/projects/create" variant="secondary">
              Launch your project
            </ButtonLink>
          </div>
        </div>
        <HeroVault />
        </div>

        <div data-build="frame" className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
          {live.length === 0 ? (
            <div className="bg-card p-6 sm:col-span-3">
              <p className="text-sm font-semibold text-ink">Live platform stats</p>
              <p className="mt-1 text-sm text-ink-soft">
                No real projects yet. Stats here are computed only from live projects, never from demo data, and appear
                when the first one launches on Devnet.
              </p>
            </div>
          ) : (
            <>
              <Stat label="Raised in escrow" value={`${usd(live.reduce((s, p) => s + p.raised, 0))} Demo USD`} />
              <Stat label="Projects" value={String(live.length)} />
              <Stat label="Backers" value={String(live.reduce((s, p) => s + p.backers, 0))} />
            </>
          )}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 data-build="type" className="font-display text-3xl font-bold">Featured projects</h2>
            <p data-build="frame" className="mt-1 text-ink-soft">Sample projects showing how funding, voting and release work.</p>
          </div>
          <a href="/explore" data-build="button" className="text-sm font-semibold text-brand-dark hover:underline">
            See all projects →
          </a>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <h2 data-build="type" className="font-display text-3xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} data-build="frame" className="rounded-2xl border border-line bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
                  <s.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-sm font-semibold text-muted">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Escrow explainer */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div data-build="frame" className="grid gap-10 rounded-3xl bg-night p-8 text-white sm:p-12 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-bold">Milestone escrow, in plain terms</h2>
            <p className="mt-4 leading-relaxed text-white/75">
              A project raising 10,000 Demo USD with milestones of 50%, 30% and 20% can only ever receive 5,000 after
              its first approved milestone. The rest stays locked in the vault until the next one passes.
            </p>
            <p className="mt-4 leading-relaxed text-white/75">
              The rules live in a Solana program, not in our database. Nobody at CrowdCampus can move escrowed funds.
            </p>
          </div>
          <div className="space-y-3">
            {[
              { label: "Milestone 1 · 50%", amount: "5,000", state: "Released after vote", done: true },
              { label: "Milestone 2 · 30%", amount: "3,000", state: "Locked until approved", done: false },
              { label: "Milestone 3 · 20%", amount: "2,000", state: "Locked until approved", done: false },
            ].map((m) => (
              <div key={m.label} data-build="frame" className="flex items-center justify-between rounded-xl bg-card/5 px-5 py-4 ring-1 ring-white/10">
                <div>
                  <p className="font-semibold">{m.label}</p>
                  <p className="text-sm text-white/60">{m.state}</p>
                </div>
                <div className="flex items-center gap-2 font-mono text-lg">
                  {m.done ? <CheckCircle2 className="h-5 w-5 text-emerald-300" aria-hidden /> : <Lock className="h-5 w-5 text-white/40" aria-hidden />}
                  {m.amount}
                </div>
              </div>
            ))}
            <div className="flex items-center gap-3 rounded-xl bg-card/5 px-5 py-4 text-sm text-white/70 ring-1 ring-white/10">
              <RotateCcw className="h-5 w-5 shrink-0" aria-hidden />
              If the project fails, the 5,000 still locked goes back to backers, pro-rata.
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16 sm:px-6">
        <h2 data-build="type" className="font-display text-3xl font-bold">Questions</h2>
        <div data-build="frame" className="mt-6 divide-y divide-line rounded-2xl border border-line bg-card">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {f.q}
                  <span className="text-muted transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card p-6">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
    </div>
  );
}
