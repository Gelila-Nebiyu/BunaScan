import { advice } from "../lib/guidance";
import { EXPERIMENTS } from "../lib/experiments";
import type { Metrics, ModelInfo } from "../lib/types";

const pct = (x: number, d = 1) => `${(100 * x).toFixed(d)}%`;

export function Evidence({ info }: { info: ModelInfo | null }) {
  const m: Metrics | undefined = info?.metrics;
  return (
    <section id="evidence" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="prose-head text-4xl sm:text-5xl">How well does it work?</h2>
        {!m ? (
          <p className="mt-4 max-w-xl text-muted">
            This build has no measured results bundled with it, so no accuracy is claimed here. Results appear once the model has been evaluated on photos it never trained on (see the README).
          </p>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <p className="prose-head text-7xl tabular-nums">{pct(m.accuracy)}</p>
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
              <ul className="mt-5 space-y-2">
                {m.stress.map((s, i) => {
                  const drop = m.stress[0].accuracy - s.accuracy;
                  const big = i > 0 && drop > 0.1;
                  const colour = i === 0 ? "var(--mint)" : big ? "var(--coral)" : "var(--muted)";
                  return (
                    <li key={s.name} className="grid grid-cols-[minmax(0,13rem)_1fr_5.5rem] items-center gap-3 text-sm">
                      <span>{s.name}</span>
                      <span aria-hidden className="h-2 rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${s.accuracy * 100}%`, background: colour }} /></span>
                      <span className="text-right text-xs tabular-nums">{pct(s.accuracy, 0)}{big && <span className="text-coral"> (&minus;{Math.round(drop * 100)})</span>}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-muted">Figures in brackets mark a loss of more than ten points against the original photos.</p>
            </div>
          </div>
        )}

        <div className="card mt-6 p-6">
          <h3 className="prose-head text-2xl">Why the first model was thrown away</h3>
          <p className="mt-1 max-w-[70ch] text-sm text-muted">Three training runs on the same photos. A perfect score that collapses on grainy or turned photos suggests the model was using clues other than the leaf.</p>
          <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Table of the three training runs, scrolls sideways on small screens">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-muted">
                <tr><th scope="col" className="py-2 pr-3 font-medium">Training</th><th scope="col" className="font-medium">Accuracy (95% range)</th><th scope="col" className="font-medium">Calibration error</th><th scope="col" className="font-medium">Grainy</th><th scope="col" className="font-medium">Turned sideways</th></tr>
              </thead>
              <tbody>
                {EXPERIMENTS.map((e) => (
                  <tr key={e.name} className="border-t border-line align-top">
                    <th scope="row" className="py-2 pr-3 font-normal">{e.name}<span className="block text-xs text-muted">{e.note}</span></th>
                    <td className="tabular-nums">{pct(e.accuracy)} <span className="text-muted">({e.range})</span></td>
                    <td className="tabular-nums">{e.ece.toFixed(3)}</td>
                    <td className="tabular-nums" style={{ color: e.grain < 0.6 ? "var(--coral)" : undefined }}>{pct(e.grain, 0)}</td>
                    <td className="tabular-nums" style={{ color: e.sideways < 0.8 ? "var(--coral)" : undefined }}>{pct(e.sideways, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">Each row is one training run, and runs differ by a few points, so differences under about four points are noise.</p>
        </div>

        <div className="card mt-6 p-6">
          <h3 className="prose-head text-2xl">What it can't do</h3>
          <ul className="mt-3 max-w-[78ch] list-disc space-y-2 pl-5 text-sm text-muted">
            <li>It only knows the classes it was trained on. Any other problem (drought, pests, nutrient shortage) will still get one of those answers.</li>
            <li>It was trained on one public set of photos: single picked leaves lying on plain paper, in daylight. Leaves photographed on the tree are a different, harder situation.</li>
            <li>The heat map sometimes lights up the paper beside the leaf, so treat it as a hint, not proof.</li>
            <li>It looks at one leaf. A tree or field can only be judged by checking many.</li>
            <li>It is a screening aid and not a diagnosis. Confirm with an agricultural extension officer before spraying or removing anything.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
