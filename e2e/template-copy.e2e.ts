import { expect, test } from "@playwright/test";

test("mallens ändrade hinder överlever omladdning utan att ersätta det egna utkastet", async ({ page }) => {
  const template = "/banplanerare?template=sv_hopp_1_flow_01";
  await page.goto("/banor");
  await page.getByRole("button", { name: "Endast nödvändiga", exact: true }).click();
  await page.evaluate(() => {
    localStorage.setItem("am-redesign-planner-v2", JSON.stringify({ name: "Egen bana", obstacles: [] }));
    localStorage.setItem("am-planner-shared-course", "annan-bana");
  });

  await page.locator(`a[href="${template}"]`).click();
  const obstacle = page.locator("[data-obstacle-id]").first();
  const name = page.getByRole("textbox", { name: "Banans namn" });
  await expect(obstacle).toBeVisible();
  const initial = await obstacle.getAttribute("transform");
  await name.fill("Min privata kopia");
  await obstacle.click();
  await page.keyboard.press("ArrowRight");
  await expect(obstacle).not.toHaveAttribute("transform", initial!);
  const moved = await obstacle.getAttribute("transform");
  await page.getByRole("button", { name: /^Bana-meny/ }).click();
  await page.getByRole("menuitem", { name: /^Spara bana/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("am_planner_local_courses") ?? "[]")[0]?.name))
    .toBe("Min privata kopia");

  await page.reload();
  await expect(name).toHaveValue("Min privata kopia");
  await expect(obstacle).toHaveAttribute("transform", moved!);
  expect(await page.evaluate(() => localStorage.getItem("am-planner-shared-course"))).toBe("annan-bana");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("am-redesign-planner-v2")!).name)).toBe("Egen bana");
  await page.goto("/banor");
  await page.locator(`a[href="${template}"]`).click();
  await expect(obstacle).toHaveAttribute("transform", initial!);
  await expect(name).not.toHaveValue("Min privata kopia");
});

test("Spara bana uppdaterar samma lokala mallkopia efter omladdning, Spara som skapar en ny", async ({ page }) => {
  const template = "/banplanerare?template=sv_hopp_1_flow_01";
  await page.goto(template);
  await page.getByRole("button", { name: "Endast nödvändiga", exact: true }).click();
  const name = page.getByRole("textbox", { name: "Banans namn" });
  const menu = page.getByRole("button", { name: /^Bana-meny/ });
  const save = async () => {
    await menu.click();
    await page.getByRole("menuitem", { name: /^Spara bana/ }).click();
  };
  const courses = () => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("am_planner_local_courses") ?? "[]");
    return saved.map(({ id, name }: { id: string; name: string }) => ({ id, name }));
  });

  await name.fill("Första banan");
  await save();
  const [first] = await courses();
  expect(first.name).toBe("Första banan");
  expect(await page.evaluate(() => JSON.stringify([location.href, history.state]))).not.toContain(first.id);
  await page.reload();
  await expect(name).toHaveValue(first.name);
  await expect(menu).toHaveAccessibleName(/^Bana-meny\. Sparad /);
  await name.fill("Ändrad bana");
  await save();
  const updated = { id: first.id, name: "Ändrad bana" };
  expect(await courses()).toEqual([updated]);

  await menu.click();
  await page.getByRole("menuitem", { name: /^Spara som/ }).click();
  await page.getByRole("textbox", { name: "Bananamn" }).fill("Andra banan");
  await page.getByRole("button", { name: "Spara kopia" }).click();
  const [copy] = await courses();
  expect(copy.id).not.toBe(first.id);
  await page.reload();
  await expect(name).toHaveValue("Andra banan");
  await name.fill("Ändrad kopia");
  await save();
  expect(await courses()).toEqual([{ id: copy.id, name: "Ändrad kopia" }, updated]);

  await page.goto("/banor");
  await page.locator(`a[href="${template}"]`).click();
  await expect(name).not.toHaveValue("Ändrad kopia");
  await save();
  expect(await courses()).toHaveLength(3);
});

test("snabba flyttar följer med genom historiken utan att följa med till nästa banprofil", async ({ page }) => {
  const template = "/banplanerare?template=sv_hopp_1_flow_01";
  await page.goto("/banor");
  await page.getByRole("button", { name: "Endast nödvändiga", exact: true }).click();
  const switchProfile = (id: string) => page.evaluate((id) => {
    localStorage.setItem("am-planner-profile", JSON.stringify({ id, name: id, token: "test-token" }));
    window.dispatchEvent(new Event("am-planner-profile-changed"));
  }, id);
  await switchProfile("Test A");
  await page.locator(`a[href="${template}"]`).click();
  const obstacle = page.locator("[data-obstacle-id]").first();
  await expect(obstacle).toBeVisible();
  const original = await obstacle.getAttribute("transform");
  await obstacle.click();
  await page.keyboard.press("ArrowRight");
  await expect(obstacle).not.toHaveAttribute("transform", original!);
  const first = await obstacle.getAttribute("transform");
  await page.keyboard.press("ArrowRight");
  await expect(obstacle).not.toHaveAttribute("transform", first!);
  const second = await obstacle.getAttribute("transform");
  await page.goBack();
  await expect(page.locator(`a[href="${template}"]`)).toBeVisible();
  await page.goForward();
  await expect(obstacle).toHaveAttribute("transform", second!);
  await page.getByRole("button", { name: "Spara på banprofilen" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await switchProfile("Test B");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(obstacle).toHaveAttribute("transform", original!);
  await page.reload();
  await expect(obstacle).toHaveAttribute("transform", original!);
  await switchProfile("Test A");
  await expect(obstacle).toHaveAttribute("transform", second!);
});
