import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <h1 className="font-display text-4xl font-bold">Page not found</h1>
      <p className="mt-3 text-ink-soft">That project or page doesn&apos;t exist.</p>
      <Link href="/explore" className="mt-6 inline-block font-semibold text-brand-dark hover:underline">
        Explore projects →
      </Link>
    </div>
  );
}
