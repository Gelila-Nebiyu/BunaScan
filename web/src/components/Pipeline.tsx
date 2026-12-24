const STEPS: [string, string][] = [
  ["Photo", "Any phone photo. The camera's rotation flag is applied so the leaf is upright."],
  ["224 \u00d7 224", "The whole photo is resized with the same method used to measure accuracy, so the browser and the lab agree."],
  ["Network", "MobileNetV3 runs in your browser with WebAssembly. No server, no upload."],
  ["Scores and heat map", "Class probabilities and a Grad-CAM map come out of one model file."],
  ["Answer or \u201cnot sure\u201d", "Below the confidence cut-off the app asks for another photo."],
];

export function Pipeline() {
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">How a photo becomes an answer</h2>
        <ol className="relative mt-10 grid gap-8 lg:grid-cols-5 lg:gap-5">
          <span aria-hidden className="absolute left-[19px] top-4 h-[calc(100%-2rem)] w-px bg-line lg:left-4 lg:top-[19px] lg:h-px lg:w-[calc(100%-2rem)]" />
          {STEPS.map(([title, text], i) => (
            <li key={title} className="relative flex gap-4 lg:block">
              <span className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-mint bg-void font-mono text-sm text-mint">{i + 1}</span>
              <div className="lg:mt-5">
                <h3 className="font-display text-base font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
