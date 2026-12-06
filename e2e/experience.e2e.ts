import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("agilitymanager_ga4_consent_v2", JSON.stringify({ version: 2, analytics: false, updatedAt: new Date().toISOString() }));
  });
  await page.route(/\/rest\/v1\/(?:competitions|hoopers_competitions|competition_import_status)\?/, (route) => route.fulfill({ status: 200, json: [] }));
});

test("home opens real course templates and fits the viewport", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Planera banor. Hitta tävlingar." })).toBeVisible();
  const plannerLink = page.getByRole("link", { name: "Öppna i planeraren", exact: true });
  const steps = page.getByRole("group", { name: "Gå banan hinder för hinder" });
  const map = page.getByRole("img", { name: /Bankarta: Hoppklass 2/ });
  await expect(map).toBeVisible();
  const box = await map.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await expect(page.getByRole("link", { name: "Hitta tävling", exact: true })).toHaveAttribute("href", "/tavlingar");
  await expect(plannerLink).toHaveAttribute("href", "/banplanerare?template=sv_hopp_2_teknik_01");
  await expect(steps.getByRole("button", { name: "Föregående hinder" })).toBeDisabled();
  await steps.getByRole("button", { name: "Nästa hinder" }).click();
  await expect(steps).toContainText("Hinder 2 av");
  await page.getByRole("button", { name: "Balans & flyt" }).click();
  await expect(plannerLink).toHaveAttribute("href", "/banplanerare?template=sv_agility_1_balans_01");
  await expect(steps).toContainText("Hinder 1 av");
  await page.getByRole("group", { name: "Välj gren" }).getByRole("button", { name: "Hoopers", exact: true }).click();
  await expect(plannerLink).toHaveAttribute("href", "/banplanerare?template=hoopers_1_basic");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true });
});

test("navigation works with a keyboard and releases the mobile focus trap", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Hoppa till innehållet" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole("button", { name: "Öppna meny", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Meny", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stäng meny", exact: true })).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath("mobile-menu.png"), fullPage: true });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Öppna meny", exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    await page.getByRole("button", { name: "Öppna meny", exact: true }).click();
    await page.getByRole("navigation", { name: "Mobilmeny", exact: true }).getByRole("link", { name: "Mitt AgilityManager", exact: true }).click();
  } else {
    await page.getByRole("navigation", { name: "Huvudmeny", exact: true }).getByRole("link", { name: "Min översikt", exact: true }).click();
  }
  await expect(page).toHaveURL(/\/mitt-agilitymanager$/);
  await expect(page.getByRole("button", { name: "Logga in eller skapa konto", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("account.png"), fullPage: true });
});

test("failed sign in keeps the form open with a clear error", async ({ page }) => {
  await page.route(/\/auth\/v1\/token\?grant_type=password/, (route) => route.fulfill({ status: 400, json: { error_code: "invalid_credentials", msg: "Invalid login credentials" } }));
  await page.goto("/mitt-agilitymanager");
  await page.getByRole("button", { name: "Logga in eller skapa konto", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Logga in", exact: true });
  await dialog.getByLabel("E-post", { exact: true }).fill("test@example.com");
  await dialog.getByLabel("Lösenord", { exact: true }).fill("invalid-test-password");
  await dialog.getByRole("button", { name: "Logga in", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("E-postadressen eller lösenordet stämmer inte. Försök igen.");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Logga in", exact: true })).toBeEnabled();
});

test("training keeps a completed session after reloading", async ({ page }, testInfo) => {
  await page.goto("/traning");
  await page.getByRole("button", { name: "Nytt träningspass", exact: true }).click();
  await page.getByLabel("Passets namn", { exact: true }).fill("Trygg slalomingång");
  await page.getByLabel("Hund / ekipage", { exact: true }).fill("Rio");
  await page.getByLabel("Mål för passet", { exact: true }).fill("Tre lugna ingångar från båda sidor.");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
  await page.getByLabel("Passet är genomfört", { exact: true }).check();
  await page.getByLabel("Nästa steg", { exact: true }).fill("Öka avståndet ett steg.");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "0 planerade · 1 genomförda", exact: true })).toBeVisible();
  await expect(page.getByText("Trygg slalomingång", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am_training_sessions_v1")!).sessions[0]))
    .toMatchObject({ title: "Trygg slalomingång", dog: "Rio", completed: true, nextStep: "Öka avståndet ett steg." });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("training.png"), fullPage: true });
});
