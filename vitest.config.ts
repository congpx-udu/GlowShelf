import { defineConfig } from 'vitest/config';

// Vitest >= 3.2 dùng `test.projects` (thay cho vitest.workspace.ts đã deprecated).
// Các task sau thêm project: worker, web.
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
    ],
  },
});
