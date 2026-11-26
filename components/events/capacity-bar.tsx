/** Thin bar showing how full an event is. Decorative: the numbers are always shown as text too. */
export function CapacityBar({ taken, capacity }: { taken: number; capacity: number }) {
  const percent = capacity > 0 ? Math.min(100, Math.round((taken / capacity) * 100)) : 0;
  const tone =
    percent >= 100 ? "from-amber-400 to-rose-400" : percent >= 75 ? "from-amber-300 to-amber-500" : "from-brand-2 to-brand";
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full bg-linear-to-r ${tone}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="text-xs text-ink-subtle tabular-nums">
        {taken}/{capacity}
      </span>
    </div>
  );
}
