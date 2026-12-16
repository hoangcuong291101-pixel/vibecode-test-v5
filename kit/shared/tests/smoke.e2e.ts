import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './fixtures/auth';
import { loadSmokeRoutes } from './fixtures/routes';

const routes = loadSmokeRoutes();
const screenshotDir = join(process.cwd(), 'test-results', 'smoke');

test.describe('Smoke check all routes', () => {
  for (const route of routes) {
    test(`route ${route.resolvedPath}`, async ({ page, signInDemo, signOutDemo }, testInfo) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];

      page.on('pageerror', (err) => {
        pageErrors.push(err.message || String(err));
      });
      page.on('console', (msg) => {
        // Seeded files (e.g. a sample CV) have no object in the local R2, so their 404 is expected in dev.
        if (msg.type() === 'error' && !/Failed to load resource.*404/.test(msg.text())) {
          consoleErrors.push(msg.text());
        }
      });

      await page.setViewportSize({ width: 390, height: 844 });

      if (route.auth) {
        await signInDemo();
      } else {
        await signOutDemo();
      }

      await page.goto(route.url, { waitUntil: 'networkidle' });
      // Allow any immediate post-load async state updates/animations to settle
      await page.waitForTimeout(300);

      mkdirSync(screenshotDir, { recursive: true });
      const projectPrefix = testInfo.project.name ? `${testInfo.project.name}-` : '';
      await page.screenshot({
        path: join(screenshotDir, `${projectPrefix}${route.slug}.png`),
        fullPage: true,
      });

      expect(pageErrors, `pageerror on ${route.resolvedPath}`).toEqual([]);
      expect(consoleErrors, `console.error on ${route.resolvedPath}`).toEqual([]);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow at 390px on ${route.resolvedPath}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`,
      ).toBeLessThanOrEqual(overflow.innerWidth);

      const axeResults = await new AxeBuilder({ page }).analyze();
      const seriousOrCritical = axeResults.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(
        seriousOrCritical.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.map((n) => n.target),
        })),
        `Axe serious/critical violations on ${route.resolvedPath}`,
      ).toEqual([]);
    });
  }
});
