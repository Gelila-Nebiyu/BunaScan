# Pre-launch review of BunaScan

Reviewed 24 December 2026 against the code in this repository. This is a technical review, **not legal advice**. The questions at the end are the ones to take to a lawyer.

## 1. What the site actually does with data

Checked in a real browser (Chromium) while choosing a sample leaf, scanning it and reloading offline:

| Question | Finding |
|---|---|
| Does it upload photos or send any data out? | No. Every request was a plain `GET` for the site's own files. No request carried a body. |
| Does it contact other companies (fonts, analytics, maps, ads)? | No. Fonts are served from the site itself. The only outside party is GitHub, which hosts the page. |
| Cookies, `localStorage`, IndexedDB, camera or location permission? | No cookies, no IndexedDB, no camera or location permission. `localStorage` holds one word, `bunascan-theme` ("dark"), only after the visitor picks the dark theme; it is a preference the visitor asked for, not tracking, and the privacy notice says so. Check this with a lawyer if you add anything else to storage. "Take a photo" opens the phone's own camera app through a file picker. |
| What is stored on the visitor's device? | The service worker's cache (the app files and the model) so it works offline. No personal data. |
| Accounts, forms, payments? | None. The only inputs are a photo picker and a heat-map slider. |

Result: no cookie banner is needed **as the site is built today**. A banner or consent screen becomes necessary if you add analytics, adverts, embedded videos or maps, a font loaded from a font company's server, or anything else that stores identifiers or contacts third parties.

## 2. Notices written for the site

All of them open from the footer links (Privacy, Terms, Accessibility, Credits) in a panel, and are not part of the home page itself and say only what is true of the build above.

- **Privacy and cookies:** collects nothing, no cookies, photo stays on the device, what the offline cache holds, and that GitHub receives technical data such as the IP address when the page loads.
- **Terms of use:** screening aid and not advice, no warranty, licences.
- **Accessibility statement:** the target, what was done, and the known gaps (below). The earlier gap about the moving animation is fixed: a "Pause motion" button in the footer stops all animation and smooth scrolling (kept in memory only, nothing is stored), and the OS reduced-motion setting does the same.
- **Credits and licences:** the dataset credit in the form CC BY 4.0 asks for, and the software and font licences (`licenses.txt`, also in `THIRD_PARTY_NOTICES.md`).

## 3. Forms and consent

There are no forms, so there is nothing to collect consent for. The page tells visitors in plain words that the photo stays on the device. If you later add a feedback form, a sign-up, or a way to contribute photos (the model card mentions this), each needs a sentence saying what the data is used for, how long it is kept and how to ask for deletion, plus an unticked consent box. Phone photos can carry GPS location in their metadata, which would make them personal data.

## 4. Accessibility

Automated check with axe-core (WCAG 2.0, 2.1 and 2.2 A/AA plus best practice): **0 violations** on the start page and on the page after a scan.

| Item | Status |
|---|---|
| Alt text | Every image has it: decorative logo is empty on purpose, sample photos say what they are, the chosen photo and the leaf illustration are described. |
| Contrast | Lowest text pair is 6.4:1 (needs 4.5:1). Checked by a test (`contrast.test.ts`), so a colour edit that breaks it fails the build. |
| Form fields | Photo pickers sit inside labelled buttons, the slider has a label, the result rows are buttons with names. |
| Keyboard only | Tab reaches every control in reading order. The hidden file pickers show a focus ring on their button. A "Skip to the leaf scanner" link is the first stop. |
| Zoom and phones | No zoom lock. No sideways scrolling at 320, 360, 390, 768 and 1360 px. Buttons and pickers are at least 44 px tall. |
| Reduced motion | All animation stops when the device asks for it. |
| Screen reader | Results are announced in words ("Leaf rust, 98 percent confident"). Tables have headers and captions. |

**Known gaps, stated on the site:**
1. The moving leaf illustration on the first screen runs forever and has no pause button. WCAG 2.2.2 expects one for motion that lasts more than five seconds. It was left alone because you asked for the first screen not to change. A small "Pause motion" text button under the illustration would fix it.
2. The heat map is a picture. The result is always given in words as well.

**Not done and worth doing by hand:** a pass with a real screen reader (NVDA on Windows, TalkBack on Android), and a look at 200% browser zoom.

## 4b. Images and fonts: rights

| Item | Rights | Action |
|---|---|---|
| Sample leaf photos and training photos | CC BY 4.0, John Clark Santa Maria Pinedo. Credit, link, licence and "shrunk and saved as JPEG" are shown beside the photos and in the credits. | Open the Mendeley page once and confirm the author name is spelled as published. |
| README screenshots | Contain dataset photos. Same credit. | None. |
| Leaf illustration and app icon | Drawn for this project. | None. |
| Fonts (Atkinson Hyperlegible Next, Newsreader, Instrument Sans, Unbounded, Noto Serif Ethiopic) | SIL Open Font Licence 1.1. Free to embed on a website. Licence texts shipped in `licenses.txt`. | None. |
| Pretrained MobileNetV3 weights | The timm model card says Apache-2.0, trained on ImageNet. ImageNet's own terms are for non-commercial research. | **Lawyer question 5.** Fine for a free educational project. |
| GSAP | GreenSock "Standard no charge" licence. Free for this use, but not open source. | **Lawyer question 12.** |
| Lenis | MIT. | None. |
| React Bits Waves (copied file) | MIT with the Commons Clause: usable inside a site, not resellable as components. The file carries the notice and are excluded from the repo's MIT. | **Lawyer question 12.** |
| Name "BunaScan" | Not searched. | Quick trademark search before putting it on anything commercial. |

## 5. Claims on the site

| Claim | Backing | Status |
|---|---|---|
| "97.3% right on 226 photos" | `docs/results/metrics.json`, test photos never used to train or to choose settings | Backed, with the range (94.3 to 98.8%). A sentence now says it is probably a little optimistic because photos of one leaf may sit on both sides of the split. |
| Hero: "right on 226 photos it never saw" | Same | True for the exact files. "Kept aside for testing" is more careful. Hero left unchanged on your instruction. |
| "0 photos uploaded, ever" | The code has no upload path, and the browser test saw no outgoing data | True today. "Ever" is absolute, so keep an eye on it if code changes. |
| "Works offline after the first visit" | Tested: reload with the network cut, scan still works | True in Chromium. Not tested on iPhone Safari, which can clear cached sites it has not seen for a while. |
| "An early 100% run leaned on clues other than the leaf" | Collapse on grainy and turned photos | Reworded to "most likely" and "suggests", because it is an inference. |
| "When it says 90% sure it is close to right 90% of the time" | Calibration error 0.014 | Now says "on the test photos". |
| Disease advice (what to look for, what to do) | Written from general knowledge, no sources cited | Have an extension officer or agronomist read `web/src/lib/guidance.ts` before wide use. |
| Reviews, testimonials, "best", prices | None on the site | Nothing to substantiate. |

## 6. Refunds and contact

Nothing is sold, so no refund policy is needed. Contact is the GitHub issues page, linked in the footer and in each notice. Some countries expect a named operator and an email address on any site run by a person. Add yours in `web/src/lib/site.ts` if you want one shown.

## 7. Other checks

- Dependencies: `npm audit` finds 0 known vulnerabilities in what ships to visitors. 4 moderate ones are in build-only tools.
- The Telegram bot token that is hardcoded in your `EAII-amharic-ocr` repository is still public there. Revoke it with `/revoke` in @BotFather.

## 8. Questions to take to a lawyer

1. Does Ethiopia's Personal Data Protection Proclamation 1321/2024 apply to this site, which processes photos only on the visitor's device while GitHub logs IP addresses? Is a plain notice enough, and should it also be in Amharic?
2. Who must be named as the operator, and with what contact details, for a personal or student project? Is a GitHub issues link enough?
3. Is the "not advice, no warranty" wording enforceable where farmers will use it? Someone could spray or remove trees after a wrong result. Do I need stronger warnings or any insurance?
4. Do plant-health advice and screening tools fall under any agricultural, consumer-protection or software rules in Ethiopia or the countries where it may be used?
5. Can I distribute, and later sell, a model fine-tuned from ImageNet-trained weights, given Apache-2.0 on the model card but non-commercial research terms on ImageNet? Which licence should the model file carry?
6. Is my credit for the CC BY 4.0 photos complete (author, title, source, licence, changes)? Does training a model on them make the model an "adaptation" that needs anything more?
7. If I later collect visitors' photos to improve the model: which lawful basis and consent wording, how long to keep them, what to do about GPS data inside photos, and what rules apply to sending data abroad?
8. If I add analytics, adverts, a feedback form or an email list: what consent and notices do I need, and do EU or UK rules apply to visitors from there even though I am not selling anything?
9. Is any accessibility law relevant to a free project like this (for example EU rules for consumer services, or US website claims), and do I need a formal conformance report or a pause control for the animation (one now exists in the footer)?
10. Can I run a project that might become a business on GitHub Pages, or do their terms require another host once it earns money?
11. Is "BunaScan" free to use as a name, and does the MIT licence on the code fit with the licences on the photos and the model?
12. GSAP's standard no-charge licence and React Bits' Commons Clause both have conditions. Do they allow this public MIT repository, and a later paid or commercial version of BunaScan?
