/** Signal colour for each class, as CSS variables defined in index.css. */
const COLOURS: Record<string, string> = {
  healthy: "var(--mint)",
  rust: "var(--amber)",
  leaf_spot: "var(--coral)",
  miner: "var(--amber)",
  cercospora: "var(--coral)",
  phoma: "var(--coral)",
};
export const UNSURE = "var(--lilac)";
export const classColour = (key: string) => COLOURS[key] ?? "var(--amber)";
