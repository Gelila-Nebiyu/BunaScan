import { useEffect, useState } from "react";
import { AbstractArt } from "./components/AbstractArt";
import { Evidence } from "./components/Evidence";
import { Hero } from "./components/Hero";
import { LegalDialog } from "./components/Legal";
import { OfflineBadge } from "./components/Offline";
import { ThemeButton } from "./components/ThemeButton";
import { ThemeProvider } from "./lib/theme";
import { Pipeline } from "./components/Pipeline";
import { Scanner, type Status } from "./components/Scanner";
import { loadModel, ModelMissing, type Loaded } from "./lib/model";
import type { Sample } from "./lib/types";
import { BASE } from "./lib/base";
import { ISSUES, REPO } from "./lib/site";
import { MotionProvider, useMotion } from "./lib/motion";
import { ScrollTrigger } from "./lib/gsap";
import { startSmoothScroll } from "./lib/smooth";


function Shell() {
  const { paused, reduced, off, toggle } = useMotion();
  const [model, setModel] = useState<Loaded | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [samples, setSamples] = useState<Sample[]>([]);

  useEffect(() => {
    loadModel()
      .then((m) => { setModel(m); setStatus("ready"); })
      .catch((e) => setStatus(e instanceof ModelMissing ? "missing" : "error"));
    fetch(`${BASE}samples/manifest.json`)
      .then((r) => (r.ok && (r.headers.get("content-type") ?? "").includes("json") ? r.json() : { items: [] }))
      .then((j) => setSamples(j.items ?? []))
      .catch(() => undefined);
  }, []);

  // smooth scrolling (Lenis) only while motion is on
  useEffect(() => (off ? undefined : startSmoothScroll()), [off]);
  // the page grows when the model's results and the sample strip arrive, so the scroll effects measure again
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 400);
    return () => clearTimeout(t);
  }, [model, samples, off]);

  const link = "underline-offset-4 transition-colors hover:text-ink hover:underline";
  return (
    <div>
      <a href="#scan" className="sr-only z-50 rounded-full bg-mint px-4 py-2 font-semibold text-on-mint focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to the leaf scanner</a>
      <header className="sticky top-0 font-sans z-30 border-b border-line bg-void/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
            <img src={`${BASE}icon.svg`} alt="" className="size-8" />
            BunaScan <span className="font-amharic text-accent-text" lang="am">ቡና</span>
          </a>
          <nav className="flex items-center gap-6 text-sm">
            <a href="#scan" className={`hidden sm:inline ${link}`}>Scan</a>
            <a href="#how" className={`hidden md:inline ${link}`}>How it works</a>
            <a href="#evidence" className={`hidden sm:inline ${link}`}>Results</a>
            <ThemeButton />
            <OfflineBadge />
          </nav>
        </div>
      </header>

      <main id="top" className="relative isolate overflow-hidden">
        <AbstractArt className="top-0" rings={false} />
        <AbstractArt className="top-[30%]" flip />
        <AbstractArt className="top-[60%]" />
        <Hero info={model?.info ?? null} />
        <Scanner model={model} status={status} samples={samples} />
        <Pipeline />
        <Evidence info={model?.info ?? null} />
      </main>

      <LegalDialog />

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-y-3 px-4 py-8 text-center text-sm text-muted sm:px-6">
          <span>Open source under the MIT licence. Leaf photos are credited under Credits.</span>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            <a className={link} href="#privacy">Privacy</a>
            <a className={link} href="#terms">Terms</a>
            <a className={link} href="#accessibility">Accessibility</a>
            <a className={link} href="#credits">Credits</a>
            <a className={link} href={REPO}>Source code</a>
            <a className={link} href={ISSUES}>Report a problem</a>
            <button onClick={toggle} aria-pressed={paused || reduced} disabled={reduced} className={`${link} text-left disabled:cursor-not-allowed disabled:no-underline disabled:opacity-80`}>
              {reduced ? "Motion is off (device setting)" : "Pause motion"}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MotionProvider>
        <Shell />
      </MotionProvider>
    </ThemeProvider>
  );
}
