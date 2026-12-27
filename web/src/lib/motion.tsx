import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Motion = { paused: boolean; reduced: boolean; off: boolean; toggle: () => void };
const Ctx = createContext<Motion>({ paused: false, reduced: false, off: false, toggle: () => {} });
export const useMotion = () => useContext(Ctx);

/**
 * One switch for all movement: the device's "reduce motion" setting, or the visitor's own "Pause motion" button.
 * When it is off, smooth scrolling, scroll effects, the background waves and the CSS animations all stop,
 * and every piece of content is shown in its final state. The choice is kept in memory only, so nothing is stored.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const off = paused || reduced;
  useEffect(() => {
    document.documentElement.dataset.motion = off ? "off" : "on";
  }, [off]);
  const value = useMemo(() => ({ paused, reduced, off, toggle: () => setPaused((p) => !p) }), [paused, reduced, off]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
