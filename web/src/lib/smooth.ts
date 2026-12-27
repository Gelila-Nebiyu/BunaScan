import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger } from "./gsap";
import { partFromHash } from "./parts";

let lenis: Lenis | null = null;
export const smooth = () => lenis;

const HEADER = 72; // the sticky header, so a section's heading is not hidden under it

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a[href^="#"]');
  const id = a?.getAttribute("href")?.slice(1);
  if (!a || !id || partFromHash(id)) return; // the legal links open the panel instead
  const target = document.getElementById(id);
  if (!target || !lenis) return;
  e.preventDefault();
  // a plain number: given an element, Lenis would also add the page's scroll-padding and scroll-margin
  lenis.scrollTo(target.getBoundingClientRect().top + window.scrollY - HEADER, { duration: 1.1 });
  history.replaceState(null, "", `#${id}`);
}

/** Starts smooth scrolling and ties it to GSAP's ScrollTrigger. Returns the function that undoes it all. */
export function startSmoothScroll(): () => void {
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  document.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("click", onClick);
    gsap.ticker.remove(tick);
    lenis?.destroy();
    lenis = null;
  };
}
