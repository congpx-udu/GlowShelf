import { keepPreviousData, MutationCache, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LinkInput, LoginInput, ProductInput, ProductPatch, RegisterInput, SettingsInput } from '@glowshelf/shared';
import { api, ApiError } from './api';
import type {
  CalendarEventDTO,
  LinkDTO,
  PricePoint,
  ProductDTO,
  ProductFilters,
  SettingsResponse,
  User,
} from './types';

export const meKey = ['me'] as const;

/**
 * Người dùng vừa tự bấm "Đăng xuất" (khác với hết phiên/401): RequireAuth đưa về Landing `/` thay vì `/login?next=`.
 * Không gọi navigate('/') trong useLogout được: BrowserRouter điều hướng trong startTransition, còn `me = null`
 * render đồng bộ nên RequireAuth luôn chạy trước. Đặt lại false khi có user (đăng nhập, đăng ký, /me).
 */
let userLoggedOut = false;
export const didUserLogOut = () => userLoggedOut;

const isSessionExpired = (err: unknown) => err instanceof ApiError && err.status === 401;

/** 401 ở bất kỳ query/mutation nào (trừ query me) = hết phiên: đặt me = null để RequireAuth chuyển về /login. */
export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      },
    },
    mutationCache: new MutationCache({
      onError: (err) => {
        if (isSessionExpired(err)) client.setQueryData(meKey, null);
      },
    }),
  });
  client.getQueryCache().config.onError = (err, query) => {
    if (isSessionExpired(err) && query.queryKey[0] !== 'me') client.setQueryData(meKey, null);
  };
  return client;
}

export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async (): Promise<User | null> => {
      try {
        const { user } = await api<{ user: User }>('/api/auth/me');
        userLoggedOut = false;
        return user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api<{ user: User }>('/api/auth/login', { method: 'POST', json: input }),
    onSuccess: ({ user }) => {
      userLoggedOut = false;
      qc.setQueryData(meKey, user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) => api<{ user: User }>('/api/auth/register', { method: 'POST', json: input }),
    onSuccess: ({ user }) => {
      userLoggedOut = false;
      qc.setQueryData(meKey, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/api/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      userLoggedOut = true;
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      qc.setQueryData(meKey, null);
    },
  });
}

export function useProducts(filters: ProductFilters = {}) {
  return useQuery({
    queryKey: ['products', filters],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const p = new URLSearchParams();
      if (filters.status) p.set('status', filters.status);
      if (filters.category) p.set('category', filters.category);
      if (filters.q) p.set('q', filters.q);
      const qs = p.toString();
      return (await api<{ products: ProductDTO[] }>(`/api/products${qs ? `?${qs}` : ''}`)).products;
    },
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: ['products', 'detail', id],
    enabled: !!id,
    queryFn: async () => (await api<{ product: ProductDTO }>(`/api/products/${id}`)).product,
  });
}

export function useLinkHistory(linkId: string | undefined, days = 90) {
  return useQuery({
    queryKey: ['link-history', linkId, days],
    enabled: !!linkId,
    queryFn: async () => (await api<{ points: PricePoint[] }>(`/api/links/${linkId}/history?days=${days}`)).points,
  });
}

/** Sự kiện trong khoảng [from, to] (YYYY-MM-DD, tối đa 62 ngày): sale có sẵn, sự kiện riêng, ngày hết hạn sản phẩm. */
export function useCalendarRange(from: string, to: string) {
  return useQuery({
    queryKey: ['calendar', 'range', from, to],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api<{ events: CalendarEventDTO[] }>(`/api/calendar?from=${from}&to=${to}`)).events,
  });
}

export function useCalendar(days = 60) {
  return useQuery({
    queryKey: ['calendar', days],
    queryFn: async () => (await api<{ events: CalendarEventDTO[] }>(`/api/calendar?days=${days}`)).events,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api<SettingsResponse>('/api/settings'),
  });
}

// Mutations: ghi xong thì invalidate key tương ứng (['products'] cho sản phẩm/link).

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductInput) => api<{ product: ProductDTO }>('/api/products', { method: 'POST', json: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products'] });
      // Ngày hết hạn hiện trên lịch sale.
      void qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });
}

export function useUpdateProduct(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductPatch) =>
      api<{ product: ProductDTO }>(`/api/products/${id}`, { method: 'PATCH', json: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });
}

export function useAddLink(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LinkInput) =>
      api<{ link: LinkDTO }>(`/api/products/${productId}/links`, { method: 'POST', json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useUpdateLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; tracking?: boolean } & Partial<LinkInput>) =>
      api<{ link: LinkDTO }>(`/api/links/${id}`, { method: 'PATCH', json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useDeleteLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/links/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useAddCalendarEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { date: string; name: string }) =>
      api<{ event: CalendarEventDTO }>('/api/calendar', { method: 'POST', json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar'] }),
  });
}

export function useDeleteCalendarEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/calendar/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar'] }),
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<SettingsInput>) =>
      api<{ settings: SettingsResponse['settings'] }>('/api/settings', { method: 'PATCH', json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  });
}

export function useTelegramLinkToken() {
  return useMutation({ mutationFn: () => api<{ url: string }>('/api/telegram/link-token', { method: 'POST' }) });
}

export function useTelegramUnlink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/api/telegram/link', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  });
}

export function usePushSubscribe() {
  return useMutation({
    mutationFn: (subscription: unknown) =>
      api<{ ok: boolean }>('/api/push/subscribe', { method: 'POST', json: subscription }),
  });
}

export function usePushUnsubscribe() {
  return useMutation({
    mutationFn: (endpoint: string) => api<void>('/api/push/unsubscribe', { method: 'POST', json: { endpoint } }),
  });
}
