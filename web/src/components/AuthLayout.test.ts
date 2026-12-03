import { describe, expect, it } from 'vitest';
import { safeNext } from './AuthLayout';

describe('safeNext', () => {
  it('nhận đường dẫn nội bộ (giữ query, hash)', () => {
    expect(safeNext('/tu-do?x=1')).toBe('/tu-do?x=1');
    expect(safeNext('/sp/abc#gia')).toBe('/sp/abc#gia');
    expect(safeNext('/lich-sale')).toBe('/lich-sale');
  });

  it('chặn URL ra ngoài origin', () => {
    const bads = [
      '//evil.com',
      String.raw`/\evil.com`,
      String.raw`/\/evil.com`,
      String.raw`\\evil.com`,
      'https://evil.com',
      'javascript:alert(1)',
      '/\t/evil.com',
      '/\n/evil.com',
      ' //evil.com',
    ];
    for (const bad of bads) {
      expect(safeNext(bad)).toBe('/tu-do');
    }
  });

  it('rỗng/null -> /tu-do', () => {
    expect(safeNext(null)).toBe('/tu-do');
    expect(safeNext('')).toBe('/tu-do');
  });
});
