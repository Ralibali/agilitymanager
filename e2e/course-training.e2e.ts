import { expect, test, type Page } from "@playwright/test";
import { PREBUILT_COURSES, type PrebuiltCourse } from "../src/features/course-planner-v2/templates";

const plannerKey = "am-redesign-planner-v2";
const trainingKey = "am_training_sessions_v1";
const hoopers = PREBUILT_COURSES.find((course) => course.key === "hoopers_1_basic")!;
const agility = PREBUILT_COURSES.find((course) => course.key === "sv_agility_1_balans_01")!;
const savedDraft = {
  name: "Eget utkast",
  sport: "agility",
  sizeClass: "L",
  arenaWidthM: 30,
  arenaHeightM: 40,
  classTemplate: null,
  obstacles: [{ id: "my-jump", type: "jump", number: 1, x: 5, y: 6, rotation: 0 }],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, draft }) => {
    localStorage.setItem("agilitymanager_ga4_consent_v2", JSON.stringify({
      version: 2, analytics: false, updatedAt: new Date().toISOString(),
    }));
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(draft));
  }, { key: plannerKey, draft: savedDraft });
  await page.route(/\/rest\/v1\/(?:competitions|hoopers_competitions|competition_import_status)\?/, (route) =>
    route.fulfill({ json: [] }));
});

async function expectBoard(page: Page, course: PrebuiltCourse) {
  await expect(page.getByRole("textbox", { name: "Banans namn", exact: true })).toHaveValue(course.label);
  const positions = course.obstacles.map(({ x, y, rotation }) => `translate(${x} ${y}) rotate(${rotation})`).sort();
  await expect.poll(() => page.locator("[data-obstacle-id]").evaluateAll((items) =>
    items.map((item) => item.getAttribute("transform")).sort())).toEqual(positions);
}

async function planTraining(page: Page) {
  await page.getByRole("button", { name: /^Bana-meny/ }).click();
  await page.getByRole("menuitem", { name: "Planera träningspass", exact: true }).click();
}

async function blockVisitStorage(page: Page, source: string) {
  const visit = await page.evaluate(() => history.state.amTemplateVisit);
  expect(visit).toBeTruthy();
  const draftKey = `am-template-draft:${source}:${visit}`;
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    const blockSave = function (this: Storage, item: string, value: string) {
      if (this === sessionStorage && item === key) throw new DOMException("Lagringen är full", "QuotaExceededError");
      return original.call(this, item, value);
    };
    Storage.prototype.setItem = blockSave;
    window.addEventListener("test:restore-storage", () => { Storage.prototype.setItem = original; }, { once: true });
  }, draftKey);
}

async function expectOriginal(page: Page) {
  expect(await page.evaluate((key) => [
    localStorage.getItem(key), localStorage.getItem("am-planner-shared-course"),
  ], plannerKey)).toEqual([JSON.stringify(savedDraft), "originalets-id"]);
}

test("vald gren på startsidan öppnar rätt bana och förbereder ett träningspass", async ({ page }) => {
  await page.goto("/");
  const openCourse = page.getByRole("link", { name: "Öppna i planeraren", exact: true });
  await page.getByRole("group", { name: "Välj övning" }).getByRole("button", { name: "Balans & flyt" }).click();
  await openCourse.click();
  await expectBoard(page, agility);
  await page.goBack();
  const sports = page.getByRole("group", { name: "Välj gren", exact: true });
  await sports.getByRole("button", { name: "Hoopers", exact: true }).click();
  await openCourse.click();
  await expectBoard(page, hoopers);
  await planTraining(page);
  await expect(page.getByRole("link", { name: "Öppna banan", exact: true }))
    .toHaveAttribute("href", "/banplanerare?template=hoopers_1_basic");
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("");
  expect(await page.evaluate((key) => localStorage.getItem(key), trainingKey)).toBeNull();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), plannerKey)).toEqual(savedDraft);

  // Changing from a template to the regular editor must restore the driver's own board.
  await page.goBack();
  await expectBoard(page, hoopers);
  if ((page.viewportSize()?.width ?? 0) < 640) {
    await page.getByRole("button", { name: "Öppna meny", exact: true }).click();
    await page.getByRole("navigation", { name: "Mobilmeny", exact: true })
      .getByRole("link", { name: "Banplanerare", exact: true }).click();
  } else {
    await page.getByRole("link", { name: "Rita gratis", exact: true }).click();
  }
  await expect(page.getByRole("textbox", { name: "Banans namn" })).toHaveValue(savedDraft.name);
  await expect(page.locator("[data-obstacle-id]")).toHaveCount(1);
});

test("en ändrad bana följer med genom träningsloggen även efter omladdning", async ({ page }) => {
  await page.goto("/banplanerare?template=hoopers_1_basic");
  await expectBoard(page, hoopers);
  await page.evaluate(() => localStorage.setItem("am-planner-shared-course", "originalets-id"));
  await expectOriginal(page);
  const editedName = "Hoopers i omvänd ordning";
  await page.getByRole("textbox", { name: "Banans namn" }).fill(editedName);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Sök kommando" }).fill("Vänd banordningen");
  await page.getByRole("option", { name: "Vänd banordningen", exact: true }).click();
  await blockVisitStorage(page, "hoopers_1_basic");
  await planTraining(page);
  await expect(page.getByRole("textbox", { name: "Banans namn" })).toHaveValue(editedName);
  await expect(page.getByText("Kunde inte spara", { exact: true }).first()).toBeAttached();
  await expect(page.getByRole("alert")).toContainText("Webbläsarens lagring är full");
  await expectOriginal(page);
  expect(await page.evaluate((key) => localStorage.getItem(key), trainingKey)).toBeNull();
  await page.evaluate(() => window.dispatchEvent(new Event("test:restore-storage")));
  await planTraining(page);
  const courseLink = page.getByRole("link", { name: "Öppna banan", exact: true });
  await expect(courseLink).toHaveAttribute("href", /^\/banplanerare\?bana=/);
  await expectOriginal(page);
  const href = (await courseLink.getAttribute("href"))!;
  const encoded = new URL(href, "https://agilitymanager.se").searchParams.get("bana")!;
  const snapshot = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  expect(snapshot).toMatchObject({ name: editedName, sport: hoopers.sport, classTemplate: hoopers.classTemplate });
  const numbered = hoopers.obstacles.filter((obstacle) => obstacle.number != null).reverse();
  expect(snapshot.obstacles.filter((obstacle: { number?: number }) => obstacle.number != null))
    .toMatchObject(numbered.map(({ type, x, y }, index) => ({ type, x, y, number: index + 1 })));
  await page.getByLabel("Passets namn", { exact: true }).fill("Omvänd bana");
  await page.getByLabel("Mål för passet", { exact: true }).fill("Följ linjen från andra hållet.");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Öppna " + editedName, exact: true }).click();
  await expectBoard(page, { ...hoopers, label: editedName });
  await expectOriginal(page);

  // Även den återöppnade träningslänken har ett eget utkast vid lagringsfel.
  const title = page.getByRole("textbox", { name: "Banans namn" });
  await title.fill("Från träningsloggen");
  await expect(page.getByText("Utkast sparat i fliken", { exact: true })).toBeAttached();
  await blockVisitStorage(page, "link");
  await title.fill("Ändrad efter passet");
  await planTraining(page);
  await expect(page.getByRole("alert")).toContainText("Webbläsarens lagring är full");
  await expectOriginal(page);
  await page.evaluate(() => window.dispatchEvent(new Event("test:restore-storage")));
  await page.getByRole("button", { name: "Försök spara igen" }).click();
  await expect(page.getByText("Utkast sparat i fliken", { exact: true })).toBeAttached();
  await page.reload();
  await expectBoard(page, { ...hoopers, label: "Ändrad efter passet" });
  await expectOriginal(page);
});

test("samma banlänk i två flikar har egna utkast och ärver aldrig profilbanans id", async ({ page, context }) => {
  const encoded = Buffer.from(JSON.stringify({ ...savedDraft, v: 2, name: "Länkad bana" })).toString("base64url");
  const link = "/banplanerare?bana=" + encoded;
  await page.goto("/banor");
  await page.evaluate(() => {
    localStorage.setItem("am-planner-shared-course", "originalets-id");
    localStorage.setItem("am-planner-profile", JSON.stringify({ id: "testprofil", name: "Test", token: "test-token" }));
  });
  const title = page.getByRole("textbox", { name: "Banans namn" });
  await page.goto(link);
  await expect(title).toHaveValue("Länkad bana");
  await expectOriginal(page);
  await title.fill("Första fliken");
  await expect(page.getByText("Utkast sparat i fliken", { exact: true })).toBeAttached();

  const other = await context.newPage();
  const otherTitle = other.getByRole("textbox", { name: "Banans namn" });
  await other.goto(link);
  await expect(otherTitle).toHaveValue("Länkad bana");
  await otherTitle.fill("Andra fliken");
  await other.reload();
  await expect(otherTitle).toHaveValue("Andra fliken");
  await page.reload();
  await expect(title).toHaveValue("Första fliken");
  await expectOriginal(page);

  const saves: unknown[] = [];
  await page.route("**/functions/v1/planner-social", async (route) => {
    saves.push(route.request().postDataJSON());
    await route.fulfill({ json: { course: { id: "nytt-id", is_public: false } } });
  });
  await page.getByRole("button", { name: "Spara på banprofilen" }).click();
  await page.getByRole("button", { name: "Spara bana", exact: true }).click();
  await expect(page.getByRole("button", { name: "Uppdatera bana" })).toBeVisible();
  expect(saves).toEqual([expect.objectContaining({ action: "save-course", courseId: null, isPublic: false })]);
  const metadata = await page.evaluate(() => JSON.stringify([history.state, Object.keys(sessionStorage)]));
  for (const value of [encoded, "Första fliken", "testprofil", "originalets-id", "nytt-id"]) {
    expect(metadata).not.toContain(value);
  }
  await expectOriginal(page);
  await page.goBack();
  await page.goForward();
  await expect(title).toHaveValue("Första fliken");
  await page.goto("/banor");
  await page.goto(link);
  await expect(title).toHaveValue("Länkad bana");
  await expectOriginal(page);
  await other.close();
});
