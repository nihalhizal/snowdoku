import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  reporter: isCI ? 'github' : 'list',
  use: { locale: 'tr-TR', baseURL: `http://localhost:${String(PORT)}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', testIgnore: 'android.spec.ts', use: devices['Desktop Chrome'] },
    { name: 'android', testMatch: 'android.spec.ts', use: devices['Pixel 7'] },
  ],
  // Tests run against the production build.
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
})
