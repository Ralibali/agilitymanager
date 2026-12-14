import { expect, test, type Page } from '@playwright/test';
import { makeDatabase, id } from '../scripts/fixtures/club-planning-db.mjs';

test.skip(!process.env.CLUB_PLANNING_E2E, 'Run with the dedicated default-on fixture configuration.');
async function fixture(page: Page, member = 1) {
  const database = await makeDatabase();
  await database.actor(member);
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
  await page.addInitScript(({ userId }) => {
    const user = { id: userId, aud: 'authenticated', role: 'authenticated', email: 'fixture@example.invalid', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
    const payload = btoa(JSON.stringify({ sub: userId, exp: 4102444800, role: 'authenticated' }));
    localStorage.setItem('sb-agilitymanager-e2e-auth-token', JSON.stringify({ access_token: `e30.${payload}.fixture`, refresh_token: 'fixture', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user }));
    localStorage.setItem('agilitymanager_ga4_consent_v2', JSON.stringify({ version: 2, analytics: false, updatedAt: new Date().toISOString() }));
  }, { userId: id(member) });
  await page.route('https://agilitymanager-e2e.invalid/**', async route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    const args = route.request().postDataJSON() ?? {};
    try {
      let result: unknown;
      if (name === 'club_planning_clubs') result = await database.value('select club_planning_clubs()');
      else if (name === 'club_planning_week') result = await database.value('select club_planning_week($1,$2)', [args.p_club, args.p_monday]);
      else if (name === 'club_planning_course') result = await database.value('select club_planning_course($1,$2)', [args.p_club, args.p_course]);
      else if (name === 'club_planning_command') result = await database.value('select club_planning_command($1,$2,$3,$4,$5)', [args.p_club, args.p_action, args.p_id, args.p_revision, args.p_data]);
      else { await route.fulfill({ json: [] }); return; }
      await route.fulfill({ json: result });
    } catch (error) {
      const e = error as { code?: string; message: string };
      await route.fulfill({ status: 400, json: { code: e.code ?? 'FAIL', message: e.message, details: null, hint: null } });
    }
  });
  return database;
}
const pass = { resource_id: id(51), day: '2026-12-15', start_min: 1080, end_min: 1140, area_mask: 1, title: 'Tisdagsgruppen tränar', note: '', group_id: id(21), saved_course_id: id(31) };

test('real database create, conflict, adjacent time, bankopia and resource editing', async ({ page }, testInfo) => {
  const db = await fixture(page);
  try {
    await page.goto('/klubbplanering');
    await expect(page.getByText('Klubben har inga ytor ännu.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Lägg till hall eller plan', exact: true }).click();
    await page.getByLabel('Namn', { exact: true }).fill('Träningshallen');
    await page.getByRole('combobox', { name: 'Indelning', exact: true }).selectOption('2');
    await page.getByRole('button', { name: 'Spara yta', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Nytt pass', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: /Lägg till pass tisdag/ }).click();
    await page.getByLabel('Rubrik', { exact: true }).fill('Tisdagsgruppen tränar');
    await page.getByLabel('Hela ytan', { exact: true }).uncheck();
    await page.getByLabel('Del 1', { exact: true }).check();
    await page.getByRole('combobox', { name: 'Klubbgrupp (valfritt)', exact: true }).selectOption(id(21));
    await page.getByRole('combobox', { name: 'Sparad klubbana (valfritt)', exact: true }).selectOption(id(31));
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tisdagsgruppen tränar', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Förbered en bankopia', exact: true }).click();
    const link = page.getByRole('link', { name: 'Öppna kopian i banplaneraren', exact: true });
    await expect(link).toHaveAttribute('href', /^\/banplanerare\?bana=/);
    const opened = page.waitForEvent('popup');
    await link.click();
    const planner = await opened;
    await expect(planner.getByRole('textbox', { name: 'Banans namn', exact: true })).toHaveValue('Delad testbana');
    await planner.close();
    await page.getByRole('button', { name: /Lägg till pass tisdag/ }).click();
    await page.getByLabel('Rubrik', { exact: true }).fill('Nästa grupp');
    await expect(page.getByText('Krock med sparade pass', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Det finns redan ett pass');
    expect((await db.week()).sessions).toHaveLength(1);
    await page.getByLabel('Start', { exact: true }).fill('19:00');
    await page.getByRole('combobox', { name: 'Slut', exact: true }).selectOption('1200');
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nästa grupp', exact: true })).toBeVisible();
    expect((await db.week()).sessions).toHaveLength(2);
    await page.getByText('Hallar och planer (1)', { exact: true }).click();
    await page.getByRole('button', { name: 'Ändra Träningshallen', exact: true }).click();
    await page.getByLabel('Namn', { exact: true }).fill('Hall A');
    await page.getByRole('button', { name: 'Spara yta', exact: true }).click();
    await expect(page.getByText('Hall A · Del 1', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await page.screenshot({ path: testInfo.outputPath('club-week.png'), fullPage: true });
  } finally { await db.db.close(); }
});

test('server conflict, stale revision, refresh and confirmed deletion', async ({ page }) => {
  const db = await fixture(page);
  try {
    await db.command('create_resource', 51, { name: 'Hall', kind: 'hall', zones: 2 });
    await page.goto('/klubbplanering');
    await page.getByRole('button', { name: /Lägg till pass tisdag/ }).click();
    await page.getByLabel('Rubrik', { exact: true }).fill('Min bokning');
    await db.command('create_session', 61, pass);
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Tiden blev upptagen');
    await page.getByRole('button', { name: 'Stäng formuläret och hämta veckan igen' }).click();
    await page.getByRole('button', { name: 'Ändra Tisdagsgruppen tränar', exact: true }).click();
    await db.command('update_session', 61, { ...pass, title: 'Ändrad i annan flik' }, 1);
    await page.getByLabel('Rubrik', { exact: true }).fill('Mitt gamla utkast');
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('ändrats av någon annan');
    expect((await db.week()).sessions[0].title).toBe('Ändrad i annan flik');
    await page.getByRole('button', { name: 'Stäng formuläret och hämta veckan igen' }).click();
    await page.getByRole('button', { name: 'Ändra Ändrad i annan flik', exact: true }).click();
    await page.getByLabel('Rubrik', { exact: true }).fill('Gemensamt uppdaterad');
    await page.getByRole('button', { name: 'Spara pass', exact: true }).click();
    await page.getByRole('button', { name: 'Ändra Gemensamt uppdaterad', exact: true }).click();
    await page.getByRole('button', { name: 'Ta bort pass', exact: true }).click();
    expect((await db.week()).sessions).toHaveLength(1);
    await page.getByRole('button', { name: 'Ja, ta bort passet', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Gemensamt uppdaterad', exact: true })).toHaveCount(0);
    expect((await db.week()).sessions).toHaveLength(0);
  } finally { await db.db.close(); }
});

test('switching clubs never shows the other clubs sessions and removed membership fails honestly', async ({ page }) => {
  const db = await fixture(page);
  try {
    await db.command('create_resource', 51, { name: 'Hall A', kind: 'hall', zones: 1 });
    await db.command('create_session', 61, pass);
    await db.db.exec('reset role');
    await db.db.query('insert into club_members values($1,$2,$3,$4,$5)', [id(105), id(12), id(1), 'accepted', 'member']);
    await db.actor(1);
    await page.goto('/klubbplanering');
    await expect(page.getByRole('heading', { name: pass.title })).toBeVisible();
    await page.getByRole('combobox', { name: 'Klubb', exact: true }).selectOption(id(12));
    await expect(page.getByText('Klubben har inga ytor ännu.', { exact: false })).toBeVisible();
    await expect(page.getByRole('heading', { name: pass.title })).toHaveCount(0);
    await db.db.exec('reset role');
    await db.db.query("update club_members set status='rejected' where user_id=$1 and club_id=$2", [id(1), id(11)]);
    await db.actor(1);
    await page.getByRole('combobox', { name: 'Klubb', exact: true }).selectOption(id(11));
    await expect(page.getByRole('alert')).toContainText('inte längre tillgång');
    await expect(page.getByRole('heading', { name: pass.title })).toHaveCount(0);
  } finally { await db.db.close(); }
});

test('no accepted membership and missing migration show real empty/unavailable states', async ({ page }) => {
  const db = await fixture(page, 4);
  try {
    await page.goto('/klubbplanering');
    await expect(page.getByRole('heading', { name: 'Inget godkänt klubbmedlemskap' })).toBeVisible();
    await page.route('**/rest/v1/rpc/club_planning_clubs', route => route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'not migrated' } }));
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('inte öppnad på servern ännu');
    await expect(page.getByRole('button', { name: 'Nytt pass', exact: true })).toHaveCount(0);
  } finally { await db.db.close(); }
});
