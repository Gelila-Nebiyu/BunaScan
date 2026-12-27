import { useEffect, useRef, useState, type ReactNode } from "react";
import { BASE } from "../lib/base";
import { useMotion } from "../lib/motion";
import { PARTS, partFromHash, type Part } from "../lib/parts";
import { smooth } from "../lib/smooth";
import { DATASET, ISSUES, POLICY_UPDATED, REPO } from "../lib/site";

const a = "underline underline-offset-2 hover:text-ink";
const TITLES: Record<Part, [string, string]> = {
  privacy: ["Privacy", "Privacy and cookies"],
  terms: ["Terms", "Terms of use"],
  accessibility: ["Accessibility", "Accessibility"],
  credits: ["Credits", "Credits and licences"],
};

function Block({ part, children }: { part: Part; children: ReactNode }) {
  return (
    <section id={`part-${part}`} aria-labelledby={`title-${part}`} className="scroll-mt-4 border-t border-line pt-6 first:border-0 first:pt-0">
      <h3 id={`title-${part}`} className="prose-head text-3xl">{TITLES[part][1]}</h3>
      <div className="mt-3 space-y-3 text-muted [&_b]:text-ink">{children}</div>
    </section>
  );
}

/**
 * The privacy notice, terms, accessibility statement and credits. They are not on the page itself: the footer links
 * (#privacy, #terms, #accessibility, #credits) open this panel at the matching part. Esc, the close button or a
 * click outside closes it, and the address goes back to the plain page address.
 */
export function LegalDialog() {
  const [part, setPart] = useState<Part | null>(() => partFromHash(location.hash));
  const [active, setActive] = useState<Part>(part ?? "privacy");
  const dlg = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const { off } = useMotion();

  useEffect(() => {
    const on = () => setPart(partFromHash(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (part) {
      if (!d.open) {
        d.showModal();
        document.documentElement.classList.add("legal-open");
        smooth()?.stop();
      }
      setActive(part);
      requestAnimationFrame(() => document.getElementById(`part-${part}`)?.scrollIntoView({ block: "start" }));
    } else if (d.open) {
      d.close();
    }
  }, [part]);

  // highlight the tab of the part being read
  useEffect(() => {
    const root = body.current;
    if (!part || !root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id.replace("part-", "") as Part);
      },
      { root, rootMargin: "0px 0px -75% 0px" },
    );
    root.querySelectorAll("section[id^=part-]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [part]);

  const closed = () => {
    document.documentElement.classList.remove("legal-open");
    smooth()?.start();
    if (partFromHash(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    setPart(null);
  };
  const go = (p: Part) => {
    history.replaceState(null, "", `#${p}`);
    setActive(p);
    document.getElementById(`part-${p}`)?.scrollIntoView({ block: "start", behavior: off ? "auto" : "smooth" });
  };

  return (
    <dialog
      ref={dlg}
      data-lenis-prevent
      aria-labelledby="legal-title"
      onClose={closed}
      onClick={(e) => e.target === e.currentTarget && dlg.current?.close()}
      className="legal m-auto w-[min(48rem,calc(100%-2rem))] max-h-[min(88dvh,56rem)] overflow-hidden rounded-2xl border border-line bg-deep p-0 text-ink shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm open:flex open:flex-col max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:rounded-none max-sm:border-0"
    >
      {part && (
        <>
          <header className="shrink-0 border-b border-line px-5 pt-5 sm:px-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="legal-title" className="prose-head text-3xl sm:text-4xl">Privacy, terms and credits</h2>
                <p className="mt-1 text-sm text-muted">Last updated {POLICY_UPDATED}. Questions or requests: <a className={a} href={ISSUES}>open an issue on GitHub</a>.</p>
              </div>
              <button onClick={() => dlg.current?.close()} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-xl leading-none hover:border-mint">
                <span aria-hidden>&times;</span>
              </button>
            </div>
            <nav aria-label="Parts of this panel" className="-mb-px mt-4 flex gap-1 overflow-x-auto">
              {PARTS.map((p) => (
                <button key={p} onClick={() => go(p)} aria-current={active === p ? "true" : undefined}
                  className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors ${active === p ? "border-mint text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {TITLES[p][0]}
                </button>
              ))}
            </nav>
          </header>

          <div ref={body} className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7">
            <Block part="privacy">
              <p><b>BunaScan collects nothing about you.</b> There are no accounts, forms, analytics, adverts or tracking, and the site sets no cookies. That is why there is no cookie banner.</p>
              <p><b>Your photos.</b> The photo you choose is read by the model inside your own browser. It is not uploaded, saved or shared, and it is gone when you reload or close the page.</p>
              <p><b>What is saved on your device.</b> So that it works without signal, the app stores its own files and the model in your browser's cache. They contain no personal information. Clearing the site's data in your browser settings removes them. If you choose the dark theme, the page also saves one word (“dark”) in your browser so the choice is kept next time. It is not sent anywhere. Clearing the site's data removes it. The Pause motion button is remembered only until you leave the page.</p>
              <p><b>Hosting.</b> The site is hosted by GitHub Pages. When your browser loads the page, GitHub receives technical details such as your IP address and may log them, as described in <a className={a} href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</a>. The author of BunaScan does not receive or see that data.</p>
              <p><b>Other sites.</b> Links to GitHub and to the dataset page lead to sites with their own policies.</p>
            </Block>

            <Block part="terms">
              <p>BunaScan is a free tool made by its author (GitHub user <a className={a} href="https://github.com/Gelila-Nebiyu">Gelila-Nebiyu</a>) for learning and for early screening of coffee leaves.</p>
              <p><b>It is not advice.</b> A result is an automatic estimate from one photo. It is not a diagnosis or professional agricultural advice and can be wrong. Check with an agricultural extension officer before you spray, prune or remove trees.</p>
              <p><b>No warranty.</b> The site is provided as it is. As far as the law allows, the author is not responsible for losses that come from using it or from relying on its results.</p>
              <p><b>Licences.</b> The code is open source under the <a className={a} href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>, except the one file copied from React Bits, which keeps its own licence (see Credits). The sample leaf photos belong to their authors under {DATASET.licence}.</p>
              <p>Please use the site lawfully and do not try to disrupt it. These terms may change, and the date above shows the latest version.</p>
            </Block>

            <Block part="accessibility">
              <p>The aim is to meet WCAG 2.2 level AA. You can use the whole page with a keyboard, every button and field has a name, text has strong contrast, photos have text descriptions, and the page does not zoom-lock.</p>
              <p><b>Motion.</b> The page uses smooth scrolling and some animation. All of it stops when your device asks for reduced motion, and the <b>Pause motion</b> button in the footer stops it on demand. Nothing is hidden when motion is off.</p>
              <p><b>Known gap.</b> The heat map is a picture only. The same result is always given in words next to it. If something does not work for you, <a className={a} href={ISSUES}>tell the author</a> and it will be fixed.</p>
            </Block>

            <Block part="credits">
              <p>
                <b>Leaf photos.</b> {DATASET.author}, {DATASET.institution}. <a className={a} href={DATASET.url}>{DATASET.title}</a>, {DATASET.source}, doi:{DATASET.doi}.
                Licensed under <a className={a} href={DATASET.licenceUrl}>{DATASET.licence}</a>, provided without warranty. {DATASET.changes} The model was trained on photos from this set.
              </p>
              <p><b>Software.</b> React, ONNX Runtime Web, Tailwind CSS, Vite and Lenis (MIT or similar open licences). GSAP, used for the scroll effects, under its <a className={a} href="https://gsap.com/standard-license">standard no-charge licence</a>. The flowing background lines come from <a className={a} href="https://github.com/DavidHDev/react-bits">React Bits</a> by David Haz (MIT with the Commons Clause).</p>
              <p><b>Fonts.</b> Atkinson Hyperlegible Next, Newsreader, Instrument Sans, Unbounded and Noto Serif Ethiopic, all under the SIL Open Font Licence 1.1 and served from this site. The full licence texts are in <a className={a} href={`${BASE}licenses.txt`}>licenses.txt</a>.</p>
              <p><b>Model.</b> MobileNetV3-Large from the timm library (Apache 2.0), starting from weights trained on ImageNet and then fine-tuned on the photos above. The leaf illustration and icon were drawn for this project.</p>
            </Block>
          </div>
        </>
      )}
    </dialog>
  );
}
