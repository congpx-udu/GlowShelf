import { describe, expect, it } from 'vitest';
import { enablePush } from './push';

describe('enablePush', () => {
  it('returns unsupported without serviceWorker', async () => {
    // jsdom không có navigator.serviceWorker / PushManager.
    expect('serviceWorker' in navigator).toBe(false);
    await expect(enablePush()).resolves.toBe('unsupported');
  });
});
