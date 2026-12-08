import { expect, test } from "@playwright/test";

test("la page d'accueil présente l'offre et mène à la connexion", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Encaisse");
  await expect(page.getByRole("heading", { name: "Produits populaires à partager" })).toBeVisible();
  await page.getByRole("link", { name: "Je veux gagner de l'argent" }).click();
  await expect(page).toHaveURL(/\/connexion/);
});
