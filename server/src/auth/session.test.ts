import { describe, expect, it } from 'vitest';
import { sessionCookieSecure } from './session.ts';

describe('sessionCookieSecure', () => {
  it('is Secure by default', () => {
    expect(sessionCookieSecure({})).toBe(true);
  });
  it('drops Secure only for the e2e server outside production', () => {
    expect(sessionCookieSecure({ E2E_INSECURE_COOKIE: '1' })).toBe(false);
    expect(sessionCookieSecure({ E2E_INSECURE_COOKIE: '1', NODE_ENV: 'development' })).toBe(false);
  });
  it('never drops Secure in production', () => {
    expect(sessionCookieSecure({ E2E_INSECURE_COOKIE: '1', NODE_ENV: 'production' })).toBe(true);
  });
  it('never drops Secure on Vercel, even outside production', () => {
    expect(sessionCookieSecure({ E2E_INSECURE_COOKIE: '1', VERCEL: '1' })).toBe(true);
    expect(sessionCookieSecure({ E2E_INSECURE_COOKIE: '1', NODE_ENV: 'development', VERCEL: '1' })).toBe(true);
  });
});
