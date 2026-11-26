import type { ReactNode } from "react";

export type BadgeTone = "green" | "amber" | "red" | "slate" | "indigo";

const tones: Record<BadgeTone, string> = {
  green: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25",
  amber: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  red: "bg-rose-500/10 text-rose-300 ring-rose-500/25",
  slate: "bg-white/5 text-ink-muted ring-white/10",
  indigo: "bg-brand/15 text-brand-soft ring-brand/30",
};

export function Badge({ tone = "slate", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}
