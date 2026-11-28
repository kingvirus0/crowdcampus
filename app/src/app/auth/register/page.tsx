import Link from "next/link";
import { ComingSoon } from "@/components/ui";

export const metadata = { title: "Create your account · CrowdCampus" };

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-line bg-card p-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">Create your account</h1>
          <ComingSoon />
        </div>
        <p className="mt-2 text-sm text-ink-soft">Students launch projects. Anyone can back them.</p>
        <label className="mt-6 block text-sm font-medium">
          Email
          <input
            type="email"
            disabled
            placeholder="you@futminna.edu.ng"
            className="mt-1 w-full cursor-not-allowed rounded-lg border border-line bg-paper px-3 py-2 text-sm"
          />
        </label>
        <button type="button" disabled className="mt-4 w-full cursor-not-allowed rounded-lg bg-line px-5 py-3 font-semibold text-ink-soft">
          Email me a sign-in link
        </button>
        <p className="mt-4 text-xs text-muted">
          Email sign-in arrives with the Supabase backend. You can browse projects and draft your own without an account.
        </p>
        <p className="mt-6 text-sm text-ink-soft">Already have an account? <Link href="/auth/login" className="font-semibold text-brand-dark">Log in</Link></p>
      </div>
    </div>
  );
}
