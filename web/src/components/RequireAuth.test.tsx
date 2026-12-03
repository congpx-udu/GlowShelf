import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth } from './RequireAuth';
import { meKey, useLogout } from '../lib/queries';

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function LogoutButton() {
  const logout = useLogout();
  return (
    <button type="button" onClick={() => logout.mutate()}>
      Đăng xuất
    </button>
  );
}

function renderAt(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/lich-sale']}>
        <Routes>
          <Route path="/" element={<Where />} />
          <Route path="/login" element={<Where />} />
          <Route element={<RequireAuth />}>
            <Route
              path="/lich-sale"
              element={
                <>
                  <LogoutButton />
                  <label>
                    Ghi chú
                    <input defaultValue="" />
                  </label>
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('RequireAuth', () => {
  it('sends an expired session to /login with next', async () => {
    const client = new QueryClient();
    client.setQueryData(meKey, null);
    renderAt(client);
    expect(await screen.findByTestId('where')).toHaveTextContent('/login?next=%2Flich-sale');
  });

  it('sends a user who logs out to the landing page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
    const client = new QueryClient();
    client.setQueryData(meKey, { id: 'u1', email: 'a@b.vn', name: 'A' });
    renderAt(client);
    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('W2: refetch me lỗi khi đã có dữ liệu -> giữ nguyên trang (không mất form đang nhập)', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(meKey, { id: 'u1', email: 'a@b.vn', name: 'A' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'internal' }), { status: 500 })));
    renderAt(client);
    await userEvent.type(screen.getByLabelText('Ghi chú'), 'dở dang');
    await act(() => client.refetchQueries({ queryKey: meKey }));
    expect(client.getQueryState(meKey)?.status).toBe('error');
    // notifyManager của TanStack báo observer qua setTimeout(0): chờ React render lại.
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Ghi chú')).toHaveValue('dở dang');
  });

  it('W2: tải me lần đầu lỗi -> báo lỗi có nút "Thử lại" gọi lại /api/auth/me', async () => {
    let ok = false;
    const fetchMock = vi.fn(async () =>
      ok
        ? new Response(JSON.stringify({ user: { id: 'u1', email: 'a@b.vn', name: 'A' } }), { status: 200 })
        : new Response(JSON.stringify({ error: 'internal' }), { status: 500 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderAt(client);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ');
    ok = true;
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
