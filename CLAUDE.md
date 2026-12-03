# CLAUDE.md - hướng dẫn cho agent (GlowShelf)

GlowShelf: "Tủ mỹ phẩm & săn sale cho người thương". Tên viết đúng **GlowShelf**. Mọi chữ hiển thị cho người dùng bằng **tiếng Việt**; mã nguồn, tên biến, tên file bằng tiếng Anh.

## Lệnh

| Lệnh | Tác dụng |
|------|----------|
| `npm install` | Cài dependencies cho mọi workspace |
| `npm run typecheck` | `tsc -b` (shared, server, worker) rồi `tsc -p web --noEmit` (web không dùng project references vì Vite/noEmit) |
| `npm test` | `vitest run --passWithNoTests` (cấu hình ở `vitest.config.ts`, dùng `test.projects`: shared, server, web, worker) |
| `npx vitest run server` | Chỉ test server (mongodb-memory-server; cần mạng lần đầu để tải mongod) |
| `npx vitest run web` | Chỉ test web (jsdom + Testing Library) |
| `npm run dev -w server` | API dev ở `http://localhost:3000` (`server/src/dev.ts`, đọc `.env` ở gốc nếu có; cần `MONGODB_URI`, `JWT_SECRET`) |
| `npm run dev -w web` | Vite dev ở `http://localhost:5173`, proxy `/api` -> `localhost:3000` (chạy cùng lúc với server) |
| `npm run build -w web` | Typecheck web + build production vào `web/dist` |
| `npm run bot` | Bot giá 1 lượt (`node --import tsx worker/src/run.ts`); `npm run bot -- --dry-run` không ghi DB, không gửi |
| `npx vitest run worker` | Chỉ test worker (mongodb-memory-server cho `run`/`webpush`) |

Workspaces: `shared`, `server`, `web`, `worker`. Workspace mới phải thêm vào `workspaces` trong `package.json`, project trong `vitest.config.ts` và `references` trong `tsconfig.json`.

## Quy ước code

- TypeScript strict, ESM, target ES2022 (`tsconfig.base.json`). Import dùng `@glowshelf/shared`.
- Giá lưu là **số nguyên VND**; hiển thị bằng `formatVnd()` (`Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })`).
- Ngày/giờ nghiệp vụ theo múi giờ `Asia/Ho_Chi_Minh`; ngày sale là chuỗi `YYYY-MM-DD`.
- Enum cố định ở `shared/src/enums.ts`: `Platform`, `Category`, `ProductStatus`, `TrackStatus`, `AlertType`. Không tự thêm giá trị.
- Session: JWT HS256 (jose) trong cookie `gs_session` (`httpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`). Mật khẩu >= 8 ký tự, bcryptjs cost 10.
- Mặc định cài đặt: `dropThresholdPct = 10`, giờ im lặng 23:00-07:00, bật cả 2 kênh nếu đã kết nối.
- Bot cron `0 */3 * * *` (UTC) + `workflow_dispatch`.
- Secrets chỉ qua biến môi trường, liệt kê ở `.env.example`. Không hard-code.

## Nơi lưu file

| Việc | Thư mục / file |
|------|----------------|
| Enum, Zod schema, parser URL, giá, lịch sale dùng chung | `shared/src/` (export hết qua `index.ts`: `parseProductUrl`/`InvalidUrlError` ở `parseUrl.ts`, `parseVndPrice`/`formatVnd` ở `price.ts`, `registerSchema`/`loginSchema`/`productInputSchema`/`linkInputSchema`/`settingsSchema` ở `schemas.ts`, `getSaleEvents`/`upcomingSaleEvents` ở `saleCalendar.ts`) |
| API Hono (app, db, models, routes, auth, lib) | `server/src/` |
| Điểm vào Vercel Functions | `api/[...route].ts` |
| Bot giá (rules, sources, notify, run) | `worker/src/` |
| Giao diện React (pages, components, lib, three, styles) | `web/src/` |
| Service worker (precache + push, `injectManifest` qua vite-plugin-pwa; có `tsconfig.sw.json` riêng với lib WebWorker) | `web/src/sw.ts` |
| Icon PWA (sinh bằng `npm run gen:icons -w web`) | `web/public/icons/` |
| Token CSS dùng trong web | `web/src/styles/tokens.css` (sinh từ design system) |
| Design system chuẩn | `design-system/glowshelf/MASTER.md`, `tokens.css`, `tokens.json` |
| Skill thiết kế | `.claude/skills/ui-ux-pro-max/` |
| Workflow cron bot | `.github/workflows/price-bot.yml` |
| E2E Playwright | `e2e/` |
| Spec & plan | `docs/superpowers/` |

Cấu trúc thư mục tổng quát: xem `README.md`. Thư mục chưa tồn tại sẽ được các task sau tạo.

## Quy trình nhánh / commit / push

- Remote `origin = https://github.com/congpx-udu/GlowShelf.git`, nhánh chính `main`.
- Mỗi task làm trên nhánh `feature/NN-<slug>` tách từ `main` mới nhất: `git checkout main && git pull origin main && git checkout -b feature/NN-<slug>`.
- Implementer chỉ **commit trên nhánh feature**, không merge, không push.
- Commit theo Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), dòng cuối: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Controller, sau khi review sạch:
  ```bash
  git push -u origin feature/NN-<slug>
  git checkout main && git merge --no-ff feature/NN-<slug>
  git push origin main
  ```
- Xem nhánh: `git branch -a`; lịch sử: `git log --oneline --graph --all`.
- Không bao giờ commit `.env*` (trừ `.env.example`), `node_modules`, `dist`, `.superpowers/`.
- Mỗi task cập nhật phần liên quan của `README.md` và `CLAUDE.md` (lệnh mới, thư mục mới, biến env mới).

## Checklist trước khi commit

- [ ] `npm run typecheck` exit 0
- [ ] `npm test` xanh
- [ ] Không có `.env`, `node_modules`, `dist`, `.superpowers/` trong `git status`
- [ ] Không có secret hay hex thô trong component
- [ ] `README.md` / `CLAUDE.md` đã cập nhật nếu thêm lệnh, thư mục, biến env
- [ ] Commit message đúng Conventional Commits + dòng Co-Authored-By
- [ ] Với UI: qua checklist UI bên dưới (và `references/pro-rules.md` của skill)

## Ràng buộc UI (skill ui-ux-pro-max)

- Contrast >= 4.5:1; vùng chạm >= 44x44px; CLS < 0.1.
- Chỉ dùng icon SVG `lucide-react`, không dùng emoji làm icon.
- Tôn trọng `prefers-reduced-motion` (cả Framer Motion lẫn Three.js).
- Bottom nav <= 5 mục trên mobile (< 768px); sidebar từ 768px trở lên.
- Màu/font/spacing chỉ lấy từ token CSS (`web/src/styles/tokens.css`, sinh từ `design-system/glowshelf/tokens.css`); không viết hex thô trong component.
- Design system: hồng `#EC4899` / tím `#8B5CF6` trên nền `#FDF2F8`, chữ `#831843`, font Playfair Display (heading) + Inter (body). Chi tiết ở `design-system/glowshelf/MASTER.md`.
- Màu chữ/link hồng dùng `--color-primary-strong` (`#BE185D`, 5.53:1 trên nền, 6.04:1 trên card). `--color-primary` (`#EC4899`, chỉ ~3.2-3.5:1 trên nền sáng) chỉ dùng cho nền nút (chữ `--color-on-primary`), viền, trang trí lớn; không dùng làm màu chữ. Chữ lỗi dùng `--color-destructive-strong`. MASTER.md cấm dark mode.
- Web (`web/src`): `lib/` (api, queries, types), `components/` (AppShell, BottomNav, Sidebar, Button, Field...), `pages/`, `styles/tokens.css` (token) + `styles/index.css` (`@theme inline` ánh xạ token sang utility Tailwind: `bg-primary`, `p-md`, `min-h-touch`, `shadow-md`...). Hook dữ liệu ở `lib/queries.ts` (TanStack Query), mutation ghi xong phải invalidate key liên quan. Thông báo validate tiếng Việt cấu hình ở `lib/zodVi.ts`. Nhãn enum tiếng Việt ở `lib/labels.ts`; `lib/push.ts` (`enablePush`, iOS cần cài PWA, đọc `VITE_VAPID_PUBLIC_KEY`); `lib/sale.ts` (badge sale, ngày VN). Trang nặng (form, chi tiết/Recharts, lịch, cài đặt) lazy theo route. 401 ở query hoặc mutation đều đặt `me = null` (xem `createQueryClient`). Badge "Đang sale −x%" chỉ hiện % khi DTO có `discountPct`/`originalPrice` (API hiện chưa trả), còn lại hiện "Đang sale".
- Chạy script skill từ gốc repo: `python -I ".claude/skills/ui-ux-pro-max/scripts/search.py" "<query>" ...`.

## Server (Task 3)
- `createApp(deps?)` ở `server/src/app.ts`; mọi route dưới `/api`; ZodError → 400 `{error:'validation',issues}`, lỗi khác → 500 `{error:'internal'}`.
- Env dùng: `MONGODB_URI` (`connectDb()` cache trên `globalThis`), `JWT_SECRET` (thiếu thì ném lỗi khi ký/xác minh). Cookie session `gs_session` do `server/src/auth/session.ts`; route cần đăng nhập dùng middleware `requireUser` (đặt `c.var.userId`).
- Models ở `server/src/models/` (7 model; `SaleEvent` chỉ lưu sự kiện người dùng thêm). Test helper: `server/src/test/helpers.ts` (`startMemoryDb`, `registerAndLogin`).
- Vercel: `api/[...route].ts` dùng `getRequestListener` của `@hono/node-server` (v2 không còn `@hono/node-server/vercel`).

## Products & links API (Task 4)
- `createApp({ fetchImpl? })` (một object deps duy nhất; Task 5 thêm `sendTelegram`). Routes: `server/src/routes/products.ts` (`/api/products`, `/api/products/:id/links`), `server/src/routes/links.ts` (`/api/links/:id`, `/history`).
- Mọi truy vấn lọc theo `userId`; không thuộc user hoặc ObjectId sai → 404 `{error:'not-found'}`. Link rút gọn được `server/src/lib/resolveUrl.ts` (`resolveShortUrl`) theo redirect; id TikTok lưu ở `tiktokProductId`.

## Calendar, settings, push, Telegram (Task 5)
- `createApp({ fetchImpl?, sendTelegram? })`. Routes: `routes/calendar.ts` (`todayVn()` = ngày VN; `days` kẹp 1-366, mặc định 60), `settings.ts`, `push.ts`, `telegram.ts`. Sale có sẵn tính từ `@glowshelf/shared`, `SaleEvent` model chỉ chứa sự kiện riêng của user.
- `server/src/lib/telegram.ts` là sender thật duy nhất (`sendTelegram(chatId, {text, photoUrl?, buttonUrl?}, token?)`), export từ `@glowshelf/server`; worker (Task 9) import lại, không viết bản thứ hai. Không log/đưa token vào lỗi.
- Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (so sánh constant-time; chưa đặt -> webhook 401). Đặt webhook: `setWebhook?url=$APP_URL/api/telegram/webhook&secret_token=$TELEGRAM_WEBHOOK_SECRET`.

## Landing & 3D (Task 8)
- Landing công khai `web/src/pages/Landing.tsx`: hero + 3 khối tính năng (Framer Motion `whileInView`, stagger 80ms, ease power2.out ~ `[0.33,1,0.68,1]`) + lịch sale sắp tới (tính bằng `upcomingSaleEvents(todayVn(), 60)` từ `@glowshelf/shared`, không gọi API) + CTA + footer. `useMe()` có user -> hiện "Vào tủ đồ" thay CTA đăng ký/đăng nhập.
- Cảnh 3D ở `web/src/three/`: `HeroScene.tsx` (default export, lazy), `MiniBottle.tsx` (lazy, empty state tủ đồ), `CosmeticModels.tsx` (serum/son/nước hoa dựng từ primitive, `MeshPhysicalMaterial` transmission/iridescence/clearcoat), `SceneCanvas.tsx` (Canvas dùng chung), `Studio.tsx` (đèn + environment PMREM thủ tục), `palette.ts` (đọc màu token CSS lúc chạy), `useCanRender3D.ts`.
- Bao quanh ở `components/HeroVisual.tsx` (SVG fallback cùng bố cục, khung `aspect-square` cố định -> không CLS, crossfade khi khung 3D đầu tiên vẽ xong) và `components/EmptyShelfArt.tsx`; `SceneErrorBoundary` nuốt lỗi WebGL/tải chunk, giữ ảnh tĩnh.
- Quy tắc hiệu năng 3D (bắt buộc):
  - Chỉ import `three`/`@react-three/*` trong `web/src/three/*` và chỉ qua `React.lazy`; bundle chính không được import chúng (kiểm tra `npm run build -w web`: phải có chunk `three-*.js`, `index-*.js` không import nó). Chunk `three-*.js` bị loại khỏi precache SW (`globIgnores` trong `vite.config.ts`).
  - Bật 3D chỉ khi `useCanRender3D().enabled`; `dpr` lấy từ hook (`[1,1.5]` < 768px); tải hero 3D sau `useIdle()`.
  - `SceneCanvas`: `frameloop="never"` khi ngoài viewport/tab ẩn, `"demand"` khi `prefers-reduced-motion` (không Float, không nghiêng), `"always"` còn lại.
  - Không tải asset ngoài (HDR, glb, font) lúc chạy; không dùng drei `<Environment>` (kéo loader HDR/EXR/gainmap). Không có hex thô: màu lấy qua `readPalette()`.
  - Lưới: vật thể chính 40 cạnh, chi tiết 24. Nghiêng theo chuột (pointerType mouse) hoặc `deviceorientation` chỉ khi trình duyệt không bắt xin quyền (iOS bỏ qua, không bao giờ prompt).
- Suspense của trang lazy nằm trong `AppShell` quanh `<Outlet />` (nav không nháy khi tải chunk). `countdown()` dùng chung ở `lib/sale.ts`.

## Bot giá / worker (Task 9)
- `worker/src/rules.ts`: `evaluatePrice` (ưu tiên `target-hit` rồi `price-drop`; giá <= 0 không bao giờ báo), `shouldNotify` (24h hoặc giá thấp hơn), `inQuietHours` (vắt qua nửa đêm; start == end = tắt), `dateInZone`, `addDays`.
- `worker/src/sources/shopeeAffiliate.ts`: `signShopeeRequest`, `fetchShopeePrice(ref, cfg, fetchImpl)`, type `PriceResult`. Không bao giờ ném lỗi, không log secret; id phải là số (chèn thẳng vào query GraphQL).
- `worker/src/sources/tiktok.ts`: `extractTiktokPrice(html)` (thuần, test bằng fixture `__fixtures__/tiktok-*.html`), `fetchTiktokPrice(url)` import `playwright` **lười** (test/Shopee-only không cần trình duyệt), `closeTiktokBrowser()`.
- `worker/src/notify/webpush.ts`: `sendPushToUser(userId, {title, body, url, image?}, deps?)`; 404/410 -> xoá subscription, lỗi khác log rồi đi tiếp. `url` của push là đường dẫn cùng origin (`/sp/<productId>`, `/lich-sale`); nút Telegram dùng `offerLink` affiliate hoặc URL link (sale-event: `APP_URL/lich-sale`).
- `worker/src/run.ts`: `runBot({ dryRun, now?, deps? })` (deps tiêm được: `fetchShopee`, `fetchTiktok`, `sendTelegram`, `sendPush`, `sleep`, `log`, `appUrl`) và CLI. Telegram dùng `sendTelegram` từ `@glowshelf/server/telegram` (không viết sender thứ hai).
- Worker import server qua subpath nhẹ, **không** import `@glowshelf/server` (nạp cả Hono app): `@glowshelf/server/models` (models + `connectDb`/`disconnectDb`), `@glowshelf/server/db`, `@glowshelf/server/telegram`. Test DB dùng `worker/src/test/memoryDb.ts`.
- Bất biến (Review Focus 2, 5): fetch không `ok` -> không snapshot, không đổi `lastPrice`/`lowestPrice`, không báo, chỉ `trackStatus` (`blocked`, hoặc `unsupported` khi Shopee thiếu env, log 1 lần/lượt). `min30d` tính TRƯỚC khi ghi snapshot mới và bỏ qua chuỗi snapshot mới nhất có giá <= giá hiện tại chưa được báo (ghi sau lần báo gần nhất), để price-drop gặp giờ im lặng hoặc gửi lỗi vẫn được báo ở lượt sau (`baselineMin30d` trong `run.ts`). Dedupe: `Notification` mới nhất theo (user, link) cho target-hit/price-drop; theo (user, `eventDate`) cho sale-event. Giờ im lặng: không gửi, không ghi `Notification`. Chỉ ghi `Notification` khi ít nhất 1 kênh gửi thành công.
- Workflow `.github/workflows/price-bot.yml`: Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `npm run bot`, secrets `MONGODB_URI, TELEGRAM_BOT_TOKEN, VAPID_*, SHOPEE_AFFILIATE_*, APP_URL`.
