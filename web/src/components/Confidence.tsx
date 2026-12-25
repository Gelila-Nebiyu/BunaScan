/** One number and one bar. The tick marks the confidence the app needs before it will give an answer. */
export function Confidence({ value, threshold, colour }: { value: number; threshold: number; colour: string }) {
  const pct = Math.round(value * 100);
  const cut = Math.round(threshold * 100);
  return (
    <div className="mt-4" role="img" aria-label={`Confidence ${pct} percent. The app only answers at ${cut} percent or more.`}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">Confidence</span>
        <span className="text-2xl font-semibold tabular-nums" style={{ color: colour }}>{pct}%</span>
      </div>
      <div className="relative mt-2 h-2.5 rounded-full bg-line">
        <div className="h-full rounded-full" style={{ width: `${Math.max(1, pct)}%`, background: colour }} />
        <span aria-hidden className="absolute -top-1 h-[18px] w-0.5 bg-ink" style={{ left: `${cut}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">The white tick is {cut}%, the confidence needed before it answers.</p>
    </div>
  );
}
