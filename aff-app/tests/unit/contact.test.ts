import { describe, expect, it } from "vitest";
import { normalizeContact } from "@/lib/contact";

describe("normalizeContact", () => {
  it("email valide, mis en minuscules", () => {
    expect(normalizeContact(" Ama@Example.com ")).toBe("ama@example.com");
    expect(normalizeContact("ama@")).toBeNull();
  });
  it("numéro international ou local (pays par défaut)", () => {
    expect(normalizeContact("+228 90 00 00 01")).toBe("+22890000001");
    expect(normalizeContact("00228 90000001")).toBe("+22890000001");
    expect(normalizeContact("90 00 00 01")).toBe("+22890000001");
  });
  it("refuse le reste", () => {
    expect(normalizeContact("bonjour")).toBeNull();
    expect(normalizeContact("+12")).toBeNull();
  });
});
