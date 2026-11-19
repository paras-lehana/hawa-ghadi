/**
 * Sample households: each of the four families plans end to end, and the plans differ.
 *
 * Responsibility: prove the product is not one answer in four costumes. Every sample must reach
 * the Air clock, name its own place and people, and show at least one outing card; across the four
 * the plan summaries must not all be the same. Boundary: structure and difference only; the
 * numbers are checked by the engine tests, behaviour by journey.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';

const PLAN_WAIT_MS = 30_000;
const SAMPLE_COUNT = 4;

const samples = (page: Page) =>
  page.getByRole('group', { name: /try a sample/i }).getByRole('button');

/** One line that characterises a plan: who and where, the headline index and each outing's verdict. */
async function summarise(page: Page): Promise<string> {
  const who =
    (await page
      .getByText(/^For .*: \d+ (person|people), \d+ outings?/)
      .first()
      .textContent()) ?? '';
  const index =
    (await page
      .getByText(/AQI estimate/)
      .first()
      .textContent()) ?? '';
  const cards = await page.getByRole('article').allTextContents();
  const verdicts = cards.map((card) => card.replace(/\s+/g, ' ').slice(0, 60)).join(' | ');
  return [who.trim(), index.trim().slice(0, 40), verdicts].join(' || ');
}

test('the four sample households each make a plan, and the plans differ', async ({ page }) => {
  await page.goto('/');
  await expect(samples(page)).toHaveCount(SAMPLE_COUNT);
  const summaries: string[] = [];
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    await page.goto('/');
    await samples(page).nth(index).click();
    await expect(page.getByText(/^Place:/)).toBeVisible();
    await page.getByRole('button', { name: /make our plan/i }).click();
    await expect(page.getByRole('tab', { name: /^air clock/i })).toBeVisible({
      timeout: PLAN_WAIT_MS,
    });
    await expect(page.getByRole('heading', { level: 1, name: /your air plan/i })).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
    summaries.push(await summarise(page));
  }
  expect(new Set(summaries).size).toBe(SAMPLE_COUNT);
});

test("a sample's plan survives a reload from its address", async ({ page }) => {
  await page.goto('/');
  await samples(page).first().click();
  await page.getByRole('button', { name: /make our plan/i }).click();
  await expect(page.getByRole('tab', { name: /^air clock/i })).toBeVisible({
    timeout: PLAN_WAIT_MS,
  });
  const before =
    (await page
      .getByText(/^For .*: \d+ (person|people)/)
      .first()
      .textContent()) ?? '';
  await page.reload();
  await expect(page.getByRole('tab', { name: /^air clock/i })).toBeVisible({
    timeout: PLAN_WAIT_MS,
  });
  await expect(page.getByText(/^For .*: \d+ (person|people)/).first()).toHaveText(before);
});
