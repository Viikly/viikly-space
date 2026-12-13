import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const THEMES = ['morning', 'clear', 'sunset'] as const;
// Fixed wall clock so the dual-clock capsule and any time-based copy never change between runs
const FROZEN_AT = new Date('2026-06-15T04:30:00Z');

async function openPortal(page: Page, theme: (typeof THEMES)[number], path = '/') {
  // Offline defaults only: never depend on the production API
  await page.route('**/api/**', (route) => route.abort());
  await page.addInitScript((t) => {
    try {
      window.sessionStorage.setItem('viikly_sky_theme', t);
    } catch {
      /* ignore */
    }
  }, theme);
  // Fake timers drive Date, performance.now and requestAnimationFrame, so the WebGL water and
  // framer-motion entrances land on the same frame every run.
  await page.clock.install({ time: FROZEN_AT });
  await page.goto(path);
  // Step a few real frames so effects mount, then jump the clock: CI runners render WebGL in
  // software, and ticking 4 s of frames one by one at 1280×800 blows the test timeout.
  await page.clock.runFor(500);
  await page.clock.fastForward(3_500);
  // CJK @font-face rules arrive as a separate stylesheet after first paint (#57)
  const cjk = page.locator('link[rel="stylesheet"][href*="fonts-cjk"]');
  await cjk.waitFor({ state: 'attached' });
  await cjk.evaluate(
    (link: HTMLLinkElement) =>
      new Promise<void>((resolve) => {
        if (link.sheet) resolve();
        else link.addEventListener('load', () => resolve(), { once: true });
      }),
  );
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(500);
}

test.describe('portal visual regression', () => {
  for (const theme of THEMES) {
    test(`home · ${theme}`, async ({ page }) => {
      await openPortal(page, theme);
      await expect(page).toHaveScreenshot(`home-${theme}.png`);
    });
  }

  test('home · reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPortal(page, 'clear');
    await expect(page).toHaveScreenshot('home-reduced-motion.png');
  });

  test('404 page', async ({ page }) => {
    await openPortal(page, 'clear', '/definitely-not-a-page');
    await expect(page).toHaveScreenshot('not-found.png');
  });
});

test.describe('portal accessibility quick check', () => {
  test('no serious or critical axe violations', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'one viewport is enough for axe');
    await openPortal(page, 'clear');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const summary = blocking.map((v) => `${v.impact}: ${v.id} (${v.nodes.length}) ${v.helpUrl}`).join('\n');
    expect(blocking, summary).toEqual([]);
  });
});
