import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Circle, Clock, Lock, Users, Vote, XCircle } from "lucide-react";
import { DEMO_PROJECTS, getProject } from "@/lib/demo-data";
import type { Milestone, Project } from "@/lib/types";
import { deadlineLabel, pct, shortHash, usd } from "@/lib/format";
import { ComingSoon, Cover, DemoBadge, ProgressBar, StatusBadge, VerifiedBadge } from "@/components/ui";
import { FundButton } from "./FundButton";
import coverCredits from "@/lib/cover-credits.json";
import { LiveProjectView } from "@/components/chain/LiveProjectView";
import { fetchChainProject, getMeta } from "@/lib/chain/store";
import { ResourcePledges } from "./ResourcePledges";

export function generateStaticParams() {
  return DEMO_PROJECTS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const p = getProject(id);
  if (!p) {
    const meta = await getMeta(id);
    return { title: `${meta?.draft.title ?? "On-chain project"} · CrowdCampus` };
  }
  return { title: p ? `${p.title} · CrowdCampus` : "Project · CrowdCampus" };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const p = getProject(id);
  if (!p) {
    // Not a demo project: treat the id as an on-chain Project address.
    const chain = await fetchChainProject(id);
    if (!chain) notFound();
    const meta = await getMeta(id);
    return <LiveProjectView initial={chain} draft={meta?.draft ?? null} />;
  }  const credit = (coverCredits as Record<string, { title: string; creator: string | null; license: string; licenseVersion: string; licenseUrl: string; source: string }>)[p.id];

  const percent = pct(p.raised, p.goal);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href="/explore" className="text-sm font-medium text-ink-soft hover:text-ink">
        ← All projects
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={p.status} />
        {p.isDemo && <DemoBadge />}
        <span className="text-sm text-muted">{p.category}</span>
      </div>
      <h1 data-build="type" className="mt-3 max-w-3xl font-display text-4xl font-bold leading-tight">{p.title}</h1>
      <p className="mt-3 max-w-3xl text-lg text-ink-soft">{p.summary}</p>
      <p className="mt-3 text-sm text-ink-soft">
        By <span className="font-semibold text-ink">{p.creator}</span> · {p.university}, {p.campus}
        {p.verified && <span className="ml-3"><VerifiedBadge /></span>}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-10">
          <div data-build="frame">
            <Cover hue={p.hue} category={p.category} image={p.image} alt={p.title} className="h-56 rounded-2xl sm:h-72" />
            {credit && (
              <p className="mt-2 text-xs text-muted">
                Photo:{" "}
                <a href={credit.source} target="_blank" rel="noreferrer" className="underline hover:text-ink">
                  {credit.title}
                </a>
                {credit.creator && <> by {credit.creator}</>},{" "}
                <a href={credit.licenseUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink">
                  {credit.license === "cc0" ? "CC0" : `CC ${credit.license.toUpperCase()} ${credit.licenseVersion}`}
                </a>
                . Illustrative stock photo of the topic, not of this team.
              </p>
            )}
          </div>

          <section>
            <h2 className="font-display text-2xl font-bold">The problem</h2>
            <p className="mt-2 leading-relaxed text-ink-soft">{p.problem}</p>
            <h2 className="mt-6 font-display text-2xl font-bold">The plan</h2>
            <p className="mt-2 leading-relaxed text-ink-soft">{p.solution}</p>
          </section>

          <ResourcePledges key={p.id} projectId={p.id} />

          <section>
            <h2 className="font-display text-2xl font-bold">Milestone roadmap</h2>
            <p className="mt-1 text-sm text-muted">Funds are released one milestone at a time, after backers approve.</p>
            <ol className="mt-5 space-y-3">
              {p.milestones.map((m, i) => (
                <MilestoneRow key={m.title} m={m} index={i} raised={p.raised} />
              ))}
            </ol>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold">Team</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {p.team.map((t) => (
                <li key={t} className="rounded-full border border-line bg-card px-3 py-1 text-sm">
                  {t}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <div className="flex items-center gap-3">
              <h2 className="font-display text-2xl font-bold">Funding history</h2>
              <ComingSoon />
            </div>
            <p className="mt-2 text-sm text-ink-soft">
              Each contribution will appear here with its Solana Explorer link once projects run on Devnet.
            </p>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div data-build="frame" className="rounded-2xl border border-line bg-card p-6">
            <p className="font-display text-3xl font-bold">
              {usd(p.raised)} <span className="text-base font-normal text-muted">Demo USD</span>
            </p>
            <p className="text-sm text-muted">raised of {usd(p.goal)} goal</p>
            <div className="mt-4">
              <ProgressBar value={percent} />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <dt className="text-xs text-muted">Funded</dt>
                <dd className="font-semibold">{percent}%</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Backers</dt>
                <dd className="font-semibold">{p.backers}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Deadline</dt>
                <dd className="text-sm font-semibold">{deadlineLabel(p.deadline)}</dd>
              </div>
            </dl>
            <div className="mt-5">
              <FundButton project={p.title} open={p.status === "Funding"} />
            </div>
            <a href="#offer-resources" className="mt-3 block text-center text-sm font-semibold text-brand-dark underline">
              Offer resources instead
            </a>
          </div>
          <EscrowPanel p={p} />
        </aside>
      </div>
    </div>
  );
}

function MilestoneRow({ m, index, raised }: { m: Milestone; index: number; raised: number }) {
  const icon = {
    Released: <CheckCircle2 className="h-5 w-5 text-brand" aria-hidden />,
    Passed: <CheckCircle2 className="h-5 w-5 text-brand" aria-hidden />,
    Voting: <Vote className="h-5 w-5 text-violet" aria-hidden />,
    Rejected: <XCircle className="h-5 w-5 text-rose" aria-hidden />,
    Expired: <Clock className="h-5 w-5 text-amber" aria-hidden />,
    Pending: <Circle className="h-5 w-5 text-line" aria-hidden />,
  }[m.status];
  const cast = (m.approveWeight ?? 0) + (m.rejectWeight ?? 0);

  return (
    <li data-build="frame" className="rounded-xl border border-line bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">
              {index + 1}. {m.title}
            </p>
            <p className="text-sm text-ink-soft">
              {m.bps / 100}% · {usd(Math.floor((raised * m.bps) / 10_000))} Demo USD
            </p>
          </div>
          <p className="mt-1 text-sm text-ink-soft">Deliverable: {m.deliverable}</p>
          <p className="mt-1 text-xs font-medium uppercase tracking-wide text-muted">{m.status}</p>
          {m.status === "Voting" && (
            <div className="mt-3 space-y-2 rounded-lg bg-violet-soft/60 p-3">
              <div className="flex justify-between text-sm">
                <span className="font-medium text-violet">
                  Approve {cast ? Math.round(((m.approveWeight ?? 0) / cast) * 100) : 0}%
                </span>
                <span className="text-ink-soft">
                  {usd(cast)} of {usd(raised)} stake voted
                </span>
              </div>
              <ProgressBar value={cast ? Math.round(((m.approveWeight ?? 0) / cast) * 100) : 0} tone="violet" />
              {m.votingDeadline && <p className="text-xs text-ink-soft">Voting {deadlineLabel(m.votingDeadline).toLowerCase()}</p>}
              {m.evidenceHash && (
                <p className="font-mono text-xs text-ink-soft" title={m.evidenceHash}>
                  Evidence hash {shortHash(m.evidenceHash)}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function nextStep(p: Project): string {
  const next = p.milestones.find((m) => m.status !== "Released");
  switch (p.status) {
    case "Funding":
      return `Reach the ${usd(p.goal)} Demo USD goal before the deadline. If it is missed, every backer can claim a full refund.`;
    case "Active":
      return next ? `The team must submit evidence for "${next.title}". Backers then vote to release ${next.bps / 100}%.` : "";
    case "Voting":
      return next ? `Backers are voting on "${next.title}". A pass releases ${next.bps / 100}% of the funds.` : "";
    case "Completed":
      return "All milestones were approved and every tranche has been released.";
    case "Failed":
      return `The project failed. The ${usd(p.raised - p.released)} Demo USD still in escrow is refundable to backers, pro-rata.`;
    case "Refundable":
      return "The funding goal was not reached. Backers can reclaim their full contribution.";
  }
}

function EscrowPanel({ p }: { p: Project }) {
  const held = p.raised - p.released;
  return (
    <div data-build="frame" className="rounded-2xl border border-line bg-card p-6">
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 text-brand-dark" aria-hidden />
        <h2 className="font-semibold">Escrow panel</h2>
      </div>
      <dl className="mt-4 space-y-3 text-sm">
        <Row label="Vault address">
          <span className="text-muted">Assigned when the project is created on Devnet</span>
        </Row>
        <Row label="Held in escrow">{usd(held)} Demo USD</Row>
        <Row label="Released to team">{usd(p.released)} Demo USD</Row>
        <Row label="Milestones released">
          {p.milestones.filter((m) => m.status === "Released").length} of {p.milestones.length}
        </Row>
      </dl>
      <div className="mt-4 flex gap-2 rounded-lg bg-paper p-3 text-sm text-ink-soft">
        <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          <span className="font-semibold text-ink">Before the next release: </span>
          {nextStep(p)}
        </p>
      </div>
      {p.isDemo && (
        <p className="mt-3 text-xs text-muted">Figures on this demo project are sample values, not on-chain balances.</p>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}
