import { defineConfig, devices } from '@playwright/test'

// End-to-end config voor Scrutatio Online.
//
// De tests draaien tegen de echte productie-build (`vite build` + `vite preview`)
// met de echte statische data onder public/data/ — dus precies wat GitHub Pages
// serveert, alleen dan lokaal. Chromium in twee viewports: desktop en een
// telefoon (Pixel 7), omdat de mobiele layout de belangrijkste doelgroep is.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',

  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },

  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],

  webServer: {
    // Bouwt de app en serveert dist/ zoals in productie. De build zelf wordt
    // hier gedaan zodat de test nooit tegen een verouderde dist/ draait.
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
