import { useEffect, useState } from "react";
import { Abstract } from "./components/Abstract";
import { Evidence } from "./components/Evidence";
import { Hero } from "./components/Hero";
import { OfflineBadge } from "./components/Offline";
import { Pipeline } from "./components/Pipeline";
import { Scanner, type Status } from "./components/Scanner";
import { loadModel, ModelMissing, type Loaded } from "./lib/model";
import type { Sample } from "./lib/types";

const BASE = import.meta.env.BASE_URL;
const REPO = "https://github.com/Gelila-Nebiyu/bunascan";

export default function App() {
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

  const link = "underline-offset-4 transition-colors hover:text-mint hover:underline";
  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-line bg-void/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
            <img src={`${BASE}icon.svg`} alt="" className="size-8" />
            BunaScan <span className="font-amharic text-mint" lang="am">ቡና</span>
          </a>
          <nav className="flex items-center gap-6 text-sm">
            <a href="#scan" className={`hidden sm:inline ${link}`}>Scan</a>
            <a href="#abstract" className={`hidden sm:inline ${link}`}>Abstract</a>
            <a href="#how" className={`hidden md:inline ${link}`}>How it works</a>
            <a href="#evidence" className={`hidden sm:inline ${link}`}>Results</a>
            <OfflineBadge />
          </nav>
        </div>
      </header>

      <main id="top">
        <Hero info={model?.info ?? null} />
        <Scanner model={model} status={status} samples={samples} />
        <Abstract info={model?.info ?? null} />
        <Pipeline />
        <Evidence info={model?.info ?? null} />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-muted sm:px-6">
          <span>Open source under the MIT licence. Leaf photos credited above.</span>
          <a className={link} href={REPO}>Source code on GitHub</a>
        </div>
      </footer>
    </div>
  );
}
