"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { CATEGORIES } from "@/lib/types";
import { projectDraftSchema, type ProjectDraft } from "@/lib/schema";
import { canonicalMetadataHash } from "@/lib/canonical";
import { usd } from "@/lib/format";

const STORAGE_KEY = "crowdcampus:draft:v1";

type Draft = Omit<ProjectDraft, "category"> & { category: string };

const EMPTY: Draft = {
  title: "",
  summary: "",
  category: "",
  university: "",
  problem: "",
  solution: "",
  goal: 1000,
  durationDays: 30,
  team: "",
  links: "",
  milestones: [{ title: "", description: "", deliverable: "", percent: 100 }],
};

const STEPS = [
  { name: "Basics", fields: ["title", "summary", "category", "university"] },
  { name: "Story", fields: ["problem", "solution"] },
  { name: "Funding", fields: ["goal", "durationDays"] },
  { name: "Milestones", fields: ["milestones"] },
  { name: "Team", fields: ["team", "links"] },
  { name: "Review", fields: [] },
] as const;

const inputCls =
  "mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

export function CreateWizard() {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [hash, setHash] = useState("");

  // Autosave: restore once, then persist on every change.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setDraft({ ...EMPTY, ...JSON.parse(saved) });
    } catch {
      /* storage unavailable: start fresh */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      /* storage unavailable: draft lives in memory only */
    }
  }, [draft, loaded]);

  const result = useMemo(() => projectDraftSchema.safeParse(draft), [draft]);
  const errors = useMemo(() => {
    const map: Record<string, string> = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const key = issue.path.join(".");
        if (!map[key]) map[key] = issue.message;
      }
    }
    return map;
  }, [result]);

  const stepErrors = (i: number) =>
    Object.keys(errors).filter((k) => (STEPS[i].fields as readonly string[]).some((f) => k === f || k.startsWith(f + ".")));

  useEffect(() => {
    if (step !== STEPS.length - 1 || !result.success) {
      setHash("");
      return;
    }
    const d = result.data;
    canonicalMetadataHash({
      ...d,
      goal: String(d.goal),
      durationDays: String(d.durationDays),
      milestones: d.milestones.map((m) => ({ ...m, percent: String(m.percent) })),
    }).then(setHash, () => setHash(""));
  }, [step, result]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setMilestone = (i: number, patch: Partial<Draft["milestones"][number]>) =>
    setDraft((d) => ({ ...d, milestones: d.milestones.map((m, j) => (j === i ? { ...m, ...patch } : m)) }));

  const next = () => {
    if (stepErrors(step).length) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const err = (k: string) =>
    showErrors && errors[k] ? <p className="mt-1 text-xs font-medium text-rose">{errors[k]}</p> : null;

  const totalPct = draft.milestones.reduce((s, m) => s + (Number.isFinite(m.percent) ? m.percent : 0), 0);

  return (
    <div className="mt-8">
      <ol className="flex flex-wrap gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.name}>
            <button
              type="button"
              onClick={() => i < step && setStep(i)}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                i === step ? "bg-night text-white" : i < step ? "bg-brand-soft text-brand-dark" : "bg-line text-muted"
              }`}
            >
              {i < step && <Check className="h-3.5 w-3.5" aria-hidden />}
              {i + 1}. {s.name}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-2xl border border-line bg-card p-6 sm:p-8">
        {step === 0 && (
          <div className="space-y-5">
            <Field label="Project title">
              <input className={inputCls} value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Solar Drip Irrigation for Campus Farms" />
              {err("title")}
            </Field>
            <Field label="One-line summary">
              <input className={inputCls} value={draft.summary} onChange={(e) => set("summary", e.target.value)} maxLength={160} />
              <p className="mt-1 text-xs text-muted">{draft.summary.length}/160</p>
              {err("summary")}
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category">
                <select className={inputCls} value={draft.category} onChange={(e) => set("category", e.target.value)}>
                  <option value="">Choose…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                {err("category")}
              </Field>
              <Field label="University">
                <input className={inputCls} value={draft.university} onChange={(e) => set("university", e.target.value)} placeholder="Federal University of Technology, Minna" />
                {err("university")}
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <Field label="What problem are you solving?">
              <textarea rows={5} className={inputCls} value={draft.problem} onChange={(e) => set("problem", e.target.value)} />
              {err("problem")}
            </Field>
            <Field label="What will you build or do?">
              <textarea rows={5} className={inputCls} value={draft.solution} onChange={(e) => set("solution", e.target.value)} />
              {err("solution")}
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Funding goal (Demo USD)">
              <input type="number" min={50} className={inputCls} value={Number.isFinite(draft.goal) ? draft.goal : ""} onChange={(e) => set("goal", e.target.valueAsNumber)} />
              {err("goal")}
            </Field>
            <Field label="Funding period (days)">
              <input type="number" min={7} max={60} className={inputCls} value={Number.isFinite(draft.durationDays) ? draft.durationDays : ""} onChange={(e) => set("durationDays", e.target.valueAsNumber)} />
              {err("durationDays")}
            </Field>
            <p className="text-sm text-ink-soft sm:col-span-2">
              If you don&apos;t reach the goal by the deadline, backers get their full contribution back.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            {draft.milestones.map((m, i) => (
              <fieldset key={i} className="rounded-xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <legend className="text-sm font-semibold">Milestone {i + 1}</legend>
                  {draft.milestones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => set("milestones", draft.milestones.filter((_, j) => j !== i))}
                      className="flex items-center gap-1 text-xs text-rose hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                    </button>
                  )}
                </div>
                <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_120px]">
                  <Field label="Title">
                    <input className={inputCls} value={m.title} onChange={(e) => setMilestone(i, { title: e.target.value })} />
                    {err(`milestones.${i}.title`)}
                  </Field>
                  <Field label="Share (%)">
                    <input type="number" min={5} max={100} className={inputCls} value={Number.isFinite(m.percent) ? m.percent : ""} onChange={(e) => setMilestone(i, { percent: e.target.valueAsNumber })} />
                    {err(`milestones.${i}.percent`)}
                  </Field>
                </div>
                <div className="mt-4">
                  <Field label="Proof backers will see">
                    <input className={inputCls} value={m.deliverable} onChange={(e) => setMilestone(i, { deliverable: e.target.value })} placeholder="Receipts and photos of installed pumps" />
                    {err(`milestones.${i}.deliverable`)}
                  </Field>
                </div>
                <div className="mt-4">
                  <Field label="Description (optional)">
                    <textarea rows={2} className={inputCls} value={m.description} onChange={(e) => setMilestone(i, { description: e.target.value })} />
                  </Field>
                </div>
              </fieldset>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={draft.milestones.length >= 5}
                onClick={() => set("milestones", [...draft.milestones, { title: "", description: "", deliverable: "", percent: 0 }])}
                className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add milestone
              </button>
              <p className={`text-sm font-semibold ${totalPct === 100 ? "text-brand-dark" : "text-rose"}`}>
                Total: {totalPct}% {totalPct !== 100 && "(must be 100%)"}
              </p>
            </div>
            {err("milestones")}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <Field label="Team members (one per line)">
              <textarea rows={4} className={inputCls} value={draft.team} onChange={(e) => set("team", e.target.value)} />
            </Field>
            <Field label="Links and documents (one per line)">
              <textarea rows={3} className={inputCls} value={draft.links} onChange={(e) => set("links", e.target.value)} placeholder="https://github.com/…" />
            </Field>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            {!result.success ? (
              <p className="rounded-lg bg-rose-soft p-4 text-sm text-rose">
                Some steps still need work. Go back and fix the highlighted fields.
              </p>
            ) : (
              <>
                <div>
                  <p className="font-display text-2xl font-bold">{result.data.title}</p>
                  <p className="text-ink-soft">{result.data.summary}</p>
                  <p className="mt-1 text-sm text-muted">
                    {result.data.category} · {result.data.university} · Goal {usd(result.data.goal)} Demo USD over {result.data.durationDays} days
                  </p>
                </div>
                <ol className="space-y-2">
                  {result.data.milestones.map((m, i) => (
                    <li key={i} className="flex justify-between rounded-lg bg-paper px-4 py-3 text-sm">
                      <span>
                        {i + 1}. {m.title}
                      </span>
                      <span className="font-semibold">
                        {m.percent}% · {usd(Math.floor((result.data.goal * m.percent) / 100))} Demo USD
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="rounded-lg border border-line p-4">
                  <p className="text-sm font-semibold">Metadata hash</p>
                  <p className="mt-1 break-all font-mono text-xs text-ink-soft">{hash || "computing…"}</p>
                  <p className="mt-2 text-xs text-muted">
                    This SHA-256 fingerprint of your project details is stored on-chain at publish, so anyone can check the
                    page wasn&apos;t edited afterwards.
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full cursor-not-allowed rounded-lg bg-line px-5 py-3 font-semibold text-ink-soft"
                >
                  Publish to Devnet · Coming soon
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setShowErrors(false);
            setStep((s) => Math.max(0, s - 1));
          }}
          disabled={step === 0}
          className="rounded-lg border border-line bg-card px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          Back
        </button>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(EMPTY);
              setStep(0);
              setShowErrors(false);
            }}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted hover:text-ink"
          >
            Clear draft
          </button>
          {step < STEPS.length - 1 && (
            <button type="button" onClick={next} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      {children}
    </label>
  );
}
