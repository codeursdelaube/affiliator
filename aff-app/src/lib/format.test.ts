import { describe, expect, it } from "vitest";
import { formatFcfa } from "./format";

describe("formatFcfa", () => {
  it("formate un entier avec séparateur de milliers français et suffixe FCFA", () => {
    expect(formatFcfa(10000).replace(/\s/g, " ")).toBe("10 000 FCFA");
    expect(formatFcfa(0).replace(/\s/g, " ")).toBe("0 FCFA");
  });
});
