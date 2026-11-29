"use client";

// "Try the escrow": a hands-on simulation of the CrowdCampus program's rules.
// Same arithmetic as programs/crowdcampus/src/math.rs: tranches are
// floor(raised × share), the last milestone takes the remainder, a vote passes
// early with more than half of the raised stake, rejects at half or more, and a
// failed project refunds what's left pro-rata (last claimant takes the dust).

import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Lock, RotateCcw, Unlock, Users, XCircle } from "lucide-react";

const GOAL = 1000;
const SHARES = [50, 30, 20]; // percent
const MAX_RESUBMISSIONS = 1;
const MILESTONES = ["Pumps installed", "Drip lines laid", "Harvest report"];

type Phase = "funding" | "awaiting" | "voting" | "passed" | "rejected" | "completed" | "failed" | "refunded";
type Vote = "approve" | "reject" | null;
type BackerId = "you" | "ada" | "bayo";

interface LogLine {
  id: number;
  text: string;
  tone: "info" | "good" | "bad";
}

const fakeSig = () => Array.from({ length: 6 }, () => "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"[Math.floor(Math.random() * 58)]).join("");

export function EscrowPlayground() {
  const [you, setYou] = useState(400);
  const stakes: Record<BackerId, number> = { you, ada: 350, bayo: 150 };
  const raised = stakes.you + stakes.ada + stakes.bayo;

  const [phase, setPhase] = useState<Phase>("funding");
  const [milestone, setMilestone] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [released, setReleased] = useState(0);
  const [votes, setVotes] = useState<Record<BackerId, Vote>>({ you: null, ada: null, bayo: null });
  const [refunds, setRefunds] = useState<Record<BackerId, number> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [flash, setFlash] = useState<"team" | "backers" | null>(null);

  const push = (text: string, tone: LogLine["tone"] = "info") =>
    setLog((l) => [{ id: Date.now() + Math.random(), text: `${text} · tx ${fakeSig()}…`, tone }, ...l].slice(0, 7));
  const pulse = (to: "team" | "backers") => {
    setFlash(to);
    setTimeout(() => setFlash(null), 900);
  };

  const tranche = (i: number) => (i === SHARES.length - 1 ? raised - released : Math.floor((raised * SHARES[i]) / 100));
  const held = raised - released - (refunds ? Object.values(refunds).reduce((a, b) => a + b, 0) : 0);
  const approve = (Object.keys(votes) as BackerId[]).filter((b) => votes[b] === "approve").reduce((s, b) => s + stakes[b], 0);
  const reject = (Object.keys(votes) as BackerId[]).filter((b) => votes[b] === "reject").reduce((s, b) => s + stakes[b], 0);

  // ------------------------------------------------------------ actions
  const closeFunding = () => {
    setNotice(null);
    if (raised >= GOAL) {
      setPhase("awaiting");
      push(`close_funding: goal met (${raised} / ${GOAL}). Project is now Active`, "good");
    } else {
      setPhase("failed");
      push(`close_funding: goal missed (${raised} / ${GOAL}). Project failed`, "bad");
    }
  };

  const submit = () => {
    setVotes({ you: null, ada: null, bayo: null });
    setNotice(null);
    setPhase("voting");
    push(`${attempt > 0 ? "resubmit" : "submit"}_milestone #${milestone + 1}: evidence posted, voting opens`);
  };

  const castVote = (b: BackerId, v: Vote) => setVotes((x) => ({ ...x, [b]: x[b] === v ? null : v }));

  const count = () => {
    if (approve * 2 > raised) {
      setPhase("passed");
      setNotice(null);
      push(`finalize_vote: passed with ${approve} of ${raised} stake`, "good");
    } else if (reject * 2 >= raised) {
      setNotice(null);
      if (attempt < MAX_RESUBMISSIONS) {
        setPhase("rejected");
        push(`finalize_vote: rejected. The team gets one more try`, "bad");
      } else {
        setPhase("failed");
        push(`finalize_vote: rejected again. Project failed`, "bad");
      }
    } else {
      setNotice(`Not decided yet: approval needs more than ${raised / 2} of the ${raised} staked, rejection needs ${raised / 2} or more. Cast more votes.`);
    }
  };

  const release = () => {
    const amount = tranche(milestone);
    setReleased((r) => r + amount);
    pulse("team");
    push(`release_funds: ${amount} sent from the vault to the team`, "good");
    setAttempt(0);
    if (milestone + 1 === SHARES.length) {
      setPhase("completed");
    } else {
      setMilestone((m) => m + 1);
      setPhase("awaiting");
    }
  };

  const resubmit = () => {
    setAttempt((a) => a + 1);
    submit();
  };

  const refund = () => {
    const pool = raised - released;
    const order: BackerId[] = ["ada", "bayo", "you"];
    let paid = 0;
    const out = { you: 0, ada: 0, bayo: 0 } as Record<BackerId, number>;
    order.forEach((b, i) => {
      const amt = i === order.length - 1 ? pool - paid : Math.floor((stakes[b] * pool) / raised);
      out[b] = amt;
      paid += amt;
    });
    setRefunds(out);
    setPhase("refunded");
    pulse("backers");
    push(`refund_backer ×3: ${out.ada} / ${out.bayo} / ${out.you} returned, vault empty`, "good");
  };

  const reset = () => {
    setPhase("funding");
    setMilestone(0);
    setAttempt(0);
    setReleased(0);
    setVotes({ you: null, ada: null, bayo: null });
    setRefunds(null);
    setNotice(null);
    setLog([]);
  };

  // ------------------------------------------------------------ view helpers
  const step = useMemo(() => {
    switch (phase) {
      case "funding":
        return { title: "1 · Fund the project", body: `Ada and Bayo have pledged ${stakes.ada + stakes.bayo}. Choose your contribution, then close funding. Below the ${GOAL} goal, everyone is refunded in full.` };
      case "awaiting":
        return { title: `${milestone + 2} · The team delivers milestone ${milestone + 1}`, body: `“${MILESTONES[milestone]}” unlocks ${SHARES[milestone]}% (${tranche(milestone)}). The team posts proof, then backers vote.` };
      case "voting":
        return { title: "Vote as each backer", body: "Votes count by stake. Approve to release this tranche, reject to send the team back. Try both." };
      case "passed":
        return { title: "Vote passed", body: `Anyone can now trigger the release. Only this milestone's ${tranche(milestone)} leaves the vault.` };
      case "rejected":
        return { title: "Rejected, one more chance", body: "Backers weren't convinced. The team can resubmit better evidence once. Reject again and the project fails." };
      case "completed":
        return { title: "Project completed", body: "Every milestone was approved and paid out. The vault is empty and the money only ever moved for proven work." };
      case "failed":
        return { title: "Project failed", body: `The ${raised - released} still in the vault was never the team's. Backers can now reclaim it, pro-rata.` };
      case "refunded":
        return { title: "Everyone refunded", body: "Each backer got their share of what was left. Money already released for approved work stays with the team." };
    }
  }, [phase, milestone, raised, released, stakes.ada, stakes.bayo]); // eslint-disable-line react-hooks/exhaustive-deps

  const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50";
  const primary = `${btn} bg-brand text-white hover:bg-brand-dark`;
  const secondary = `${btn} border border-line bg-card text-ink hover:border-ink-soft`;
  const backerName: Record<BackerId, string> = { you: "You", ada: "Ada", bayo: "Bayo" };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      {/* Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">Try it · simulation</p>
          <h3 className="mt-2 font-display text-2xl font-bold">{step.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.body}</p>
        </div>

        {phase === "funding" && (
          <div className="space-y-3">
            <label htmlFor="pg-you" className="flex justify-between text-sm font-medium">
              <span>Your contribution</span>
              <span className="font-mono">{you} Demo USD</span>
            </label>
            <input id="pg-you" type="range" min={50} max={800} step={10} value={you} onChange={(e) => setYou(Number(e.target.value))} className="w-full accent-[var(--color-brand)]" />
            <div className="h-3 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.min(100, (raised / GOAL) * 100)}%` }} />
            </div>
            <p className="text-sm">
              <span className="font-semibold">{raised}</span> <span className="text-muted">of {GOAL} goal</span>
              {raised < GOAL ? <span className="text-amber"> · short by {GOAL - raised}</span> : <span className="text-brand-dark"> · goal met</span>}
            </p>
            <button type="button" onClick={closeFunding} className={primary}>
              Close funding <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

        {phase === "awaiting" && (
          <button type="button" onClick={submit} className={primary}>
            Team: submit evidence for “{MILESTONES[milestone]}”
          </button>
        )}

        {phase === "voting" && (
          <div className="space-y-3">
            {(Object.keys(stakes) as BackerId[]).map((b) => (
              <div key={b} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                <span className="text-sm">
                  <span className="font-semibold">{backerName[b]}</span> <span className="text-muted">· stake {stakes[b]}</span>
                </span>
                <span className="flex gap-2">
                  <button type="button" aria-pressed={votes[b] === "approve"} onClick={() => castVote(b, "approve")} className={`${btn} px-3 py-1.5 ${votes[b] === "approve" ? "bg-brand text-white" : "border border-line"}`}>
                    Approve
                  </button>
                  <button type="button" aria-pressed={votes[b] === "reject"} onClick={() => castVote(b, "reject")} className={`${btn} px-3 py-1.5 ${votes[b] === "reject" ? "bg-rose text-white" : "border border-line"}`}>
                    Reject
                  </button>
                </span>
              </div>
            ))}
            <div className="flex h-3 overflow-hidden rounded-full bg-line" aria-label={`Approve ${approve}, reject ${reject} of ${raised}`}>
              <div className="bg-brand transition-all" style={{ width: `${(approve / raised) * 100}%` }} />
              <div className="bg-rose transition-all" style={{ width: `${(reject / raised) * 100}%` }} />
            </div>
            <p className="text-xs text-muted">
              Approve {approve} · Reject {reject} · Passes above {raised / 2}
            </p>
            <button type="button" onClick={count} className={primary}>
              Count the vote
            </button>
          </div>
        )}

        {phase === "passed" && (
          <button type="button" onClick={release} className={primary}>
            <Unlock className="h-4 w-4" aria-hidden /> Release {tranche(milestone)} to the team
          </button>
        )}
        {phase === "rejected" && (
          <button type="button" onClick={resubmit} className={primary}>
            Team: resubmit better evidence
          </button>
        )}
        {phase === "failed" && (
          <button type="button" onClick={refund} className={primary}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Backers: claim refunds
          </button>
        )}
        {(phase === "completed" || phase === "refunded") && (
          <button type="button" onClick={reset} className={secondary}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Play again
          </button>
        )}

        {notice && <p className="rounded-lg bg-amber-soft p-3 text-sm text-ink">{notice}</p>}
        {phase !== "funding" && phase !== "completed" && phase !== "refunded" && (
          <button type="button" onClick={reset} className="self-start text-xs font-medium text-muted underline hover:text-ink">
            Start over
          </button>
        )}
      </div>

      {/* Vault visualisation */}
      <div className="flex flex-col gap-4 rounded-2xl bg-night p-6 text-white">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="h-4 w-4" aria-hidden /> Escrow vault
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums">{phase === "funding" ? raised : held}</p>
        </div>

        <div className="flex flex-col gap-2" aria-label="Milestone tranches">
          {SHARES.map((s, i) => {
            const isReleased = i < milestone || phase === "completed";
            const isCurrent = i === milestone && phase !== "funding" && phase !== "completed";
            const refundedAway = phase === "refunded" && !isReleased;
            const amount = phase === "funding" ? Math.floor((raised * s) / 100) : i === SHARES.length - 1 ? raised - Math.floor((raised * SHARES[0]) / 100) - Math.floor((raised * SHARES[1]) / 100) : Math.floor((raised * s) / 100);
            return (
              <div
                key={i}
                style={{ flexBasis: `${s * 1.4}px` }}
                className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-3 ring-1 transition-all duration-500 ${
                  isReleased
                    ? "translate-x-3 bg-emerald-400/15 opacity-60 ring-emerald-300/40"
                    : refundedAway
                      ? "bg-amber-300/10 opacity-50 ring-amber-200/30"
                      : isCurrent && (phase === "voting" || phase === "passed")
                        ? "bg-white/10 ring-violet-300/70"
                        : "bg-white/5 ring-white/10"
                }`}
              >
                <span className="text-sm">
                  <span className="font-semibold">{MILESTONES[i]}</span> <span className="text-white/60">· {s}%</span>
                </span>
                <span className="flex items-center gap-2 font-mono text-sm tabular-nums">
                  {isReleased ? <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden /> : refundedAway ? <RotateCcw className="h-4 w-4 text-amber-200" aria-hidden /> : phase === "failed" ? <XCircle className="h-4 w-4 text-rose-300" aria-hidden /> : <Lock className="h-4 w-4 text-white/40" aria-hidden />}
                  {amount}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className={`rounded-xl p-3 ring-1 transition-all ${flash === "team" ? "bg-emerald-400/25 ring-emerald-300" : "bg-white/5 ring-white/10"}`}>
            <p className="text-white/60">Student team received</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{released}</p>
          </div>
          <div className={`rounded-xl p-3 ring-1 transition-all ${flash === "backers" ? "bg-amber-300/25 ring-amber-200" : "bg-white/5 ring-white/10"}`}>
            <p className="flex items-center gap-1 text-white/60">
              <Users className="h-3.5 w-3.5" aria-hidden /> Backers refunded
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{refunds ? `${refunds.ada} / ${refunds.bayo} / ${refunds.you}` : "0"}</p>
          </div>
        </div>

        <ol className="min-h-24 space-y-1.5 font-mono text-xs" aria-live="polite">
          {log.length === 0 && <li className="text-white/40">Contract activity appears here.</li>}
          {log.map((l) => (
            <li key={l.id} className={l.tone === "good" ? "text-emerald-300" : l.tone === "bad" ? "text-rose-300" : "text-white/75"}>
              › {l.text}
            </li>
          ))}
        </ol>
        <p className="text-[11px] text-white/40">Simulation in your browser. Same rules as the real program on Solana devnet; transaction ids here are illustrative.</p>
      </div>
    </div>
  );
}
