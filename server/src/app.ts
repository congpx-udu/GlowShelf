import { Hono } from 'hono';
import { ZodError } from 'zod';
import { connectDb } from './db.ts';
import { authRoutes } from './routes/auth.ts';
import { linkRoutes } from './routes/links.ts';
import { productRoutes } from './routes/products.ts';
import { calendarRoutes } from './routes/calendar.ts';
import { settingsRoutes } from './routes/settings.ts';
import { pushRoutes } from './routes/push.ts';
import { telegramRoutes } from './routes/telegram.ts';
import { sendTelegram as realSendTelegram, type SendTelegram } from './lib/telegram.ts';

export { sendTelegram } from './lib/telegram.ts';
export type { SendTelegram, TelegramMessage } from './lib/telegram.ts';

/** Dependency tiêm vào (các task sau mở rộng: fetcher, notifier...). */
export type AppDeps = { fetchImpl?: typeof fetch; sendTelegram?: SendTelegram };

export function createApp(deps: AppDeps = {}): Hono {
  const app = new Hono();

  // Kết nối DB (cache trên globalThis) trước mỗi request /api.
  app.use('/api/*', async (_c, next) => {
    await connectDb();
    await next();
  });

  const api = new Hono();
  api.route('/auth', authRoutes);
  api.route('/products', productRoutes(deps));
  api.route('/links', linkRoutes());
  api.route('/calendar', calendarRoutes());
  api.route('/settings', settingsRoutes());
  api.route('/push', pushRoutes());
  api.route('/telegram', telegramRoutes(deps.sendTelegram ?? ((chatId, msg) => realSendTelegram(chatId, msg))));
  app.route('/api', api);

  app.onError((err, c) => {
    if (err instanceof ZodError) return c.json({ error: 'validation', issues: err.issues }, 400);
    console.error(err);
    return c.json({ error: 'internal' }, 500);
  });
  return app;
}
