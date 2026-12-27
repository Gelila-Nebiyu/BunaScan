import { useCallback, useEffect, useState } from "react";
import { BASE } from "../lib/base";
import { classColour, UNSURE } from "../lib/classes";
import { advice } from "../lib/guidance";
import { predict, type Loaded } from "../lib/model";
import { DATASET } from "../lib/site";
import type { Prediction, Sample } from "../lib/types";
import { Confidence } from "./Confidence";
import { Heading } from "./Heading";
import { Plate, type Photo } from "./Plate";

export type Status = "loading" | "ready" | "missing" | "error";

async function toPhoto(blob: Blob): Promise<Photo> {
  const bitmap = await createImageBitmap(blob); // applies the camera's rotation flag
  const scale = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  return { src: c.toDataURL("image/jpeg", 0.88), w: bitmap.width, h: bitmap.height, bitmap };
}

const TIPS = ["Lay one leaf flat on plain white paper", "Use daylight, no flash, no hard shadow", "Hold steady so the leaf is sharp", "Show the top side and fill the frame"];

const primary = "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-mint px-6 font-semibold text-on-mint transition-transform hover:-translate-y-0.5 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40";
const quiet = "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-line px-6 font-medium transition-colors hover:border-mint has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40";

export function Scanner({ model, status, samples }: { model: Loaded | null; status: Status; samples: Sample[] }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [pred, setPred] = useState<Prediction | null>(null);
  const [shown, setShown] = useState(0);
  const [blend, setBlend] = useState(0.65);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = status === "ready";

  const analyse = useCallback(async (blob: Blob) => {
    if (!model) return;
    setProblem(null);
    setBusy(true);
    try {
      const p = await toPhoto(blob);
      setPhoto(p);
      setPred(null);
      await new Promise((r) => setTimeout(r, 450)); // let the photo paint before the model blocks the thread
      const out = await predict(model, p.bitmap, p.w, p.h);
      setPred(out);
      setShown(out.probs.indexOf(Math.max(...out.probs)));
    } catch {
      setProblem("That file could not be read as a photo. Try a JPG or PNG.");
    } finally {
      setBusy(false);
    }
  }, [model]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
      if (f) void analyse(f);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [analyse]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void analyse(f);
    e.target.value = "";
  };
  const trySample = async (s: Sample) => void analyse(await (await fetch(`${BASE}samples/${s.file}`)).blob());

  const classes = model?.info.classes ?? [];
  const order = pred ? pred.probs.map((p, i) => [p, i] as const).sort((a, b) => b[0] - a[0]) : [];
  const top = order[0];
  const threshold = model?.info.abstain_below ?? 0.7;
  const unsure = !!top && top[0] < threshold;
  const a = top ? advice(classes[top[1]]) : null;
  const colour = !top ? UNSURE : unsure ? UNSURE : classColour(classes[top[1]]);
  // read out by screen readers when a result arrives (the visible card is not a live region, so it is not read twice)
  const spoken = !pred || !top || !a ? (busy ? "Reading the leaf." : "") : unsure ? `The model is not sure. Its best guess is ${a.name.toLowerCase()} at ${Math.round(top[0] * 100)} percent.` : `${a.name}, ${Math.round(top[0] * 100)} percent confident.`;

  return (
    <section id="scan" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6">
      <Heading className="text-4xl sm:text-5xl">Scan a leaf</Heading>
      <p className="mt-3 max-w-[56ch] text-lg text-muted">The model runs on this device. Your photo stays here, and nothing is uploaded.</p>
      <p role="status" className="sr-only">{spoken}</p>

      {status === "missing" && (
        <div role="alert" className="mt-6 max-w-2xl rounded-xl border border-amber p-4">
          <p className="font-semibold">The model file isn't installed in this build.</p>
          <p className="mt-1 text-sm text-muted">Train a model and export it into <code>web/public/model/</code> (steps are in the README), then rebuild.</p>
        </div>
      )}
      {status === "error" && (
        <div role="alert" className="mt-6 max-w-2xl rounded-xl border border-coral p-4">
          <p className="font-semibold">The model could not start.</p>
          <p className="mt-1 text-sm text-muted">Reload the page. If it keeps failing, your browser may not support WebAssembly.</p>
        </div>
      )}

      <div className="card mt-8 p-4 sm:p-7">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void analyse(f); }}>
          <div>
            {photo ? (
              <>
                <Plate photo={photo} pred={pred} shown={shown} blend={blend} busy={busy} />
                <div className="mx-auto mt-6 max-w-xl">
                  <label className="flex items-baseline justify-between text-sm font-medium" htmlFor="blend">
                    <span>Heat map{pred && <span className="font-normal text-muted"> for {advice(classes[shown]).name.toLowerCase()}</span>}</span>
                    <span className="tabular-nums text-muted">{Math.round(blend * 100)}%</span>
                  </label>
                  <input id="blend" type="range" min={0} max={1} step={0.01} value={blend} disabled={!pred} onChange={(e) => setBlend(+e.target.value)} />
                  <div className="mt-1 flex justify-between text-xs text-muted"><span>photo only</span><span>warm colours = strongest evidence</span></div>
                </div>
                <div className="mx-auto mt-5 flex max-w-xl flex-wrap gap-3">
                  <label className={primary}>Take another<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} /></label>
                  <label className={quiet}>Choose another<input type="file" accept="image/*" className="sr-only" onChange={pick} data-testid="choose" /></label>
                </div>
              </>
            ) : (
              <div className="dropzone flex min-h-[22rem] flex-col items-center justify-center px-6 py-10 text-center">
                <svg viewBox="0 0 48 48" className="mb-4 size-11 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M24 5c-9 5-13 13-11 22 1 5 5 9 11 9s10-4 11-9c2-9-2-17-11-22z" /><path d="M24 10v30M24 20l-6-4M24 27l-7-4M24 20l6-4M24 27l7-4" strokeLinecap="round" />
                </svg>
                <p className="prose-head text-2xl">{ready ? "Choose a photo of one leaf" : status === "loading" ? "Starting the model…" : "Waiting for a model"}</p>
                <p className="mt-2 max-w-xs text-sm text-muted">One leaf on plain white paper, in daylight, top side up. You can also drop or paste a picture here.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <label className={primary}>Take a photo<input type="file" accept="image/*" capture="environment" className="sr-only" disabled={!ready} onChange={pick} /></label>
                  <label className={quiet}>Choose a photo<input type="file" accept="image/*" className="sr-only" disabled={!ready} onChange={pick} data-testid="choose" /></label>
                </div>
              </div>
            )}
            {problem && <p role="alert" className="mt-4 text-coral">{problem}</p>}
            {ready && samples.length > 0 && (
              <div className="mt-7">
                <h3 className="text-sm font-semibold">No leaf at hand? Try one from the test set</h3>
                <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                  {samples.map((s) => (
                    <button key={s.file} onClick={() => trySample(s)} className="group shrink-0 rounded-lg text-left">
                      <img src={`${BASE}samples/${s.file}`} alt={`Sample leaf, labelled ${advice(s.label).name.toLowerCase()}`} width={80} height={80} className="size-20 rounded-lg border border-line object-cover transition-colors group-hover:border-mint" loading="lazy" />
                      <span className="mt-1 block max-w-20 truncate text-xs text-muted">{advice(s.label).name}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted">
                  Photos by {DATASET.author}, <a className="underline underline-offset-2" href={DATASET.url}>{DATASET.title}</a>, {DATASET.licence}. Shrunk to 320 pixels. <a className="underline underline-offset-2" href="#credits">Full credits</a>
                </p>
              </div>
            )}
          </div>

          <div className={photo ? "max-lg:order-first" : ""}>
            {!photo && (
              <div className="rounded-xl border border-line p-6">
                <h3 className="prose-head text-2xl">Taking a good photo</h3>
                <ul className="mt-4 list-disc space-y-2 pl-5 text-muted marker:text-mint">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
                <p className="mt-5 text-sm text-muted">When the model isn't confident enough, it says so instead of guessing.</p>
              </div>
            )}
            {photo && !pred && !problem && (
              <div className="rounded-xl border border-line p-6"><p className="text-muted">Reading the leaf…</p></div>
            )}
            {pred && top && a && (
              <div className="rounded-xl border border-line bg-deep/60 p-6" data-probs={JSON.stringify(pred.probs)}>
                <p className="text-sm text-muted">{unsure ? "The model isn't sure" : "The model's answer"}</p>
                <h3 className="prose-head mt-1 text-4xl sm:text-5xl" style={{ color: colour }} data-testid="answer">{unsure ? "Not sure" : a.name}</h3>
                {unsure && <p className="mt-2 text-sm text-muted">Its best guess would be <b className="text-ink">{a.name.toLowerCase()}</b>, but not confidently enough to say.</p>}
                <Confidence value={top[0]} threshold={threshold} colour={colour} />

                <ul className="mt-6 space-y-1" aria-label="Show the heat map for">
                  {order.map(([p, i]) => (
                    <li key={i}>
                      <button onClick={() => setShown(i)} aria-pressed={shown === i}
                        className={`grid min-h-11 w-full grid-cols-[7.5rem_1fr_3rem] items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${shown === i ? "border-mint bg-panel-strong" : "border-transparent hover:border-line"}`}>
                        <span className="truncate">{advice(classes[i]).name}</span>
                        <span className="h-2 rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${Math.max(1, p * 100)}%`, background: classColour(classes[i]) }} /></span>
                        <span className="text-right text-xs tabular-nums text-muted">{Math.round(p * 100)}%</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 px-3 text-xs text-muted">Select a row to see its heat map.</p>

                {unsure ? (
                  <div className="mt-5 rounded-lg border border-sand/40 p-4 text-sm">
                    <p className="font-medium">Try again:</p>
                    <ul className="mt-1 list-disc pl-5 text-muted">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
                    <p className="mt-2 text-muted">If it stays unsure, show the leaf to an extension officer.</p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3 text-sm">
                    {a.look && <p><b>What to look for.</b> <span className="text-muted">{a.look}</span></p>}
                    <p><b>What to do.</b> <span className="text-muted">{a.do}</span></p>
                  </div>
                )}
                <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
                  <span className="tabular-nums">{Math.round(pred.ms)} ms</span> on this device. A screening aid, not a diagnosis: check with an agricultural extension officer before spraying or removing trees.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
