/** The four parts of the privacy, terms and credits panel. Each has its own address: #privacy, #terms, #accessibility, #credits. */
export const PARTS = ["privacy", "terms", "accessibility", "credits"] as const;
export type Part = (typeof PARTS)[number];

export function partFromHash(hash: string): Part | null {
  const id = hash.replace(/^#/, "").toLowerCase();
  return (PARTS as readonly string[]).includes(id) ? (id as Part) : null;
}
