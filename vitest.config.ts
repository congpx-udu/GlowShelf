import { defineConfig } from 'vitest/config';

// Vitest >= 3.2 dùng `test.projects` (thay cho vitest.workspace.ts đã deprecated).
// Các task sau thêm project: server, worker, web.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'shared',
          include: ['shared/src/**/*.test.ts'],
        },
      },
    ],
  },
});
