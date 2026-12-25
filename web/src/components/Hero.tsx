import type { ModelInfo } from "../lib/types";

const hw = (y: number) => 170 * Math.pow(Math.sin(Math.PI * Math.pow((y - 30) / 580, 0.85)), 0.8); // half-width of the leaf at height y

function outline(): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const y = 30 + (580 * i) / 48;
    left.push(`${(260 - hw(y)).toFixed(1)} ${y.toFixed(1)}`);
    right.push(`${(260 + hw(y)).toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M ${right.join(" L ")} L ${left.reverse().join(" L ")} Z`;
}

function veins(): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 9; i++) {
    const y0 = 90 + i * 52;
    const y1 = y0 - 78;
    const w = hw(Math.max(40, y1)) * 0.9;
    for (const side of [-1, 1]) out.push(`M 260 ${y0} Q ${260 + side * w * 0.5} ${y0 - 8} ${260 + side * w} ${y1}`);
  }
  return out;
}

/** An anatomical leaf with a scan beam and two soft hot spots. Pure illustration, not a model result. */
function Specimen() {
  const leaf = outline();
  return (
    <svg viewBox="0 0 520 640" className="h-full w-full" role="img" aria-label="Illustration of a coffee leaf being scanned">
      <defs>
        <clipPath id="leaf"><path d={leaf} /></clipPath>
        <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="var(--mint)" opacity="0.4" /></pattern>
        <linearGradient id="beamfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#62f3b4" stopOpacity="0" /><stop offset="1" stopColor="#62f3b4" stopOpacity="0.55" /></linearGradient>
        <radialGradient id="hot1"><stop offset="0" stopColor="#ffb454" stopOpacity="0.9" /><stop offset="1" stopColor="#ffb454" stopOpacity="0" /></radialGradient>
        <radialGradient id="hot2"><stop offset="0" stopColor="#ff7b6b" stopOpacity="0.8" /><stop offset="1" stopColor="#ff7b6b" stopOpacity="0" /></radialGradient>
      </defs>
      {/* ruler ticks */}
      {Array.from({ length: 33 }, (_, i) => <line key={i} x1="6" x2={i % 4 === 0 ? 22 : 14} y1={30 + i * 18} y2={30 + i * 18} stroke="var(--line)" strokeWidth="1.5" />)}
      <path d={leaf} fill="rgb(98 243 180 / 0.06)" stroke="var(--mint)" strokeOpacity="0.7" strokeWidth="1.6" />
      <g clipPath="url(#leaf)">
        <rect width="520" height="640" fill="url(#dots)" />
        <circle className="blob" cx="330" cy="330" r="95" fill="url(#hot1)" />
        <circle className="blob" cx="205" cy="470" r="70" fill="url(#hot2)" style={{ animationDelay: "-3s" }} />
        <g className="beam"><rect x="0" y="0" width="520" height="90" fill="url(#beamfill)" /><rect x="0" y="88" width="520" height="2" fill="var(--mint)" /></g>
      </g>
      <path d="M 260 36 L 260 612" stroke="var(--mint)" strokeOpacity="0.8" strokeWidth="2.4" fill="none" />
      {veins().map((d, i) => <path key={i} d={d} stroke="var(--mint)" strokeOpacity="0.5" strokeWidth="1.5" fill="none" />)}
      {/* corner brackets */}
      {["M 12 52 V 12 H 52", "M 468 12 H 508 V 52", "M 12 588 V 628 H 52", "M 468 628 H 508 V 588"].map((d) => <path key={d} d={d} stroke="var(--mint)" strokeWidth="2.5" fill="none" strokeLinecap="round" />)}
    </svg>
  );
}

export function Hero({ info }: { info: ModelInfo | null }) {
  const m = info?.metrics;
  const stats: [string, string][] = [
    ...(m ? ([[`${(m.accuracy * 100).toFixed(1)}%`, `right on ${m.test_images} photos it never saw`]] as [string, string][]) : []),
    ...(info ? ([[`${info.size_mb.toFixed(0)} MB`, "model, stored on your device"]] as [string, string][]) : []),
    ["0", "photos uploaded, ever"],
    ["Offline", "after the first visit"],
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 pb-10 pt-8 font-sans sm:px-6 lg:pt-14">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-muted">
            <span aria-hidden className="size-1.5 rounded-full bg-mint" /> Coffee leaf check that runs on the phone
          </p>
          <h1 className="font-display text-[clamp(2.1rem,5.2vw,4.1rem)] font-semibold leading-[1.04] tracking-[-0.025em]">
            Scan a coffee leaf. See what the model sees.
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg text-muted">
            Take a photo of one leaf. BunaScan names the likely disease and paints a heat map of the parts that decided its answer. It works with no signal, and it tells you when it is not sure.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#scan" className="inline-flex min-h-12 items-center rounded-full bg-mint px-7 font-semibold text-void transition-transform hover:-translate-y-0.5">Scan a leaf</a>
            <a href="#abstract" className="inline-flex min-h-12 items-center rounded-full border border-line px-7 font-medium transition-colors hover:border-mint">Read the abstract</a>
          </div>
        </div>
        <div className="relative mx-auto aspect-[520/640] w-full max-w-[380px] lg:max-w-none">
          <Specimen />
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-xs text-muted">Illustration, not a real result</span>
        </div>
      </div>
      <dl className="mt-12 grid grid-cols-2 border-y border-line lg:grid-cols-4">
        {stats.map(([big, small], i) => (
          <div key={small} className={`px-1 py-5 sm:px-5 ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line lg:border-t-0" : ""} ${i > 0 ? "lg:border-l lg:border-line" : ""}`}>
            <dt className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{big}</dt>
            <dd className="mt-1 text-sm text-muted">{small}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
