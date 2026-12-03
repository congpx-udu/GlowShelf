import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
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
