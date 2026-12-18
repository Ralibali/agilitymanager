import { expect, test, type Page, type Route } from "@playwright/test";

// PostgREST retries HTTP 503 after 1, 2 and 4 seconds before returning an error.
const FETCH_ERROR_TIMEOUT = 15_000;

const agility = {
  id: "test-agility", competition_name: "Vintercupen i Linköping", club_name: "Linköpings BK",
  location: "Linköping", region: "Östergötland", date_start: "2099-01-19", date_end: "2099-01-20",
  last_registration_date: "2099-01-10", classes_agility: ["Klass 1"], classes_hopp: [], classes_other: [],
  judges: ["Testdomare"], status: "Öppen för anmälan", status_code: "ÖPPEN",
  source_url: "https://agida.se/competition/test-agility", fetched_at: new Date().toISOString(), sport: "agility",
};
const hoopers = {
  id: "test-hoopers", competition_id: "test-hoopers", competition_name: "Hoopersdagen i Uppsala",
  club_name: "Uppsala BK", location: "Uppsala", county: "Uppsala", date: "2099-02-01",
  classes: ["Startklass"], registration_status: "Öppen för anmälan", registration_closes: "2099-01-20",
  fetched_at: new Date().toISOString(),
};

async function fulfillCompetitionRows(route: Route, rows: unknown[]) {
  const url = new URL(route.request().url());
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? rows.length);
  const page = rows.slice(offset, offset + limit);
  await route.fulfill({
    status: 200,
    headers: {
      // The client must be able to read exact counts across origins, as with
      // the real API. Still honor pagination when a caller requests a page.
      "access-control-expose-headers": "content-range",
      "content-range": page.length ? `${offset}-${offset + page.length - 1}/${rows.length}` : `*/${rows.length}`,
    },
    json: page,
  });
}

async function mockCalendar(page: Page, fails: () => boolean) {
  await page.route(/\/rest\/v1\/(?:competitions|hoopers_competitions)\?/, async (route) => {
    if (fails()) {
      await route.fulfill({ status: 503, json: { code: "unavailable", message: "Service unavailable" } });
      return;
    }
    const url = new URL(route.request().url());
    const row = url.pathname.endsWith("/hoopers_competitions") ? hoopers : agility;
    const isRelated = url.searchParams.get("id")?.startsWith("neq.") || url.searchParams.get("competition_id")?.startsWith("neq.");
    await fulfillCompetitionRows(route, isRelated ? [] : [row]);
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("agilitymanager_ga4_consent_v2", JSON.stringify({ version: 2, analytics: false, updatedAt: new Date().toISOString() }));
  });
});

test("calendar distinguishes a failed fetch from an empty list and retries", async ({ page }, testInfo) => {
  let fails = true;
  await mockCalendar(page, () => fails);
  await page.goto("/tavlingar");
  await expect(page.getByRole("alert")).toContainText("Tävlingskalendern kunde inte hämtas.", { timeout: FETCH_ERROR_TIMEOUT });
  await expect(page.getByText("Inga kommande tävlingar just nu", { exact: true })).toHaveCount(0);
  fails = false;
  await page.getByRole("button", { name: "Försök igen", exact: true }).click();
  await expect(page.getByRole("link", { name: agility.competition_name, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: hoopers.competition_name, exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("calendar.png"), fullPage: true });

  fails = true;
  await page.getByRole("button", { name: "Uppdatera listan", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Vi visar listan från din senaste hämtning.", { timeout: FETCH_ERROR_TIMEOUT });
  await expect(page.getByRole("link", { name: agility.competition_name, exact: true })).toBeVisible();
});

test("calendar and county titles use the event year after loading", async ({ page }) => {
  await mockCalendar(page, () => false);
  await page.goto("/tavlingar");
  await expect(page).toHaveTitle("Tävlingskalender agility & hoopers 2099 | AgilityManager");
  await page.goto("/tavlingar/lan/uppsala");
  await expect(page).toHaveTitle("Hooperstävlingar i Uppsala län 2099 | AgilityManager");
});

test("saved filters are visible and one action restores the whole calendar", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("am_competition_filters", JSON.stringify({ sport: "hoopers", county: "Stockholm", onlyOpen: true, onlyFavorites: false, matchOn: false }));
  });
  await mockCalendar(page, () => false);
  await page.goto("/tavlingar");
  await expect(page.getByRole("button", { name: "Ta bort filter: Stockholm", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Inga träffar med de här filtren", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rensa alla filter", exact: true }).click();
  await expect(page.getByRole("link", { name: agility.competition_name, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: hoopers.competition_name, exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am_competition_filters")!)))
    .toMatchObject({ sport: "alla", county: "alla", onlyOpen: false, onlyFavorites: false, matchOn: false });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a home search carries into the calendar and survives a detail visit and reload", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("am_competition_filters", JSON.stringify({ sport: "hoopers", county: "Stockholms", onlyFavorites: true }));
  });
  await mockCalendar(page, () => false);
  await page.goto("/");
  const homeCalendar = page.getByRole("region", { name: "Hitta en tävling" });
  await homeCalendar.getByRole("searchbox", { name: "Sök tävling", exact: true }).fill("Vinter");
  await homeCalendar.getByRole("combobox", { name: "Välj län" }).selectOption("Östergötlands");
  await homeCalendar.getByRole("button", { name: "Agility", exact: true }).click();
  await expect(homeCalendar.getByRole("link", { name: agility.competition_name, exact: true })).toBeVisible();
  await homeCalendar.getByRole("link", { name: "Hela kalendern", exact: true }).click();

  const search = page.getByRole("searchbox", { name: "Sök tävling, klubb, ort eller domare" });
  const competitionLink = page.getByRole("link", { name: agility.competition_name, exact: true });
  await expect(search).toBeVisible();
  await expect(search).toHaveValue("Vinter");
  await expect(page.getByRole("combobox", { name: "Filtrera på län" })).toHaveValue("Östergötlands");
  await expect(page.getByRole("button", { name: "Agility", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(competitionLink).toBeVisible();
  await search.fill("Linköpings BK");
  await competitionLink.click();
  await expect(page.getByRole("heading", { name: agility.competition_name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Till tävlingskalendern", exact: true }).click();
  await expect(search).toHaveValue("Linköpings BK");
  await page.reload();
  await expect(search).toHaveValue("Linköpings BK");
  await expect(page.getByRole("combobox", { name: "Filtrera på län" })).toHaveValue("Östergötlands");
  await expect(page.getByRole("button", { name: "Agility", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(competitionLink).toBeVisible();
});

test("favorite fetch errors do not claim saved competitions have disappeared", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("am_favorite_competitions", JSON.stringify(["a-test-agility"])));
  await mockCalendar(page, () => true);
  await page.goto("/tavlingar/favoriter");
  await expect(page.getByRole("alert")).toContainText("Tävlingskalendern kunde inte hämtas.", { timeout: FETCH_ERROR_TIMEOUT });
  await expect(page.getByText("Dina sparade tävlingar har passerat eller finns inte längre i kalendern.")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am_favorite_competitions")!))).toEqual(["a-test-agility"]);
});

test("saved aliases and past competitions remain reachable after source archiving", async ({ page }) => {
  const archived = { ...agility, id: "saved-alias", competition_name: "Sparad äldre kalenderpost", source_active: false };
  const past = { ...agility, id: "past-competition", competition_name: "Mitt tidigare lopp", date_start: "2020-01-19", date_end: "2020-01-19", source_active: true };
  await page.addInitScript(() => localStorage.setItem("am_favorite_competitions", JSON.stringify(["a-saved-alias", "a-past-competition"])));
  await page.route(/\/rest\/v1\/competitions\?/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.searchParams.get("id") ?? "";
    const rows = id.startsWith("neq.") ? [] : [archived, past].filter((row) => id.includes(row.id));
    await fulfillCompetitionRows(route, rows);
  });
  await page.goto("/tavlingar/favoriter");
  await expect(page.getByRole("region", { name: "Tidigare och ändrade favoriter" })).toBeVisible();
  await expect(page.getByRole("link", { name: archived.competition_name, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: past.competition_name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: archived.competition_name, exact: true }).click();
  await expect(page.getByText("Den här posten finns inte i den aktuella kalendern. Kontrollera uppgifterna hos arrangören.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am_favorite_competitions")!))).toEqual(["a-saved-alias", "a-past-competition"]);
});

test("detail fetch errors offer retry instead of a false missing page", async ({ page }) => {
  let fails = true;
  await mockCalendar(page, () => fails);
  await page.goto("/tavlingar/test-agility");
  await expect(page.getByRole("heading", { name: "Tävlingen kunde inte hämtas", exact: true })).toBeVisible({ timeout: FETCH_ERROR_TIMEOUT });
  await expect(page.getByRole("heading", { name: "Tävlingen hittades inte", exact: true })).toHaveCount(0);
  fails = false;
  await page.getByRole("button", { name: "Försök igen", exact: true }).click();
  await expect(page.getByRole("heading", { name: agility.competition_name, exact: true })).toBeVisible();
});

test("club pages index a verified organizer and keep arbitrary club names out of search", async ({ page }) => {
  let fails = true;
  await mockCalendar(page, () => fails);
  const robots = page.locator('meta[name="robots"]');
  await page.goto("/tavlingar/klubb/linkopings-bk");
  await expect(page.getByRole("alert")).toBeVisible({ timeout: FETCH_ERROR_TIMEOUT });
  await expect(robots).toHaveAttribute("content", "index,follow");
  fails = false;
  await page.getByRole("button", { name: "Försök igen" }).click();
  await expect(page).toHaveTitle("Linköpings BK – agilitytävlingar i Linköping | AgilityManager");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /datum för agilitytävlingar i Linköping/);
  await expect(page.getByRole("link", { name: "Planera ett träningspass", exact: true })).toHaveAttribute("href", "/traning");
  await expect(robots).toHaveAttribute("content", "index,follow");

  await page.goto("/tavlingar/klubb/pahittad-klubb");
  await expect(robots).toHaveAttribute("content", "noindex,follow");
  await expect(page).toHaveTitle("Klubben — kommande tävlingar | AgilityManager");
  await expect(page.getByRole("heading", { name: /pahittad/i })).toHaveCount(0);

  await page.goto("/tavlingar/lan/gotlands");
  await expect(page.getByText(/Inga kommande tävlingar i Gotlands län/)).toBeVisible();
  await expect(robots).toHaveAttribute("content", "index,follow");
});

test("sparad XL-profil ändras inte vid årsskiftet och Nollklass-måttet markeras preliminärt", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-31T23:59:59+01:00"));
  await page.addInitScript(() => {
    if (!localStorage.getItem("am_match_dog_profiles")) localStorage.setItem("am_match_dog_profiles", JSON.stringify({
      profiles: [{ id: "xl-dog", name: "XL-test", sport: "agility", size: "XL", agilityLevel: "Nollklass", hoopersLevel: "Startklass" }], activeId: "xl-dog",
    }));
  });
  await mockCalendar(page, () => false);
  await page.goto("/tavlingar");
  await page.getByRole("button", { name: "Matcha min hund", exact: true }).click();
  await expect(page.getByText("Hopphöjd högst 50 cm (XL, nollklass)", { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-01T00:00:00+01:00"));
  await page.reload();
  await page.getByRole("button", { name: "Matcha min hund", exact: true }).click();
  await expect(page.getByText("Hopphöjd 45 cm (preliminärt tak) (XL, nollklass)", { exact: true })).toBeVisible();
  await expect(page.getByText(/saknas ett bekräftat övergångsbesked/)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am_match_dog_profiles")!).profiles[0].size)).toBe("XL");
});
