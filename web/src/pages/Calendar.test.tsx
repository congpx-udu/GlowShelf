import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Calendar from './Calendar';
import { todayVn } from '../lib/sale';

afterEach(() => vi.unstubAllGlobals());

describe('Calendar page (keyboard)', () => {
  it('Enter on the focused day opens a dialog listing that day\'s events as actionable buttons', async () => {
    const today = todayVn();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: query.includes('min-width'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), onchange: null, dispatchEvent: vi.fn() })),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string) => {
        const events = path.includes('from=')
          ? [
              { date: today, name: 'Sinh nhật shop', kind: 'custom', custom: true, id: 'c1' },
              { date: today, name: 'Serum', kind: 'expiry', productId: 'p1' },
            ]
          : [];
        return new Response(JSON.stringify({ events }), { status: 200 });
      }),
    );
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/lich-sale']}>
          <Calendar />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const day = await screen.findByRole('button', { name: /^Hôm nay, .*, 2 sự kiện$/ });
    // Tab vào lưới rơi đúng ô hôm nay (một điểm Tab), pill thì không.
    expect(day).toHaveAttribute('tabindex', '0');
    day.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /Sinh nhật shop/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Hết hạn: Serum/ })).not.toHaveAttribute('tabindex', '-1');
    await user.click(within(dialog).getByRole('button', { name: /Sinh nhật shop/ }));
    expect(await screen.findByRole('button', { name: 'Xoá sự kiện' })).toBeInTheDocument();
  });
});
