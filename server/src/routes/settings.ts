import { Hono } from 'hono';
import { settingsSchema } from '@glowshelf/shared';
import { User } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';

export function settingsRoutes() {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  const view = (u: InstanceType<typeof User>) => ({
    settings: {
      dropThresholdPct: u.settings?.dropThresholdPct ?? 10,
      quietStart: u.settings?.quietStart ?? '23:00',
      quietEnd: u.settings?.quietEnd ?? '07:00',
      notifyTelegram: u.settings?.notifyTelegram ?? true,
      notifyPush: u.settings?.notifyPush ?? true,
    },
    telegramConnected: Boolean(u.telegramChatId),
    telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME ?? '',
  });

  r.get('/', async (c) => {
    const user = await User.findById(c.var.userId);
    if (!user) return c.json({ error: 'unauthorized' }, 401);
    return c.json(view(user));
  });

  r.patch('/', async (c) => {
    const input = settingsSchema.partial().parse(await c.req.json().catch(() => ({})));
    const user = await User.findById(c.var.userId);
    if (!user) return c.json({ error: 'unauthorized' }, 401);
    for (const [k, v] of Object.entries(input)) {
      if (v !== undefined) user.set(`settings.${k}`, v);
    }
    await user.save();
    return c.json(view(user));
  });

  return r;
}
