import { useLayoutEffect, useRef } from "react";
import { gsap } from "../lib/gsap";
import { useMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";
import { Heading } from "./Heading";
import Waves from "./reactbits/Waves";

const STEPS: [string, string][] = [
  ["Photo", "Any phone photo. The camera's rotation flag is applied so the leaf is upright."],
  ["Resize to 224 \u00d7 224", "The whole photo is resized with the same method used to measure accuracy, so the browser and the lab agree."],
  ["Network", "MobileNetV3 runs in your browser with WebAssembly. No server, no upload."],
  ["Scores and heat map", "Class probabilities and a Grad-CAM map come out of one model file."],
  ["Answer or \u201cnot sure\u201d", "Below the confidence cut-off the app asks for another photo."],
];

export function Pipeline() {
  const list = useRef<HTMLOListElement>(null);
  const { off } = useMotion();
  const { theme } = useTheme();
  // the green line above each step fills in as you scroll down the sequence
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || off) return;
    const ctx = gsap.context(() => {
      const fills = gsap.utils.toArray<HTMLElement>("[data-fill]");
      const nums = gsap.utils.toArray<HTMLElement>("[data-num]");
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 60%", scrub: true } });
      fills.forEach((f, i) => {
        tl.fromTo(f, { scaleX: 0 }, { scaleX: 1, duration: 1, transformOrigin: "left center" }, i * 0.8);
        tl.to(nums[i], { color: theme === "dark" ? "#8cb31d" : "#2d3f0e", duration: 0.4 }, i * 0.8);
      });
    }, el);
    return () => ctx.revert();
  }, [off, theme]);

  return (
    <section id="how" className="relative isolate scroll-mt-20 overflow-hidden border-t border-line">
      {/* flowing contour lines (React Bits Waves); they stop off screen, when motion is paused or when the device asks for less motion */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,#000_20%,#000_80%,transparent)]">
        <Waves lineColor="#8cb31d" opacity={0.38} spacing={15} amplitude={30} speed={0.5} lineWidth={1} mouseInteraction={false} clickRipple={false} intro={false} dpr={1} paused={off} />
      </div>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Heading className="text-4xl sm:text-5xl">How a photo becomes an answer</Heading>
        <ol ref={list} className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="relative border-t border-line pt-4">
              <span data-fill aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-mint-soft" />
              <p data-num className="prose-head text-3xl text-muted" aria-hidden>{i + 1}</p>
              <h3 className="mt-1 text-base font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
