import type { ModelInfo } from "../lib/types";

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

export function Abstract({ info }: { info: ModelInfo | null }) {
  const m = info?.metrics;
  const threshold = Math.round((info?.abstain_below ?? 0.7) * 100);
  const principles: [string, string][] = [
    ["Honest testing", "Near-identical photos stay on one side of the train and test split, the test set is used once, and every number comes with a confidence range. An early run that scored a perfect 100% most likely leaned on clues other than the leaf, so the model was retrained against bad photos and odd backgrounds."],
    ["Saying \u201cnot sure\u201d", `Below ${threshold}% confidence the app declines to answer and asks for a better photo, instead of always guessing.`],
    ["Showing its work", "Each answer comes with a Grad-CAM heat map, computed inside the exported model, so you can check whether it looked at the leaf or at the background."],
  ];
  return (
    <section id="abstract" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
        <h2 className="prose-head text-4xl sm:text-5xl lg:sticky lg:top-24 lg:self-start">Abstract</h2>
        <div>
          <div className="max-w-[64ch] space-y-5 text-lg leading-8">
            <p>
              Coffee leaf diseases such as rust cut yields when they are caught late, and the people who most need an early check often have the least signal.
              BunaScan is a coffee leaf classifier small enough to run inside a phone browser with no internet connection.
            </p>
            <p>
              A MobileNetV3 network was fine-tuned on public photos of single leaves (healthy, rust and leaf spot)
              {m ? <> and reaches <b>{pct(m.accuracy)}</b> accuracy on {m.test_images} photos kept aside for testing (95% confidence range {pct(m.accuracy_ci95[0])} to {pct(m.accuracy_ci95[1])}).</> : <>. Measured accuracy appears here once the model has been evaluated.</>}{" "}
              Three design choices matter more than the headline number.
            </p>
          </div>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {principles.map(([title, text]) => (
              <li key={title} className="border-t border-line pt-4">
                <h3 className="prose-head text-2xl">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-[64ch] text-muted">
            <b className="text-ink">Limits.</b> The training photos show picked leaves lying on plain paper, from one dataset collected in Peru. Photos of the same leaf taken from different angles may sit on both sides of the split, so the accuracy above is probably a little optimistic. Leaves still on the tree, other coffee varieties and Ethiopian conditions are untested until measured, and the model only knows its three classes. It is a screening aid, not a diagnosis.
          </p>
          <p className="mt-6 text-sm text-muted"><b className="text-ink">Keywords:</b> coffee leaf rust, image classification, Grad-CAM, calibration, on-device inference, ONNX, progressive web app</p>
        </div>
      </div>
    </section>
  );
}
