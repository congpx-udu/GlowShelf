import { Hono } from 'hono';
import { ZodError } from 'zod';
import { connectDb } from './db';
import { authRoutes } from './routes/auth';

/** Dependency tiêm vào (các task sau mở rộng: fetcher, notifier...). */
export type AppDeps = Record<string, never>;

export function createApp(_deps: AppDeps = {}): Hono {
  const app = new Hono();

  // Kết nối DB (cache trên globalThis) trước mỗi request /api.
  app.use('/api/*', async (_c, next) => {
    await connectDb();
    await next();
  });

  const api = new Hono();
  api.route('/auth', authRoutes);
  app.route('/api', api);

  app.onError((err, c) => {
    if (err instanceof ZodError) return c.json({ error: 'validation', issues: err.issues }, 400);
    console.error(err);
    return c.json({ error: 'internal' }, 500);
  });
  return app;
}
