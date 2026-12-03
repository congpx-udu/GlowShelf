import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
            <Route path="/lich-sale" element={<LogoutButton />} />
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
});
