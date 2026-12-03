import { Link } from 'react-router-dom';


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
