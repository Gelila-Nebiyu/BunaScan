import { BASE } from "../lib/base";
import { DATASET, ISSUES, POLICY_UPDATED, REPO } from "../lib/site";

const a = "underline underline-offset-2 hover:text-mint";

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 border-t border-line pt-6">
      <h3 className="prose-head text-3xl">{title}</h3>
      <div className="mt-3 max-w-[68ch] space-y-3 text-muted [&_b]:text-ink">{children}</div>
    </div>
  );
}

export function Legal() {
  return (
    <section id="legal" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-16 sm:px-6">
        <div>
          <h2 className="prose-head text-4xl sm:text-5xl">Privacy, terms and credits</h2>
          <p className="mt-3 text-sm text-muted">Last updated {POLICY_UPDATED}. Questions or requests: <a className={a} href={ISSUES}>open an issue on GitHub</a>.</p>
        </div>

        <Block id="privacy" title="Privacy and cookies">
          <p><b>BunaScan collects nothing about you.</b> There are no accounts, forms, analytics, adverts or tracking, and the site sets no cookies. That is why there is no cookie banner.</p>
          <p><b>Your photos.</b> The photo you choose is read by the model inside your own browser. It is not uploaded, saved or shared, and it is gone when you reload or close the page.</p>
          <p><b>What is saved on your device.</b> So that it works without signal, the app stores its own files and the model in your browser's cache. They contain no personal information. Clearing the site's data in your browser settings removes them.</p>
          <p><b>Hosting.</b> The site is hosted by GitHub Pages. When your browser loads the page, GitHub receives technical details such as your IP address and may log them, as described in <a className={a} href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</a>. The author of BunaScan does not receive or see that data.</p>
          <p><b>Other sites.</b> Links to GitHub and to the dataset page lead to sites with their own policies.</p>
        </Block>

        <Block id="terms" title="Terms of use">
          <p>BunaScan is a free tool made by its author (GitHub user <a className={a} href="https://github.com/Gelila-Nebiyu">Gelila-Nebiyu</a>) for learning and for early screening of coffee leaves.</p>
          <p><b>It is not advice.</b> A result is an automatic estimate from one photo. It is not a diagnosis or professional agricultural advice and can be wrong. Check with an agricultural extension officer before you spray, prune or remove trees.</p>
          <p><b>No warranty.</b> The site is provided as it is. As far as the law allows, the author is not responsible for losses that come from using it or from relying on its results.</p>
          <p><b>Licences.</b> The code is open source under the <a className={a} href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>. The sample leaf photos belong to their authors under {DATASET.licence} (see the credits below).</p>
          <p>Please use the site lawfully and do not try to disrupt it. These terms may change, and the date above shows the latest version.</p>
        </Block>

        <Block id="accessibility" title="Accessibility">
          <p>The aim is to meet WCAG 2.2 level AA. You can use the whole page with a keyboard, every button and field has a name, text has strong contrast, photos have text descriptions, and animation stops if your device is set to reduce motion.</p>
          <p><b>Known gaps.</b> The heat map is a picture only. The same result is always given in words next to it. The moving leaf illustration at the top has no pause button, and it stops only when reduced motion is on. If something does not work for you, <a className={a} href={ISSUES}>tell the author</a> and it will be fixed.</p>
        </Block>

        <Block id="credits" title="Credits and licences">
          <p>
            <b>Leaf photos.</b> {DATASET.author}, {DATASET.institution}. <a className={a} href={DATASET.url}>{DATASET.title}</a>, {DATASET.source}, doi:{DATASET.doi}.
            Licensed under <a className={a} href={DATASET.licenceUrl}>{DATASET.licence}</a>, provided without warranty. {DATASET.changes} The model was trained on photos from this set.
          </p>
          <p><b>Software and fonts.</b> React, ONNX Runtime Web, Tailwind CSS and Vite (MIT or similar open licences). Fonts Atkinson Hyperlegible Next, Newsreader, Instrument Sans, Unbounded and Noto Serif Ethiopic, all under the SIL Open Font Licence 1.1 and served from this site. The full licence texts are in <a className={a} href={`${BASE}licenses.txt`}>licenses.txt</a>.</p>
          <p><b>Model.</b> MobileNetV3-Large from the timm library (Apache 2.0), starting from weights trained on ImageNet and then fine-tuned on the photos above. The leaf illustration and icon were drawn for this project.</p>
        </Block>
      </div>
    </section>
  );
}
