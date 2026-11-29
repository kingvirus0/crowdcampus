"use client";

import { useEffect, useState } from "react";

const offers = new Map([
  ["credits-25", "$25 in API credits"],
  ["credits-50", "$50 in API credits"],
  ["credits-100", "$100 in API credits"],
  ["subscription-1", "Software subscription (1 month)"],
  ["subscription-3", "Software subscription (3 months)"],
]);
const offerIds = Array.from(offers.keys());

function storageKeys(prefix: string, id: string) {
  const current = prefix + id;
  if (!id.startsWith("subscription-")) return [current];

  // Earlier v1 gifts used <provider>-<months>. Read them in place until withdrawn.
  const previous = Object.keys(localStorage).filter(key => {
    if (key === current || !key.startsWith(prefix)) return false;
    const term = /^(?!credits-)[a-z]+-(1|3)$/.exec(key.slice(prefix.length))?.[1];
    return term !== undefined && id === `subscription-${term}`;
  });
  return [current, ...previous];
}

export function ResourcePledges({ projectId }: { projectId: string }) {
  const prefix = `crowdcampus:pledges:v1:${projectId}:`;
  const [saved, setSaved] = useState<string[] | null>(null);
  const [choice, setChoice] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function refresh(event?: StorageEvent) {
      if (event?.key && !event.key.startsWith(prefix)) return;
      try {
        setSaved(offerIds.filter(id => storageKeys(prefix, id).some(key => localStorage.getItem(key) === "1")));
        setNotice("");
      } catch {
        setSaved(null);
        setNotice("Could not load your pledges. Allow browser storage and reload this page.");
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [prefix]);

  function update(id: string, add: boolean) {
    if (saved === null || !offers.has(id)) return;
    try {
      // Each offer has its own key so a second tab cannot overwrite other pledges.
      if (add) {
        localStorage.setItem(prefix + id, "1");
      } else {
        for (const key of storageKeys(prefix, id)) localStorage.removeItem(key);
      }
    } catch {
      setNotice("Change not saved. Your browser could not update local storage.");
      return;
    }
    setSaved(current => current && offerIds.filter(offer => offer === id ? add : current.includes(offer)));
    setChoice("");
    setNotice(add ? "Pledge saved in this browser." : "Pledge removed from this browser.");
  }

  return (
    <section id="offer-resources" aria-labelledby="offer-title" className="scroll-mt-24 rounded-2xl border border-line bg-card p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">In-kind support / Local demo</p>
      <h2 id="offer-title" className="mt-1 font-display text-2xl font-bold">Offer resources</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Pledge API credits or a gifted subscription instead of money. This demo saves your choice only in this browser.
        Nothing is sent to the team or added to its funding total.
      </p>

      <form className="mt-5" onSubmit={event => {
        event.preventDefault();
        update(choice, true);
      }}>
        <label htmlFor="pledge-resource" className="text-sm font-semibold">Resource to pledge</label>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row">
          <select id="pledge-resource" required disabled={saved === null} value={choice}
            onChange={event => setChoice(event.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2.5 text-sm">
            <option value="" disabled>Choose a resource</option>
            {Array.from(offers, ([id, label]) => <option key={id} value={id} disabled={saved?.includes(id)}>{label}</option>)}
          </select>
          <button type="submit" disabled={saved === null || !choice || saved.includes(choice)}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-soft">
            Save pledge
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">No API keys, passwords or gift codes are collected.</p>
      </form>

      {!!saved?.length && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 id="saved-pledges" className="text-sm font-semibold">Your saved pledges</h3>
          <ul aria-labelledby="saved-pledges" className="mt-1 divide-y divide-line">
            {saved.map(id => (
              <li key={id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{offers.get(id)}</span>
                <button type="button" aria-label={`Remove ${offers.get(id)}`}
                  onClick={() => update(id, false)}
                  className="rounded px-2 py-1 text-ink-soft underline hover:text-ink">Remove</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p role="status" className={notice ? "mt-3 text-sm font-medium text-ink" : "sr-only"}>{notice}</p>
    </section>
  );
}
