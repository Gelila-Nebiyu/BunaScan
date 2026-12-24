/** Circular confidence gauge. The small tick marks the confidence the app needs before it will answer. */
export function Ring({ value, threshold, colour }: { value: number; threshold: number; colour: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const angle = threshold * 2 * Math.PI - Math.PI / 2;
  const tick = (len: number) => [60 + Math.cos(angle) * (r - len), 60 + Math.sin(angle) * (r - len)];
  const [x1, y1] = tick(8);
  const [x2, y2] = tick(-8);
  return (
    <svg viewBox="0 0 120 120" className="size-36 shrink-0" role="img"
      aria-label={`Confidence ${Math.round(value * 100)} percent. The app answers above ${Math.round(threshold * 100)} percent.`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="7" />
      <circle cx="60" cy="60" r={r} fill="none" stroke={colour} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${Math.max(0.01, value) * c} ${c}`} transform="rotate(-90 60 60)" style={{ transition: "stroke-dasharray .6s ease" }} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeWidth="2.5" />
      <text x="60" y="62" textAnchor="middle" className="fill-ink" style={{ font: "600 22px var(--font-mono)" }}>{Math.round(value * 100)}%</text>
      <text x="60" y="80" textAnchor="middle" className="fill-muted" style={{ font: "400 8.5px var(--font-sans)" }}>confidence</text>
    </svg>
  );
}
