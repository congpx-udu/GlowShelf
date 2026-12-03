# GlowShelf

**Tủ mỹ phẩm & săn sale cho người thương.**

GlowShelf là web app nhiều người dùng để lưu lại mỹ phẩm đang dùng / muốn mua, gắn link mua (Shopee, TikTok Shop) và nhận thông báo khi có sale để săn đúng lúc.

> Trạng thái: đang xây dựng theo từng task. Phần chưa có code ghi "sẽ bổ sung ở Task N".

## Tính năng

- Tủ đồ mỹ phẩm: lưu tên, thương hiệu, danh mục, trạng thái (đang dùng / hết / muốn mua), ghi chú, đánh giá.
- Dán link Shopee / TikTok Shop, tự nhận diện sàn (Task 2, 7).
- Bot giá chạy mỗi 3 giờ trên GitHub Actions: Shopee qua Affiliate Open API, TikTok Shop quét best-effort (Task 9).
- Báo khi chạm giá mục tiêu, giảm giá mạnh, hoặc sắp có đợt sale lớn (1.1, 2.2 ... 12.12, ngày lương, Black Friday, Tết).
- Thông báo qua Telegram bot và Web Push (PWA).
- Lịch sale dạng lịch thật (Tháng / Tuần / Ngày): ngày sale lớn, sự kiện riêng, ngày hết hạn sản phẩm; đếm ngược tới đợt sale gần nhất; biểu đồ lịch sử giá.
- Giao diện **Rose Noir** (tối, hồng phấn + vàng champagne trên nền mận đen, font Cormorant Garamond + Manrope), logo gương vòm; chi tiết ở `design-system/glowshelf/MASTER.md`.
- Giao diện mobile-first, hero 3D (Three.js), animation mượt, tôn trọng `prefers-reduced-motion`.

Chi tiết thiết kế: [docs/superpowers/specs/2026-12-03-glowshelf-design.md](docs/superpowers/specs/2026-12-03-glowshelf-design.md).

## Công nghệ

React + Vite + TypeScript, Tailwind CSS, Framer Motion, React Three Fiber, TanStack Query · Hono + Mongoose (MongoDB Atlas) chạy trên Vercel serverless · bot giá Node/TS trên GitHub Actions · Zod dùng chung · Vitest + Playwright.

## API (đều dưới `/api`, cần đăng nhập trừ auth)

- `GET/POST /products`, `GET/PATCH/DELETE /products/:id` (lọc `?status=&category=&q=`)
- `POST /products/:id/links` (tự theo redirect link rút gọn Shopee/TikTok)
- `PATCH/DELETE /links/:id`, `GET /links/:id/history?days=90`
- `GET /calendar?days=60` (sale có sẵn + sự kiện riêng, tính từ hôm nay giờ VN), `GET /calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` (khoảng bất kỳ gồm 2 đầu, tối đa 62 ngày, kể cả quá khứ; thêm ngày hết hạn sản phẩm `kind:'expiry'` kèm `productId`), `POST /calendar` `{date,name}`, `DELETE /calendar/:id`
- `GET/PATCH /settings` (kèm `telegramConnected`, `telegramBotUsername`)
- `POST /push/subscribe`, `POST /push/unsubscribe`
- `POST /telegram/link-token`, `DELETE /telegram/link`; `POST /telegram/webhook` (không cần đăng nhập, xác thực bằng header `X-Telegram-Bot-Api-Secret-Token`; lệnh `/start <token>`, `/stop`, `/list`)
- Dữ liệu không thuộc user hiện tại luôn trả 404 `{ "error": "not-found" }`.

## Cấu trúc thư mục

```
shared/            Zod schemas, enums, parser URL, tiện ích giá & lịch sale (dùng chung)
server/            API Hono + Mongoose: app, db, models, auth/session, routes (auth, products, links)
web/               Vite + React + Tailwind v4: `src/lib` (api, queries), `src/components`, `src/pages`, `src/styles` (tokens). Landing công khai (`/`, hero 3D + lịch sale sắp tới); 3D ở `src/three` (React Three Fiber, chunk lazy riêng `three-*.js`). Trang: Tủ đồ (`/tu-do`), Thêm/Sửa 3 bước (`/them`, `/sp/:id/sua`), Chi tiết + biểu đồ giá (`/sp/:id`), Lịch sale (`/lich-sale`), Cài đặt (`/cai-dat`); service worker `src/sw.ts` (PWA, Web Push); icon PWA sinh bằng `npm run gen:icons -w web`
worker/            Bot giá: `src/rules.ts` (luật báo, giờ im lặng), `src/sources/` (Shopee Affiliate, TikTok/Playwright), `src/notify/webpush.ts`, `src/run.ts` (CLI)
api/               Điểm vào Vercel Functions: `api/[...route].ts` (Hono qua `getRequestListener`)
e2e/               Playwright specs (sẽ bổ sung ở Task 10)
design-system/     Design system sinh bởi skill ui-ux-pro-max (MASTER.md, tokens.css)
.claude/skills/    Skill ui-ux-pro-max
docs/              Spec & plan
.github/workflows/ price-bot.yml (cron bot giá mỗi 3 giờ)
```

## Chạy nhanh không cần cài MongoDB

```bash
npm install
npm run dev:local
```

- Chạy cùng lúc API (`http://localhost:3000`) và web Vite (`http://localhost:5173`; nếu cổng 5173 đang bận, Vite tự chuyển sang 5174, xem dòng `Local:` trong terminal). Nếu bạn đã tự chạy Vite ở terminal khác, chỉ cần `npm run dev:local:api`.
- Không cần `.env`: MongoDB được nhúng sẵn (mongodb-memory-server, lần đầu tải mongod ~100MB), dữ liệu lưu ở thư mục `.data/mongo` nên **còn nguyên sau khi tắt/mở lại**. `dev:local` **luôn** dùng Mongo nhúng và bỏ qua `MONGODB_URI` trong `.env` (để tài khoản demo mật khẩu công khai không bao giờ bị tạo trên DB thật). Muốn dùng DB thật (Atlas): `npm run dev -w server` + `npm run dev -w web`.
- Thiếu `JWT_SECRET` / `APP_URL` thì dùng giá trị dev cố định (in cảnh báo). Không bao giờ áp dụng khi `NODE_ENV=production`.
- Tài khoản mẫu được tạo tự động (8 món mỹ phẩm, 30 ngày lịch sử giá, 2 sự kiện riêng):

  | Email | Mật khẩu |
  |-------|----------|
  | `demo@glowshelf.vn` | `GlowShelf@2026` |

- Tạo lại dữ liệu mẫu bị thiếu: `npm run seed:demo` (chạy lại không bị nhân đôi). Lệnh này **từ chối** `MONGODB_URI` không phải `localhost`/`127.0.0.1`/`::1` (vd. Atlas), trừ khi đặt rõ `ALLOW_REMOTE_SEED=1`.
- Chạy song song bản thứ hai (vd. một git worktree) trên cổng khác: `PORT=3100 API_PORT=3100 WEB_PORT=5190 LOCAL_MONGO_PORT=27127 npm run dev:local` (`PORT` = cổng API, `API_PORT` = đích proxy `/api` của Vite, `WEB_PORT` = cổng Vite, `LOCAL_MONGO_PORT` = cổng Mongo nhúng; mặc định 3000/3000/5173/27027).
- Tắt: `Ctrl+C` (API tắt kèm mongod). Nếu lần sau báo cổng 27027 bận hoặc `.data/mongo` bị khoá do mongod cũ còn sót: `taskkill /F /IM mongod-x64-win32-8.2.6.exe` (Windows) rồi chạy lại. Nếu mongod sót dùng đúng `.data/mongo` thì `dev:local` tự dùng lại nó.
- Làm lại từ đầu: tắt `dev:local`, xoá thư mục `.data/` (`rm -rf .data` hoặc `Remove-Item -Recurse -Force .data`), rồi chạy lại `npm run dev:local`.

## Cài đặt & chạy local

Yêu cầu: Node 24+, npm 11+, Python 3 (chỉ để chạy script của skill thiết kế).

```bash
git clone https://github.com/congpx-udu/GlowShelf.git
cd GlowShelf
npm install
cp .env.example .env      # rồi điền giá trị
```

Lệnh hiện có:

| Lệnh | Tác dụng |
|------|----------|
| `npm run typecheck` | `tsc -b` (shared, server, worker) rồi `tsc -p web --noEmit` (web không dùng project references vì Vite/noEmit) |
| `npm test` | `vitest run --passWithNoTests` (project: shared, server, web, worker) |
| `npm run dev:local` | API + web cùng lúc, luôn dùng Mongo nhúng (`.data/mongo`, bỏ qua `MONGODB_URI`), tự tạo tài khoản demo (xem mục trên) |
| `npm run dev:local:api` | Chỉ API của `dev:local` (khi đã chạy Vite riêng) |
| `npm run seed:demo` | Tạo tài khoản demo + dữ liệu mẫu (idempotent; Mongo nhúng, hoặc `MONGODB_URI` loopback; DB từ xa cần `ALLOW_REMOTE_SEED=1`) |
| `npm run dev -w server` | API dev `http://localhost:3000` (cần `MONGODB_URI` trong `.env`; thiếu `JWT_SECRET`/`APP_URL` dùng mặc định dev) |
| `npm run dev -w web` | Web dev `http://localhost:5173`, proxy `/api` -> `localhost:3000` (đổi bằng env `WEB_PORT`, `API_PORT`) |
| `npm run build -w web` | Typecheck + build production web (`web/dist`) |
| `npm run bot` | Chạy bot giá 1 lượt (đọc `.env` ở gốc nếu có); `npm run bot -- --dry-run` chỉ in report, không ghi DB, không gửi |

Test server: `npx vitest run server` (mongodb-memory-server, lần đầu tải mongod ~100MB). Test web: `npx vitest run web` (jsdom). Chạy local: mở 2 terminal, `npm run dev -w server` và `npm run dev -w web`, rồi mở `http://localhost:5173`. Bot giá: `npm run bot -- --dry-run` (xem mục Bot giá).

## Biến môi trường

Xem `.env.example`. Chỉ có **một** file `.env` ở gốc repo, dùng chung cho server và web (Vite đọc `VITE_*` từ gốc nhờ `envDir` trong `web/vite.config.ts`; không tạo `web/.env`). Không bao giờ commit `.env`.

| Biến | Mục đích |
|------|----------|
| `MONGODB_URI` | Chuỗi kết nối MongoDB Atlas |
| `JWT_SECRET` | Khóa ký session JWT (HS256) |
| `APP_URL` | URL gốc của app |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | Bot Telegram |

Đặt webhook (secret phải trùng `TELEGRAM_WEBHOOK_SECRET`; thiếu secret thì webhook luôn trả 401):

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook"   -d "url=$APP_URL/api/telegram/webhook" -d "secret_token=$TELEGRAM_WEBHOOK_SECRET"
```

| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push |
| `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET` | Shopee Affiliate Open API |
| `VITE_VAPID_PUBLIC_KEY` | Khóa công khai VAPID cho web (cùng giá trị `VAPID_PUBLIC_KEY`); thiếu thì nút bật thông báo đẩy báo "chưa hỗ trợ". Web Push chỉ chạy trên HTTPS (hoặc localhost); iOS cần "Thêm vào màn hình chính" trước |

## Quy trình nhánh & push git

Remote: `origin = https://github.com/congpx-udu/GlowShelf.git`, nhánh chính `main`. Mỗi task làm trên nhánh riêng `feature/NN-<slug>` (NN = số task 2 chữ số).

```bash
# 1. Tạo nhánh từ main mới nhất
git checkout main && git pull origin main
git checkout -b feature/02-shared-schemas

# 2. Commit (Conventional Commits: feat:, fix:, test:, docs:, chore:)
git add <files>
git commit -m "feat: add product schemas"

# 3. Push nhánh
git push -u origin feature/02-shared-schemas

# 4. Merge vào main (giữ lịch sử nhánh) rồi push main
git checkout main
git merge --no-ff feature/02-shared-schemas
git push origin main

# Xem nhánh & lịch sử
git branch -a
git log --oneline --graph --all
```

Không commit `.env*` (trừ `.env.example`), `node_modules`, `dist`, `.superpowers/`.

## Bot giá (worker)

Chạy trên GitHub Actions (`.github/workflows/price-bot.yml`, cron `0 */3 * * *` UTC + chạy tay `workflow_dispatch`, Node 22, `timeout-minutes: 20`, `concurrency: price-bot`).

Mỗi lượt (`worker/src/run.ts`, hàm `runBot`):

1. Lấy mọi link `tracking` hỗ trợ được: Shopee có `shopId`/`itemId`, TikTok có `tiktokProductId`.
2. Lấy giá: Shopee qua Affiliate Open API (`productOfferV2`), tuần tự cách 1 giây; TikTok mở trang bằng Playwright Chromium headless (UA mobile, timeout 25s), tối đa 2 trang song song.
3. Giá hợp lệ: ghi `PriceSnapshot`, cập nhật `lastPrice`/`lowestPrice`/`lastCheckedAt`, `trackStatus = ok`, rồi xét luật:
   - **Chạm giá mục tiêu**: giá mới <= `targetPrice`.
   - **Giảm giá**: bật `alertOnAnyDrop` và giá mới <= giá thấp nhất 30 ngày qua x (1 - `dropThresholdPct`%).

   Không lấy được giá (captcha, trang rỗng, giá 0, lỗi mạng): **không** ghi snapshot, không đổi giá, không báo, chỉ đặt `trackStatus = blocked` (Shopee chưa cấu hình khóa: `unsupported`).
4. Sự kiện sale **ngày mai** (giờ VN; lịch có sẵn + sự kiện riêng của user): mỗi user có món "muốn mua" hoặc link đặt giá mục tiêu nhận 1 tin, không lặp lại cho cùng ngày.
5. Gửi qua Telegram (nếu đã kết nối và bật) và Web Push (nếu bật); subscription hết hạn (404/410) tự xoá. Chống spam: cùng link chỉ báo lại sau 24h hoặc khi giá thấp hơn lần báo trước. Trong giờ im lặng thì không gửi và không ghi lại, để lượt sau gửi.

Chạy local:

```bash
npm run bot -- --dry-run          # in report JSON, không ghi DB, không gửi
npm run bot                       # chạy thật (cần MONGODB_URI, ...)
npx playwright install chromium   # một lần, nếu muốn quét TikTok ở máy
```

GitHub Secrets cần đặt (Settings -> Secrets and variables -> Actions): `MONGODB_URI`, `TELEGRAM_BOT_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET`, `APP_URL`. Thiếu khóa nào thì phần tương ứng bị bỏ qua (Shopee -> link `unsupported`, VAPID -> không gửi push, Telegram -> ghi log lỗi), bot vẫn chạy hết lượt.

Shopee Affiliate Open API: đăng ký tài khoản tại [affiliate.shopee.vn](https://affiliate.shopee.vn), sau khi được duyệt vào mục **Open API** để lấy App ID và Secret. Endpoint `https://open-api.affiliate.shopee.vn/graphql`, header `Authorization: SHA256 Credential={appId}, Timestamp={unix giây}, Signature={sha256hex(appId + timestamp + body + secret)}`. Link "Mua ngay" trong tin Telegram dùng `offerLink` (link affiliate) nếu API trả về.

Giới hạn TikTok Shop: không có API công khai, bot quét trang best-effort. TikTok hay trả trang captcha/xác minh cho IP máy chủ (GitHub Actions), khi đó link hiện "blocked" và người dùng có thể nhập giá tay. Giá đọc từ JSON-LD (`offers.price`/`lowPrice`) hoặc JSON nhúng (`sale_price`/`real_price`).

## Kiểm thử

- `npm run typecheck` và `npm test` (hiện có). Test của `shared`: `enums`, `parseUrl`, `price`, `saleCalendar` (`shared/src/*.test.ts`).
- Test server: `server/src/routes/auth.test.ts` (mongodb-memory-server, cần `JWT_SECRET` do vitest config đặt sẵn); route products/links bổ sung ở Task 4-5.
- Test worker: `npx vitest run worker` (`rules`, `sources/shopeeAffiliate`, `sources/tiktok` với fixture HTML, `notify/webpush` và `run` dùng mongodb-memory-server + deps giả). Chạy thử thật: `npm run bot -- --dry-run`.
- Test web: `npx vitest run web` (gồm `web/src/three/useCanRender3D.test.ts`: tắt 3D khi không có WebGL / máy <= 2 nhân, dừng animation khi `prefers-reduced-motion`, DPR thấp hơn dưới 768px).
- Playwright e2e (iPhone, iPad, desktop) và Lighthouse: sẽ bổ sung ở Task 10.

## Deploy

Vercel (web + API) + MongoDB Atlas free + GitHub Actions (bot). Hướng dẫn đăng ký Shopee Affiliate, BotFather, sinh khóa VAPID và đặt secrets: sẽ bổ sung ở Task 10.
