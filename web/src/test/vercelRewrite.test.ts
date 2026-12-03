import { describe, expect, it } from 'vitest';
import vercel from '../../../vercel.json';

type Rewrite = { source: string; destination: string };
const config = vercel as { rewrites: Rewrite[] };

/** Rewrite đầu tiên khớp (nguồn của Vercel là path-to-regexp; ở đây chỉ dùng nhóm regex thuần). */
function destinationOf(path: string): string | undefined {
  for (const r of config.rewrites) if (new RegExp(`^${r.source}$`).test(path)) return r.destination;
  return undefined;
}

describe('vercel.json rewrites', () => {
  it('route SPA -> index.html', () => {
    for (const p of ['/', '/tu-do', '/sp/6650a1b2c3d4e5f601234567', '/lich-sale', '/login']) expect(destinationOf(p)).toBe('/index.html');
  });

  it('/api -> function', () => {
    expect(destinationOf('/api/auth/me')).toBe('/api');
  });

  it('chunk /assets thiếu (sau deploy) KHÔNG bị trả index.html (phải 404)', () => {
    expect(destinationOf('/assets/Settings-OLDHASH.js')).toBeUndefined();
    expect(destinationOf('/assets/index-abc.css')).toBeUndefined();
    expect(destinationOf('/icons/khong-co.png')).toBeUndefined();
    expect(destinationOf('/workbox-old.js')).toBeUndefined();
  });
});
