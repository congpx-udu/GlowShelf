// @vitest-environment node
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from '@tailwindcss/node';
import { describe, expect, it } from 'vitest';

// Hồi quy: token spacing t-shirt (--spacing-md...) từng "nuốt" thang container của max-w-*/w-*/min-w-*
// (Tailwind v4 tra --spacing trước --container) -> thẻ đăng nhập max-w-md chỉ rộng 1rem.
const stylesDir = dirname(fileURLToPath(import.meta.url));

async function build(candidates: string[]): Promise<string> {
  const css = readFileSync(resolve(stylesDir, 'index.css'), 'utf8');
  const compiler = await compile(css, { base: stylesDir, onDependency: () => {} });
  return compiler.build(candidates);
}

function rule(css: string, cls: string): string {
  const start = css.indexOf(`.${cls} {`);
  if (start < 0) throw new Error(`missing rule .${cls}`);
  return css.slice(start, css.indexOf('}', start)).replace(/\s+/g, ' ');
}

describe('Tailwind theme (index.css)', () => {
  it('max-w-*/w-*/min-w-* dùng thang container chuẩn, không bị spacing token đè', async () => {
    const css = await build(['max-w-xs', 'max-w-sm', 'max-w-md', 'max-w-lg', 'max-w-xl', 'max-w-2xl', 'max-w-3xl', 'max-w-4xl', 'max-w-6xl', 'w-md', 'min-w-sm']);
    expect(rule(css, 'max-w-xs')).toContain('20rem');
    expect(rule(css, 'max-w-sm')).toContain('24rem');
    expect(rule(css, 'max-w-md')).toContain('28rem');
    expect(rule(css, 'max-w-lg')).toContain('32rem');
    expect(rule(css, 'max-w-xl')).toContain('36rem');
    expect(rule(css, 'max-w-2xl')).toContain('42rem');
    expect(rule(css, 'max-w-3xl')).toContain('48rem');
    expect(rule(css, 'max-w-4xl')).toContain('56rem');
    expect(rule(css, 'max-w-6xl')).toContain('72rem');
    expect(rule(css, 'w-md')).toContain('28rem');
    expect(rule(css, 'min-w-sm')).toContain('24rem');
  });

  it('spacing token vẫn hoạt động cho padding/gap/kích thước layout', async () => {
    const css = await build(['p-md', 'gap-lg', 'px-xl', 'w-sidebar', 'min-h-touch', 'h-nav']);
    expect(rule(css, 'p-md')).toMatch(/padding: (var\(--space-md\)|1rem)/);
    expect(rule(css, 'gap-lg')).toMatch(/gap: (var\(--space-lg\)|1\.5rem)/);
    expect(rule(css, 'px-xl')).toMatch(/var\(--space-xl\)|2rem/);
    expect(rule(css, 'w-sidebar')).toMatch(/width: (var\(--size-sidebar\)|240px)/);
    expect(rule(css, 'min-h-touch')).toMatch(/min-height: (var\(--size-touch\)|44px)/);
    expect(rule(css, 'h-nav')).toMatch(/height: (var\(--size-nav\)|64px)/);
  });
});
