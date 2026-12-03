import { defineConfig, devices } from '@playwright/test';

// Cổng riêng cho e2e để không đụng dev đang chạy (API 3000 / Vite 5173). Đổi bằng E2E_API_PORT / E2E_WEB_PORT.
const API_PORT = Number(process.env.E2E_API_PORT ?? 3210);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5210);
const baseURL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' },
  projects: [
    { name: 'iPhone 13', use: { ...devices['iPhone 13'] } },
    { name: 'iPad (gen 7)', use: { ...devices['iPad (gen 7)'] } },
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      // API dev với Mongo in-memory (DB trống mỗi lần chạy, xoá khi tắt; không dùng .data/mongo hay MONGODB_URI).
      command: 'npm run e2e:api -w server',
      url: `http://localhost:${API_PORT}/api/auth/me`,
      // E2E_INSECURE_COOKIE: WebKit (iPhone/iPad) trên Windows không lưu cookie Secure qua http://localhost.
      env: { PORT: String(API_PORT), E2E_INSECURE_COOKIE: '1' },
      // /api/auth/me trả 401 khi chưa đăng nhập: Playwright coi 2xx-403 là "đã sẵn sàng".
      reuseExistingServer: false,
      timeout: 300_000,
      stdout: 'pipe',
    },
    {
      command: 'npm run dev -w web -- --strictPort',
      url: baseURL,
      env: { WEB_PORT: String(WEB_PORT), API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
