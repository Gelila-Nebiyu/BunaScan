import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap, SplitText } from "../lib/gsap";
import { useMotion } from "../lib/motion";

/** A section heading whose lines rise out of a mask the first time it scrolls into view. With motion off it is plain text. */
export function Heading({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { off } = useMotion();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || off) return;
    const ctx = gsap.context(() => {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        maskClass: "line-mask",
        autoSplit: true,
        aria: "auto",
        onSplit: (self) =>
          gsap.from(self.lines, { yPercent: 105, duration: 0.9, ease: "power3.out", stagger: 0.09, scrollTrigger: { trigger: el, start: "top 90%", once: true } }),
      });
    }, el);
    return () => ctx.revert();
  }, [off]);
  return <h2 id={id} ref={ref} className={`prose-head ${className}`}>{children}</h2>;
}
