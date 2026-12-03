import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from './Settings';

type Call = { method: string; path: string; body?: unknown };

function setup(opts: { notifyPush: boolean; deviceSubscribed: boolean }) {
  const calls: Call[] = [];
  const unsubscribe = vi.fn(async () => true);
  const sub = { endpoint: 'https://push.example.com/this-device', unsubscribe };
  const getSubscription = vi.fn(async () => (opts.deviceSubscribed ? sub : null));
  const registration = { pushManager: { getSubscription } };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ method, path, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined });
      if (path === '/api/settings' && method === 'GET') {
        return Response.json({
          settings: { notifyPush: opts.notifyPush, notifyTelegram: true, dropThresholdPct: 10, quietStart: '23:00', quietEnd: '07:00' },
          telegramConnected: false,
        });
      }
      if (path === '/api/auth/me') return Response.json({ user: { id: 'u1', email: 'a@b.vn', name: 'A' } });
      if (path === '/api/settings' && method === 'PATCH') return Response.json({ settings: {} });
      return new Response(null, { status: 204 });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { calls, unsubscribe, getSubscription };
}

const pushSwitch = () => screen.findByRole('switch', { name: 'Thông báo trên thiết bị này' });

afterEach(() => {
  vi.unstubAllGlobals();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (navigator as any).serviceWorker;
});

describe('Settings: công tắc thông báo đẩy theo thiết bị (W4)', () => {
  it('tài khoản bật push nhưng thiết bị này chưa đăng ký -> công tắc TẮT', async () => {
    const { getSubscription } = setup({ notifyPush: true, deviceSubscribed: false });
    const sw = await pushSwitch();
    await waitFor(() => expect(getSubscription).toHaveBeenCalled());
    await waitFor(() => expect(sw).toHaveAttribute('aria-checked', 'false'));
  });

  it('thiết bị này đã đăng ký và tài khoản bật -> công tắc BẬT', async () => {
    setup({ notifyPush: true, deviceSubscribed: true });
    const sw = await pushSwitch();
    await waitFor(() => expect(sw).toHaveAttribute('aria-checked', 'true'));
  });

  it('tắt chỉ huỷ endpoint của thiết bị này, không đặt notifyPush=false cho cả tài khoản', async () => {
    const { calls, unsubscribe } = setup({ notifyPush: true, deviceSubscribed: true });
    const sw = await pushSwitch();
    await waitFor(() => expect(sw).toHaveAttribute('aria-checked', 'true'));
    await userEvent.click(sw);
    await waitFor(() => expect(sw).toHaveAttribute('aria-checked', 'false'));
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(calls).toContainEqual({ method: 'POST', path: '/api/push/unsubscribe', body: { endpoint: 'https://push.example.com/this-device' } });
    expect(calls.some((c) => c.method === 'PATCH' && c.path === '/api/settings')).toBe(false);
  });
});
