import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

function mockMatchMedia(wide: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('min-width') ? wide : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  );
}

function renderShell() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/tu-do']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/tu-do" element={<h1>Tủ đồ</h1>} />
            <Route path="/lich-sale" element={<h1>Lịch sale</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('AppShell', () => {
  it('shows bottom nav under 768px', () => {
    mockMatchMedia(false);
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(nav).toHaveAttribute('data-variant', 'bottom');
    const links = within(nav).getAllByRole('link');
    expect(links.length).toBeLessThanOrEqual(5);
    expect(links.map((l) => l.getAttribute('aria-label') ?? l.textContent)).toEqual([
      'Tủ đồ',
      'Thêm sản phẩm',
      'Lịch sale',
      'Cài đặt',
    ]);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });

  it('shows sidebar from 768px', () => {
    mockMatchMedia(true);
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(nav).toHaveAttribute('data-variant', 'sidebar');
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Tủ đồ',
      'Thêm sản phẩm',
      'Lịch sale',
      'Cài đặt',
    ]);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });

  it('has a skip link to the main content', () => {
    mockMatchMedia(true);
    renderShell();
    const skip = screen.getByRole('link', { name: 'Bỏ qua, tới nội dung chính' });
    expect(skip).toHaveAttribute('href', '#noi-dung');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'noi-dung');
  });

  it('moves focus to main after navigating, not on first load', async () => {
    mockMatchMedia(true);
    renderShell();
    const main = screen.getByRole('main');
    expect(main).not.toHaveFocus();
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Lịch sale' }));
    expect(await screen.findByRole('heading', { name: 'Lịch sale' })).toBeInTheDocument();
    expect(main).toHaveFocus();
  });
});
