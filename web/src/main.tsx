import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

/** If anything throws while drawing the page, say so in words instead of leaving a blank screen. */
class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-5 pt-[18vh]" role="alert">
        <h1 className="text-2xl font-semibold">BunaScan hit a problem</h1>
        <p className="mt-3 text-muted">Reload the page to try again. If it keeps happening, send the line below when you report it.</p>
        <pre className="mt-3 whitespace-pre-wrap break-words text-sm text-muted">{String(this.state.error.message || this.state.error)}</pre>
        <p className="mt-4 flex gap-5">
          <button className="underline underline-offset-4" onClick={() => location.reload()}>Reload</button>
          <a className="underline underline-offset-4" href="https://github.com/Gelila-Nebiyu/bunascan/issues">Report a problem</a>
        </p>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
);
