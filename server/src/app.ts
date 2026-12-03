import { Hono } from 'hono';
import { ZodError } from 'zod';
import { connectDb } from './db';
import { authRoutes } from './routes/auth';
import { linkRoutes } from './routes/links';
import { productRoutes } from './routes/products';

/** Dependency tiêm vào (các task sau mở rộng: fetcher, notifier...). */
export type AppDeps = { fetchImpl?: typeof fetch };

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
  app.route('/api', api);

  app.onError((err, c) => {
    if (err instanceof ZodError) return c.json({ error: 'validation', issues: err.issues }, 400);
    console.error(err);
    return c.json({ error: 'internal' }, 500);
  });
  return app;
}
