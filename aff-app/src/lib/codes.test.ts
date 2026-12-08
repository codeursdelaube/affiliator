import { describe, expect, it } from "vitest";
import { newConfirmToken, newLinkCode, newOrderNumber } from "./codes";

describe("codes", () => {
  it("génère des codes de lien de 8 caractères sans caractères ambigus", () => {
    for (let i = 0; i < 500; i++) {
      const code = newLinkCode();
      expect(code).toMatch(/^[A-Za-z2-9]{8}$/);
      expect(code).not.toMatch(/[0O1lI]/);
    }
  });

  it("génère des numéros de commande lisibles", () => {
    expect(newOrderNumber()).toMatch(/^CMD-[A-Z2-9]{6}$/);
  });

  it("génère des jetons de confirmation longs et uniques", () => {
    const tokens = new Set(Array.from({ length: 1000 }, () => newConfirmToken()));
    expect(tokens.size).toBe(1000);
  });
});
