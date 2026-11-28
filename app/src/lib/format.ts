export function usd(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function pct(raised: number, goal: number): number {
  return goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
}

// "Now" is pinned per render so server and client agree within a request.
export function daysLeft(iso: string, now: Date = new Date()): number {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

export function deadlineLabel(iso: string): string {
  const d = daysLeft(iso);
  if (d > 1) return `${d} days left`;
  if (d === 1) return "1 day left";
  if (d === 0) return "Ends today";
  return `Ended ${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function shortHash(h: string): string {
  return `${h.slice(0, 6)}…${h.slice(-6)}`;
}
