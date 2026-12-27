import { useLayoutEffect, useRef } from "react";
import { gsap } from "../lib/gsap";
import { advice } from "../lib/guidance";
import { useMotion } from "../lib/motion";
import type { Metrics, ModelInfo } from "../lib/types";

const pct = (x: number, d = 1) => `${(100 * x).toFixed(d)}%`;

export function Evidence({ info }: { info: ModelInfo | null }) {
  const m: Metrics | undefined = info?.metrics;
  const root = useRef<HTMLElement>(null);
  const big = useRef<HTMLSpanElement>(null);
  const { off } = useMotion();
  // the big figure counts up and the bars grow, once, when they scroll into view
  useLayoutEffect(() => {
    const el = root.current;
    if (!m || !el || off) return;
    const final = pct(m.accuracy);
    const ctx = gsap.context(() => {
      const target = big.current;
      if (target) {
        const o = { v: 0 };
        target.textContent = "0.0%";
        gsap.to(o, { v: m.accuracy * 100, duration: 1.6, ease: "power2.out", onUpdate: () => { target.textContent = `${o.v.toFixed(1)}%`; }, scrollTrigger: { trigger: target, start: "top 88%", once: true } });
      }
      gsap.from("[data-bar]", { scaleX: 0, transformOrigin: "left center", duration: 0.9, ease: "power2.out", stagger: 0.04, scrollTrigger: { trigger: "[data-bars]", start: "top 85%", once: true } });
    }, el);
    return () => {
      ctx.revert();
      if (big.current) big.current.textContent = final;
    };
  }, [m, off]);
  return (
    <section ref={root} id="evidence" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="sr-only">Results</h2>
        {!m ? (
          <p className="mt-4 max-w-xl text-muted">
            This build has no measured results bundled with it, so no accuracy is claimed here. Results appear once the model has been evaluated on photos it never trained on (see the README).
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <p className="prose-head text-7xl tabular-nums"><span className="sr-only">{pct(m.accuracy)}</span><span ref={big} aria-hidden>{pct(m.accuracy)}</span></p>
              <p className="mt-2 text-muted">
                right on {m.test_images} photos kept aside for testing. With so few photos the true figure could be anywhere from {pct(m.accuracy_ci95[0])} to {pct(m.accuracy_ci95[1])}, and it is probably a little optimistic because photos of the same leaf may appear on both sides of the split.
              </p>
              <table className="mt-6 w-full text-left text-sm">
                <caption className="sr-only">Results for each class on the test photos</caption>
                <thead className="text-muted">
                  <tr><th scope="col" className="py-2 pr-2 font-medium">Class</th><th scope="col" className="font-medium">Found</th><th scope="col" className="font-medium">Right when it says so</th><th scope="col" className="text-right font-medium">Photos</th></tr>
                </thead>
                <tbody>
                  {m.classes.map((c, i) => (
                    <tr key={c} className="border-t border-line">
                      <th scope="row" className="py-2 pr-2 font-normal">{advice(c).name}</th>
                      <td className="tabular-nums">{pct(m.per_class[i].recall, 0)}</td>
                      <td className="tabular-nums">{pct(m.per_class[i].precision, 0)}</td>
                      <td className="text-right tabular-nums">{m.per_class[i].support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-sm text-muted">Calibration error {m.ece.toFixed(3)}: on the test photos, when it said 90% sure it was close to right 90% of the time (0 is perfect).</p>
              {m.field && (
                <p className="mt-4 rounded-lg border border-mint/50 p-3 text-sm">
                  On <b>{m.field.images} of the author's own phone photos</b> (never used for training): <b>{pct(m.field.accuracy, 0)}</b> right.
                </p>
              )}
            </div>
            <div className="card p-6">
              <h3 className="prose-head text-2xl">When the photo is worse</h3>
              <p className="mt-1 text-sm text-muted">The same test photos, made blurrier, darker, smaller or turned. The model practised these kinds of damage in training, so this shows how well it copes with them, not with unfamiliar problems.</p>
              <ul data-bars className="mt-5 space-y-2">
                {m.stress.map((s, i) => {
                  const drop = m.stress[0].accuracy - s.accuracy;
                  const big = i > 0 && drop > 0.1;
                  const colour = i === 0 ? "var(--mint)" : big ? "var(--coral)" : "var(--muted)";
                  return (
                    <li key={s.name} className="grid grid-cols-[minmax(0,13rem)_1fr_5.5rem] items-center gap-3 text-sm">
                      <span>{s.name}</span>
                      <span aria-hidden className="h-2 rounded-full bg-line"><span data-bar className="block h-full rounded-full" style={{ width: `${s.accuracy * 100}%`, background: colour }} /></span>
                      <span className="text-right text-xs tabular-nums">{pct(s.accuracy, 0)}{big && <span className="text-coral"> (&minus;{Math.round(drop * 100)})</span>}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-muted">Figures in brackets mark a loss of more than ten points against the original photos.</p>
            </div>
          </div>
        )}

      </div>
    </section>
  );
}
