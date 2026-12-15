import { expect, test, type Page } from "@playwright/test";

const historyKey = "am_training_sessions_v1";
const draftModule = "/src/features/training/trainingDrafts.ts";
const authModule = "/src/integrations/supabase/client.ts";
const accountA = "00000000-0000-4000-8000-000000000001";
const accountB = "00000000-0000-4000-8000-000000000002";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("agilitymanager_ga4_consent_v2", JSON.stringify({
      version: 2, analytics: false, updatedAt: new Date().toISOString(),
    }));
  });
  await page.route("https://agilitymanager-e2e.invalid/**", async (route) => {
    if (route.request().url().includes("/auth/v1/user")) {
      const token = route.request().headers().authorization?.split(" ")[1] ?? "";
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
      await route.fulfill({ json: { id: payload.sub, aud: "authenticated", role: "authenticated", email: "fixture@example.invalid" } });
    } else if (route.request().url().includes("/auth/v1/logout")) {
      await route.fulfill({ status: 204 });
    } else await route.fulfill({ json: [] });
  });
});

async function switchAccount(page: Page, id: string | null) {
  await page.evaluate(async ({ path, id }) => {
    const { supabase } = await import(/* @vite-ignore */ path);
    if (!id) { await supabase.auth.signOut({ scope: "local" }); return; }
    const payload = btoa(JSON.stringify({ sub: id, exp: 4102444800, role: "authenticated" })).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const { error } = await supabase.auth.setSession({ access_token: `e30.${payload}.fixture`, refresh_token: "fixture" });
    if (error) throw error;
  }, { path: authModule, id });
}
async function drafts(page: Page, owner = "guest") {
  return page.evaluate(async ({ path, owner }) => {
    const { createDraftRepository } = await import(/* @vite-ignore */ path);
    return await createDraftRepository().list(owner) as Array<{
      sessionId: string; revision: number; content: null | { session: { title: string; goal: string; nextStep: string; videoUrl: string } };
    }>;
  }, { path: draftModule, owner });
}
async function newDraft(page: Page, title: string) {
  await page.getByRole("button", { name: "Nytt träningspass", exact: true }).click();
  await page.getByLabel("Passets namn", { exact: true }).fill(title);
}
async function preserved(page: Page) {
  await expect(page.getByText("Utkast bevarat i den här webbläsaren. Tryck Spara pass när du är klar.", { exact: true })).toBeVisible();
}

test("ofullständig text återställs efter omladdning; nya pass och banhandoff bevarar äldre utkast", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Mitt första utkast");
  await page.getByLabel("Datum", { exact: true }).fill("");
  await page.getByLabel("Länk till träningsfilm", { exact: true }).fill("https://");
  await page.getByRole("textbox", { name: "Vad fungerade? Vad behöver ändras?", exact: true }).fill(" Sista raden\n");
  await preserved(page);
  await page.reload();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Mitt första utkast");
  await expect(page.getByLabel("Datum", { exact: true })).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Mål för passet", exact: true })).toHaveValue("");
  await expect(page.getByLabel("Länk till träningsfilm", { exact: true })).toHaveValue("https://");
  await expect(page.getByRole("textbox", { name: "Vad fungerade? Vad behöver ändras?", exact: true })).toHaveValue(" Sista raden\n");
  await newDraft(page, "Nästa utkast");
  await preserved(page);
  await expect(page.getByRole("button", { name: "Fortsätt utkast: Mitt första utkast", exact: true })).toBeVisible();
  await page.goto("/traning?template=hoopers_1_basic");
  await expect(page.getByRole("link", { name: "Öppna banan", exact: true })).toHaveAttribute("href", "/banplanerare?template=hoopers_1_basic");
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("");
  await page.getByLabel("Passets namn", { exact: true }).fill("Banans utkast");
  await preserved(page);
  await page.reload();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Banans utkast");
  expect((await drafts(page)).filter((record) => record.content)).toHaveLength(3);
  await page.getByRole("button", { name: "Fortsätt utkast: Mitt första utkast", exact: true }).click();
  await expect(page.getByLabel("Länk till träningsfilm", { exact: true })).toHaveValue("https://");
  expect(await page.evaluate((key) => localStorage.getItem(key), historyKey)).toBeNull();
});

test("senaste ändringen följer med vid direkt Spara och inget utkast återuppstår", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Sparat pass");
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Hitta linjen");
  await page.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Sista ändringen före Spara");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
  await page.goto("/banor");
  await page.goto("/traning");
  await expect(page.getByRole("heading", { name: "Sparat pass", exact: true })).toBeVisible();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).sessions, historyKey);
  expect(saved).toHaveLength(1);
  expect(saved[0].nextStep).toBe("Sista ändringen före Spara");
  expect((await drafts(page)).every((record) => record.content === null)).toBe(true);
});

test("en direkt omladdning före autosparning tömmer skrivkön med senaste texten", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Omladdning");
  await preserved(page);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Sista texten precis före omladdning");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Nästa steg", exact: true })).toHaveValue("Sista texten precis före omladdning");
});

test("misslyckad explicit historiksparning behåller senaste utkastet efter omladdning", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Bevara vid lagringsfel");
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Målet");
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (item, value) {
      if (item === key) throw new DOMException("full", "QuotaExceededError");
      return original.call(this, item, value);
    };
  }, historyKey);
  await page.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Sista texten vid felet");
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Passet kunde inte sparas. Utkastet finns kvar." })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), historyKey)).toBeNull();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Nästa steg", exact: true })).toHaveValue("Sista texten vid felet");
  expect((await drafts(page)).filter((record) => record.content)).toHaveLength(1);
});

test("bakgrundsflush och kontobyte bevarar rätt persons text utan överföring till nästa konto", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Gästens pass");
  await preserved(page);
  await switchAccount(page, accountA);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await newDraft(page, "Kontots A pass");
  await page.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Sista raden i bakgrunden");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(async () => (await drafts(page, `account:${accountA}`))[0]?.content?.session.nextStep).toBe("Sista raden i bakgrunden");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Sista texten före kontobyte");
  await switchAccount(page, accountB);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await newDraft(page, "Kontots B pass");
  await preserved(page);
  await switchAccount(page, null);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Gästens pass");
  await switchAccount(page, accountA);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Kontots A pass");
  await expect(page.getByRole("textbox", { name: "Nästa steg", exact: true })).toHaveValue("Sista texten före kontobyte");
  expect((await drafts(page, `account:${accountB}`))[0]?.content?.session.title).toBe("Kontots B pass");
  await page.reload();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Kontots A pass");
});

test("väntande auth skapar inget gästutkast och banhandoff stannar hos första kontot", async ({ page }) => {
  const user = { id: accountA, aud: "authenticated", role: "authenticated", email: "fixture@example.invalid" };
  const token = (exp: number) => `e30.${Buffer.from(JSON.stringify({ sub: accountA, exp, role: "authenticated" })).toString("base64url")}.fixture`;
  await page.addInitScript(({ user, token }) => {
    if (localStorage.getItem("sb-agilitymanager-e2e-auth-token")) return;
    localStorage.setItem("sb-agilitymanager-e2e-auth-token", JSON.stringify({
      user, access_token: token, refresh_token: "fixture", expires_at: 1, expires_in: 1, token_type: "bearer",
    }));
  }, { user, token: token(1) });
  let release!: () => void;
  const waitForAuth = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/auth/v1/token*", async (route) => {
    await waitForAuth;
    await route.fulfill({ json: { user, access_token: token(4102444800), refresh_token: "fixture", expires_at: 4102444800, expires_in: 3600, token_type: "bearer" } });
  });
  await page.goto("/traning?template=hoopers_1_basic");
  await expect(page.getByText("Läser dina lokala utkast…", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await page.evaluate(async () => (await indexedDB.databases()).filter((db) => db.name === "agilitymanager-training-drafts"))).toEqual([]);
  release();
  await expect(page.getByRole("link", { name: "Öppna banan", exact: true })).toHaveAttribute("href", "/banplanerare?template=hoopers_1_basic");
  await page.getByLabel("Passets namn", { exact: true }).fill("A:s bana");
  await switchAccount(page, accountB);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Öppna banan", exact: true })).toHaveCount(0);
  expect(await drafts(page, "guest")).toEqual([]);
  expect(await drafts(page, `account:${accountB}`)).toEqual([]);
  await page.reload();
  await expect(page.getByRole("button", { name: "Nytt träningspass", exact: true })).toBeEnabled();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Öppna banan", exact: true })).toHaveCount(0);
  expect(await drafts(page, `account:${accountB}`)).toEqual([]);
  await switchAccount(page, accountA);
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("A:s bana");
});

test("skrivfel för utkast visas utan falsk sparstatus och senaste texten kan exporteras", async ({ page }) => {
  await page.goto("/traning");
  await newDraft(page, "Skydda den här texten");
  await preserved(page);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "drafts") throw new DOMException("full", "QuotaExceededError");
      return original.apply(this, args);
    };
    window.addEventListener("test:restore-draft-storage", () => { IDBObjectStore.prototype.put = original; }, { once: true });
  });
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Text skriven under lagringsfel");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await expect(page.getByRole("status").filter({ hasText: "Utkastet kunde inte bevaras." })).toBeVisible();
  await expect(page.getByText("Sparar utkast i den här webbläsaren…", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Mål för passet", exact: true })).toHaveValue("Text skriven under lagringsfel");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportera utkastets text", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("agility-traningsutkast.json");
  expect((await drafts(page))[0]?.content?.session.goal).toBe("");
  await page.evaluate(() => window.dispatchEvent(new Event("test:restore-draft-storage")));
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
});

test("en gammal flik kan varken ersätta ett nyare utkast eller återuppliva ett kasserat pass", async ({ page, context }) => {
  await page.goto("/traning");
  await newDraft(page, "Delat utkast");
  await preserved(page);
  const other = await context.newPage();
  await other.goto("/traning");
  await expect(other.getByLabel("Passets namn", { exact: true })).toHaveValue("Delat utkast");
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Nyare ändring från första fliken");
  await preserved(page);
  await other.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Gammal flik försöker skriva");
  await expect(other.getByRole("alert").filter({ hasText: "Utkastet har ändrats eller avslutats i en annan flik." })).toBeVisible();
  expect((await drafts(page))[0]?.content?.session.goal).toBe("Nyare ändring från första fliken");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Kassera utkast", exact: true }).click();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveCount(0);
  await other.getByRole("textbox", { name: "Nästa steg", exact: true }).fill("Får inte återuppstå");
  await other.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await expect.poll(async () => (await drafts(page))[0]?.content).toBeNull();
  await expect(other.getByRole("button", { name: "Exportera utkastets text", exact: true })).toBeVisible();
  await other.close({ runBeforeUnload: false });
});

test("blockerad utkastlagring visas och befintlig explicit sparning kan användas utan att radera gamla utkast", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => { throw new DOMException("blocked", "SecurityError"); };
  });
  await page.goto("/traning");
  await expect(page.getByRole("button", { name: "Fortsätt utan utkastskydd", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fortsätt utan utkastskydd", exact: true }).click();
  await newDraft(page, "Manuellt sparat pass");
  await expect(page.getByRole("button", { name: "Exportera utkastets text", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Mål för passet", exact: true }).fill("Mitt mål");
  await page.getByRole("button", { name: "Nytt träningspass", exact: true }).click();
  await expect(page.getByLabel("Passets namn", { exact: true })).toHaveValue("Manuellt sparat pass");
  await expect(page.getByRole("button", { name: "Exportera utkastets text", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Spara pass", exact: true }).click();
  await expect(page.getByText("Sparat i den här webbläsaren", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).sessions[0].title, historyKey)).toBe("Manuellt sparat pass");
});

test("riktig IndexedDB serialiserar samtidiga revisioner och behåller tombstones", async ({ page }) => {
  await page.goto("/traning");
  const result = await page.evaluate(async (path) => {
    const { createDraftRepository } = await import(/* @vite-ignore */ path);
    const first = createDraftRepository(), second = createDraftRepository();
    const content = { session: { id: "concurrent", title: "", dog: "", date: "", goal: "", course: null, completed: false, reflection: "", nextStep: "", videoUrl: "https://" }, base: null, source: null };
    const writes = await Promise.allSettled([
      first.write("guest", "concurrent", 0, content),
      second.write("guest", "concurrent", 0, { ...content, session: { ...content.session, title: "Other" } }),
    ]);
    await first.write("guest", "concurrent", 1, null);
    const stale = await Promise.allSettled([second.write("guest", "concurrent", 0, content), second.write("guest", "concurrent", 1, content)]);
    return { writes: writes.map((item) => item.status), stale: stale.map((item) => item.status), record: await first.read("guest", "concurrent") };
  }, draftModule);
  expect(result.writes.sort()).toEqual(["fulfilled", "rejected"]);
  expect(result.stale).toEqual(["rejected", "rejected"]);
  expect(result.record).toMatchObject({ revision: 2, content: null });
});
