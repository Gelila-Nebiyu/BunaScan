import { describe, expect, it } from "vitest";
import { partFromHash, PARTS } from "./parts";

describe("partFromHash", () => {
  it("recognises each part with or without the #", () => {
    for (const p of PARTS) {
      expect(partFromHash(`#${p}`)).toBe(p);
      expect(partFromHash(p)).toBe(p);
    }
  });
  it("ignores capital letters", () => expect(partFromHash("#Privacy")).toBe("privacy"));
  it("ignores everything else", () => {
    for (const h of ["", "#", "#scan", "#evidence", "#privacy-policy", "#top"]) expect(partFromHash(h)).toBeNull();
  });
});
