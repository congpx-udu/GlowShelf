import { SignJWT, jwtVerify } from 'jose';
import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';

export const SESSION_COOKIE = 'gs_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

/**
 * Cookie phiên luôn `Secure`. Ngoại lệ duy nhất: server e2e (`npm run e2e:api`, http://localhost) đặt
 * `E2E_INSECURE_COOKIE=1`, vì Playwright WebKit trên Windows không lưu cookie `Secure` qua http. Không bao giờ có
 * hiệu lực khi `NODE_ENV=production` hoặc chạy trên Vercel (`VERCEL` được Vercel đặt sẵn, kể cả bản Preview).
 */
export function sessionCookieSecure(env: NodeJS.ProcessEnv = process.env): boolean {
  return !(env.E2E_INSECURE_COOKIE === '1' && env.NODE_ENV !== 'production' && !env.VERCEL);
}

function secret(): Uint8Array {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set');
  return new TextEncoder().encode(s);
}

export async function signSession(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token: string): Promise<{ userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return payload.sub ? { userId: payload.sub } : null;
  } catch {
    return null;
  }
}

export const requireUser = createMiddleware<{ Variables: { userId: string } }>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const session = token ? await verifySession(token) : null;
  if (!session) return c.json({ error: 'unauthorized' }, 401);
  c.set('userId', session.userId);
  await next();
});
