import Link from "next/link";
import type { Project } from "@/lib/types";
import { deadlineLabel, pct, usd } from "@/lib/format";
import { Cover, DemoBadge, LiveBadge, ProgressBar, StatusBadge, VerifiedBadge } from "./ui";

export function ProjectCard({ p }: { p: Project }) {
  const percent = pct(p.raised, p.goal);
  return (
    <Link
      data-build="frame"
      href={`/projects/${p.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-lg hover:shadow-ink/5"
    >
      <Cover hue={p.hue} category={p.category} image={p.image} className="h-36" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={p.status} />
          {p.isDemo ? <DemoBadge /> : <LiveBadge />}
          <span className="text-xs text-muted">{p.category}</span>
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold leading-snug text-ink group-hover:text-brand-dark">{p.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{p.summary}</p>
        </div>
        <div className="text-xs text-muted">
          <span className="font-medium text-ink-soft">{p.creator}</span> · {p.university}
          {p.verified && (
            <div className="mt-1">
              <VerifiedBadge />
            </div>
          )}
        </div>
        <div className="mt-auto space-y-2">
          <ProgressBar value={percent} />
          <div className="flex items-baseline justify-between text-sm">
            <span>
              <span className="font-semibold text-ink">{usd(p.raised)}</span>
              <span className="text-muted"> / {usd(p.goal)} Demo USD</span>
            </span>
            <span className="font-semibold text-brand-dark">{percent}%</span>
          </div>
          <div className="flex justify-between text-xs text-muted">
            <span>{p.backers} backers</span>
            <span>{deadlineLabel(p.deadline)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
