/** Secret chỉ dành cho máy dev. KHÔNG BAO GIỜ dùng ở production (đặt JWT_SECRET thật qua env). */
export const DEV_JWT_SECRET = 'glowshelf-dev-only-secret-do-not-use-in-production';
export const DEV_APP_URL = 'http://localhost:5173';

/**
 * Điền mặc định cho chạy cục bộ khi biến env chưa đặt. Không làm gì khi NODE_ENV=production.
 * Trả về tên các biến đã điền (để in cảnh báo).
 */
export function applyDevDefaults(env: NodeJS.ProcessEnv = process.env): string[] {
  if (env.NODE_ENV === 'production') return [];
  const applied: string[] = [];
  if (!env.JWT_SECRET) {
    env.JWT_SECRET = DEV_JWT_SECRET;
    applied.push('JWT_SECRET');
  }
  if (!env.APP_URL) {
    env.APP_URL = DEV_APP_URL;
    applied.push('APP_URL');
  }
  return applied;
}

export function warnDevDefaults(applied: string[]): void {
  if (applied.includes('JWT_SECRET')) {
    console.warn('[dev] JWT_SECRET chưa đặt -> dùng secret DEV cố định. Chỉ dùng trên máy cá nhân, không deploy.');
  }
  if (applied.includes('APP_URL')) console.warn(`[dev] APP_URL chưa đặt -> ${DEV_APP_URL}`);
}
