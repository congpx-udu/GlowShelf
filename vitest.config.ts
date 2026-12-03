import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Vitest >= 3.2 dùng `test.projects` (thay cho vitest.workspace.ts đã deprecated).
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'shared',
          include: ['shared/src/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'server',
          include: ['server/src/**/*.test.ts'],
          environment: 'node',
          // mongodb-memory-server có thể tải mongod lần đầu (~100MB).
          hookTimeout: 300_000,
          testTimeout: 30_000,
          env: { JWT_SECRET: 'test-secret-test-secret-test-secret-0123' },
        },
      },
      {
        test: {
          name: 'worker',
          include: ['worker/src/**/*.test.ts'],
          environment: 'node',
          hookTimeout: 300_000,
          testTimeout: 30_000,
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'web',
          include: ['web/src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['web/src/test/setup.ts'],
        },
      },
    ],
  },
});
