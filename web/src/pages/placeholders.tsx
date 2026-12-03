import { Link } from 'react-router-dom';

// Placeholder: Task 7-8 thay bằng trang thật (mỗi trang một file riêng).
function Heading({ children }: { children: string }) {
  return <h1 className="m-0 text-3xl font-semibold text-foreground">{children}</h1>;
}

export const Shelf = () => <Heading>Tủ đồ</Heading>;
export const ProductForm = () => <Heading>Thêm sản phẩm</Heading>;
export const ProductDetail = () => <Heading>Chi tiết sản phẩm</Heading>;
export const Calendar = () => <Heading>Lịch sale</Heading>;
export const SettingsPage = () => <Heading>Cài đặt</Heading>;

export function Landing() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-md text-center">
      <div className="flex flex-col items-center gap-md">
        <h1 className="m-0 text-4xl font-semibold text-foreground">GlowShelf</h1>
        <p className="m-0 text-muted-foreground">Tủ mỹ phẩm &amp; săn sale cho người thương</p>
        <div className="flex flex-wrap justify-center gap-sm">
          <Link
            to="/login"
            className="inline-flex min-h-touch items-center rounded-md bg-primary px-lg font-semibold text-on-primary"
          >
            Đăng nhập
          </Link>
          <Link
            to="/register"
            className="inline-flex min-h-touch items-center rounded-md border-2 border-primary px-lg font-semibold text-foreground"
          >
            Đăng ký
          </Link>
        </div>
      </div>
    </main>
  );
}
