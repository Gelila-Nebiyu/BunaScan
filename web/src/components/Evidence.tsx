import { advice } from "../lib/guidance";
import { EXPERIMENTS } from "../lib/experiments";
import type { Metrics, ModelInfo } from "../lib/types";

const pct = (x: number, d = 1) => `${(100 * x).toFixed(d)}%`;

export function Evidence({ info }: { info: ModelInfo | null }) {
  const m: Metrics | undefined = info?.metrics;
  return (
    <section id="evidence" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">How well does it work?</h2>
        {!m ? (
          <p className="mt-4 max-w-xl text-muted">
            This build has no measured results bundled with it, so no accuracy is claimed here. Results appear once the model has been evaluated on photos it never trained on (see the README).
          </p>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="glass p-6">
              <p className="font-display text-6xl font-semibold tracking-tight">{pct(m.accuracy)}</p>
              <p className="mt-2 text-muted">
                right on {m.test_images} photos kept aside for testing. With so few photos the true figure could be anywhere from {pct(m.accuracy_ci95[0])} to {pct(m.accuracy_ci95[1])}.
              </p>
              <table className="mt-6 w-full text-left text-sm">
                <thead className="text-muted">
                  <tr><th className="py-2 pr-2 font-medium">Class</th><th className="font-medium">Found</th><th className="font-medium">Right when it says so</th><th className="text-right font-medium">Photos</th></tr>
                </thead>
                <tbody>
                  {m.classes.map((c, i) => (
                    <tr key={c} className="border-t border-line">
                      <td className="py-2 pr-2">{advice(c).name}</td>
                      <td className="font-mono">{pct(m.per_class[i].recall, 0)}</td>
                      <td className="font-mono">{pct(m.per_class[i].precision, 0)}</td>
                      <td className="text-right font-mono">{m.per_class[i].support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-sm text-muted">Calibration error {m.ece.toFixed(3)}: when it says 90% sure, it is close to right 90% of the time (0 is perfect).</p>
              {m.field && (
                <p className="mt-4 rounded-xl border border-mint/50 p-3 text-sm">
                  On <b>{m.field.images} of the author's own phone photos</b> (never used for training): <b>{pct(m.field.accuracy, 0)}</b> right.
                </p>
              )}
            </div>
            <div className="glass p-6">
              <h3 className="font-display text-lg font-semibold tracking-tight">When the photo is worse</h3>
              <p className="mt-1 text-sm text-muted">The same test photos, made blurrier, darker, smaller or turned. The model practised these kinds of damage in training, so this shows how well it copes with them, not with unfamiliar problems.</p>
              <ul className="mt-5 space-y-2">
                {m.stress.map((s, i) => {
                  const drop = m.stress[0].accuracy - s.accuracy;
                  const colour = i === 0 ? "var(--mint)" : drop > 0.1 ? "var(--coral)" : "var(--muted)";
                  return (
                    <li key={s.name} className="grid grid-cols-[minmax(0,12rem)_1fr_3rem] items-center gap-3 text-sm">
                      <span className="truncate" title={s.name}>{s.name}</span>
                      <span className="h-2 rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${s.accuracy * 100}%`, background: colour }} /></span>
                      <span className="text-right font-mono text-xs">{pct(s.accuracy, 0)}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-muted">Coral bars lose more than ten points.</p>
            </div>
          </div>
        )}

        <div className="glass mt-6 p-6">
          <h3 className="font-display text-lg font-semibold tracking-tight">Why the first model was thrown away</h3>
          <p className="mt-1 max-w-[70ch] text-sm text-muted">Three training runs on the same photos. A perfect score that collapses on grainy or turned photos means the model was using clues other than the leaf.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-muted">
                <tr><th className="py-2 pr-3 font-medium">Training</th><th className="font-medium">Accuracy (95% range)</th><th className="font-medium">Calibration error</th><th className="font-medium">Grainy</th><th className="font-medium">Turned sideways</th></tr>
              </thead>
              <tbody>
                {EXPERIMENTS.map((e) => (
                  <tr key={e.name} className="border-t border-line align-top">
                    <td className="py-2 pr-3">{e.name}<span className="block text-xs text-muted">{e.note}</span></td>
                    <td className="font-mono">{pct(e.accuracy)} <span className="text-muted">({e.range})</span></td>
                    <td className="font-mono">{e.ece.toFixed(3)}</td>
                    <td className="font-mono" style={{ color: e.grain < 0.6 ? "var(--coral)" : undefined }}>{pct(e.grain, 0)}</td>
                    <td className="font-mono" style={{ color: e.sideways < 0.8 ? "var(--coral)" : undefined }}>{pct(e.sideways, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">Each row is one training run, and runs differ by a few points, so differences under about four points are noise.</p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="glass p-6">
            <h3 className="font-display text-lg font-semibold tracking-tight">What it can't do</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
              <li>It only knows the classes it was trained on. Any other problem (drought, pests, nutrient shortage) will still get one of those answers.</li>
              <li>It was trained on one public set of photos: single picked leaves lying on plain paper, in daylight. Leaves photographed on the tree are a different, harder situation.</li>
              <li>The heat map sometimes lights up the paper beside the leaf, so treat it as a hint, not proof.</li>
              <li>It looks at one leaf. A tree or field can only be judged by checking many.</li>
              <li>It is a screening aid and not a diagnosis. Confirm with an agricultural extension officer before spraying or removing anything.</li>
            </ul>
          </div>
          <div className="glass p-6">
            <h3 className="font-display text-lg font-semibold tracking-tight">Credits</h3>
            <p className="mt-3 text-sm text-muted">
              Photos: <a className="text-ink underline underline-offset-2" href={info?.dataset?.url ?? "https://data.mendeley.com/datasets/mfpxg4y65r/2"}>{info?.dataset?.name ?? "Coffee leaf dataset by phytosanitary class"}</a>, {info?.dataset?.license ?? "CC BY 4.0"}.
              Pre-trained weights from ImageNet via timm. Runtime: ONNX Runtime Web. Built with PyTorch, React and Tailwind.
            </p>
            <p className="mt-3 text-sm text-muted">
              The heat map (Grad-CAM) shows which parts of the leaf pushed the model toward its answer. Your photo never leaves the phone, and a service worker keeps the app and model on the device for use without signal.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
