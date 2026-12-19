import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Separate the multi-hour curriculum walk from ordinary UI regression tests.
export default defineConfig({
  ...base,
  testDir: 'tests/courses',
  projects: [{ name: 'curriculum', use: { viewport: { width: 1440, height: 1000 } } }],
  fullyParallel: true,
  workers: 3,
  timeout: 90 * 60 * 1000,
  use: {
    ...base.use,
    actionTimeout: 25000,
    trace: 'off',
    contextOptions: { reducedMotion: 'reduce' },
  },
});
