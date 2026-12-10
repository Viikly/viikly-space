import { defineConfig, devices } from '@playwright/test';

// Visual regression, a11y quick check (#44). Runs against the built portal via `vite preview`,
// with the API blocked so the page renders its offline defaults deterministically.
export default defineConfig({
  testDir: '.',
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{projectName}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Software WebGL is CPU-bound on CI: fewer workers and a roomier budget per test
  workers: process.env.CI ? 2 : undefined,
  timeout: 90_000,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
  outputDir: 'test-results',
  expect: {
    // Capturing a 1280×800 software-WebGL frame on a shared CI runner can exceed the 5 s default
    timeout: 30_000,
    toHaveScreenshot: {
      // Software WebGL (SwiftShader) and font hinting can differ slightly between runners
      maxDiffPixelRatio: 0.02,
      threshold: 0.25,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    colorScheme: 'light',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
  ],
  webServer: {
    command: 'corepack pnpm --filter @viikly/portal exec vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
