import { useMotion } from "../lib/motion";
import type { ModelInfo } from "../lib/types";
import { Heading } from "./Heading";
import ScrollReveal from "./reactbits/ScrollReveal";
import Waves from "./reactbits/Waves";

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

export function Abstract({ info }: { info: ModelInfo | null }) {
  const m = info?.metrics;
  const { off } = useMotion();
  const threshold = Math.round((info?.abstain_below ?? 0.7) * 100);
  const principles: [string, string][] = [
    ["Honest testing", "The test photos were used once, and every number comes with a range."],
    ["Saying \u201cnot sure\u201d", `Below ${threshold}% confidence it asks for a better photo instead of guessing.`],
    ["Showing its work", "A heat map shows whether it looked at the leaf or the background."],
  ];
  const p1 = `BunaScan is a coffee leaf classifier small enough to run in a phone browser with no signal. A MobileNetV3 network fine-tuned on public leaf photos (healthy, rust, leaf spot)${m ? ` reaches ${pct(m.accuracy)} on ${m.test_images} photos kept aside for testing (95% range ${pct(m.accuracy_ci95[0])} to ${pct(m.accuracy_ci95[1])}).` : "."}`;
  return (
    <section id="abstract" className="relative isolate scroll-mt-20 overflow-hidden border-t border-line">
      {/* flowing contour lines, drawn on a canvas; they stop when off screen, when motion is paused, or when the device asks for less motion */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,#000_16%,#000_84%,transparent)]">
        <Waves lineColor="#8cb31d" opacity={0.3} spacing={15} amplitude={30} speed={0.5} lineWidth={1} mouseInteraction={false} clickRipple={false} intro={false} dpr={1} paused={off} />
      </div>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
        <Heading className="text-4xl sm:text-5xl lg:sticky lg:top-24 lg:self-start">Abstract</Heading>
        <div>
          <div className="max-w-[60ch]">
            <ScrollReveal paused={off} baseOpacity={0.55} enableBlur={false} baseRotation={0} stagger={0.02} textClassName="text-lg leading-8">{p1}</ScrollReveal>
          </div>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {principles.map(([title, text]) => (
              <li key={title} className="border-t border-line pt-4">
                <h3 className="prose-head text-2xl">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-[60ch] text-muted">
            <b className="text-ink">Limits.</b> Trained on leaves on plain paper from one Peruvian dataset, so the figure is probably a little optimistic. A screening aid, not a diagnosis.
          </p>
        </div>
      </div>
    </section>
  );
}
