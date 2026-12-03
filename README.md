# GlowShelf

**Tủ mỹ phẩm & săn sale cho người thương.**

GlowShelf là web app (PWA) nhiều người dùng để lưu lại mỹ phẩm đang dùng / muốn mua, gắn link mua (Shopee, TikTok Shop), theo dõi giá và nhận báo qua Telegram hoặc thông báo đẩy khi chạm giá mong muốn, khi giá giảm mạnh hay trước các đợt sale lớn.

## Tính năng

- **Tủ đồ**: tên, thương hiệu, danh mục, trạng thái (đang dùng / hết / muốn mua), ảnh, ghi chú, hạn sử dụng. Tìm kiếm, lọc theo trạng thái và danh mục, ô tổng quan (đang sale, đang theo dõi giá, tổng đang giảm).
- **Thêm sản phẩm 3 bước**: dán link Shopee / TikTok Shop (tự nhận diện sàn, tự theo link rút gọn) → thông tin → theo dõi giá (giá mục tiêu, giá hiện tại nhập tay, báo khi giảm bất kỳ).
- **Chi tiết sản phẩm**: các link đang theo dõi, giá hiện tại / thấp nhất / mục tiêu, biểu đồ lịch sử giá 90 ngày.
- **Lịch sale** dạng lịch thật (Tháng / Tuần / Ngày): ngày sale lớn (1.1 … 12.12, ngày lương, Black Friday, Tết), sự kiện riêng của bạn, ngày hết hạn sản phẩm; đếm ngược tới đợt sale gần nhất. Dùng được hoàn toàn bằng bàn phím.
- **Bot giá** chạy mỗi 3 giờ trên GitHub Actions: Shopee qua Affiliate Open API, TikTok Shop quét trang best-effort.
- **Thông báo** qua Telegram bot và Web Push (PWA, cài lên màn hình chính). Có giờ im lặng, chống spam.
- **Giao diện Rose Noir**: tối, hồng phấn + vàng champagne trên nền mận đen, font Cormorant Garamond + Manrope; mobile-first (bottom nav trên điện thoại, sidebar từ 768px); hero 3D (Three.js) có ảnh tĩnh thay thế; tôn trọng `prefers-reduced-motion`.

## Ảnh chụp màn hình

| Trang chủ (điện thoại) | Tủ đồ (điện thoại) |
|---|---|
| ![Trang chủ GlowShelf trên điện thoại](docs/screenshots/landing-mobile.jpg) | ![Tủ đồ trên điện thoại](docs/screenshots/tu-do-mobile.jpg) |

| Chi tiết sản phẩm (máy tính) | Lịch sale (máy tính) |
|---|---|
| ![Chi tiết sản phẩm](docs/screenshots/chi-tiet-desktop.jpg) | ![Lịch sale dạng tháng](docs/screenshots/lich-sale-desktop.jpg) |

Ảnh chụp từ dữ liệu demo (`npm run dev:local`), lưu dạng JPEG nhỏ trong `docs/screenshots/`.

## Công nghệ

| Phần | Công nghệ |
|------|-----------|
| Web | React 19 + Vite 8 + TypeScript, Tailwind CSS v4, Framer Motion (`motion`), React Three Fiber, TanStack Query, React Hook Form + Zod, Recharts, lucide-react, vite-plugin-pwa (service worker + Web Push), font tự host `@fontsource` |
| API | Hono + Mongoose (MongoDB Atlas), JWT (jose) trong cookie, chạy trên Vercel Functions (Node.js) |
| Bot giá | Node/TypeScript (tsx) trên GitHub Actions, Playwright Chromium cho TikTok, `web-push` |
| Dùng chung | `@glowshelf/shared`: Zod schema, enum, parser URL, định dạng giá, lịch sale |
| Kiểm thử | Vitest (+ Testing Library, mongodb-memory-server), Playwright e2e, Lighthouse |

## File nào ở đâu

```
GlowShelf/
├─ shared/src/          Dùng chung web + server + bot: enums.ts, schemas.ts (Zod), parseUrl.ts, price.ts (formatVnd), saleCalendar.ts
├─ server/src/          API Hono
│  ├─ app.ts            createApp(): gắn mọi route dưới /api
│  ├─ db.ts             kết nối MongoDB (cache trên globalThis)
│  ├─ auth/session.ts   JWT + cookie gs_session, middleware requireUser
│  ├─ models/           7 model Mongoose (User, Product, ProductLink, PriceSnapshot, SaleEvent, PushSubscription, Notification)
│  ├─ routes/           auth, products, links, calendar, settings, push, telegram
│  ├─ lib/              resolveUrl (link rút gọn), telegram (gửi tin)
│  ├─ dev.ts            server dev (npm run dev / dev:local / e2e:api)
│  └─ dev/              Mongo nhúng (.data/mongo), seed tài khoản demo
├─ api/index.ts         Điểm vào Vercel Function duy nhất (gọi createApp)
├─ web/
│  ├─ index.html, vite.config.ts (PWA, proxy /api)
│  ├─ public/           favicon, icon PWA (npm run gen:icons -w web)
│  └─ src/
│     ├─ pages/         Landing, Login, Register, Shelf (Tủ đồ), ProductForm, ProductDetail, Calendar, Settings
│     ├─ components/    AppShell, Sidebar, BottomNav, Button, Field, Modal, ProductCard, SaleCalendar, PriceChart...
│     ├─ lib/           api.ts, queries.ts (TanStack Query), labels, sale, push, calendarDates...
│     ├─ three/         cảnh 3D (chunk lazy riêng)
│     ├─ styles/        tokens.css (màu/spacing), index.css (Tailwind), fonts.css (font tự host)
│     └─ sw.ts          service worker (precache + push)
├─ worker/src/          Bot giá: run.ts (CLI), rules.ts, sources/ (Shopee, TikTok), notify/webpush.ts
├─ e2e/                 Playwright: main-flow.spec.ts (cấu hình ở playwright.config.ts)
├─ design-system/       Design system Rose Noir (MASTER.md, tokens.css, tokens.json)
├─ docs/                Spec, plan, ảnh chụp màn hình
├─ .github/workflows/   price-bot.yml (cron bot giá)
├─ vercel.json          Cấu hình deploy Vercel
└─ .env.example         Danh sách biến môi trường
```

## Chạy nhanh (không cần cài MongoDB)

Yêu cầu: Node 24+, npm 11+.

```bash
git clone https://github.com/congpx-udu/GlowShelf.git
cd GlowShelf
npm install
npm run dev:local
```

Mở `http://localhost:5173` (nếu cổng 5173 bận, Vite tự chuyển sang 5174: xem dòng `Local:` trong terminal) và đăng nhập tài khoản demo:

| Email | Mật khẩu |
|-------|----------|
| `demo@glowshelf.vn` | `GlowShelf@2026` |

- `dev:local` chạy cùng lúc API (`http://localhost:3000`) và Vite. Không cần `.env`: MongoDB được nhúng sẵn (lần đầu tải mongod ~100MB), dữ liệu lưu ở `.data/mongo` nên còn nguyên sau khi tắt/mở lại. Lệnh này **luôn** dùng Mongo nhúng và bỏ qua `MONGODB_URI` (để tài khoản demo mật khẩu công khai không bao giờ bị tạo trên DB thật).
- Tài khoản demo có 8 món mỹ phẩm, 30 ngày lịch sử giá, 2 sự kiện riêng. Tạo lại phần thiếu: `npm run seed:demo` (chạy lại không bị nhân đôi; từ chối DB không phải localhost trừ khi đặt `ALLOW_REMOTE_SEED=1`).
- Thiếu `JWT_SECRET` / `APP_URL` thì dùng giá trị dev cố định (in cảnh báo). Không bao giờ áp dụng khi `NODE_ENV=production`.
- Đã tự chạy Vite ở terminal khác: chỉ cần `npm run dev:local:api`.
- Chạy bản thứ hai song song (vd. một git worktree): `PORT=3100 API_PORT=3100 WEB_PORT=5190 LOCAL_MONGO_PORT=27127 npm run dev:local` (`PORT` = cổng API, `API_PORT` = đích proxy `/api` của Vite, `WEB_PORT` = cổng Vite, `LOCAL_MONGO_PORT` = cổng Mongo nhúng; mặc định 3000/3000/5173/27027).
- Tắt: `Ctrl+C`. Làm lại từ đầu: tắt rồi xoá thư mục `.data/`.

Dùng DB thật (Atlas) khi chạy local: `cp .env.example .env`, điền `MONGODB_URI`..., rồi mở 2 terminal `npm run dev -w server` và `npm run dev -w web`.

## Lệnh

| Lệnh | Tác dụng |
|------|----------|
| `npm run dev:local` | API + web, Mongo nhúng, tài khoản demo (xem trên) |
| `npm run dev:local:api` | Chỉ API của `dev:local` |
| `npm run seed:demo` | Tạo tài khoản demo + dữ liệu mẫu (idempotent) |
| `npm run dev -w server` | API dev `http://localhost:3000` với `MONGODB_URI` trong `.env` |
| `npm run dev -w web` | Web dev `http://localhost:5173`, proxy `/api` → `localhost:3000` (đổi bằng `WEB_PORT`, `API_PORT`) |
| `npm run build -w web` | Typecheck + build production vào `web/dist` |
| `npm run preview -w web` | Xem bản build (`vite preview`, cổng 4173, proxy `/api` như dev) |
| `npm run typecheck` | Kiểm tra kiểu toàn repo (shared, server, worker, web, api, e2e) |
| `npm test` | Unit test (Vitest) |
| `npm run e2e` | Playwright e2e trên iPhone 13, iPad (gen 7), Desktop Chrome |
| `npm run bot -- --dry-run` | Bot giá 1 lượt, in report chi tiết từng link (không ghi DB, không gửi) |
| `npm run bot` | Bot giá chạy thật; chỉ in 1 dòng tóm tắt (log GitHub Actions không lộ sản phẩm/giá/user). Thêm `-- --verbose` để in chi tiết |

## Biến môi trường

Chỉ có **một** file `.env` ở gốc repo (sao chép từ `.env.example`), dùng chung cho server, bot và web (Vite đọc `VITE_*` từ gốc nhờ `envDir`; không tạo `web/.env`). **Không bao giờ commit `.env`.** Trên Vercel và GitHub Actions đặt qua giao diện Environment Variables / Secrets.

| Biến | Là gì | Lấy ở đâu | Cần cho |
|------|-------|-----------|---------|
| `MONGODB_URI` | Chuỗi kết nối MongoDB | MongoDB Atlas → cluster → **Connect** → **Drivers** → copy `mongodb+srv://...`, thay `<password>`, thêm tên DB trước `?` (vd. `.../glowshelf?retryWrites=true&w=majority`) | Vercel, bot (GitHub Actions) |
| `JWT_SECRET` | Khoá ký phiên đăng nhập (HS256), dài ngẫu nhiên | Tự sinh: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` | Vercel |
| `APP_URL` | URL gốc của app, không có `/` cuối (bot dùng cho link trong tin nhắn; bạn dùng nó trong lệnh `setWebhook`) | Vd. `https://glowshelf.vercel.app` (local: `http://localhost:5173`) | Bot (GitHub Actions). API trên Vercel không đọc biến này |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram | Chat với [@BotFather](https://t.me/BotFather) → `/newbot` → đặt tên → nhận token. Lỡ lộ token: `/revoke` trong BotFather để cấp token mới, rồi cập nhật ở mọi nơi | Vercel, bot (GitHub Actions) |
| `TELEGRAM_BOT_USERNAME` | Username bot (không có `@`), để tạo link kết nối | Username bạn đặt ở BotFather, vd. `GlowShelfBot` | Vercel |
| `TELEGRAM_WEBHOOK_SECRET` | Chuỗi bí mật Telegram gửi kèm mỗi webhook (header `X-Telegram-Bot-Api-Secret-Token`) | Tự sinh (chỉ chữ, số, `_`, `-`; 1–256 ký tự): `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | Vercel |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Cặp khoá Web Push (chỉ bot gửi push) | `npx web-push generate-vapid-keys` (sinh 1 lần, giữ nguyên về sau; đổi khoá thì mọi thiết bị phải bật lại thông báo). **Không** đặt `VAPID_PRIVATE_KEY` trên Vercel | Bot (GitHub Actions) |
| `VAPID_SUBJECT` | Liên hệ của người gửi push | `mailto:email-cua-ban@example.com` | Bot (GitHub Actions) |
| `VITE_VAPID_PUBLIC_KEY` | Khoá công khai VAPID cho web, **cùng giá trị** `VAPID_PUBLIC_KEY` | Như trên. Biến `VITE_*` được nhúng lúc build: đổi xong phải redeploy | Vercel (lúc build) |
| `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET` | Khoá Shopee Affiliate Open API để bot lấy giá Shopee | Xem mục Shopee Affiliate bên dưới. Thiếu thì link Shopee hiện "chưa hỗ trợ" (vẫn nhập giá tay được) | Bot (GitHub Actions) |

Biến chỉ dùng khi dev: `PORT`, `API_PORT`, `WEB_PORT`, `LOCAL_MONGO_PORT` (cổng), `ALLOW_REMOTE_SEED=1` (cho phép `seed:demo` vào DB từ xa), `E2E_API_PORT` / `E2E_WEB_PORT` (cổng e2e, mặc định 3210 / 5210).

**Shopee Affiliate:** đăng ký tại [affiliate.shopee.vn](https://affiliate.shopee.vn) (cần tài khoản Shopee đã xác minh), chờ duyệt, rồi vào mục **Open API** để lấy App ID và Secret. Bot gọi `https://open-api.affiliate.shopee.vn/graphql` (`productOfferV2`), chữ ký `SHA256(appId + timestamp + body + secret)`. Link "Mua ngay" trong tin Telegram dùng link affiliate (`offerLink`) nếu API trả về. Giới hạn: chỉ lấy được sản phẩm có trong chương trình affiliate; tài khoản chưa được duyệt Open API thì chưa có khoá.

**TikTok Shop:** không có API công khai, bot mở trang bằng Playwright (best-effort). TikTok hay trả captcha cho IP máy chủ (GitHub Actions), khi đó link hiện "blocked" và bạn nhập giá tay.

## Quy trình git (nhánh theo tính năng)

Remote `origin = https://github.com/congpx-udu/GlowShelf.git`, nhánh chính `main`. Mỗi việc làm trên một nhánh riêng `feature/NN-<tên-ngắn>`.

```bash
# 1. Tạo nhánh từ main mới nhất
git checkout main
git pull origin main
git checkout -b feature/11-ten-tinh-nang

# 2. Sửa code, kiểm tra (xem mục Kiểm thử), rồi commit (Conventional Commits: feat:, fix:, test:, docs:, chore:)
git status
git add duong/dan/file-da-sua
git commit -m "feat: mô tả ngắn"

# 3. Đẩy nhánh lên GitHub
git push -u origin feature/11-ten-tinh-nang

# 4. Gộp vào main (giữ lịch sử nhánh) rồi đẩy main
git checkout main
git pull origin main
git merge --no-ff feature/11-ten-tinh-nang
git push origin main
```

Xem nhánh và lịch sử:

```bash
git branch            # nhánh trên máy (* là nhánh hiện tại)
git branch -a         # cả nhánh trên GitHub (remotes/origin/...)
git log --oneline --graph --all --decorate   # cây lịch sử mọi nhánh
```

Không commit `.env*` (trừ `.env.example`), `node_modules`, `dist`, `.data`, `.vercel`, `.superpowers/`.

## Kiểm thử

| Loại | Lệnh | Ghi chú |
|------|------|---------|
| Kiểu | `npm run typecheck` | shared, server, worker (`tsc -b`), web, api, e2e |
| Unit | `npm test` | Vitest: shared, server + worker (mongodb-memory-server, lần đầu tải mongod), web (jsdom + Testing Library). Chạy riêng: `npx vitest run server` / `web` / `worker` |
| Build | `npm run build -w web` | Phải có chunk `three-*.js` tách riêng |
| E2E | `npm run e2e` | Lần đầu: `npx playwright install chromium webkit`. Tự bật API (Mongo **in-memory**, DB trống mỗi lần, không đụng `.data`) ở cổng 3210 và Vite ở 5210, rồi chạy luồng chính trên **iPhone 13**, **iPad (gen 7)** (WebKit) và **Desktop Chrome**: đăng ký → tủ trống → thêm sản phẩm từ link Shopee với giá nhập tay → card hiện giá ₫ → chi tiết có biểu đồ → lịch sale Tháng/Tuần/Ngày → đăng xuất về trang chủ; trang nào cũng kiểm tra không cuộn ngang. Xem báo cáo: `npx playwright show-report` |
| Lighthouse | xem dưới | Mục tiêu mobile: Accessibility ≥ 95, Performance ≥ 80, CLS < 0.1 |
| Bot | `npm run bot -- --dry-run` | Cần `MONGODB_URI` (vd. đang chạy `dev:local` thì `MONGODB_URI=mongodb://127.0.0.1:27027/glowshelf`); in report JSON, không ghi DB, không gửi |

Lighthouse (bản build, mobile):

```bash
npm run build -w web
npm run dev:local:api                 # terminal 1: API + dữ liệu demo
npm run preview -w web                # terminal 2: http://localhost:4173
npx lighthouse http://localhost:4173/ --only-categories=performance,accessibility --view
# Trang cần đăng nhập: đăng nhập demo trong trình duyệt, copy cookie gs_session (DevTools → Application → Cookies) rồi
npx lighthouse http://localhost:4173/tu-do --extra-headers="{\"Cookie\":\"gs_session=<giá trị>\"}" --view
```

## Deploy (Vercel + MongoDB Atlas + GitHub Actions)

Kiến trúc: Vercel phục vụ web tĩnh (`web/dist`) và một Function Node.js `api/index.ts` cho mọi đường dẫn `/api/*`; MongoDB Atlas (gói free M0) lưu dữ liệu; GitHub Actions chạy bot giá mỗi 3 giờ.

### 1. MongoDB Atlas

1. Tạo tài khoản tại [mongodb.com/atlas](https://www.mongodb.com/atlas) → tạo cluster **M0 (Free)**, chọn vùng gần Việt Nam (vd. Singapore).
2. **Database Access** → **Add New Database User**: đặt user + mật khẩu mạnh (quyền *Read and write to any database*).
3. **Network Access** → **Add IP Address** → `0.0.0.0/0` (Vercel và GitHub Actions không có IP cố định).
4. **Connect** → **Drivers** → copy chuỗi `mongodb+srv://...`, thay `<password>`, thêm `/glowshelf` trước dấu `?`. Đây là `MONGODB_URI`.

### 2. Bot Telegram

1. Chat [@BotFather](https://t.me/BotFather) → `/newbot` → nhận `TELEGRAM_BOT_TOKEN`, nhớ username (`TELEGRAM_BOT_USERNAME`).
2. Sinh `TELEGRAM_WEBHOOK_SECRET` (lệnh ở bảng biến môi trường).
3. Không dán token vào chat/issue/commit. Lỡ lộ: `/revoke` trong BotFather, cập nhật token trên Vercel + GitHub, đặt lại webhook (bước 5).

### 3. Khoá Web Push

```bash
npx web-push generate-vapid-keys
```

Public key → `VITE_VAPID_PUBLIC_KEY` (Vercel, nhúng vào web lúc build) **và** `VAPID_PUBLIC_KEY` (GitHub Actions); private key → `VAPID_PRIVATE_KEY` (**chỉ** GitHub Actions, không đặt trên Vercel); `VAPID_SUBJECT=mailto:email-cua-ban@example.com` (GitHub Actions).

### 4. Vercel

1. Đẩy code lên GitHub (nhánh `main`).
2. Vào [vercel.com](https://vercel.com) → **Add New… → Project** → **Import** repo `GlowShelf`.
3. Giữ **Root Directory** là gốc repo. Framework, lệnh cài/build và thư mục output lấy từ `vercel.json` (`npm ci`, `npm run build -w web`, `web/dist`), không cần sửa.
4. **Environment Variables** (Production, và Preview nếu muốn): `MONGODB_URI`, `JWT_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `VITE_VAPID_PUBLIC_KEY`. Chỉ có vậy: khoá VAPID riêng tư, Shopee và `APP_URL` thuộc về bot (bước 6). Đổi `VITE_VAPID_PUBLIC_KEY` thì phải **Redeploy** (nhúng lúc build).
5. **Deploy**. Từ đó mỗi lần push `main` Vercel tự deploy; nhánh khác thành bản Preview. Domain `https://<tên>.vercel.app` chính là `APP_URL` cho bot và lệnh webhook.

`vercel.json` làm gì: rewrite `/api/(.*)` → Function `/api` (Hono định tuyến theo đường dẫn gốc), mọi đường dẫn khác → `/index.html` (SPA; file tĩnh có thật được phục vụ trước), `maxDuration` 30 giây cho API, cache dài cho `/assets/*` và không cache `sw.js`.

### 5. Đặt webhook Telegram (sau khi deploy)

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://<tên>.vercel.app/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
# Kiểm tra:
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
```

`secret_token` phải trùng `TELEGRAM_WEBHOOK_SECRET` trên Vercel, nếu không webhook luôn trả 401. Đổi domain, token hoặc secret thì chạy lại lệnh này.

### 6. Secrets cho bot (GitHub Actions)

GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**, thêm: `MONGODB_URI`, `APP_URL`, `TELEGRAM_BOT_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET`. Workflow `.github/workflows/price-bot.yml` chạy mỗi 3 giờ (cron `0 */3 * * *`, giờ UTC); chạy thử ngay: tab **Actions → price-bot → Run workflow**. Thiếu khoá nào thì phần đó được bỏ qua, bot vẫn chạy hết lượt.

**Lưu ý: GitHub tự tắt workflow theo lịch (cron) khi repo không có hoạt động (commit/push) trong 60 ngày** (repo công khai) và gửi email báo trước. Khi đó bot ngừng chạy dù web vẫn hoạt động. Bật lại: tab **Actions → price-bot → Enable workflow** (hoặc `gh workflow enable price-bot.yml`), rồi **Run workflow** một lần để kiểm tra. Để tránh bị tắt, thỉnh thoảng commit/push lên repo.

### 7. Kiểm tra sau deploy

1. Mở `https://<tên>.vercel.app/` → trang chủ hiện. Mở `https://<tên>.vercel.app/api/auth/me` → `{"error":"unauthorized"}` (401) nghĩa là API + DB sẵn sàng (500 → xem **Vercel → Logs**, thường do `MONGODB_URI` hoặc Network Access).
2. Đăng ký tài khoản, thêm 1 sản phẩm, tải lại trang `/tu-do` (không bị 404 → rewrite SPA đúng).
3. **Cài đặt → Kết nối Telegram** → mở bot, bấm **Start** → quay lại tải lại trang, app báo đã kết nối.
4. **Cài đặt → Thông báo đẩy → Thông báo trên thiết bị này** (iPhone: mở Safari → Chia sẻ → **Thêm vào Màn hình chính**, mở app từ màn hình chính rồi mới bật được).
5. GitHub **Actions → price-bot → Run workflow** → log có dòng `[bot] links=… ok=… notified=…`, không lỗi.

## Bot giá (worker)

Mỗi lượt (`worker/src/run.ts`):

1. Lấy mọi link đang theo dõi hỗ trợ được (Shopee có `shopId`/`itemId`, TikTok có id sản phẩm).
2. Lấy giá: Shopee qua Affiliate Open API (tuần tự, cách 1 giây); TikTok bằng Playwright Chromium headless (tối đa 2 trang song song).
3. Giá hợp lệ: ghi lịch sử giá, cập nhật giá hiện tại/thấp nhất, rồi xét luật **chạm giá mục tiêu** (giá ≤ mục tiêu) và **giảm giá** (giá ≤ thấp nhất 30 ngày × (1 − ngưỡng%)). Không lấy được giá (captcha, lỗi mạng, giá 0): không ghi, không báo, chỉ đánh dấu `blocked`. Giá thấp hơn 40% giá lần trước bị coi là đáng ngờ (vd. đọc nhầm giá sản phẩm gợi ý): lượt đó bỏ qua, chỉ nhận khi lượt sau ra cùng giá (±2%). TikTok chỉ lấy giá nằm trong dữ liệu của đúng id sản phẩm trong link.
4. Sự kiện sale **ngày mai** (giờ VN): ai có món "muốn mua" hoặc đặt giá mục tiêu nhận 1 tin.
5. Gửi qua Telegram và Web Push. Cùng link chỉ báo lại sau 24h hoặc khi giá thấp hơn lần trước; trong giờ im lặng (hoặc khi mọi kênh gửi lỗi) thì để lượt sau, và mốc "30 ngày" được giữ lại nên giá giảm tiếp trong đêm vẫn được báo đúng mức giảm vào buổi sáng.
6. Log: lượt thường chỉ in 1 dòng tóm tắt (số link theo trạng thái, số cảnh báo đã gửi theo loại); `--dry-run`/`--verbose` mới in chi tiết.

## Xử lý sự cố

| Triệu chứng | Cách xử lý |
|-------------|-----------|
| `Cổng 3000 đang bận` / cổng 5173 bận | Có app khác đang chạy. Tắt nó, hoặc đổi cổng: `PORT=3100 API_PORT=3100 WEB_PORT=5190 npm run dev:local`. Windows xem ai giữ cổng: `netstat -ano \| findstr :3000` rồi `taskkill /PID <pid> /F` |
| Cổng 27027 bận / `.data/mongo` bị khoá | mongod cũ còn sót: `taskkill /F /IM mongod-x64-win32-8.2.6.exe` (Windows) rồi chạy lại |
| Vite báo lỗi PostCSS / `package.json` / không tìm thấy module sau khi `git pull` hoặc `npm install` | Dừng Vite (`Ctrl+C`), chạy `npm install`, rồi chạy lại `npm run dev:local`. Vite không tự nạp lại cấu hình/dependency mới |
| API trên Vercel trả 500, log `MongoServerSelectionError` | Atlas **Network Access** chưa có `0.0.0.0/0`, hoặc sai mật khẩu trong `MONGODB_URI` (ký tự đặc biệt phải URL-encode) |
| Không nhận tin Telegram | `getWebhookInfo` xem `last_error_message`; 401 = `secret_token` khác `TELEGRAM_WEBHOOK_SECRET`; đổi token thì đặt lại webhook |
| iPhone không bật được thông báo đẩy | iOS 16.4+ chỉ cho Web Push khi app được **Thêm vào Màn hình chính** và mở từ đó. Cần HTTPS (bản Vercel) và `VITE_VAPID_PUBLIC_KEY` đã đặt lúc build |
| Link Shopee hiện "chưa hỗ trợ", TikTok hiện "blocked" | Chưa có khoá Shopee Affiliate / TikTok chặn IP máy chủ. Nhập giá tay trong trang chi tiết |
| `npm run e2e` báo thiếu trình duyệt | `npx playwright install chromium webkit` |
| Bot không chạy nữa (Actions không có lượt mới) | GitHub đã tắt workflow theo lịch sau 60 ngày repo không hoạt động: **Actions → price-bot → Enable workflow** |
| "Kết nối Telegram" báo máy chủ chưa cấu hình | Thiếu `TELEGRAM_BOT_USERNAME` trên Vercel (API trả 503 `telegram-not-configured`): đặt biến rồi Redeploy |
| Sau khi deploy, app báo "Đã có lỗi" | Tab đang mở xin chunk của bản cũ (đã xoá): bấm **Tải lại**. App tự tải lại 1 lần khi gặp lỗi này |

Chi tiết thiết kế: [docs/superpowers/specs/2026-12-03-glowshelf-design.md](docs/superpowers/specs/2026-12-03-glowshelf-design.md). Hướng dẫn cho agent/lập trình viên: [CLAUDE.md](CLAUDE.md).
