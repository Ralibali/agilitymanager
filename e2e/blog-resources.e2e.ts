import { expect, test } from "@playwright/test";

test("article reading paths and contextual insurance links work without passive tracking", async ({ page }) => {
  const errors: string[] = [];
  const affiliateRequests: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (/https:\/\/(?:track\.adtraction\.com|on\.petson\.se|ion\.lassie\.co|in\.sveland\.se)\//.test(request.url())) affiliateRequests.push(request.url());
  });

  for (const [slug, placement] of [
    ["forsta-agilitytavlingen-checklista", "blog-first-competition"],
    ["planera-tavlingssasong-agility", "blog-season-planning"],
  ]) {
    await page.goto(`/blogg/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByText(/^Artikeln innehåller annonslänkar till hundförsäkring\./)).toBeVisible();
    const offers = page.getByRole("complementary", { name: "Annonslänkar till hundförsäkring", exact: true });
    await expect(offers.getByRole("link")).toHaveCount(3);
    for (const link of await offers.getByRole("link").all()) {
      await expect(link).toHaveAttribute("rel", "sponsored noopener noreferrer");
      const url = new URL((await link.getAttribute("href"))!);
      expect(url.searchParams.get("as")).toBe("2103592373");
      expect(url.searchParams.get("epi2")).toBe(placement);
      expect(new URL(url.searchParams.get("url")!).pathname).toBe("/hundforsakring");
    }
    await expect(page.locator('article a[href*="firstvet"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }

  await page.goto("/blogg/provskriv-banritning-lasbar-utskrift");
  await page.getByRole("link", { name: "provöppna originalfilen", exact: true }).click();
  await expect(page).toHaveURL(/\/blogg\/provoppna-banfil-infor-banbygge$/);
  await expect(page.getByRole("heading", { name: "Kontrollera även vägen från skärm till bygge", exact: true })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Annonslänkar till hundförsäkring", exact: true })).toHaveCount(0);
  await expect(page.getByText(/^Artikeln innehåller annonslänkar till hundförsäkring\./)).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(affiliateRequests).toEqual([]);
});

test("2027 års regelguide skiljer huvudregel från obekräftade XL-övergångsregler och Nollklass", async ({ page }) => {
  await page.goto("/blogg/regelverk-agility-hoopers-sverige");
  await expect(page.getByRole("heading", { name: "Extra large under 48 cm och Nollklass 2027" })).toBeVisible();
  await expect(page.getByText(/inte hittat ett publicerat övergångsbesked/)).toBeVisible();
  await expect(page.getByText(/Nollklassidan anger fortfarande uttryckligen 50 cm/)).toBeVisible();
  await expect(page.getByRole("link", { name: "SAgiK:s nollklassregler" })).toHaveAttribute("href", "https://agilityklubben.se/agilityutovare/tavla/nollklass/");
});
