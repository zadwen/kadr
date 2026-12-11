import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  timeout: 35_000,
  use: { baseURL: 'http://127.0.0.1:4186', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && PORT=4186 HOST=127.0.0.1 npm start',
    url: 'http://127.0.0.1:4186/health',
    timeout: 120_000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'Desktop Chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'iPhone-size WebKit', use: { ...devices['iPhone 15'] } },
    { name: 'Android-size Chromium', use: { ...devices['Pixel 7'] } },
  ],
});
