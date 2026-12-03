import { Hono } from 'hono';
import type { Context } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema } from '@glowshelf/shared';
import { User } from '../models/index.ts';
import { SESSION_COOKIE, SESSION_MAX_AGE, requireUser, sessionCookieSecure, signSession } from '../auth/session.ts';

const publicUser = (u: { _id: unknown; email: string; name: string }) => ({
  id: String(u._id),
  email: u.email,
  name: u.name,
});

async function startSession(c: Context, userId: string) {
  setCookie(c, SESSION_COOKIE, await signSession(userId), {
    httpOnly: true,
    secure: sessionCookieSecure(),
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

// Hash giả để bcrypt.compare vẫn chạy khi email không tồn tại (tránh lộ email qua thời gian phản hồi).
const DUMMY_HASH = bcrypt.hashSync("glowshelf-dummy", 10);

export const authRoutes = new Hono<{ Variables: { userId: string } }>();

authRoutes.post('/register', async (c) => {
  const input = registerSchema.parse(await c.req.json().catch(() => ({})));
  const email = input.email.trim().toLowerCase();
  if (await User.exists({ email })) return c.json({ error: 'email-taken' }, 409);
  let user;
  try {
    user = await User.create({ email, name: input.name, passwordHash: await bcrypt.hash(input.password, 10) });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return c.json({ error: 'email-taken' }, 409);
    throw err;
  }
  await startSession(c, String(user._id));
  return c.json({ user: publicUser(user) }, 201);
});

authRoutes.post('/login', async (c) => {
  const input = loginSchema.parse(await c.req.json().catch(() => ({})));
  const user = await User.findOne({ email: input.email.trim().toLowerCase() });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    return c.json({ error: 'invalid-credentials' }, 401);
  }
  await startSession(c, String(user._id));
  return c.json({ user: publicUser(user) });
});

authRoutes.post('/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: sessionCookieSecure(), httpOnly: true, sameSite: 'Lax' });
  return c.body(null, 204);
});

authRoutes.get('/me', requireUser, async (c) => {
  const user = await User.findById(c.var.userId);
  if (!user) return c.json({ error: 'unauthorized' }, 401);
  return c.json({ user: publicUser(user) });
});
