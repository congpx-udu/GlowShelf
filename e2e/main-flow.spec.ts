import { expect, test, type Page } from '@playwright/test';

/** Không trang nào được cuộn ngang (375 / 810 / 1280). */
async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `cuộn ngang ở ${page.url()}`).toBeLessThanOrEqual(innerWidth);
}

/** Điều hướng chính: bottom nav (< 768px) hoặc sidebar; chỉ một trong hai hiển thị. */
const nav = (page: Page) => page.getByRole('navigation', { name: 'Điều hướng chính' });

test('đăng ký → thêm sản phẩm Shopee → chi tiết → lịch sale → đăng xuất', async ({ page }, testInfo) => {
  const email = `e2e-${testInfo.project.name.replace(/\W+/g, '-').toLowerCase()}-${Date.now()}@glowshelf.test`;

  // Landing
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('đúng giá');
  await expectNoHorizontalScroll(page);

  // Đăng ký
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Đăng ký' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByLabel('Tên hiển thị').fill('Người thương');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu (tối thiểu 8 ký tự)').fill('matkhau-e2e-2026');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();

  // Tủ đồ trống
  await expect(page).toHaveURL(/\/tu-do$/);
  await expect(page.getByText('Tủ đồ của bạn còn trống')).toBeVisible();
  await expectNoHorizontalScroll(page);

  // Thêm sản phẩm: link Shopee + giá nhập tay
  await page.getByRole('link', { name: 'Thêm sản phẩm đầu tiên' }).click();
  await expect(page).toHaveURL(/\/them$/);
  await page.getByLabel('Link sản phẩm').fill('https://shopee.vn/Serum-Vitamin-C-i.123456.7890123');
  await expect(page.getByText('Đã nhận diện sàn')).toContainText('Shopee');
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByLabel('Tên sản phẩm').fill('Serum Vitamin C');
  await page.getByLabel('Thương hiệu (không bắt buộc)').fill('Klairs');
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByLabel('Giá hiện tại, nhập tay (₫, không bắt buộc)').fill('289000');
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Lưu vào tủ' }).click();

  // Chi tiết: biểu đồ 1 điểm
  await expect(page).toHaveURL(/\/sp\/[0-9a-f]{24}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Serum Vitamin C' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Biểu đồ giá 1 lần kiểm tra/ })).toBeVisible();
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  // Card ở Tủ đồ với giá ₫
  await nav(page).getByRole('link', { name: 'Tủ đồ' }).click();
  await expect(page).toHaveURL(/\/tu-do$/);
  const card = page.getByRole('link', { name: /Serum Vitamin C/ });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/289\.000\s₫/);
  await expectNoHorizontalScroll(page);
  await card.click();
  await expect(page.getByRole('img', { name: /Biểu đồ giá 1 lần kiểm tra/ })).toBeVisible();

  // Lịch sale: Tháng → Tuần → Ngày
  await nav(page).getByRole('link', { name: 'Lịch sale' }).click();
  await expect(page).toHaveURL(/\/lich-sale$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Lịch sale' })).toBeVisible();
  const views = page.getByRole('group', { name: 'Chế độ xem' });
  await expect(views.getByRole('button', { name: 'Tháng' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('grid', { name: 'Lịch tháng' })).toBeVisible();
  await expectNoHorizontalScroll(page);

  await views.getByRole('button', { name: 'Tuần' }).click();
  await expect(views.getByRole('button', { name: 'Tuần' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('grid', { name: 'Lịch tháng' })).toHaveCount(0);
  await expectNoHorizontalScroll(page);

  await views.getByRole('button', { name: 'Ngày' }).click();
  await expect(views.getByRole('button', { name: 'Ngày' })).toHaveAttribute('aria-pressed', 'true');
  await expectNoHorizontalScroll(page);

  // Đăng xuất về Landing
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('đúng giá');
  await expectNoHorizontalScroll(page);

  // Phiên đã hết: vào trang cần đăng nhập thì bị chuyển sang /login
  await page.goto('/tu-do');
  await expect(page).toHaveURL(/\/login/);
});
