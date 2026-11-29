"use client";

// A live devnet project: everything on this page is read from the chain, and
// every button sends a real transaction signed by the visitor's wallet.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BN } from "@coral-xyz/anchor";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { CheckCircle2, Circle, ExternalLink, Lock, Radio, Vote, XCircle } from "lucide-react";
import {
  MINT_LABEL,
  UNIT,
  accounts,
  backerPda,
  decodeMilestone,
  decodeProject,
  explorerAddr,
  explorerTx,
  methods,
  milestonePda,
  readOnlyProgram,
  uiStatus,
  votePda,
  type ChainMilestone,
  type ChainProject,
} from "@/lib/chain/program";
import type { ProjectDraft } from "@/lib/schema";
import { shortAddress } from "@/lib/siws";
import { usd } from "@/lib/format";
import { ProgressBar, StatusBadge } from "@/components/ui";
import { useCrowd } from "./useCrowd";

interface Props {
  initial: ChainProject;
  draft: ProjectDraft | null;
}

interface Mine {
  backed: number;
  refunded: boolean;
  voted: boolean;
  balance: number; // Demo USD in wallet
}

const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));

function when(unix: number) {
  const d = unix - Date.now() / 1000;
  if (d <= 0) return "passed";
  if (d < 90) return `in ${Math.ceil(d)}s`;
  if (d < 5400) return `in ${Math.ceil(d / 60)} min`;
  if (d < 172800) return `in ${Math.ceil(d / 3600)} h`;
  return `in ${Math.ceil(d / 86400)} days`;
}

export function LiveProjectView({ initial, draft }: Props) {
  const [p, setP] = useState<ChainProject>(initial);
  const [m, setM] = useState<ChainMilestone | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [amount, setAmount] = useState("25");
  const [evidence, setEvidence] = useState("");
  const [faucetMsg, setFaucetMsg] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [, tick] = useState(0);
  const { connection, wallet, run, busy, error, log } = useCrowd();
  const { setVisible } = useWalletModal();

  const project = useMemo(() => new PublicKey(p.address), [p.address]);
  const mint = useMemo(() => new PublicKey(p.mint), [p.mint]);
  const me = wallet?.publicKey ?? null;
  const isCreator = !!me && me.toBase58() === p.creator;

  const refresh = useCallback(async () => {
    const prog = readOnlyProgram(connection);
    const acc = await accounts(prog, "project").fetch(project);
    const next = decodeProject(project, acc);
    setP(next);
    const idx = Math.min(next.releasedCount, Math.max(0, next.milestoneCount - 1));
    const mAcc = next.status === "funding" ? null : await accounts(prog, "milestone").fetchNullable(milestonePda(project, idx));
    const ms = mAcc ? decodeMilestone(mAcc) : null;
    setM(ms);
    if (me) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec: any = await accounts(prog, "backerRecord").fetchNullable(backerPda(project, me));
      const voted = ms ? !!(await connection.getAccountInfo(votePda(project, ms.index, ms.attempt, me))) : false;
      let balance = 0;
      try {
        balance = Number((await connection.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, me))).value.uiAmount ?? 0);
      } catch {
        balance = 0;
      }
      setMine({
        backed: rec ? new BN(rec.amount).toNumber() / UNIT : 0,
        refunded: rec ? !!rec.refunded : false,
        voted,
        balance,
      });
    } else {
      setMine(null);
    }
  }, [connection, project, mint, me]);

  // Background refresh: on a network or rate-limit hiccup keep the last good
  // data and say so, rather than throwing.
  const safeRefresh = useCallback(() => {
    refresh().then(
      () => setStale(false),
      () => setStale(true)
    );
  }, [refresh]);

  useEffect(() => {
    safeRefresh();
    const poll = setInterval(safeRefresh, 15000);
    const clock = setInterval(() => tick((t) => t + 1), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [safeRefresh]);

  const after = async (sig: string | null) => {
    if (sig) safeRefresh();
  };

  // ------------------------------------------------------------ actions
  const fund = () =>
    run(`Fund ${amount} ${MINT_LABEL}`, (prog) =>
      methods(prog)
        .fundProject(new BN(Math.round(Number(amount) * UNIT)))
        .accountsPartial({
          backer: me,
          project,
          mint,
          vault: new PublicKey(p.vault),
          backerToken: getAssociatedTokenAddressSync(mint, me!),
          backerRecord: backerPda(project, me!),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc()
    ).then(after);

  const closeFunding = () =>
    run("Close funding", (prog) => methods(prog).closeFunding().accountsPartial({ project }).rpc()).then(after);

  const resubmit = p.currentAttempt >= 1 && (p.milestoneState === "rejected" || p.milestoneState === "expired");
  const submit = async () => {
    const uri = evidence.trim();
    const hash = await sha256(uri);
    await run(resubmit ? "Resubmit evidence" : "Submit evidence", (prog) =>
      (resubmit ? methods(prog).resubmitMilestone(hash, uri) : methods(prog).submitMilestone(hash, uri))
        .accountsPartial({ creator: me, project, milestone: milestonePda(project, p.releasedCount) })
        .rpc()
    ).then(after);
    setEvidence("");
  };

  const vote = (approve: boolean) =>
    run(approve ? "Vote: approve" : "Vote: reject", (prog) =>
      methods(prog)
        .voteOnMilestone(approve)
        .accountsPartial({
          voter: me,
          project,
          milestone: milestonePda(project, p.releasedCount),
          backerRecord: backerPda(project, me!),
          voteRecord: votePda(project, p.releasedCount, m!.attempt, me!),
        })
        .rpc()
    ).then(after);

  const finalize = () =>
    run("Count the vote", (prog) =>
      methods(prog).finalizeVote().accountsPartial({ project, milestone: milestonePda(project, p.releasedCount) }).rpc()
    ).then(after);

  const release = () => {
    const creator = new PublicKey(p.creator);
    const creatorToken = getAssociatedTokenAddressSync(mint, creator);
    return run("Release funds to the team", (prog) =>
      methods(prog)
        .releaseFunds()
        .accountsPartial({
          project,
          milestone: milestonePda(project, p.releasedCount),
          mint,
          vault: new PublicKey(p.vault),
          creatorToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions([createAssociatedTokenAccountIdempotentInstruction(me!, creatorToken, creator, mint)])
        .rpc()
    ).then(after);
  };

  const markFailed = () =>
    run("Mark project failed", (prog) => methods(prog).markProjectFailed().accountsPartial({ project }).rpc()).then(after);

  const refund = () =>
    run("Claim refund", (prog) =>
      methods(prog)
        .refundBacker()
        .accountsPartial({
          backer: me,
          project,
          backerRecord: backerPda(project, me!),
          mint,
          vault: new PublicKey(p.vault),
          backerToken: getAssociatedTokenAddressSync(mint, me!),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc()
    ).then(after);

  const faucet = async () => {
    setFaucetMsg("Requesting test tokens…");
    const r = await fetch("/api/faucet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: me?.toBase58() }),
    }).then((x) => x.json());
    setFaucetMsg(r.error ?? `Received ${r.amount} ${MINT_LABEL}.`);
    safeRefresh();
  };

  // ------------------------------------------------------------ view
  const now = Date.now() / 1000;
  const status = uiStatus(p);
  const percent = p.goal > 0 ? Math.min(100, Math.round((p.raised / p.goal) * 100)) : 0;
  const fundingOpen = p.status === "funding" && now < p.fundingDeadline;
  const failable =
    p.status === "active" &&
    ((["rejected", "expired"].includes(p.milestoneState) && p.currentAttempt > p.maxResubmissions) ||
      (["awaitingSubmission", "rejected", "expired"].includes(p.milestoneState) && now > p.nextMilestoneDeadline));
  const canSubmit =
    isCreator &&
    p.status === "active" &&
    now <= p.nextMilestoneDeadline &&
    ((p.milestoneState === "awaitingSubmission" && p.currentAttempt === 0) ||
      (resubmit && p.currentAttempt <= p.maxResubmissions));
  const milestones = Array.from({ length: p.milestoneCount }, (_, i) => ({
    title: draft?.milestones[i]?.title ?? `Milestone ${i + 1}`,
    deliverable: draft?.milestones[i]?.deliverable ?? "",
    bps: p.milestoneBps[i],
  }));
  const btn = "rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href="/explore" className="text-sm font-medium text-ink-soft hover:text-ink">
        ← All projects
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
          <Radio className="h-3 w-3" aria-hidden /> Live on Solana devnet
        </span>
        {draft && <span className="text-sm text-muted">{draft.category}</span>}
      </div>
      <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-tight">{draft?.title ?? "On-chain project"}</h1>
      {draft && <p className="mt-3 max-w-3xl text-lg text-ink-soft">{draft.summary}</p>}
      <p className="mt-3 text-sm text-ink-soft">
        Creator{" "}
        <a className="font-mono font-semibold text-ink underline" href={explorerAddr(p.creator)} target="_blank" rel="noreferrer">
          {shortAddress(p.creator)}
        </a>
        {draft && <> · {draft.university}</>}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-8">
          {draft ? (
            <section>
              <h2 className="font-display text-2xl font-bold">The problem</h2>
              <p className="mt-2 leading-relaxed text-ink-soft">{draft.problem}</p>
              <h2 className="mt-6 font-display text-2xl font-bold">The plan</h2>
              <p className="mt-2 leading-relaxed text-ink-soft">{draft.solution}</p>
            </section>
          ) : (
            <p className="rounded-xl border border-dashed border-line p-5 text-sm text-ink-soft">
              The description for this project hasn&apos;t been published to this site. Everything below is read directly from
              the chain.
            </p>
          )}

          <section>
            <h2 className="font-display text-2xl font-bold">Milestones</h2>
            <ol className="mt-4 space-y-3">
              {milestones.map((ms, i) => {
                const released = i < p.releasedCount;
                const current = i === p.releasedCount && p.status !== "funding";
                const voting = current && m?.status === "voting";
                const cast = (m?.approve ?? 0) + (m?.reject ?? 0);
                return (
                  <li key={i} className="rounded-xl border border-line bg-card p-5">
                    <div className="flex items-start gap-3">
                      {released ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 text-brand" aria-hidden />
                      ) : voting ? (
                        <Vote className="mt-0.5 h-5 w-5 text-violet" aria-hidden />
                      ) : current && ["rejected", "expired"].includes(p.milestoneState) ? (
                        <XCircle className="mt-0.5 h-5 w-5 text-rose" aria-hidden />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 text-line" aria-hidden />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-semibold">
                            {i + 1}. {ms.title}
                          </p>
                          <p className="text-sm text-ink-soft">
                            {ms.bps / 100}% · {usd(Math.floor((p.raised * ms.bps) / 10_000))} {MINT_LABEL}
                          </p>
                        </div>
                        {ms.deliverable && <p className="mt-1 text-sm text-ink-soft">Proof: {ms.deliverable}</p>}
                        <p className="mt-1 text-xs font-medium uppercase tracking-wide text-muted">
                          {released ? "Released" : current ? (m?.status ?? p.milestoneState).replace(/([A-Z])/g, " $1") : "Locked"}
                          {current && p.currentAttempt > 0 && ` · attempt ${p.currentAttempt + 1}`}
                        </p>
                        {current && m && (
                          <div className="mt-3 space-y-2 rounded-lg bg-violet-soft/60 p-3 text-sm">
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="font-medium text-violet">
                                Approve {usd(m.approve)} · Reject {usd(m.reject)}
                              </span>
                              <span className="text-ink-soft">
                                {usd(cast)} of {usd(p.raised)} stake voted
                              </span>
                            </div>
                            <ProgressBar value={cast ? Math.round((m.approve / cast) * 100) : 0} tone="violet" />
                            {voting && <p className="text-xs text-ink-soft">Voting closes {when(m.votingDeadline)}</p>}
                            {m.evidenceUri && (
                              <p className="truncate text-xs">
                                Evidence:{" "}
                                <a href={m.evidenceUri} target="_blank" rel="noreferrer" className="underline">
                                  {m.evidenceUri}
                                </a>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {log.length > 0 && (
            <section>
              <h2 className="font-display text-2xl font-bold">Your transactions</h2>
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-card text-sm">
                {log.map((t) => (
                  <li key={t.signature} className="flex items-center justify-between gap-3 p-3">
                    <span>{t.label}</span>
                    <a href={explorerTx(t.signature)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-brand-dark underline">
                      {t.signature.slice(0, 8)}… <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border border-line bg-card p-6">
            <p className="font-display text-3xl font-bold">
              {usd(p.raised)} <span className="text-base font-normal text-muted">{MINT_LABEL}</span>
            </p>
            <p className="text-sm text-muted">raised of {usd(p.goal)} goal · {p.backerCount} backers</p>
            <div className="mt-4">
              <ProgressBar value={percent} />
            </div>
            <p className="mt-3 text-xs text-muted">
              {p.status === "funding"
                ? `Funding closes ${when(p.fundingDeadline)}`
                : p.status === "active" && p.milestoneState !== "voting" && p.milestoneState !== "passed"
                  ? `Next submission due ${when(p.nextMilestoneDeadline)}`
                  : null}
            </p>

            <div className="mt-5 space-y-3">
              {!me ? (
                <button type="button" onClick={() => setVisible(true)} className={`${btn} w-full bg-night text-white`}>
                  Connect wallet to take part
                </button>
              ) : (
                <>
                  {mine && (
                    <p className="text-xs text-ink-soft">
                      Your wallet: {usd(mine.balance)} {MINT_LABEL}
                      {mine.backed > 0 && <> · you backed {usd(mine.backed)}</>}
                      {isCreator && <> · you created this project</>}
                    </p>
                  )}

                  {fundingOpen && !isCreator && (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <label className="sr-only" htmlFor="amt">Amount</label>
                        <input
                          id="amt"
                          type="number"
                          min={p.minContribution}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="w-28 rounded-lg border border-line bg-card px-3 py-2 text-sm"
                        />
                        <button type="button" disabled={!!busy || Number(amount) < p.minContribution} onClick={fund} className={`${btn} flex-1 bg-brand text-white hover:bg-brand-dark`}>
                          {busy?.startsWith("Fund") ? "Confirm in wallet…" : "Fund into escrow"}
                        </button>
                      </div>
                      <p className="text-xs text-muted">Minimum {p.minContribution} {MINT_LABEL}. Donation-style support, refundable by the rules below.</p>
                    </div>
                  )}

                  {p.status === "funding" && !fundingOpen && (
                    <button type="button" disabled={!!busy} onClick={closeFunding} className={`${btn} w-full bg-night text-white`}>
                      Close funding {p.raised >= p.goal ? "(goal met)" : "(goal missed → refunds)"}
                    </button>
                  )}

                  {canSubmit && (
                    <div className="space-y-2">
                      <input
                        value={evidence}
                        onChange={(e) => setEvidence(e.target.value)}
                        placeholder="Link to your evidence (photos, report, repo)"
                        maxLength={200}
                        className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
                      />
                      <button type="button" disabled={!!busy || evidence.trim().length < 8} onClick={submit} className={`${btn} w-full bg-brand text-white`}>
                        {resubmit ? "Resubmit evidence for a new vote" : "Submit evidence for a vote"}
                      </button>
                    </div>
                  )}

                  {m?.status === "voting" && mine && mine.backed > 0 && !mine.voted && !isCreator && now < m.votingDeadline && (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" disabled={!!busy} onClick={() => vote(true)} className={`${btn} bg-brand text-white`}>
                        Approve
                      </button>
                      <button type="button" disabled={!!busy} onClick={() => vote(false)} className={`${btn} border border-line`}>
                        Reject
                      </button>
                    </div>
                  )}
                  {m?.status === "voting" && mine?.voted && <p className="text-sm text-ink-soft">You voted on this attempt.</p>}

                  {m?.status === "voting" && (
                    <button type="button" disabled={!!busy} onClick={finalize} className={`${btn} w-full border border-line`}>
                      Count the vote
                    </button>
                  )}

                  {p.milestoneState === "passed" && p.status === "active" && (
                    <button type="button" disabled={!!busy} onClick={release} className={`${btn} w-full bg-brand text-white`}>
                      Release {milestones[p.releasedCount]?.bps / 100}% to the team
                    </button>
                  )}

                  {failable && (
                    <button type="button" disabled={!!busy} onClick={markFailed} className={`${btn} w-full border border-rose text-rose`}>
                      Mark project failed (opens refunds)
                    </button>
                  )}

                  {p.status === "failed" && mine && mine.backed > 0 && !mine.refunded && (
                    <button type="button" disabled={!!busy} onClick={refund} className={`${btn} w-full bg-brand text-white`}>
                      Claim your refund
                    </button>
                  )}
                  {p.status === "failed" && mine?.refunded && <p className="text-sm text-ink-soft">Your refund was paid.</p>}

                  {mine && mine.balance < p.minContribution && p.status === "funding" && (
                    <button type="button" onClick={faucet} className="text-sm font-semibold text-brand-dark underline">
                      Get test tokens (500 {MINT_LABEL})
                    </button>
                  )}
                  {faucetMsg && <p className="text-xs text-ink-soft">{faucetMsg}</p>}
                </>
              )}
              {busy && <p className="text-sm text-ink-soft">{busy}: confirm in your wallet…</p>}
              {stale && <p className="text-xs text-muted">Couldn&apos;t reach devnet just now; showing the last known state. Retrying…</p>}
              {error && <p className="rounded-lg bg-rose-soft p-3 text-sm text-rose">{error}</p>}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-6 text-sm">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-brand-dark" aria-hidden />
              <h2 className="font-semibold">Escrow panel · on-chain</h2>
            </div>
            <dl className="mt-4 space-y-3">
              {[
                ["Vault", <a key="v" href={explorerAddr(p.vault)} target="_blank" rel="noreferrer" className="font-mono underline">{shortAddress(p.vault)}</a>],
                ["Project account", <a key="p" href={explorerAddr(p.address)} target="_blank" rel="noreferrer" className="font-mono underline">{shortAddress(p.address)}</a>],
                ["Held in escrow", `${usd(p.raised - p.released - p.refunded)} ${MINT_LABEL}`],
                ["Released to team", `${usd(p.released)} ${MINT_LABEL}`],
                ["Refunded", `${usd(p.refunded)} ${MINT_LABEL}`],
                ["Milestones released", `${p.releasedCount} of ${p.milestoneCount}`],
                ["Metadata hash", <span key="h" className="font-mono" title={p.metadataHash}>{p.metadataHash.slice(0, 10)}…</span>],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-4">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {draft && <p className="mt-3 text-xs text-brand-dark">✓ Description verified against the on-chain hash</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
