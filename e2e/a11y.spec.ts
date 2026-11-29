/**
 * Automated accessibility scans (axe-core, WCAG 2.0/2.1/2.2 A and AA plus axe's best practices).
 *
 * Responsibility: every route and every plan tab, in both colour themes, at the desktop and the
 * 390 × 844 phone viewports (playwright.config.ts projects), with no moderate, serious or critical
 * violation. Boundary: scans settled pages only; behaviour is covered by journey.spec.ts.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const BLOCKING_IMPACTS = new Set(['moderate', 'serious', 'critical']);
const ROUTES = ['/', '/about', '/demo', '/demo-reel', '/no-such-page'] as const;
/** The plan page's five tabs. */
const PLAN_TABS = [/^air clock/i, /^indoor/i, /^swaps/i, /^community/i, /^ask/i] as const;
/** The plan is computed in the browser, but the forecast request may take a few seconds. */
const PLAN_TIMEOUT_MS = 30_000;

/**
 * Entrance animations fade content in; scan the settled page, not a half-transparent frame.
 * Only finite, clock-driven animations can finish, so looping ones (the haze) are ignored.
 */
async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.timeline === document.timeline &&
          animation.effect?.getComputedTiming().iterations !== Infinity,
      )
      .every((animation) => animation.playState === 'finished'),
  );
}

async function blockingViolations(page: Page): Promise<string[]> {
  await settle(page);
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations
    .filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ''))
    .map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length})`);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    for (const route of ROUTES) {
      test(`${route} has no serious accessibility violations`, async ({ page }) => {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await blockingViolations(page)).toEqual([]);
      });
    }

    test('the form with its errors showing has no serious violations', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: /make our plan/i }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      expect(await blockingViolations(page)).toEqual([]);
    });

    test('every plan tab has no serious accessibility violations', async ({ page }) => {
      await page.goto('/');
      await page
        .getByRole('group', { name: /try a sample/i })
        .getByRole('button')
        .first()
        .click();
      await page.getByRole('button', { name: /make our plan/i }).click();
      await expect(page.getByRole('tab', { name: PLAN_TABS[0] })).toBeVisible({
        timeout: PLAN_TIMEOUT_MS,
      });
      for (const name of PLAN_TABS) {
        await page.getByRole('tab', { name }).click();
        expect(await blockingViolations(page), `tab ${String(name)}`).toEqual([]);
      }
    });
  });
}
