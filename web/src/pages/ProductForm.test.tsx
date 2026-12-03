import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { setupZodVi } from '../lib/zodVi';
import ProductForm from './ProductForm';

setupZodVi();

function renderForm() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/them']}>
        <ProductForm />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProductForm', () => {
  it('detects platform on paste', async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByLabelText('Link sản phẩm');

    await user.click(input);
    await user.paste('https://shopee.vn/a-i.1.2');
    expect(await screen.findByText('Shopee')).toBeInTheDocument();

    await user.clear(input);
    await user.click(input);
    await user.paste('khong-phai-link');
    expect(await screen.findByText('Link không hợp lệ')).toBeInTheDocument();
    expect(screen.queryByText('Shopee')).not.toBeInTheDocument();
  });

  it('blocks step 2 without name', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByLabelText('Link sản phẩm'));
    await user.paste('https://shopee.vn/a-i.1.2');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    // Đang ở bước 2 (Thông tin): bấm Tiếp tục khi chưa có tên.
    expect(screen.getByLabelText('Tên sản phẩm')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(await screen.findByText('Nhập tên sản phẩm')).toBeInTheDocument();
    expect(screen.queryByLabelText('Giá mục tiêu (₫)')).not.toBeInTheDocument();
  });
});

describe('ProductForm create atomicity', () => {
  it('retry after link failure does not POST /api/products twice', async () => {
    const calls: string[] = [];
    let linkAttempts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${path}`);
        if (path === '/api/products' && init?.method === 'POST') {
          return new Response(JSON.stringify({ product: { _id: 'p1' } }), { status: 201 });
        }
        if (path === '/api/products/p1/links') {
          linkAttempts += 1;
          return linkAttempts === 1
            ? new Response(JSON.stringify({ error: 'boom' }), { status: 500 })
            : new Response(JSON.stringify({ link: {} }), { status: 201 });
        }
        return new Response('{}', { status: 200 });
      }),
    );
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByLabelText('Link sản phẩm'));
    await user.paste('https://shopee.vn/a-i.1.2');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.type(screen.getByLabelText('Tên sản phẩm'), 'Serum');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.click(await screen.findByRole('button', { name: 'Lưu vào tủ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('chưa thêm được link');
    await user.click(screen.getByRole('button', { name: 'Lưu vào tủ' }));
    await waitFor(() => expect(linkAttempts).toBe(2));
    expect(calls.filter((c) => c === 'POST /api/products')).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});

describe('ProductForm step buttons', () => {
  it('step 2 -> 3 does not submit: "Tiếp tục" and "Lưu vào tủ" are distinct nodes, no POST until the final click', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${path}`);
        return new Response('{}', { status: 200 });
      }),
    );
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByLabelText('Link sản phẩm'));
    await user.paste('https://shopee.vn/a-i.1.2');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.type(screen.getByLabelText('Tên sản phẩm'), 'Serum');
    const next = screen.getByRole('button', { name: 'Tiếp tục' });
    await user.click(next);
    const save = await screen.findByRole('button', { name: 'Lưu vào tủ' });
    // Hồi quy: React từng dùng lại cùng <button> (thành type="submit" ngay trong lúc click) -> form bị gửi ở bước 2.
    expect(save).not.toBe(next);
    expect(next.isConnected).toBe(false);
    expect(calls.filter((c) => c.startsWith('POST'))).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});
