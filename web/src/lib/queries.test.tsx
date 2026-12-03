import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError } from './api';
import { createQueryClient, meKey, useLogin, useLogout, useRegister } from './queries';
import { disablePush } from './push';

vi.mock('./push', () => ({ disablePush: vi.fn(async () => {}) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(disablePush).mockReset();
});

const wrapper = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };

describe('useLogout (W3)', () => {
  it('huỷ push trên thiết bị này TRƯỚC khi gọi /api/auth/logout (unsubscribe cần session)', async () => {
    const order: string[] = [];
    vi.mocked(disablePush).mockImplementation(async () => {
      order.push('disablePush');
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string) => {
        order.push(String(path));
        return new Response(null, { status: 204 });
      }),
    );
    const client = createQueryClient();
    client.setQueryData(meKey, { id: '1', email: 'a@b.c', name: 'A' });
    const { result } = renderHook(() => useLogout(), { wrapper: wrapper(client) });
    await act(() => result.current.mutateAsync());
    expect(order).toEqual(['disablePush', '/api/auth/logout']);
    expect(client.getQueryData(meKey)).toBeNull();
  });

  it('disablePush lỗi vẫn đăng xuất', async () => {
    vi.mocked(disablePush).mockRejectedValue(new Error('no sw'));
    const fetchMock = vi.fn(async (_path: string, _init?: RequestInit) => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createQueryClient();
    client.setQueryData(meKey, { id: '1', email: 'a@b.c', name: 'A' });
    const { result } = renderHook(() => useLogout(), { wrapper: wrapper(client) });
    await act(() => result.current.mutateAsync());
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', expect.anything());
    expect(client.getQueryData(meKey)).toBeNull();
  });
});

describe('xoá cache giữa các tài khoản (W6)', () => {
  const userB = { id: '2', email: 'b@b.c', name: 'B' };

  it('đăng nhập thành công xoá mọi query khác me', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ user: userB }), { status: 200 })));
    const client = createQueryClient();
    client.setQueryData(meKey, null);
    client.setQueryData(['products', {}], [{ _id: 'p-of-A' }]);
    client.setQueryData(['settings'], { settings: {} });
    const { result } = renderHook(() => useLogin(), { wrapper: wrapper(client) });
    await act(() => result.current.mutateAsync({ email: 'b@b.c', password: '12345678' }));
    expect(client.getQueryData(meKey)).toEqual(userB);
    expect(client.getQueryData(['products', {}])).toBeUndefined();
    expect(client.getQueryData(['settings'])).toBeUndefined();
  });

  it('đăng ký thành công xoá mọi query khác me', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ user: userB }), { status: 201 })));
    const client = createQueryClient();
    client.setQueryData(meKey, null);
    client.setQueryData(['calendar', 90], [{ date: '2026-12-12' }]);
    const { result } = renderHook(() => useRegister(), { wrapper: wrapper(client) });
    await act(() => result.current.mutateAsync({ email: 'b@b.c', password: '12345678', name: 'B' }));
    expect(client.getQueryData(meKey)).toEqual(userB);
    expect(client.getQueryData(['calendar', 90])).toBeUndefined();
  });

  it('401 (hết phiên) đặt me = null và xoá cache dữ liệu không còn ai xem', async () => {
    const client = createQueryClient();
    client.setQueryData(meKey, { id: '1', email: 'a@b.c', name: 'A' });
    client.setQueryData(['products', {}], [{ _id: 'p-of-A' }]);
    await client
      .fetchQuery({
        queryKey: ['settings'],
        queryFn: async () => {
          throw new ApiError(401, 'unauthorized');
        },
        retry: false,
      })
      .catch(() => undefined);
    await waitFor(() => expect(client.getQueryData(meKey)).toBeNull());
    expect(client.getQueryData(['products', {}])).toBeUndefined();
  });
});

describe('createQueryClient', () => {
  it('clears me when a mutation fails with 401', async () => {
    const client = createQueryClient();
    client.setQueryData(meKey, { id: '1', email: 'a@b.c', name: 'A' });
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: async () => {
          throw new ApiError(401, 'unauthorized');
        },
      })
      .execute(undefined)
      .catch(() => undefined);
    expect(client.getQueryData(meKey)).toBeNull();
  });

  it('keeps me when a mutation fails with another status', async () => {
    const client = createQueryClient();
    const me = { id: '1', email: 'a@b.c', name: 'A' };
    client.setQueryData(meKey, me);
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: async () => {
          throw new ApiError(409, 'email-taken');
        },
      })
      .execute(undefined)
      .catch(() => undefined);
    expect(client.getQueryData(meKey)).toEqual(me);
  });
});
