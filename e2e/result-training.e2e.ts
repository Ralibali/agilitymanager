import { expect, test } from "@playwright/test";

test("ett passförslag följer vald hund och blir ett pass först efter Spara", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("agilitymanager_ga4_consent_v2", JSON.stringify({
      version: 2, analytics: false, updatedAt: new Date().toISOString(),
    }));
    const dog = { sport: "agility", agilityLevel: "Klass 1", hoopersLevel: "Startklass", size: "M" };
    localStorage.setItem("am_match_dog_profiles", JSON.stringify({
      profiles: [{ ...dog, id: "rio", name: "Rio" }, { ...dog, id: "luna", name: "Luna" }],
      activeId: "luna",
    }));
    const date = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    localStorage.setItem("am_dog_results", JSON.stringify({
      results: [1, 2, 3].map((id) => ({
        id: String(id), dogId: "rio", date, competitionName: "Klubblopp", discipline: "agility",
        level: "Klass 1", faults: 0, disqualified: false, updatedAt: id,
      })),
      meritTarget: 3,
    }));
  });
  await page.goto("/resultat");
  await expect(page.getByRole("button", { name: "Luna", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Se träningsförslag/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Rio", exact: true }).click();
  await page.getByRole("link", { name: "Se träningsförslag för Rio" }).click();
  await expect(page.getByRole("heading", { name: "Samma linje från båda sidor" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("am_training_sessions_v1"))).toBeNull();
  await page.getByRole("button", { name: "Skapa utkast av förslaget" }).click();
  await expect(page.getByLabel("Hund / ekipage", { exact: true })).toHaveValue("Rio");
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Samma linje från båda sidor");
  expect(await page.evaluate(() => localStorage.getItem("am_training_sessions_v1"))).toBeNull();
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Min egen variant");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("am_training_sessions_v1") ?? "{}").sessions))
    .toMatchObject([{ dog: "Rio", goal: "Min egen variant", completed: false }]);
});
