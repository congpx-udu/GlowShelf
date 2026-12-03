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
| `npm run dev:local` | API + Vite cùng lúc (`concurrently`); `server/src/dev.ts --local`: LUÔN dùng Mongo nhúng persist ở `.data/mongo` (wiredTiger, port 27027, gitignore), bỏ qua `MONGODB_URI` (in 1 dòng); mongod sót đúng `.data/mongo` được ping rồi dùng lại, cổng bị chương trình khác chiếm thì báo lỗi; tắt bằng SIGINT/SIGTERM/SIGBREAK hoặc lỗi listen đều qua `shutdown()`; tự seed tài khoản demo `demo@glowshelf.vn` / `GlowShelf@2026`. Vite tự nhảy sang 5174 nếu 5173 bận |
| `npm run dev:local:api` | Chỉ API của `dev:local` |
| `npm run seed:demo` | `server/src/dev/seedDemoCli.ts`: seed demo idempotent (theo email/tên sản phẩm/tên sự kiện); Mongo nhúng (dùng lại mongod của `dev:local` nếu đang chạy) hoặc `MONGODB_URI` chỉ khi host loopback (`canSeedUri` ở `dev/localMongo.ts`; DB từ xa cần `ALLOW_REMOTE_SEED=1`). Reset: xoá `.data/`. Mongod sót: `taskkill /F /IM mongod-x64-win32-8.2.6.exe` |
| `npm run dev -w server` | API dev ở `http://localhost:3000` (`server/src/dev.ts`, đọc `.env` ở gốc nếu có; cần `MONGODB_URI`). Dev (không phải production) thiếu `JWT_SECRET`/`APP_URL` thì `server/src/dev/devEnv.ts` điền giá trị dev + cảnh báo |
| `npm run dev -w web` | Vite dev ở `http://localhost:5173`, proxy `/api` -> `localhost:3000` (chạy cùng lúc với server). Env `WEB_PORT` (cổng Vite) và `API_PORT` (đích proxy) để chạy song song, vd. worktree: `PORT=3100 API_PORT=3100 WEB_PORT=5190 LOCAL_MONGO_PORT=27127 npm run dev:local` |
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
- Secrets chỉ qua biến môi trường, liệt kê ở `.env.example`. Không hard-code. Chỉ một file `.env` ở gốc repo: server đọc `../.env`, Vite đọc `VITE_*` từ gốc qua `envDir` (`web/vite.config.ts`); không dùng `web/.env`.

## Nơi lưu file

| Việc | Thư mục / file |
|------|----------------|
| Enum, Zod schema, parser URL, giá, lịch sale dùng chung | `shared/src/` (export hết qua `index.ts`: `parseProductUrl`/`InvalidUrlError` ở `parseUrl.ts`, `parseVndPrice`/`formatVnd` ở `price.ts`, `registerSchema`/`loginSchema`/`productInputSchema`/`linkInputSchema`/`settingsSchema` ở `schemas.ts`, `getSaleEvents`/`upcomingSaleEvents` ở `saleCalendar.ts`) |
| API Hono (app, db, models, routes, auth, lib) | `server/src/` |
| Điểm vào Vercel Functions | `api/[...route].ts` |
| Bot giá (rules, sources, notify, run) | `worker/src/` |
| Giao diện React (pages, components, lib, three, styles) | `web/src/` |
| Service worker (precache + push, `injectManifest` qua vite-plugin-pwa; có `tsconfig.sw.json` riêng với lib WebWorker) | `web/src/sw.ts` |
| Icon PWA + favicon PNG (sinh bằng `npm run gen:icons -w web`: logo Rose Noir trên nền `#16101A`; 192/512, maskable 192/512, apple-touch 180, favicon 32) | `web/public/icons/`, `web/public/favicon.svg` |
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
- Design system **Rose Noir** (2026-12-03, người dùng duyệt; thay bảng hồng/tím sáng cũ và bỏ quy tắc "không dark mode"): CHỈ giao diện tối, `color-scheme: dark`. Nền `#16101A`, card `#1F1724`, sidebar/ô nhập `--color-surface-sunken` `#120D16`, hover/nav chọn `--color-muted` `#2A2030`; chữ `#F4ECE7`, chữ phụ `--color-muted-foreground` `#B5A6B0` (7.5:1 trên card). Font Cormorant Garamond (heading, `lining-nums`) + Manrope (body). Chi tiết + bảng contrast ở `design-system/glowshelf/MASTER.md`, mockup `design-system/explorations/2026-12-03-directions.html` (mục A).
- **Hồng phấn = nền có chữ tối:** `--color-primary` `#E3A8B5` chỉ làm nền (nút chính, chip/FAB), ring, viền nhấn, luôn kèm chữ `--color-on-primary` `#1A0F16` (9.37:1). Chữ/link hồng dùng `--color-primary-strong` `#EDB9C4`; nền hồng nhạt `--color-primary-soft`. **Champagne** `--color-gold` `#D4B483` cho badge "−x%" (chữ `--color-on-gold`), logo, đếm ngược, điểm nhấn. Lỗi: chữ `--color-destructive-strong` `#F59E8B` + icon, nền `--color-destructive-soft`; nút xoá `variant="danger"` (nền `--color-destructive`, chữ tối). Viền ô nhập/công tắc `--color-input` (>= 3:1); `--color-border(-strong)` chỉ để chia vùng. Màu loại sự kiện lịch: `--color-event-*` (luôn kèm icon + nhãn).
- **Thứ bậc CTA:** mỗi màn hình chỉ MỘT nút đặc hồng (`buttonClass('primary')` / `<Button>`); phụ = `secondary` (viền mảnh), `ghost` = chỉ chữ. Header landing: "Đăng nhập" là link chữ, "Đăng ký"/"Vào tủ đồ" là nút viền nhỏ. Nút/chip dạng viên thuốc, cao >= 44px. Trên mobile nút "Thêm sản phẩm" ở đầu Tủ đồ ẩn (đã có FAB "+").
- Logo: `components/Logo.tsx` (`Logo` biểu tượng + chữ, `LogoMark` chỉ biểu tượng; size `sm|md|lg`), cùng hình với `public/favicon.svg` và `scripts/gen-icons.mjs`. Ảnh sản phẩm thiếu/lỗi -> `components/BottleArt.tsx` (không dùng icon ảnh hỏng). Hộp thoại chung `components/Modal.tsx` (Esc, giữ Tab, bottom sheet trên mobile); xác nhận xoá `ConfirmDialog`.
- Tailwind v4: class hiển thị đặt trong `buttonClass(..., 'hidden md:inline-flex')` KHÔNG ẩn được (thứ tự CSS: `inline-flex` thắng `hidden`); bọc bằng `<span className="hidden md:contents">`.
- Web (`web/src`): `lib/` (api, queries, types), `components/` (AppShell, BottomNav, Sidebar, Button, Field...), `pages/`, `styles/tokens.css` (token) + `styles/index.css` (`@theme inline` ánh xạ token sang utility Tailwind: `bg-primary`, `p-md`, `min-h-touch`, `shadow-md`...). Hook dữ liệu ở `lib/queries.ts` (TanStack Query), mutation ghi xong phải invalidate key liên quan. Thông báo validate tiếng Việt cấu hình ở `lib/zodVi.ts`. Nhãn enum tiếng Việt ở `lib/labels.ts`; `lib/push.ts` (`enablePush`, iOS cần cài PWA, đọc `VITE_VAPID_PUBLIC_KEY`); `lib/sale.ts` (badge sale, ngày VN). Trang nặng (form, chi tiết/Recharts, lịch, cài đặt) lazy theo route. 401 ở query hoặc mutation đều đặt `me = null` (xem `createQueryClient`). Badge sale champagne "−x%" khi link có `discountPct`/`originalPrice` (API danh sách trả từ snapshot mới nhất), còn lại "Đang sale". Ô "Tổng đang giảm" ở Tủ đồ = tổng `originalPrice − lastPrice` của các link đang thấp hơn giá gốc (`totalDiscount` ở `lib/sale.ts`; không gọi là "tiết kiệm" vì chưa chắc đã mua).
- **Bề rộng Tailwind (bắt buộc):** token spacing `--spacing-xs..3xl` (cho `p-md`, `gap-lg`...) trùng tên với thang container; Tailwind v4 tra `w-*`/`min-w-*`/`max-w-*` theo `--width|--min-width|--max-width` -> `--spacing` -> `--container`, nên nếu thiếu khối `--max-width-*`/`--width-*`/`--min-width-*` trong `index.css` thì `max-w-md` thành `1rem` (lỗi thẻ đăng nhập co còn ~48px). Giữ nguyên khối đó; không thêm `--spacing-<tên>` mới trùng tên kích thước (`3xs..7xl`) mà không thêm namespace bề rộng tương ứng. Test hồi quy: `web/src/styles/theme.test.ts` (biên dịch `index.css` bằng `@tailwindcss/node`).
- Bố cục responsive: < 768px header + bottom nav, lưới tủ đồ 2 cột, chip lọc cuộn ngang; 768-1023px sidebar dạng rail (`w-rail` = `--size-rail` 88px, icon + nhãn nhỏ, `ml-rail p-lg`); >= 1024px sidebar đầy đủ (`lg:w-sidebar`, `lg:ml-sidebar lg:p-xl`). Không trang nào được cuộn ngang ở 375/768/820/1440.
- Lịch sale (`pages/Calendar.tsx`, `components/SaleCalendar.tsx`, toán ngày `lib/calendarDates.ts` trên chuỗi `YYYY-MM-DD` theo UTC, tuần bắt đầu T2, "hôm nay" theo giờ VN): Tháng/Tuần/Ngày tự viết (không dùng thư viện lịch). Lấy dữ liệu bằng `useCalendarRange(from, to)` -> `GET /api/calendar?from&to` (tối đa 62 ngày; gồm ngày hết hạn sản phẩm `kind:'expiry'`); thẻ đếm ngược dùng `useCalendar(90)`. Mobile (< 768px): tháng = chấm màu + danh sách ngày đang chọn, tuần = danh sách 7 ngày. Lưới dùng roving tabindex (mũi tên, Home/End, PageUp/PageDown; pill trong lưới tabIndex -1, Enter trên ô ngày mở hộp thoại liệt kê sự kiện), nhãn ô "Thứ Năm, 3 tháng 12, 2 sự kiện". Sửa/xoá sản phẩm invalidate cả `['calendar']`. Form sản phẩm có ô "Hạn sử dụng" (`expiryAt`).
- Form nhiều bước: nút "Tiếp tục" và nút submit phải có `key` khác nhau, nếu không React dùng lại cùng `<button>` và nó thành `type="submit"` ngay trong lúc click -> form bị gửi ở bước 2.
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
- `createApp({ fetchImpl?, sendTelegram? })`. Routes: `routes/calendar.ts` (`todayVn()` = ngày VN; `days` kẹp 1-366, mặc định 60; hoặc `from`+`to` YYYY-MM-DD gồm 2 đầu, tối đa `MAX_RANGE_DAYS`=62, sai -> 400, trả thêm `{kind:'expiry',productId}` từ `Product.expiryAt` (so tiền tố chuỗi ngày; bỏ sản phẩm `status: 'het'`)), `settings.ts`, `push.ts`, `telegram.ts`. Sale có sẵn tính từ `@glowshelf/shared`, `SaleEvent` model chỉ chứa sự kiện riêng của user.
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
  - Hero: `SceneCanvas transparent` (canvas alpha, KHÔNG `<color attach="background">`), nền là một đĩa tròn đục (`circleGeometry`) có quầng mận tắt dần về `--color-background` ở mép -> không có khung chữ nhật quanh hero; không dùng mask cạnh. Fallback tĩnh dùng `.hero-orb` (radial `closest-side`, ra trong suốt).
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
