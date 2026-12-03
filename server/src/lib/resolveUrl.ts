const MAX_HOPS = 5;
const TIMEOUT_MS = 5000;

/** Theo redirect (tối đa 5 bước, timeout 5s) để lấy URL đích của link rút gọn. Lỗi → trả URL gốc. */
export async function resolveShortUrl(url: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let current = url;
  try {
    for (let i = 0; i < MAX_HOPS; i++) {
      const res = await fetchImpl(current, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; GlowShelf/1.0)' },
      });
      const location = res.headers.get('location');
      if (res.status < 300 || res.status >= 400 || !location) break;
      const next = new URL(location, current);
      if (next.protocol !== 'https:' && next.protocol !== 'http:') break;
      current = next.toString();
    }
    return current;
  } catch {
    return url;
  } finally {
    clearTimeout(timer);
  }
}
