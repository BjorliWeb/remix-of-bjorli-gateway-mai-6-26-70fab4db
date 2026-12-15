/**
 * Browser test of the food editor against the local bridge (local_rest_bridge.py)
 * and a Vite dev server started with ONLY local test values (see README in
 * docs/matredaktor/rapport-feilretting-claude.md).
 *
 * Run: node scripts/matredaktor/browser_food_editor.cjs http://127.0.0.1:8090 http://127.0.0.1:54399 <screenshot-dir>
 *
 * Every request to a host other than 127.0.0.1/localhost is aborted and
 * reported; the run fails if the app tried to reach anything else than the
 * dev server and the bridge on loopback.
 */
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');

const [APP, BRIDGE, SHOTS] = process.argv.slice(2);
const results = [];
const external = new Set();
// The site's global Ahrefs tag (index.html) is analytics, not a backend. It is blocked here too and reported separately.
const KNOWN_ANALYTICS = new Set(['analytics.ahrefs.com']);
let saveCalls = 0;

const sql = async (query) => (await (await fetch(`${BRIDGE}/_test/sql`, { method: 'POST', body: JSON.stringify({ query }) })).json()).value;
const fingerprint = () => sql("SELECT json_build_object('state', (SELECT row_to_json(s) FROM public.food_publish_state s), 'revisions', (SELECT count(*) FROM public.food_revisions), 'rebuild', (SELECT row_to_json(x) FROM public.site_rebuild_state x))::text");

async function step(name, fn) {
  try { await fn(); results.push([name, 'BESTÅTT']); console.log(`BESTÅTT  ${name}`); }
  catch (error) { results.push([name, 'FEILET', String(error && error.message || error).split('\n')[0]]); console.log(`FEILET   ${name}\n         ${error && error.stack || error}`); }
}

async function newContext(browser, options = {}) {
  const context = await browser.newContext({ locale: 'nb-NO', timezoneId: 'Europe/Oslo', ...options });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === 'data:' || url.protocol === 'blob:' || ['127.0.0.1', 'localhost'].includes(url.hostname)) return route.continue();
    external.add(url.hostname);
    return route.abort();
  });
  context.on('request', (request) => { if (request.url().includes('/rpc/save_food_draft')) saveCalls += 1; });
  return context;
}

async function login(page, who, query = '') {
  const session = await (await fetch(`${BRIDGE}/_test/session/${who}${query}`)).json();
  await page.goto(`${APP}/admin/login/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((value) => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('sb-')) localStorage.removeItem(key);
    localStorage.setItem('sb-127-auth-token', JSON.stringify(value));
    localStorage.setItem('bjorli_consent_v1', 'declined'); // cookie banner would cover the editor
  }, session);
}

async function openEditor(page) {
  await page.goto(`${APP}/admin/mat-og-drikke/`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-venue-card]').first().waitFor({ timeout: 30000 });
}

const card = (page, slug) => page.locator(`[data-venue-card="${slug}"]`);

/** The focused element sits in the right section, below the fixed nav and above the sticky bar. */
async function assertQuickTarget(page, target) {
  await page.waitForFunction((t) => document.activeElement?.closest(`[data-quick-section="${t}"]`) !== null, target, { timeout: 5000 });
  // Smooth scrolling over a long page takes up to ~1 s: wait until it has settled.
  let last = -1;
  for (let i = 0; i < 30; i += 1) {
    await page.waitForTimeout(150);
    const y = await page.evaluate(() => window.scrollY);
    if (y === last) break;
    last = y;
  }
  const box = await page.evaluate(() => {
    const el = document.activeElement; const r = el.getBoundingClientRect();
    const nav = document.querySelector('nav, header'); const navBottom = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
    const bar = document.querySelector('[data-sticky-actions]'); const barTop = bar ? bar.getBoundingClientRect().top : innerHeight;
    return { top: r.top, bottom: r.bottom, navBottom, barTop: Math.min(barTop, innerHeight) };
  });
  assert.ok(box.top >= box.navBottom - 1, `${target}: under nav (top ${box.top} < nav ${box.navBottom})`);
  assert.ok(box.bottom <= box.barTop + 1, `${target}: hidden behind action bar (bottom ${box.bottom} > bar ${box.barTop})`);
}

async function quick(page, slug, label, target) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await card(page, slug).getByRole('button', { name: label }).click();
  await assertQuickTarget(page, target);
}

async function setWednesday(page, open, close) {
  const hours = page.locator('[data-quick-section="hours"]');
  const add = hours.getByRole('button', { name: 'Legg inn faste åpningstider' });
  if (await add.count()) await add.click();
  const wed = page.locator('fieldset[data-weekday="3"]');
  await wed.getByRole('radio', { name: 'Åpen' }).check();
  await wed.getByLabel('Åpner').first().fill(open);
  await wed.getByLabel('Stenger').first().fill(close);
}

async function wednesdayShown(page) {
  const wed = page.locator('fieldset[data-weekday="3"]');
  if (!(await wed.count())) return null;
  if (!(await wed.getByRole('radio', { name: 'Åpen' }).isChecked())) return 'not-open';
  return `${await wed.getByLabel('Åpner').first().inputValue()}-${await wed.getByLabel('Stenger').first().inputValue()}`;
}

async function saveDraft(page) {
  await page.locator('[data-sticky-actions]').getByRole('button', { name: 'Lagre kladd' }).click();
}

const nextWeekday = (weekday) => { // 1 = Monday … 7 = Sunday, Oslo calendar date
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Oslo' }));
  d.setDate(d.getDate() + 1);
  while (((d.getDay() + 6) % 7) + 1 !== weekday) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

(async () => {
  const browser = await chromium.launch();
  const before = await fingerprint();

  // ---------------- Administrator, desktop ----------------
  const adminCtx = await newContext(browser, { viewport: { width: 1366, height: 900 } });
  const admin = await adminCtx.newPage();
  await login(admin, 'admin');

  await step('Admin: redigeringsflaten åpner med alle fire serveringssteder', async () => {
    await openEditor(admin);
    for (const slug of ['fjellkafe', 'loftet', 'heiskroa', 'fjellbua']) assert.equal(await card(admin, slug).count(), 1, slug);
  });

  await step('Testmiljø er tydelig merket, villedende testtekster er borte', async () => {
    assert.equal(await admin.locator('[data-test-environment]').count(), 1);
    const text = await admin.locator('main, body').first().innerText();
    for (const bad of ['isolert forhåndsvisning', 'Simulert invitasjon', 'Registrer simulert', 'Publisert i forhåndsvisningen', 'isolerte byggejobben']) assert.ok(!text.includes(bad), bad);
  });

  await step('Hurtigknapper flytter rulling og fokus (også når samme sted/fane er valgt) – desktop', async () => {
    await quick(admin, 'fjellkafe', 'Rediger åpningstider', 'hours');
    await quick(admin, 'fjellkafe', 'Rediger åpningstider', 'hours'); // same venue + tab again
    await quick(admin, 'fjellkafe', 'Rediger meny', 'menu');
    await quick(admin, 'fjellkafe', 'Rediger meny', 'menu');
    await quick(admin, 'fjellkafe', 'Oppdater meny-PDF', 'pdf');
    await quick(admin, 'fjellkafe', 'Forhåndsvis', 'preview');
    await quick(admin, 'loftet', 'Rediger åpningstider', 'hours');
    await quick(admin, 'fjellkafe', 'Rediger åpningstider', 'hours');
    await admin.screenshot({ path: `${SHOTS}/desktop-hurtigknapp-apningstider.png` });
  });

  await step('«Test åpningstidene dine»: Åpent / Stengt / Mangler – uten å lagre', async () => {
    await setWednesday(admin, '10:00', '17:00');
    const box = admin.locator('[data-opening-check]');
    await admin.getByLabel('Dato', { exact: true }).fill(nextWeekday(3));
    await admin.getByLabel('Klokkeslett (norsk tid)').fill('12:00');
    await box.getByText('Åpent', { exact: false }).first().waitFor({ timeout: 3000 });
    await admin.getByLabel('Klokkeslett (norsk tid)').fill('18:00');
    await box.getByText('Stengt', { exact: false }).first().waitFor({ timeout: 3000 });
    await admin.getByLabel('Dato', { exact: true }).fill(nextWeekday(4));
    await box.getByText('Åpningstider mangler', { exact: false }).first().waitFor({ timeout: 3000 });
    assert.ok(!(await box.innerText()).includes('Stengt'), 'missing hours shown as closed');
    assert.equal(saveCalls, 0, 'the check saved something');
    assert.equal(await sql('SELECT count(*) FROM public.food_drafts'), '0');
  });

  await step('Admin: lagrer onsdag 10.00–17.00 for Fjellkafeen; publisert versjon og byggekø uendret', async () => {
    await saveDraft(admin);
    await admin.getByText('Kladd versjon 1').waitFor({ timeout: 10000 });
    const row = JSON.parse(await sql("SELECT json_build_object('v', d.version, 'w', d.content->'opening'->'weekly') FROM public.food_drafts d JOIN public.food_venues v ON v.id = d.venue_id WHERE v.slug = 'fjellkafe'"));
    assert.equal(row.v, 1);
    assert.deepEqual(row.w.find((d) => d.weekday === 3).intervals.map((i) => [i.open, i.close]), [['10:00', '17:00']]);
    assert.equal(await fingerprint(), before);
  });

  await step('Admin: logg ut, logg inn på nytt, åpne kladden igjen → onsdag 10.00–17.00', async () => {
    await admin.getByRole('button', { name: /Logg ut/ }).first().click();
    await admin.waitForURL(/\/admin\/login/);
    await login(admin, 'admin');
    await openEditor(admin);
    await quick(admin, 'fjellkafe', 'Rediger åpningstider', 'hours');
    assert.equal(await wednesdayShown(admin), '10:00-17:00');
  });

  await step('Fjerning av en lagret åpningstid krever bekreftelse og lagrer ingenting ved avbryt', async () => {
    await admin.locator('fieldset[data-weekday="3"]').getByRole('radio', { name: 'Ikke registrert' }).check();
    const calls = saveCalls;
    await saveDraft(admin);
    const dialog = admin.getByRole('alertdialog');
    await dialog.getByText(/onsdag \(10\.00–17\.00\) fjernes/).waitFor({ timeout: 3000 });
    await dialog.getByRole('button', { name: 'Gå tilbake og endre' }).click();
    assert.equal(saveCalls, calls);
    await admin.locator('fieldset[data-weekday="3"]').getByRole('radio', { name: 'Åpen' }).check();
    await admin.locator('fieldset[data-weekday="3"]').getByLabel('Åpner').first().fill('10:00');
    await admin.locator('fieldset[data-weekday="3"]').getByLabel('Stenger').first().fill('17:00');
  });

  await step('Konkret feilmelding ved nettverksfeil; endringene står i skjemaet og kan hentes tilbake', async () => {
    await admin.locator('fieldset[data-weekday="3"]').getByLabel('Stenger').first().fill('16:00');
    await admin.route('**/rest/v1/rpc/save_food_draft', (route) => route.abort('failed'));
    await saveDraft(admin);
    await admin.locator('[data-food-error="network"]').waitFor({ timeout: 5000 });
    assert.equal(await wednesdayShown(admin), '10:00-16:00');
    await admin.unroute('**/rest/v1/rpc/save_food_draft');
    await admin.reload({ waitUntil: 'domcontentloaded' });
    await admin.locator('[data-venue-card]').first().waitFor();
    await admin.locator('[data-unsaved-backup]').getByRole('button', { name: 'Hent tilbake endringene' }).click();
    await quick(admin, 'fjellkafe', 'Rediger åpningstider', 'hours');
    assert.equal(await wednesdayShown(admin), '10:00-16:00');
  });

  await step('Utløpt innlogging gir egen melding med lenke til ny innlogging', async () => {
    await admin.route('**/rest/v1/rpc/save_food_draft', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST301', message: 'JWT expired' }) }));
    await saveDraft(admin);
    const alert = admin.locator('[data-food-error="session"]');
    await alert.waitFor({ timeout: 5000 });
    await alert.getByRole('link', { name: /Logg inn på nytt/ }).waitFor();
    await admin.unroute('**/rest/v1/rpc/save_food_draft');
  });

  await step('Samtidige kladder: den som lagrer sist får konfliktmelding, ingenting overskrives', async () => {
    const otherCtx = await newContext(browser, { viewport: { width: 1366, height: 900 } });
    const other = await otherCtx.newPage();
    await login(other, 'mat2');
    await openEditor(other);
    await quick(other, 'fjellkafe', 'Rediger åpningstider', 'hours');
    // Admin saves 10–16 first (version 1 → 2); mat2 still holds version 1.
    await saveDraft(admin);
    await admin.getByText('Kladd versjon 2').waitFor({ timeout: 10000 });
    await other.locator('fieldset[data-weekday="3"]').getByLabel('Stenger').first().fill('15:00');
    await saveDraft(other);
    await other.locator('[data-food-error="conflict"]').waitFor({ timeout: 5000 });
    assert.equal(await wednesdayShown(other), '10:00-15:00');
    const close = await sql("SELECT d.content->'opening'->'weekly' FROM public.food_drafts d JOIN public.food_venues v ON v.id = d.venue_id WHERE v.slug = 'fjellkafe'");
    assert.ok(close.includes('16:00') && !close.includes('15:00'));
    await otherCtx.close();
  });

  await step('Forhåndsvisning på alle seks språk (desktop)', async () => {
    await quick(admin, 'fjellkafe', 'Forhåndsvis', 'preview');
    const group = admin.getByRole('group', { name: 'Velg språk for forhåndsvisning' });
    const buttons = group.getByRole('button');
    assert.equal(await buttons.count(), 6);
    for (let i = 0; i < 6; i += 1) {
      await buttons.nth(i).click();
      await admin.waitForTimeout(300);
      assert.equal(await buttons.nth(i).getAttribute('aria-pressed'), 'true');
      const html = await admin.locator('[data-preview-device]').innerText();
      assert.ok(html.length > 200, `preview ${i} empty`);
    }
    await admin.screenshot({ path: `${SHOTS}/desktop-forhandsvisning.png`, fullPage: false });
  });

  await step('Admin: forkast kladden (rydder før matredaktøren)', async () => {
    await admin.locator('[data-sticky-actions]').getByRole('button', { name: /Forkast/ }).click();
    const confirm = admin.getByRole('alertdialog');
    if (await confirm.count()) await confirm.getByRole('button', { name: /Forkast/ }).last().click();
    await admin.waitForFunction(async () => true);
    for (let i = 0; i < 20 && (await sql('SELECT count(*) FROM public.food_drafts')) !== '0'; i += 1) await admin.waitForTimeout(250);
    assert.equal(await sql('SELECT count(*) FROM public.food_drafts'), '0');
  });

  await step('Invitasjon (simulert levering): send, dobbel invitasjon, send på nytt, fjern tilgang', async () => {
    const section = admin.locator('section[aria-labelledby="food-access-heading"]');
    await section.locator('[data-invite-simulated]').waitFor({ timeout: 5000 });
    await section.getByLabel('Personlig e-postadresse').fill('ny.redaktor@example.test');
    await section.getByRole('button', { name: 'Send invitasjon' }).click();
    await admin.getByText(/ingen e-post er sendt|ingen e-post sendes/i).first().waitFor({ timeout: 5000 });
    const row = section.locator('li', { hasText: 'ny.redaktor@example.test' });
    await row.locator('[data-editor-status="invited"], :scope[data-editor-status="invited"]').or(row).first().waitFor();
    assert.equal(await row.getAttribute('data-editor-status'), 'invited');
    await section.getByLabel('Personlig e-postadresse').fill('ny.redaktor@example.test');
    await section.getByRole('button', { name: 'Send invitasjon' }).click();
    await admin.getByText(/allerede invitert/i).first().waitFor({ timeout: 5000 });
    await row.getByRole('button', { name: 'Send ny invitasjon' }).click();
    await admin.getByText(/ny invitasjon/i).first().waitFor({ timeout: 5000 });
    await row.getByRole('button', { name: 'Fjern matredaktørtilgang' }).click();
    await admin.getByRole('alertdialog').getByRole('button', { name: 'Fjern tilgangen' }).click();
    await section.locator('li', { hasText: 'ny.redaktor@example.test' }).waitFor({ state: 'detached', timeout: 5000 });
    assert.equal(await sql("SELECT count(*) FROM auth.users WHERE email = 'ny.redaktor@example.test'"), '1');
  });
  await adminCtx.close();

  // ---------------- Food editor, desktop ----------------
  const foodCtx = await newContext(browser, { viewport: { width: 1366, height: 900 } });
  const food = await foodCtx.newPage();
  await login(food, 'mat');
  await step('Matredaktør: ser ikke tilgangsstyring', async () => {
    await openEditor(food);
    assert.equal(await food.locator('#food-access-heading').count(), 0);
  });
  await step('Matredaktør: lagrer onsdag 10.00–17.00, logger ut/inn og åpner kladden igjen', async () => {
    await quick(food, 'fjellkafe', 'Rediger åpningstider', 'hours');
    await setWednesday(food, '10:00', '17:00');
    await saveDraft(food);
    await food.getByText('Kladd versjon 1').waitFor({ timeout: 10000 });
    assert.equal(await fingerprint(), before);
    await food.getByRole('button', { name: /Logg ut/ }).first().click();
    await food.waitForURL(/\/admin\/login/);
    await login(food, 'mat');
    await openEditor(food);
    await quick(food, 'fjellkafe', 'Rediger åpningstider', 'hours');
    assert.equal(await wednesdayShown(food), '10:00-17:00');
    assert.equal(await fingerprint(), before);
  });
  await step('Matredaktør: ingen tilgang til arrangementsredigering', async () => {
    await food.goto(`${APP}/admin/innsendinger/`, { waitUntil: 'domcontentloaded' });
    await food.waitForTimeout(2500);
    assert.ok(!(await food.locator('body').innerText()).includes('SYNTEST arrangement'));
  });
  await foodCtx.close();

  // ---------------- Mobile ----------------
  const mobileCtx = await newContext(browser, { ...devices['iPhone 13'] });
  const mobile = await mobileCtx.newPage();
  await login(mobile, 'mat');
  await step('Mobil: hurtigknapper gir synlig felt med fokus over handlingslinjen', async () => {
    await openEditor(mobile);
    await quick(mobile, 'loftet', 'Rediger åpningstider', 'hours');
    await mobile.screenshot({ path: `${SHOTS}/mobil-hurtigknapp-apningstider.png` });
    await quick(mobile, 'loftet', 'Rediger åpningstider', 'hours');
    await quick(mobile, 'loftet', 'Rediger meny', 'menu');
    await quick(mobile, 'loftet', 'Oppdater meny-PDF', 'pdf');
    await quick(mobile, 'loftet', 'Forhåndsvis', 'preview');
    await mobile.screenshot({ path: `${SHOTS}/mobil-forhandsvisning.png` });
  });
  await step('Mobil: alle fire serveringssteder kan lagres', async () => {
    for (const slug of ['loftet', 'heiskroa', 'fjellbua']) {
      await quick(mobile, slug, 'Rediger åpningstider', 'hours');
      await setWednesday(mobile, '11:00', '15:00');
      await saveDraft(mobile);
      await mobile.getByText('Kladd versjon 1').waitFor({ timeout: 10000 });
    }
    assert.equal(await sql('SELECT count(*) FROM public.food_drafts'), '4');
    assert.equal(await fingerprint(), before);
  });
  await mobileCtx.close();

  // ---------------- Access control in the browser ----------------
  const otherCtx = await newContext(browser);
  const page = await otherCtx.newPage();
  await step('Uinnlogget: sendes til /admin/login/', async () => {
    await page.goto(`${APP}/admin/mat-og-drikke/`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/admin\/login/, { timeout: 10000 });
  });
  await step('Arrangementsredaktør: får «Ingen tilgang» i matredaktøren', async () => {
    await login(page, 'arrangement');
    await page.goto(`${APP}/admin/mat-og-drikke/`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Ingen tilgang' }).waitFor({ timeout: 10000 });
  });
  await step('Arrangementsredaktøren virker som før (ser innsendt arrangement)', async () => {
    await page.goto(`${APP}/admin/innsendinger/`, { waitUntil: 'domcontentloaded' });
    await page.getByText('SYNTEST arrangement').first().waitFor({ timeout: 10000 });
  });
  await step('Tofaktor eldre enn 30 dager: sendes til /admin/mfa', async () => {
    await login(page, 'mat', '?mfa_age=' + 31 * 24 * 3600);
    await page.goto(`${APP}/admin/mat-og-drikke/`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/admin\/mfa/, { timeout: 10000 });
  });
  await otherCtx.close();

  await step('Ingen backend-forespørsler til andre verter enn 127.0.0.1/localhost', async () => {
    const unexpected = [...external].filter((host) => !KNOWN_ANALYTICS.has(host));
    assert.deepEqual(unexpected, [], `blocked external hosts: ${unexpected.join(', ')}`);
  });

  await browser.close();
  console.log('\nRESULTAT');
  for (const r of results) console.log(r.join(' | '));
  console.log(`Blokkerte eksterne verter: ${[...external].join(', ') || 'ingen'}`);
  process.exit(results.some((r) => r[1] === 'FEILET') ? 1 : 0);
})();
