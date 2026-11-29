import Link from "next/link";
import {
  BadgeCheck,
  Bot,
  BookOpen,
  Briefcase,
  Cpu,
  FlaskConical,
  HeartPulse,
  Palette,
  Sprout,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Category, ProjectStatus } from "@/lib/types";

const STATUS_STYLE: Record<ProjectStatus, string> = {
  Funding: "bg-sky-soft text-sky",
  Active: "bg-brand-soft text-brand-dark",
  Voting: "bg-violet-soft text-violet",
  Completed: "bg-night text-white",
  Failed: "bg-rose-soft text-rose",
  Refundable: "bg-amber-soft text-amber",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {status}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span
      className="inline-flex items-center rounded-full border border-dashed border-amber/60 bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber"
      title="Sample project for demonstration. Not real funding."
    >
      Demo data
    </span>
  );
}

export function LiveBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-dark"
      title="Real project on Solana devnet. Figures are read from the chain."
    >
      <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden /> Live on devnet
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-dark" title="Student status verified">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
      Verified student
    </span>
  );
}

export function ComingSoon({ label = "Coming soon" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-line px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
      {label}
    </span>
  );
}

export function ProgressBar({ value, tone = "brand" }: { value: number; tone?: "brand" | "violet" }) {
  return (
    <div
      data-build="bar"
      className="h-2 w-full overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full ${tone === "brand" ? "bg-brand" : "bg-violet"}`}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  Technology: Cpu,
  AI: Bot,
  Agriculture: Sprout,
  Education: BookOpen,
  Health: HeartPulse,
  Engineering: Wrench,
  Research: FlaskConical,
  "Social Impact": Users,
  Business: Briefcase,
  Creative: Palette,
};

export function Cover({
  hue,
  category,
  image,
  alt = "",
  className = "",
}: {
  hue: number;
  category: Category;
  image?: string;
  alt?: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category];
  if (image) {
    return (
      <div className={`relative overflow-hidden bg-line ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      </div>
    );
  }
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 45% 32%), hsl(${(hue + 40) % 360} 40% 52%))`,
      }}
      aria-hidden
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
      />
      <Icon className="relative h-12 w-12 text-white/85" strokeWidth={1.5} />
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
}) {
  const base = "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors";
  const style =
    variant === "primary"
      ? "bg-brand text-white hover:bg-brand-dark"
      : "border border-line bg-card text-ink hover:border-ink-soft";
  return (
    <Link href={href} data-build="button" className={`${base} ${style}`}>
      {children}
    </Link>
  );
}
