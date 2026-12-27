import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";

type State = "unsupported" | "preparing" | "ready";

export function OfflineBadge() {
  const [state, setState] = useState<State>("unsupported");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
    setState(navigator.serviceWorker.controller ? "ready" : "preparing");
    registerSW({ immediate: true, onOfflineReady: () => setState("ready") });
  }, []);

  if (state === "unsupported") return null;
  const ready = state === "ready";
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 text-sm ${ready ? "border-mint/60 text-accent-text" : "border-line text-muted"}`}
    >
      <span aria-hidden className={`size-2 rounded-full ${ready ? "bg-mint" : "animate-pulse bg-muted"}`} />
      {ready ? "Works offline" : "Saving for offline…"}
    </span>
  );
}
