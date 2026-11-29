"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CATEGORIES, STATUSES, type Project } from "@/lib/types";
import { daysLeft, pct } from "@/lib/format";
import { ProjectCard } from "@/components/ProjectCard";

const SORTS = {
  trending: { label: "Most backers", fn: (a: Project, b: Project) => b.backers - a.backers },
  funded: { label: "Most funded", fn: (a: Project, b: Project) => pct(b.raised, b.goal) - pct(a.raised, a.goal) },
  ending: { label: "Ending soon", fn: (a: Project, b: Project) => daysLeft(a.deadline) - daysLeft(b.deadline) },
  goal: { label: "Largest goal", fn: (a: Project, b: Project) => b.goal - a.goal },
} as const;
type SortKey = keyof typeof SORTS;

const selectCls =
  "rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

export function ExploreBoard({ projects }: { projects: Project[] }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [campus, setCampus] = useState("");
  const [sort, setSort] = useState<SortKey>("trending");

  const universities = useMemo(() => [...new Set(projects.map((p) => p.university))].sort(), [projects]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects
      .filter((p) => !category || p.category === category)
      .filter((p) => !status || p.status === status)
      .filter((p) => !campus || p.university === campus)
      .filter(
        (p) =>
          !needle ||
          [p.title, p.summary, p.creator, p.university, p.category].some((s) => s.toLowerCase().includes(needle))
      )
      // Live devnet projects first, then the chosen order.
      .sort((a, b) => Number(a.isDemo) - Number(b.isDemo) || SORTS[sort].fn(a, b));
  }, [projects, q, category, status, campus, sort]);

  return (
    <>
      <div data-build="frame" className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by project, student or university"
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select aria-label="Campus" value={campus} onChange={(e) => setCampus(e.target.value)} className={selectCls}>
            <option value="">All campuses</option>
            {universities.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={selectCls}>
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-6 text-sm text-muted" aria-live="polite">
        {shown.length} {shown.length === 1 ? "project" : "projects"}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line p-12 text-center text-ink-soft">
          No projects match those filters.
        </div>
      ) : (
        <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </>
  );
}
