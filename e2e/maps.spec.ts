/**
 * The maps in a real browser: a place is found, chosen and confirmed on a map, and the air clock
 * shows the air around home with a key in words and every square readable as text.
 *
 * Responsibility: the 0.4 browser test cases for the place search and "Air around you now", at
 * desktop and phone size, with no map image blocked by the CSP. Against a deployed URL the server
 * has a Google key, so suggestions appear as you type; locally it has none and the basic search
 * answers on Enter, and the spec takes whichever path the server reports in /api/health.
 * Boundary: behaviour only; accessibility scans are in a11y.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';

const PLAN_WAIT_MS = 30_000;
/** The air grid is one forecast call for 49 points; the first answer can take a few seconds. */
const MAP_WAIT_MS = 30_000;
const GRID_CELLS = 49;
/** Place names can carry their diacritics: the basic search answers "Dwārka". */
const DWARKA = /Dw[aā]rka/;

/** Collects console messages about blocked content, so a tile the CSP refuses fails the test. */
function cspErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /content security policy/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  return errors;
}

test('a place is found, chosen and confirmed on a map', async ({ page }) => {
  const blocked = cspErrors(page);
  const health = await (await page.request.get('/api/health')).text();
  await page.goto('/');
  const box = page.getByRole('combobox', { name: /search your area or city/i });
  if (health.includes('"places":"google"')) {
    await box.pressSequentially('Dwar', { delay: 80 });
    const suggestions = page.getByRole('listbox', { name: 'Suggested places' });
    await suggestions.getByRole('option', { name: DWARKA }).first().click();
  } else {
    await box.fill('Dwarka');
    await box.press('Enter');
    await page.getByRole('list', { name: 'Places found' }).getByRole('button').first().click();
  }
  await expect(page.getByText(new RegExp(`^Place: .*${DWARKA.source}`))).toBeVisible();
  await expect(
    page.getByRole('img', { name: new RegExp(`^Map around .*${DWARKA.source}`) }),
  ).toBeVisible();
  expect(blocked).toEqual([]);
});

test('the air clock maps the air around home, with a key and every square in words', async ({
  page,
}) => {
  const blocked = cspErrors(page);
  await page.goto('/');
  await page
    .getByRole('group', { name: /try a sample/i })
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', { name: /make our plan/i }).click();
  const around = page.getByRole('region', { name: 'Air around you now' });
  await expect(around.getByRole('group', { name: /^Air map around / })).toBeVisible({
    timeout: PLAN_WAIT_MS + MAP_WAIT_MS,
  });
  await expect(around.getByRole('list', { name: 'Key: AQI estimate, CPCB scale' })).toBeVisible();
  await around.getByText(`Every square in words (${GRID_CELLS})`).click();
  await expect(around.locator('details li')).toHaveCount(GRID_CELLS);
  expect(blocked).toEqual([]);
});
