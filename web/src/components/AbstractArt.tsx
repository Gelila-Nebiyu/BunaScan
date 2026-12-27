/** Decorative abstract illustration: soft lime shapes and contour lines that sit behind the glass boxes. No meaning, so it is hidden from screen readers. */
export function AbstractArt({ className = "", flip = false, rings: showRings = true }: { className?: string; flip?: boolean; rings?: boolean }) {
  const rings = Array.from({ length: 9 }, (_, i) => i);
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 -z-10 h-[46rem] overflow-hidden ${className}`}>
      <div className={`absolute size-[26rem] rounded-full bg-mint opacity-40 blur-3xl dark:opacity-15 ${flip ? "-left-24 top-10" : "-right-20 top-6"}`} />
      <div className={`absolute size-[18rem] rounded-full bg-mint opacity-30 blur-3xl dark:opacity-10 ${flip ? "left-1/3 top-80" : "right-1/3 top-72"}`} />
      <svg viewBox="0 0 1200 740" preserveAspectRatio="xMidYMid slice" className={`absolute inset-0 h-full w-full ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="#8cb31d">
        {showRings && <g transform="translate(930 250) rotate(-24)">
          {rings.map((i) => <ellipse key={i} rx={70 + i * 34} ry={34 + i * 22} strokeOpacity={0.62 - i * 0.045} strokeWidth="1.3" />)}
        </g>}
        <path d="M-40 560 C 180 470 300 640 520 560 S 820 470 1240 600" strokeOpacity="0.55" strokeWidth="1.4" />
        <path d="M-40 600 C 190 510 310 680 530 600 S 830 510 1240 640" strokeOpacity="0.4" strokeWidth="1.4" />
        <path d="M-40 640 C 200 550 320 720 540 640 S 840 550 1240 680" strokeOpacity="0.25" strokeWidth="1.4" />
      </svg>
    </div>
  );
}
