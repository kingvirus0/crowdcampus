import { ArrowRight, CheckCircle2, ExternalLink, FileCheck2, GraduationCap, HandCoins, Lock, ShieldCheck, Vote, Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ProjectCard } from "@/components/ProjectCard";
import { HeroVault } from "@/components/vault/HeroVault";
import { DEMO_PROJECTS } from "@/lib/demo-data";
import { usd } from "@/lib/format";
import { liveCards } from "@/lib/chain/cards";
import { recentActivity } from "@/lib/chain/activity";
import { PROGRAM_ID, explorerAddr, explorerTx } from "@/lib/chain/program";
import { EscrowPlayground } from "@/components/landing/EscrowPlayground";

// Live stats come from devnet; refresh every 30 seconds.
export const revalidate = 30;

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
  const live = await liveCards({ all: true }); // every real devnet project, never demo data
  const activity = await recentActivity(8);
  const featured = [...(await liveCards()), ...DEMO_PROJECTS]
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

      </section>

      {/* The problem, in one line */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div data-build="frame" className="grid gap-6 rounded-3xl border border-line bg-card p-8 sm:p-10 md:grid-cols-3">
          <div className="md:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">Why this exists</p>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight">Students have ideas. Backers want proof.</h2>
          </div>
          <div className="grid gap-4 text-sm leading-relaxed text-ink-soft sm:grid-cols-2 md:col-span-2">
            <p>
              <strong className="text-ink">The usual way:</strong> you send money to a team, then hope. If the project stalls,
              the money is gone and nobody can say where it went.
            </p>
            <p>
              <strong className="text-ink">CrowdCampus:</strong> the money waits in a Solana vault. The team gets each share
              only after backers approve real evidence, and if the project fails, backers get back what&apos;s left.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive escrow */}
      <section id="try-it" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2 data-build="type" className="font-display text-3xl font-bold">See the escrow work</h2>
          <p data-build="frame" className="mt-2 text-ink-soft">
            Run a project from funding to payout in under a minute. Approve a milestone and watch its share unlock, or
            reject it twice and watch the backers get refunded.
          </p>
        </div>
        <div data-build="frame">
          <EscrowPlayground />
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

      {/* Live on Solana */}
      <section id="on-chain" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div data-build="frame" className="grid gap-8 rounded-3xl bg-night p-8 text-white sm:p-12 lg:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col gap-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">Live on Solana devnet</p>
            <h2 className="font-display text-3xl font-bold leading-tight">The rules are code anyone can check.</h2>
            <p className="leading-relaxed text-white/75">
              The escrow is a Solana program, not a promise in our database. Nobody at CrowdCampus can move escrowed money.
              Every deposit, vote, release and refund is a public transaction.
            </p>
            <ul className="grid gap-3 text-sm text-white/80">
              <li className="flex gap-3"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden />Fees are a fraction of a cent, so a 5-dollar backer isn&apos;t eaten by costs.</li>
              <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden />Each project&apos;s description is fingerprinted on-chain, so pages can&apos;t be quietly edited.</li>
              <li className="flex gap-3"><HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden />Funded in a stable token (Demo USD on devnet), so pledges hold their value.</li>
            </ul>
            <a href={explorerAddr(PROGRAM_ID)} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/15">
              View the program on Solana Explorer <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          </div>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3">
              <LiveStat label="Raised in escrow" value={usd(live.reduce((s, p) => s + p.raised, 0))} />
              <LiveStat label="Projects on-chain" value={String(live.length)} />
              <LiveStat label="Backers" value={String(live.reduce((s, p) => s + p.backers, 0))} />
            </div>
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
                Latest program transactions
              </p>
              {activity.length === 0 ? (
                <p className="text-sm text-white/60">Couldn&apos;t reach devnet just now. The program link above always works.</p>
              ) : (
                <ul className="divide-y divide-white/10 text-sm">
                  {activity.map((a) => (
                    <li key={a.signature} className="flex items-center justify-between gap-3 py-2">
                      <span className={a.ok ? "" : "text-rose-300"}>{a.action}{a.ok ? "" : " (failed)"}</span>
                      <span className="flex items-center gap-3 text-xs text-white/55">
                        {a.time ? ago(a.time) : ""}
                        <a href={explorerTx(a.signature)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-emerald-300 hover:underline">
                          {a.signature.slice(0, 6)}… <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Two audiences */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div data-build="frame" className="flex flex-col gap-4 rounded-3xl border border-line bg-card p-8">
            <GraduationCap className="h-8 w-8 text-brand" aria-hidden />
            <h2 className="font-display text-2xl font-bold">For students</h2>
            <p className="text-ink-soft">Split your idea into milestones, publish it on-chain in minutes, and build a public track record that backers can verify.</p>
            <div className="mt-auto"><ButtonLink href="/projects/create">Launch your project <ArrowRight className="h-4 w-4" aria-hidden /></ButtonLink></div>
          </div>
          <div data-build="frame" className="flex flex-col gap-4 rounded-3xl border border-line bg-card p-8">
            <HandCoins className="h-8 w-8 text-brand" aria-hidden />
            <h2 className="font-display text-2xl font-bold">For backers</h2>
            <p className="text-ink-soft">Alumni, parents, the diaspora and local businesses: give knowing your money only moves for proven progress, and comes back if it doesn&apos;t.</p>
            <div className="mt-auto"><ButtonLink href="/explore" variant="secondary">Find a project to back <ArrowRight className="h-4 w-4" aria-hidden /></ButtonLink></div>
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

function LiveStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
      <p className="text-xs text-white/60">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function ago(unix: number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - unix));
  if (s < 90) return `${s}s ago`;
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 172800) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
