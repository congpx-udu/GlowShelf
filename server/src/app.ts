import { Hono } from 'hono';
import { ZodError } from 'zod';
import { connectDb } from './db';
import { authRoutes } from './routes/auth';
import { linkRoutes } from './routes/links';
import { productRoutes } from './routes/products';
import { calendarRoutes } from './routes/calendar';
import { settingsRoutes } from './routes/settings';
import { pushRoutes } from './routes/push';
import { telegramRoutes } from './routes/telegram';
import { sendTelegram as realSendTelegram, type SendTelegram } from './lib/telegram';

export { sendTelegram } from './lib/telegram';
export type { SendTelegram, TelegramMessage } from './lib/telegram';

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
