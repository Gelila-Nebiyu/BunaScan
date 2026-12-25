const STEPS: [string, string][] = [
  ["Photo", "Any phone photo. The camera's rotation flag is applied so the leaf is upright."],
  ["Resize to 224 \u00d7 224", "The whole photo is resized with the same method used to measure accuracy, so the browser and the lab agree."],
  ["Network", "MobileNetV3 runs in your browser with WebAssembly. No server, no upload."],
  ["Scores and heat map", "Class probabilities and a Grad-CAM map come out of one model file."],
  ["Answer or \u201cnot sure\u201d", "Below the confidence cut-off the app asks for another photo."],
];

export function Pipeline() {
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="prose-head text-4xl sm:text-5xl">How a photo becomes an answer</h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t border-line pt-4">
              <p className="prose-head text-3xl text-muted" aria-hidden>{i + 1}</p>
              <h3 className="mt-1 text-base font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
