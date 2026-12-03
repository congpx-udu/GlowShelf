import { Hono } from 'hono';
import { z } from 'zod';
import { PushSubscription } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';

const subscribeSchema = z.object({
  // Push service thật luôn là https; chặn http/javascript:/file: (bot sẽ POST tới endpoint này).
  endpoint: z.url({ protocol: /^https$/ }),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});
const unsubscribeSchema = z.object({ endpoint: z.string().min(1) });

export function pushRoutes() {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  r.post('/subscribe', async (c) => {
    const input = subscribeSchema.parse(await c.req.json().catch(() => ({})));
    await PushSubscription.findOneAndUpdate(
      { endpoint: input.endpoint },
      { $set: { userId: c.var.userId, keys: input.keys } },
      { upsert: true },
    );
    return c.json({ ok: true }, 201);
  });

  r.post('/unsubscribe', async (c) => {
    const input = unsubscribeSchema.parse(await c.req.json().catch(() => ({})));
    await PushSubscription.deleteOne({ endpoint: input.endpoint, userId: c.var.userId });
    return c.body(null, 204);
  });

  return r;
}
