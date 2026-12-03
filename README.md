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
- Lịch sale kèm đếm ngược, biểu đồ lịch sử giá.
- Giao diện mobile-first, hero 3D (Three.js), animation mượt, tôn trọng `prefers-reduced-motion`.

Chi tiết thiết kế: [docs/superpowers/specs/2026-12-03-glowshelf-design.md](docs/superpowers/specs/2026-12-03-glowshelf-design.md).

## Công nghệ

React + Vite + TypeScript, Tailwind CSS, Framer Motion, React Three Fiber, TanStack Query · Hono + Mongoose (MongoDB Atlas) chạy trên Vercel serverless · bot giá Node/TS trên GitHub Actions · Zod dùng chung · Vitest + Playwright.

## API (đều dưới `/api`, cần đăng nhập trừ auth)

- `GET/POST /products`, `GET/PATCH/DELETE /products/:id` (lọc `?status=&category=&q=`)
- `POST /products/:id/links` (tự theo redirect link rút gọn Shopee/TikTok)
- `PATCH/DELETE /links/:id`, `GET /links/:id/history?days=90`
- `GET /calendar?days=60` (sale có sẵn + sự kiện riêng, tính từ hôm nay giờ VN), `POST /calendar` `{date,name}`, `DELETE /calendar/:id`
- `GET/PATCH /settings` (kèm `telegramConnected`, `telegramBotUsername`)
- `POST /push/subscribe`, `POST /push/unsubscribe`
- `POST /telegram/link-token`, `DELETE /telegram/link`; `POST /telegram/webhook` (không cần đăng nhập, xác thực bằng header `X-Telegram-Bot-Api-Secret-Token`; lệnh `/start <token>`, `/stop`, `/list`)
- Dữ liệu không thuộc user hiện tại luôn trả 404 `{ "error": "not-found" }`.

## Cấu trúc thư mục

```
shared/            Zod schemas, enums, parser URL, tiện ích giá & lịch sale (dùng chung)
server/            API Hono + Mongoose: app, db, models, auth/session, routes (auth, products, links)
web/               Vite + React + Tailwind v4: `src/lib` (api, queries), `src/components`, `src/pages`, `src/styles` (tokens). Landing công khai (`/`, hero 3D + lịch sale sắp tới); 3D ở `src/three` (React Three Fiber, chunk lazy riêng `three-*.js`). Trang: Tủ đồ (`/tu-do`), Thêm/Sửa 3 bước (`/them`, `/sp/:id/sua`), Chi tiết + biểu đồ giá (`/sp/:id`), Lịch sale (`/lich-sale`), Cài đặt (`/cai-dat`); service worker `src/sw.ts` (PWA, Web Push); icon PWA sinh bằng `npm run gen:icons -w web`
worker/            Bot giá + luật thông báo (sẽ bổ sung ở Task 9)
api/               Điểm vào Vercel Functions: `api/[...route].ts` (Hono qua `getRequestListener`)
e2e/               Playwright specs (sẽ bổ sung ở Task 10)
design-system/     Design system sinh bởi skill ui-ux-pro-max (MASTER.md, tokens.css)
.claude/skills/    Skill ui-ux-pro-max
docs/              Spec & plan
.github/workflows/ price-bot.yml (sẽ bổ sung ở Task 9)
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
| `npm run typecheck` | `tsc -b` (shared, server) rồi `tsc -p web --noEmit` (web không dùng project references vì Vite/noEmit) |
| `npm test` | `vitest run --passWithNoTests` (project: shared, server, web) |
| `npm run dev:local` | API + web cùng lúc, luôn dùng Mongo nhúng (`.data/mongo`, bỏ qua `MONGODB_URI`), tự tạo tài khoản demo (xem mục trên) |
| `npm run dev:local:api` | Chỉ API của `dev:local` (khi đã chạy Vite riêng) |
| `npm run seed:demo` | Tạo tài khoản demo + dữ liệu mẫu (idempotent; Mongo nhúng, hoặc `MONGODB_URI` loopback; DB từ xa cần `ALLOW_REMOTE_SEED=1`) |
| `npm run dev -w server` | API dev `http://localhost:3000` (cần `MONGODB_URI` trong `.env`; thiếu `JWT_SECRET`/`APP_URL` dùng mặc định dev) |
| `npm run dev -w web` | Web dev `http://localhost:5173`, proxy `/api` -> `localhost:3000` |
| `npm run build -w web` | Typecheck + build production web (`web/dist`) |

Test server: `npx vitest run server` (mongodb-memory-server, lần đầu tải mongod ~100MB). Test web: `npx vitest run web` (jsdom). Chạy local: mở 2 terminal, `npm run dev -w server` và `npm run dev -w web`, rồi mở `http://localhost:5173`. Lệnh `worker`: sẽ bổ sung ở Task 9.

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

## Kiểm thử

- `npm run typecheck` và `npm test` (hiện có). Test của `shared`: `enums`, `parseUrl`, `price`, `saleCalendar` (`shared/src/*.test.ts`).
- Test server: `server/src/routes/auth.test.ts` (mongodb-memory-server, cần `JWT_SECRET` do vitest config đặt sẵn); route products/links bổ sung ở Task 4-5.
- Test worker + `npm run worker -- --dry-run`: sẽ bổ sung ở Task 9.
- Test web: `npx vitest run web` (gồm `web/src/three/useCanRender3D.test.ts`: tắt 3D khi không có WebGL / máy <= 2 nhân, dừng animation khi `prefers-reduced-motion`, DPR thấp hơn dưới 768px).
- Playwright e2e (iPhone, iPad, desktop) và Lighthouse: sẽ bổ sung ở Task 10.

## Deploy

Vercel (web + API) + MongoDB Atlas free + GitHub Actions (bot). Hướng dẫn đăng ký Shopee Affiliate, BotFather, sinh khóa VAPID và đặt secrets: sẽ bổ sung ở Task 10.
