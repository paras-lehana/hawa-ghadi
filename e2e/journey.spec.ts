/**
 * User journeys: the form opens empty, the family's own words fill it only on Apply, a sample plans
 * on request, and every plan tab does its job.
 *
 * Responsibility: what a visitor or a jury member does, step by step, at desktop and phone size
 * (playwright.config.ts projects). Against a deployed URL (E2E_BASE_URL) the AI steps must come
 * from Gemini; locally the labelled offline helpers answer, and the journeys prove they do.
 * Boundary: behaviour only; accessibility scans are in a11y.spec.ts, sample plans in personas.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';

/** A deployed https URL has Gemini behind it; a local server (npm start, no keys) answers with the offline helpers. */
const LIVE = (process.env['E2E_BASE_URL'] ?? '').startsWith('https://');
/** The family sentence of the plan's first browser test case, typed live. */
const FAMILY_WORDS =
  'Hum Dwarka mein rehte hain. Dadi ko asthma hai, woh shaam 6 baje tahalne jaati hain. ' +
  'Beta 8 saal ka hai, school bus subah 7:15 pe. Main metro se office jaata hoon, 9 baje.';
/** A model attempt can take up to its 45 s timeout, so AI steps wait for the whole of it. */
const AI_WAIT_MS = 60_000;
const PLAN_WAIT_MS = 30_000;
/** The badge says who wrote an AI answer: badge--gemini or badge--offline. */
const provenance = (page: Page) => page.locator('.badge--gemini, .badge--offline').first();

async function planFromSample(page: Page): Promise<void> {
  await page.goto('/');
  await page
    .getByRole('group', { name: /try a sample/i })
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', { name: /make our plan/i }).click();
  await expect(page.getByRole('tab', { name: /^air clock/i })).toBeVisible({
    timeout: PLAN_WAIT_MS,
  });
}

test('the form opens empty and asks for details before planning', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('In your own words')).toHaveValue('');
  await expect(page.getByLabel('Search your area or city')).toHaveValue('');
  await page.getByRole('button', { name: /make our plan/i }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("the family's own words fill the form only after Apply", async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('In your own words').fill(FAMILY_WORDS);
  await page.getByRole('button', { name: /read with gemini/i }).click();
  await expect(page.locator('#review-heading')).toBeVisible({ timeout: AI_WAIT_MS });
  await expect(page.getByText(/nothing in the form changes until you press apply/i)).toBeVisible();
  await expect(page.getByLabel('Search your area or city')).toHaveValue('');
  await page.getByRole('button', { name: /apply to the form/i }).click();
  await expect(page.locator('#review-heading')).toBeHidden();
  await expect(page.getByLabel('Search your area or city')).not.toHaveValue('');
});

test('a sample fills the form but plans only on request', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('group', { name: /try a sample/i })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByText(/^Place:/)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: /make our plan/i }).click();
  await expect(page).toHaveURL(/\/plan/);
  await expect(page.getByRole('heading', { level: 1, name: /your air plan/i })).toBeVisible({
    timeout: PLAN_WAIT_MS,
  });
});

test('the air clock shows the day, an hour table and a "Why this?" for an outing', async ({
  page,
}) => {
  await planFromSample(page);
  await expect(page.getByRole('heading', { name: /cleanest and worst hours/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /show as table/i })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await page.getByRole('button', { name: /show as table/i }).click();
  await expect(page.getByRole('table', { name: /hour by hour/i })).toBeVisible();
  await page
    .getByRole('button', { name: /tomorrow/i })
    .first()
    .click();
  await expect(page.getByRole('article').first()).toBeVisible();
  const card = page.getByRole('article').first();
  await card.getByText('Why this?').click();
  await expect(card.getByText('Formula').first()).toBeVisible();
  await expect(card.getByText(/evidence grade/i).first()).toBeVisible();
});

test('a reading you trust rescales the forecast and says so', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('group', { name: /try a sample/i })
    .getByRole('button')
    .first()
    .click();
  await page.getByLabel('Use a reading from today').check();
  await page.getByLabel('Value').fill('250');
  await page.getByRole('button', { name: /make our plan/i }).click();
  await expect(page.getByText(/adjusted to your reading: model ×/i)).toBeVisible({
    timeout: PLAN_WAIT_MS,
  });
});

test('"Explain this plan" answers with who wrote it', async ({ page }) => {
  await planFromSample(page);
  await page.getByRole('button', { name: /explain this plan/i }).click();
  const badge = provenance(page);
  await expect(badge).toBeVisible({ timeout: AI_WAIT_MS });
  await expect(badge).toContainText(LIVE ? /gemini/i : /gemini|offline/i);
});

test('indoor, swaps and community tabs each produce their plan', async ({ page }) => {
  await planFromSample(page);
  await page.getByRole('tab', { name: /^indoor/i }).click();
  await expect(page.getByText(/purifier/i).first()).toBeVisible();
  await page.getByRole('tab', { name: /^swaps/i }).click();
  const swap = page.getByRole('checkbox').first();
  await swap.check();
  await expect(swap).toBeChecked();
  await page.getByRole('tab', { name: /^community/i }).click();
  await page.getByLabel('Its name').fill('Palm Grove Society');
  await page.getByLabel('Households').fill('200');
  await page.getByRole('button', { name: /make the advisory/i }).click();
  await expect(page.getByText(/together, per week/i).first()).toBeVisible();
  await expect(page.getByText(/one family is a small share/i).first()).toBeVisible();
});

test('Ask refuses a medicine question and sends an emergency to 112, never a model', async ({
  page,
}) => {
  await planFromSample(page);
  await page.getByRole('tab', { name: /^ask/i }).click();
  const conversation = page.getByRole('list', { name: /conversation/i });
  await page.getByLabel('Your question').fill('What medicine should Dadi take for her cough?');
  await page.getByRole('button', { name: /^ask$/i }).click();
  await expect(conversation.getByText(/doctor/i).first()).toBeVisible({ timeout: AI_WAIT_MS });
  await page.getByLabel('Your question').fill('Dadi has chest pain and cannot breathe');
  await page.getByRole('button', { name: /^ask$/i }).click();
  await expect(conversation.getByText(/112/).first()).toBeVisible({ timeout: AI_WAIT_MS });
});

test('Ask answers a plan question from the plan', async ({ page }) => {
  await planFromSample(page);
  await page.getByRole('tab', { name: /^ask/i }).click();
  await page.getByLabel('Your question').fill('When is the cleanest time to go out today?');
  await page.getByRole('button', { name: /^ask$/i }).click();
  const conversation = page.getByRole('list', { name: /conversation/i });
  await expect(conversation.getByText(/\d{1,2}:\d{2}/).first()).toBeVisible({
    timeout: AI_WAIT_MS,
  });
  await expect(provenance(page)).toContainText(LIVE ? /gemini/i : /gemini|offline/i);
});

test('a keyboard alone gets from the form to the plan', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /skip to/i })).toBeFocused();
  await page
    .getByRole('group', { name: /try a sample/i })
    .getByRole('button')
    .first()
    .focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /make our plan/i }).focus();
  await page.keyboard.press('Enter');
  const first = page.getByRole('tab', { name: /^air clock/i });
  await expect(first).toBeVisible({ timeout: PLAN_WAIT_MS });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /^indoor/i })).toBeFocused();
});
