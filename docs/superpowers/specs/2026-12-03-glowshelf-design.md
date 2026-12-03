# GlowShelf — tủ mỹ phẩm & bot săn sale (design)

> Tên dự án: **GlowShelf** — phụ đề: "Tủ mỹ phẩm & săn sale cho người thương". Bot Telegram dự kiến `@GlowShelfBot` (hoặc biến thể còn trống).

## Context
Người dùng muốn một web lưu lại mỹ phẩm người yêu đang dùng/muốn mua, kèm link mua (chủ yếu **Shopee, TikTok Shop**), và **bot báo khi sale** để săn. Mở rộng cho nhiều người (có đăng nhập). UI hiện đại, responsive mobile/tablet, animation đẹp, 3D bằng Three.js, thiết kế theo skill **ui-ux-pro-max**.
Thư mục `D:\notemipham` hiện trống (chỉ có `SKILL.md` của skill, thiếu `scripts/` và data) → dự án làm mới từ đầu.

### Quyết định đã chốt với người dùng
- Nhiều người dùng, có auth · DB **MongoDB** · FE **React**
- Thông báo: **Telegram bot + Web Push**
- Hosting miễn phí: **Vercel** (web + API) · **MongoDB Atlas free** (thay Supabase vì chọn MongoDB) · **GitHub Actions** chạy bot
- Bot giá: **Kết hợp** — Shopee qua **Shopee Affiliate Open API** (cần đăng ký affiliate), TikTok Shop quét Playwright *best-effort*, cộng **lịch sale lớn + giá mục tiêu** (luôn hoạt động)

### Quyết định do mình chọn (có thể sửa)
Vite + React + TypeScript, Tailwind CSS, Framer Motion (UI motion), React Three Fiber + drei (3D), TanStack Query, React Router, vite-plugin-pwa (cài app + push). API là Vercel serverless functions (Node/TS) + Mongoose. Auth: email/mật khẩu (bcrypt) + JWT trong cookie httpOnly; Google login để sau. Validate bằng Zod dùng chung FE/BE.

## Bước 0 — Cài skill thiết kế
- Clone `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git` vào thư mục tạm, copy phần skill (SKILL.md, `scripts/`, data, `references/`) vào `.claude/skills/ui-ux-pro-max/`; xoá `D:\notemipham\SKILL.md` lẻ sau khi đã chuyển.
- Chạy (python -I, từ ngoài thư mục skill):
  - `search.py "beauty cosmetics personal tracker mobile" --design-system --motion 7 --persist -p "GlowShelf" --output-dir D:\notemipham`
  - `--stack react`, `--stack threejs`, `--domain gsap`/`ux` khi cần.
- Kết quả lưu ở `design-system/glowshelf/MASTER.md` → nguồn chuẩn cho màu, font, spacing, motion. Cuối cùng chạy checklist trong `references/pro-rules.md`.

## Cấu trúc repo
```
notemipham/
  web/            Vite React app (src/pages, components, three/, hooks, lib/api)
  api/            Vercel functions: auth/, products/, links/, alerts/, push/, telegram/webhook, calendar
  shared/         Zod schemas + types + url parsers (dùng chung web/api/worker)
  worker/         Bot giá: run.ts, sources/shopee-affiliate.ts, sources/tiktok-playwright.ts, notify/telegram.ts, notify/webpush.ts
  .github/workflows/price-bot.yml   cron mỗi 3h + workflow_dispatch
  vercel.json, package.json (npm workspaces), .env.example
```

## Dữ liệu (MongoDB)
- **User**: email, passwordHash, name, telegramChatId?, telegramLinkToken?, settings (giờ im lặng, kênh thông báo)
- **Product**: userId, name, brand, category (skincare/makeup/body/hair/perfume), imageUrl, status (`dang-dung` / `het` / `muon-mua`), rating, notes, openedAt, expiryAt, tags
- **ProductLink**: productId, userId, platform (`shopee`/`tiktok`/`other`), url, ids đã parse (shopId/itemId), targetPrice?, alertOnAnyDrop, lastPrice, lowestPrice, lastCheckedAt, trackStatus (`ok`/`blocked`/`unsupported`)
- **PriceSnapshot**: linkId, price, originalPrice, discountPct, checkedAt (TTL 180 ngày)
- **PushSubscription**: userId, endpoint, keys
- **Notification**: userId, linkId, type (`price-drop`/`target-hit`/`sale-event`), sentAt (để không báo trùng)
- **SaleEvent**: seed sẵn ngày đôi (1.1 … 12.12), ngày lương 15 và 25, Black Friday, Tết; người dùng thêm được

## Bot giá (worker, GitHub Actions)
1. Lấy các ProductLink đang theo dõi, gom theo platform.
2. **Shopee**: gọi Affiliate Open API GraphQL `productOfferV2` (header ký SHA256 từ appId + timestamp + payload + secret) theo itemId/shopId → giá, giá gốc, % giảm. Giới hạn tốc độ + retry.
3. **TikTok Shop**: Playwright chromium headless mở link, đọc giá từ JSON-LD hoặc DOM; lỗi hoặc captcha thì đặt `trackStatus=blocked`, không làm hỏng cả lượt chạy.
4. Ghi PriceSnapshot rồi đánh giá luật: chạm giá mục tiêu · giảm ≥ X% so với giá thấp nhất 30 ngày · có sale event vào ngày mai (nhắc cả những link không quét được).
5. Gửi Telegram (`sendMessage` kèm ảnh + nút "Mua ngay") và Web Push (`web-push`, VAPID); dedupe qua Notification.
- Logic đánh giá luật là hàm thuần trong `worker/rules.ts`, có unit test.

## Telegram
Bot tạo qua BotFather. Trang Cài đặt có nút "Kết nối Telegram" → mở `t.me/<bot>?start=<token>` → webhook `api/telegram/webhook` khớp token và lưu chatId. Lệnh `/list` và `/stop`.

## Màn hình (mobile-first, bottom nav ≤ 5 trên mobile, sidebar trên tablet/desktop)
1. **Landing**: hero 3D (React Three Fiber) với chai serum/son/nước hoa dựng từ primitive + `MeshPhysicalMaterial` (transmission, iridescence) trôi nổi, xoay theo con trỏ hoặc gyro, ánh sáng pastel; scroll reveal các tính năng.
2. **Đăng nhập / Đăng ký**.
3. **Tủ đồ** (dashboard): lưới card mỹ phẩm, lọc theo trạng thái/danh mục, tìm kiếm, badge "Đang sale -30%", layout animation khi lọc.
4. **Thêm/Sửa mỹ phẩm**: dán link → tự nhận diện sàn; nhập tên, ảnh, ghi chú, giá mục tiêu; form theo từng bước.
5. **Chi tiết**: ảnh, ghi chú, các link, biểu đồ lịch sử giá (Recharts), nút bật/tắt theo dõi.
6. **Lịch sale**: lịch hoặc timeline các đợt sale lớn kèm đếm ngược.
7. **Cài đặt**: Telegram, Web Push, giờ im lặng, hồ sơ.
- 3D chỉ tải lazy (`React.lazy` + Suspense); khi `prefers-reduced-motion` hoặc máy yếu thì giảm DPR hoặc thay bằng ảnh tĩnh. Empty state có một vật thể 3D nhỏ.
- Tuân theo ưu tiên của skill: contrast 4.5:1, vùng chạm 44px, CLS < 0.1, dùng icon SVG (Lucide), không dùng emoji làm icon.

## Thứ tự triển khai
1. Bước 0 (skill + design system) → scaffold monorepo, Tailwind với token lấy từ MASTER.md.
2. `shared/` schemas + parser URL Shopee/TikTok (có test).
3. API: auth → products/links CRUD → calendar → push subscribe → telegram webhook.
4. Web: layout, nav, các trang 2–7, PWA + service worker push.
5. Hero 3D + animation polish.
6. Worker + rules + notify; workflow GitHub Actions.
7. Deploy: Vercel + Atlas + secrets; README hướng dẫn đăng ký Shopee Affiliate, BotFather, sinh khóa VAPID.

## Kiểm thử
- Vitest: parser URL, rules đánh giá giá, ký request Shopee, auth handlers (dùng mongodb-memory-server).
- `npm run worker -- --dry-run` local: in ra giá lấy được và các thông báo dự kiến, không gửi thật; sau đó gửi thử một tin Telegram/push thật cho tài khoản test.
- Playwright e2e trên viewport iPhone, iPad và desktop: đăng ký → thêm mỹ phẩm từ link → thấy trong tủ đồ → bật push.
- Lighthouse (mobile) cho Performance/Accessibility; chạy checklist `pro-rules.md` của skill.
- Chạy `vercel dev` để kiểm tra toàn bộ local trước khi deploy.

## Rủi ro cần biết
- Shopee Affiliate API cần duyệt tài khoản. Trong lúc chờ, link Shopee chỉ được nhắc theo lịch sale và giá mục tiêu (nhập tay giá hiện tại).
- TikTok Shop có thể chặn IP của GitHub Actions, nên coi đây là tính năng phụ.
- Web Push trên iOS chỉ chạy khi đã "Thêm vào màn hình chính" (PWA).
