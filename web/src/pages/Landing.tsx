import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { ArrowRight, BellRing, CalendarHeart, Check, Gem, TrendingDown } from 'lucide-react';
import { upcomingSaleEvents } from '@glowshelf/shared';
import { buttonClass } from '../components/Button';
import { HeroVisual } from '../components/HeroVisual';
import { Logo, LogoMark } from '../components/Logo';
import { SALE_KIND_LABELS } from '../lib/labels';
import { useMe } from '../lib/queries';
import { countdown, daysUntil, formatDateVi, todayVn } from '../lib/sale';

/*
 * Chuyển động (skill ui-ux-pro-max, domain gsap -> Framer Motion):
 *  - Scroll reveal "Standard": y 24 -> 0, 0.5s, power2.out ~ cubic-bezier(0.33, 1, 0.68, 1), stagger 80ms.
 *  - Lưới thẻ (MASTER "Stagger List"): back.out nhẹ, bật lố rất ít để vẫn "mềm", không gắt.
 *  - prefers-reduced-motion: bỏ qua hết, hiển thị trạng thái cuối ngay.
 */
const EASE_OUT: [number, number, number, number] = [0.33, 1, 0.68, 1];
const EASE_BACK: [number, number, number, number] = [0.34, 1.3, 0.64, 1];
const STAGGER = 0.08;

function useReveal() {
  const reduce = useReducedMotion();
  return useMemo(() => {
    const container: Variants = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : STAGGER } } };
    const item: Variants = reduce
      ? { hidden: { opacity: 1, y: 0 }, show: { opacity: 1, y: 0 } }
      : { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } } };
    const card: Variants = reduce
      ? item
      : { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_BACK } } };
    return { container, item, card, reduce };
  }, [reduce]);
}

function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-10 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-md px-md py-sm md:px-xl">
        <Link to="/" className="flex min-h-touch items-center" aria-label="GlowShelf - trang chủ">
          <Logo size="md" />
        </Link>
        {/* Header: link chữ yên tĩnh + nút viền nhỏ. Nút đặc (primary) duy nhất của màn hình nằm ở hero. */}
        <nav aria-label="Tài khoản" className="flex items-center gap-xs">
          {signedIn ? (
            <Link to="/tu-do" className={buttonClass('secondary', 'sm')}>
              Vào tủ đồ
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex min-h-touch items-center rounded-full px-md text-sm font-semibold text-foreground transition-colors duration-200 hover:text-primary-strong"
              >
                Đăng nhập
              </Link>
              <span className="hidden sm:contents">
                <Link to="/register" className={buttonClass('secondary', 'sm')}>
                  Đăng ký
                </Link>
              </span>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function HeroCtas({ signedIn }: { signedIn: boolean }) {
  if (signedIn) {
    return (
      <>
        <Link to="/tu-do" className={buttonClass('primary')}>
          Mở tủ đồ của bạn
          <ArrowRight aria-hidden="true" className="size-5" />
        </Link>
        <Link to="/lich-sale" className={buttonClass('secondary')}>
          Xem lịch sale
        </Link>
      </>
    );
  }
  return (
    <>
      <Link to="/register" className={buttonClass('primary')}>
        Bắt đầu miễn phí
        <ArrowRight aria-hidden="true" className="size-5" />
      </Link>
      <a href="#features-title" className={buttonClass('secondary')}>
        Xem cách hoạt động
      </a>
    </>
  );
}

function Hero({ signedIn }: { signedIn: boolean }) {
  const { container, item, reduce } = useReveal();
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-md px-md pb-sm pt-xl md:grid-cols-[1.1fr_0.9fr] md:gap-xl md:px-xl md:pb-3xl md:pt-3xl">
      <motion.div variants={container} initial={reduce ? false : 'hidden'} animate="show" className="flex flex-col items-start gap-lg">
        <motion.p variants={item} className="m-0 text-xs font-semibold uppercase tracking-[0.18em] text-primary-strong">
          Tủ mỹ phẩm &amp; săn sale
        </motion.p>
        {/* Tiêu đề không animate opacity: là phần tử LCP, phải hiện ngay ở first paint. */}
        <h1 className="m-0 font-heading text-5xl font-medium leading-[1.04] text-foreground sm:text-6xl lg:text-7xl">
          Mỗi món yêu thích, <em className="font-medium text-primary-strong">đúng giá</em> đẹp nhất.
        </h1>
        <motion.p variants={item} className="m-0 max-w-[40ch] text-base leading-relaxed text-muted-foreground md:text-lg">
          Lưu lại mỹ phẩm người thương đang dùng, dán link Shopee &amp; TikTok để GlowShelf canh giá, và nhận báo ngay khi chạm giá
          mong muốn hay vào mùa sale.
        </motion.p>
        <motion.div variants={item} className="flex flex-wrap gap-sm">
          <HeroCtas signedIn={signedIn} />
        </motion.div>
        <motion.ul variants={item} className="m-0 flex list-none flex-wrap gap-x-lg gap-y-xs p-0 text-sm text-muted-foreground">
          <li className="inline-flex items-center gap-xs">
            <Check aria-hidden="true" className="size-4 text-gold" />
            Miễn phí
          </li>
          <li className="inline-flex items-center gap-xs">
            <Check aria-hidden="true" className="size-4 text-gold" />
            Báo qua Telegram &amp; thông báo đẩy
          </li>
        </motion.ul>
      </motion.div>
      {/* Mobile: cảnh 3D để trống ~15% trên/dưới khung vuông -> kéo sát chữ và section sau (bỏ dải trống). */}
      <HeroVisual className="-my-lg max-w-[24rem] md:my-0 md:max-w-[32rem]" />
    </section>
  );
}

const FEATURES: { icon: typeof Gem; title: string; body: string }[] = [
  {
    icon: Gem,
    title: 'Lưu tủ đồ',
    body: 'Ghi lại món đang dùng, đã hết hay muốn mua, theo danh mục skincare, makeup, nước hoa…',
  },
  {
    icon: TrendingDown,
    title: 'Theo dõi giá Shopee/TikTok',
    body: 'Dán link sản phẩm, bot kiểm tra giá định kỳ và lưu lịch sử giá thành biểu đồ.',
  },
  {
    icon: BellRing,
    title: 'Báo sale qua Telegram & thông báo',
    body: 'Nhận tin khi giá giảm, chạm giá mục tiêu hoặc sắp tới ngày sale lớn, tôn trọng giờ im lặng.',
  },
];

function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div className="flex flex-col gap-xs">
      <p className="m-0 text-xs font-semibold uppercase tracking-[0.18em] text-primary-strong">{eyebrow}</p>
      <h2 id={id} className="m-0 scroll-mt-24 font-heading text-4xl font-semibold text-foreground md:text-5xl">
        {title}
      </h2>
    </div>
  );
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const { container, reduce } = useReveal();
  return (
    <motion.div
      variants={container}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Features() {
  const { item, card } = useReveal();
  return (
    <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-md pb-2xl pt-lg md:px-xl md:py-3xl">
      <Reveal className="flex flex-col gap-xl">
        <motion.div variants={item}>
          <SectionHeading id="features-title" eyebrow="Tính năng" title="Mọi thứ cho tủ đồ xinh của bạn" />
        </motion.div>
        <ul className="m-0 grid list-none gap-md p-0 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, i) => (
            <motion.li
              key={title}
              variants={card}
              className="relative flex flex-col gap-sm rounded-2xl border border-border bg-card p-lg transition-colors duration-200 hover:border-border-strong"
            >
              <span aria-hidden="true" className="absolute right-lg top-md font-heading text-3xl italic text-gold">
                0{i + 1}
              </span>
              <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary-strong">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <h3 className="m-0 mt-sm font-heading text-2xl font-semibold text-card-foreground">{title}</h3>
              <p className="m-0 leading-relaxed text-muted-foreground">{body}</p>
            </motion.li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

function UpcomingSales({ signedIn }: { signedIn: boolean }) {
  const { item, card } = useReveal();
  const today = todayVn();
  // Lịch sale cố định tính sẵn ở @glowshelf/shared: trang công khai, không cần gọi API.
  const events = useMemo(() => upcomingSaleEvents(today, 60).slice(0, 4), [today]);

  return (
    <section aria-labelledby="sales-title" className="border-y border-border bg-surface-sunken">
      <Reveal className="mx-auto flex max-w-6xl flex-col gap-xl px-md py-2xl md:px-xl md:py-3xl">
        <motion.div variants={item}>
          <SectionHeading id="sales-title" eyebrow="Lịch sale" title="Sắp tới trong 60 ngày" />
        </motion.div>
        {events.length === 0 ? (
          <motion.p variants={item} className="m-0 text-muted-foreground">
            Chưa có đợt sale lớn nào trong 60 ngày tới.
          </motion.p>
        ) : (
          <ol className="m-0 grid list-none gap-md p-0 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((e) => (
              <motion.li key={`${e.date}-${e.name}`} variants={card} className="flex flex-col gap-xs rounded-2xl border border-border bg-card p-lg">
                <span className="flex items-center gap-sm text-sm font-semibold text-gold">
                  <CalendarHeart aria-hidden="true" className="size-4" />
                  {countdown(daysUntil(e.date, today))}
                </span>
                <span className="font-heading text-2xl font-semibold text-card-foreground">{e.name}</span>
                <span className="text-sm text-muted-foreground">
                  {formatDateVi(e.date)} · {SALE_KIND_LABELS[e.kind] ?? 'Sự kiện'}
                </span>
              </motion.li>
            ))}
          </ol>
        )}
        <motion.div variants={item}>
          <Link to={signedIn ? '/lich-sale' : '/register'} className={buttonClass('secondary')}>
            {signedIn ? 'Xem lịch sale của bạn' : 'Nhận nhắc lịch sale'}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </motion.div>
      </Reveal>
    </section>
  );
}

function ClosingCta({ signedIn }: { signedIn: boolean }) {
  const { item } = useReveal();
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-6xl px-md py-2xl md:px-xl md:py-3xl">
      <Reveal className="hero-glow flex flex-col items-center gap-lg rounded-2xl border border-border px-lg py-2xl text-center md:py-3xl">
        <motion.span variants={item}>
          <LogoMark className="size-12" />
        </motion.span>
        <motion.h2 variants={item} id="cta-title" className="m-0 max-w-[22ch] font-heading text-4xl font-semibold text-foreground md:text-5xl">
          Săn sale thông minh, <em className="font-medium text-primary-strong">không bỏ lỡ</em> món yêu thích
        </motion.h2>
        <motion.div variants={item}>
          <Link to={signedIn ? '/tu-do' : '/register'} className={buttonClass('primary')}>
            {signedIn ? 'Mở tủ đồ của bạn' : 'Tạo tủ đồ miễn phí'}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </motion.div>
      </Reveal>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-sm px-md py-xl text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:px-xl">
        <Logo size="sm" />
        <p className="m-0">Tủ mỹ phẩm &amp; săn sale cho người thương · © {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}

export function Landing() {
  const me = useMe();
  // Đang tải hoặc lỗi -> coi như khách (nút cùng kích thước, không nhảy layout đáng kể).
  const signedIn = Boolean(me.data);

  return (
    <div className="min-h-dvh overflow-x-clip bg-background">
      <SiteHeader signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <Features />
        <UpcomingSales signedIn={signedIn} />
        <ClosingCta signedIn={signedIn} />
      </main>
      <SiteFooter />
    </div>
  );
}
