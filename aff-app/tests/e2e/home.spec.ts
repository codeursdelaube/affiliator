import { expect, test } from "@playwright/test";

test("la landing présente l'offre et mène à la connexion", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Gagne sur chaque vente.");
  await expect(page.getByRole("heading", { name: "Combien je gagne ?" })).toBeVisible();
  await page.getByRole("link", { name: "Je veux gagner des commissions" }).click();
  await expect(page).toHaveURL(/\/connexion\?role=affilie/);
});
