# CLAUDE.md - hướng dẫn cho agent (GlowShelf)

GlowShelf: "Tủ mỹ phẩm & săn sale cho người thương". Tên viết đúng **GlowShelf**. Mọi chữ hiển thị cho người dùng bằng **tiếng Việt**; mã nguồn, tên biến, tên file bằng tiếng Anh.

## Lệnh

| Lệnh | Tác dụng |
|------|----------|
| `npm install` | Cài dependencies cho mọi workspace |
| `npm run typecheck` | `tsc -b` (shared, server, worker) rồi `tsc -p web --noEmit` (web không dùng project references vì Vite/noEmit), `tsc -p api --noEmit`, `tsc -p e2e` |
| `npm test` | `vitest run --passWithNoTests` (cấu hình ở `vitest.config.ts`, dùng `test.projects`: shared, server, web, worker) |
| `npx vitest run server` | Chỉ test server (mongodb-memory-server; cần mạng lần đầu để tải mongod) |
| `npx vitest run web` | Chỉ test web (jsdom + Testing Library) |
| `npm run dev:local` | API + Vite cùng lúc (`concurrently`); `server/src/dev.ts --local`: LUÔN dùng Mongo nhúng persist ở `.data/mongo` (wiredTiger, port 27027, gitignore), bỏ qua `MONGODB_URI` (in 1 dòng); mongod sót đúng `.data/mongo` được ping rồi dùng lại, cổng bị chương trình khác chiếm thì báo lỗi; tắt bằng SIGINT/SIGTERM/SIGBREAK hoặc lỗi listen đều qua `shutdown()`; tự seed tài khoản demo `demo@glowshelf.vn` / `GlowShelf@2026`. Vite tự nhảy sang 5174 nếu 5173 bận |
| `npm run dev:local:api` | Chỉ API của `dev:local` |
| `npm run seed:demo` | `server/src/dev/seedDemoCli.ts`: seed demo idempotent (theo email/tên sản phẩm/tên sự kiện); Mongo nhúng (dùng lại mongod của `dev:local` nếu đang chạy) hoặc `MONGODB_URI` chỉ khi host loopback (`canSeedUri` ở `dev/localMongo.ts`; DB từ xa cần `ALLOW_REMOTE_SEED=1`). Reset: xoá `.data/`. Mongod sót: `taskkill /F /IM mongod-x64-win32-8.2.6.exe` |
| `npm run dev -w server` | API dev ở `http://localhost:3000` (`server/src/dev.ts`, đọc `.env` ở gốc nếu có; cần `MONGODB_URI`). Dev (không phải production) thiếu `JWT_SECRET`/`APP_URL` thì `server/src/dev/devEnv.ts` điền giá trị dev + cảnh báo |
| `npm run dev -w web` | Vite dev ở `http://localhost:5173`, proxy `/api` -> `localhost:3000` (chạy cùng lúc với server). Env `WEB_PORT` (cổng Vite) và `API_PORT` (đích proxy) để chạy song song, vd. worktree: `PORT=3100 API_PORT=3100 WEB_PORT=5190 LOCAL_MONGO_PORT=27127 npm run dev:local` |
| `npm run build -w web` | Typecheck web + build production vào `web/dist` |
| `npm run preview -w web` | `vite preview` bản build (cổng 4173, `--port` để đổi), proxy `/api` như dev (`API_PORT`) |
| `npm run e2e` | `playwright test` (`playwright.config.ts`): 3 project `iPhone 13`, `iPad (gen 7)` (WebKit), `Desktop Chrome`. webServer tự bật `npm run e2e:api -w server` (cổng `E2E_API_PORT` 3210) + Vite (`E2E_WEB_PORT` 5210, `--strictPort`), không dùng lại server có sẵn. Lần đầu: `npx playwright install chromium webkit` |
| `npm run e2e:api -w server` | `server/src/dev.ts --memory`: API dev với Mongo **in-memory** (thư mục tạm, DB trống, xoá khi tắt; không đọc `.env`, không seed demo). Playwright đặt `E2E_INSECURE_COOKIE=1` (WebKit trên Windows không lưu cookie `Secure` qua http; `sessionCookieSecure()` bỏ qua cờ này khi `NODE_ENV=production` hoặc có `VERCEL`) |
| `npm run bot` | Bot giá 1 lượt (`node --import tsx worker/src/run.ts`); lượt thường chỉ in 1 dòng tóm tắt (`formatRunOutput`, không userId/tên sản phẩm/giá vì log GitHub Actions có thể công khai); `npm run bot -- --dry-run` không ghi DB, không gửi, in chi tiết; `-- --verbose` in chi tiết khi chạy thật |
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
- **Import tương đối trong `server/src`, `shared/src`, `api/` phải có đuôi `.ts`** (`from './db.ts'`, `'../models/index.ts'`). `tsconfig.base.json` bật `allowImportingTsExtensions` + `rewriteRelativeImportExtensions`; Vercel biên dịch từng file TS sang ESM và đổi `.ts` -> `.js`, mà Node ESM không tự đoán đuôi, nên import thiếu đuôi làm Function crash (`ERR_MODULE_NOT_FOUND`) dù local vẫn chạy. `shared/package.json` cố ý dùng `"main": "src/index"` (không có `exports`): Vite/tsx tự tìm `index.ts`, trên Vercel Node tìm được `src/index.js` đã biên dịch (cảnh báo DEP0151 vô hại). Đừng thêm `exports` trỏ `.ts` hay `.js`: nft của Vercel không trace được shared nữa. Web/worker vẫn import không đuôi (Vite/tsx).
- Secrets chỉ qua biến môi trường, liệt kê ở `.env.example`. Không hard-code. Chỉ một file `.env` ở gốc repo: server đọc `../.env`, Vite đọc `VITE_*` từ gốc qua `envDir` (`web/vite.config.ts`); không dùng `web/.env`.

## Nơi lưu file

| Việc | Thư mục / file |
|------|----------------|
| Enum, Zod schema, parser URL, giá, lịch sale dùng chung | `shared/src/` (export hết qua `index.ts`: `parseProductUrl`/`InvalidUrlError` ở `parseUrl.ts`, `parseVndPrice`/`formatVnd` ở `price.ts`, `registerSchema`/`loginSchema`/`productInputSchema`/`linkInputSchema`/`settingsSchema` ở `schemas.ts`, `getSaleEvents`/`upcomingSaleEvents` ở `saleCalendar.ts`) |
| API Hono (app, db, models, routes, auth, lib) | `server/src/` |
| Điểm vào Vercel Function (một function cho mọi `/api/*`) | `api/index.ts` (+ `api/tsconfig.json`), cấu hình `vercel.json` |
| Bot giá (rules, sources, notify, run) | `worker/src/` |
| Giao diện React (pages, components, lib, three, styles) | `web/src/` |
| Service worker (precache + push, `injectManifest` qua vite-plugin-pwa; có `tsconfig.sw.json` riêng với lib WebWorker). Điều hướng HTML đi **mạng trước** (`NavigationRoute` + `NetworkFirst`, cache `gs-pages`, offline -> `index.html` trong precache), đăng ký TRƯỚC `precacheAndRoute`; `notificationclick` lỗi `navigate()` thì `openWindow` | `web/src/sw.ts` |
| Icon PWA + favicon PNG (sinh bằng `npm run gen:icons -w web`: logo Rose Noir trên nền `#16101A`; 192/512, maskable 192/512, apple-touch 180, favicon 32) | `web/public/icons/`, `web/public/favicon.svg` |
| Token CSS dùng trong web | `web/src/styles/tokens.css` (sinh từ design system) |
| Design system chuẩn | `design-system/glowshelf/MASTER.md`, `tokens.css`, `tokens.json` |
| Skill thiết kế | `.claude/skills/ui-ux-pro-max/` |
| Workflow cron bot | `.github/workflows/price-bot.yml` |
| E2E Playwright | `e2e/*.spec.ts` (+ `e2e/tsconfig.json`), cấu hình `playwright.config.ts` ở gốc |
| Font tự host (@fontsource, subset latin/latin-ext/vietnamese) + font dự phòng chỉnh số đo | `web/src/styles/fonts.css` |
| Ảnh chụp cho README (JPEG nhỏ) | `docs/screenshots/` |
| Spec & plan | `docs/superpowers/` |

Cấu trúc thư mục tổng quát (bảng "File nào ở đâu"): xem `README.md`.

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
- **Merge trong một git worktree riêng, không bao giờ trong cây làm việc người dùng đang chạy** (`D:/notemipham` thường đang chạy Vite 5173 + API 3000: checkout/merge ở đó làm Vite đọc file dở dang, lỗi PostCSS/`package.json`). Vd. `git worktree add ../wt-merge main` rồi merge/push ở đó. Agent làm việc trong worktree dùng cổng khác (`PORT`, `API_PORT`, `WEB_PORT`, `LOCAL_MONGO_PORT`) và tắt mọi tiến trình đã bật (Windows: `taskkill /PID <pid> /T /F`).
- Không bao giờ commit `.env*` (trừ `.env.example`), `node_modules`, `dist`, `.superpowers/`.
- Mỗi task cập nhật phần liên quan của `README.md` và `CLAUDE.md` (lệnh mới, thư mục mới, biến env mới).

## Checklist trước khi commit

- [ ] `npm run typecheck` exit 0
- [ ] `npm test` xanh
- [ ] `npm run build -w web` exit 0 (có chunk `three-*.js` riêng; `index-*.js` không import three)
- [ ] `npm run e2e` xanh cả 3 project (iPhone 13, iPad gen 7, Desktop Chrome)
- [ ] Với thay đổi UI: chụp màn hình 3 viewport (375 hoặc iPhone 13, 768/810 iPad, 1280-1440 desktop) và tự xem; không cuộn ngang; nếu đụng bundle/font/layout trang đầu: Lighthouse mobile `/` và `/tu-do` (bản `vite preview`) Accessibility >= 95, Performance >= 80, CLS < 0.1
- [ ] Đụng `server/`, `shared/` hoặc `api/`: import tương đối có đuôi `.ts`; đổi cấu hình deploy thì chạy thử `vercel build` (mục E2E, Lighthouse, deploy)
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
- Web (`web/src`): `lib/` (api, queries, types), `components/` (AppShell, BottomNav, Sidebar, Button, Field...), `pages/`, `styles/tokens.css` (token) + `styles/index.css` (`@theme inline` ánh xạ token sang utility Tailwind: `bg-primary`, `p-md`, `min-h-touch`, `shadow-md`...). Hook dữ liệu ở `lib/queries.ts` (TanStack Query), mutation ghi xong phải invalidate key liên quan. Thông báo validate tiếng Việt cấu hình ở `lib/zodVi.ts`. Nhãn enum tiếng Việt ở `lib/labels.ts`; `lib/push.ts` (`enablePush` (chờ SW tối đa 10s rồi ném `PushNotReadyError` "Trình duyệt chưa sẵn sàng…"), `disablePush`/`getDeviceSubscription` theo thiết bị, iOS cần cài PWA, đọc `VITE_VAPID_PUBLIC_KEY`). Công tắc push ở Cài đặt là **theo thiết bị**: bật = `notifyPush && thiết bị này có subscription`; tắt chỉ huỷ endpoint của thiết bị này (không đặt `notifyPush=false`); bật đặt `notifyPush=true` nếu đang false. `useLogout` gọi `disablePush()` (best effort, tối đa 3s) TRƯỚC `POST /api/auth/logout`; `lib/sale.ts` (badge sale, ngày VN). Trang nặng (form, chi tiết/Recharts, lịch, cài đặt) lazy theo route. 401 ở query hoặc mutation đều đặt `me = null` và bỏ cache không còn ai xem (xem `createQueryClient`); đăng nhập/đăng ký thành công xoá mọi query khác `me` (`startSession`) để tài khoản khác không thấy cache cũ. Màn hình lỗi chỉ khi **chưa có dữ liệu** (`isError && !data`; RequireAuth: `me.data === undefined`, có nút "Thử lại"): refetch nền lỗi thì giữ trang/form đang mở. Lỗi render/tải chunk: `components/ErrorBoundary.tsx` ("Đã có lỗi" + "Tải lại"), một cái `variant="page"` quanh `<Routes>` (App), một cái `variant="section"` quanh `<Outlet />` của AppShell (trong `motion.div key={pathname}` nên đổi trang là reset). `main.tsx` gọi `installPreloadErrorReload()` (`lib/chunkReload.ts`): `vite:preloadError` -> tải lại trang 1 lần (sessionStorage, không lặp trong 60s). Badge sale champagne "−x%" khi link có `discountPct`/`originalPrice` (API danh sách trả từ snapshot mới nhất), còn lại "Đang sale". Ô "Tổng đang giảm" ở Tủ đồ = tổng `originalPrice − lastPrice` của các link đang thấp hơn giá gốc (`totalDiscount` ở `lib/sale.ts`; không gọi là "tiết kiệm" vì chưa chắc đã mua).
- **Bề rộng Tailwind (bắt buộc):** token spacing `--spacing-xs..3xl` (cho `p-md`, `gap-lg`...) trùng tên với thang container; Tailwind v4 tra `w-*`/`min-w-*`/`max-w-*` theo `--width|--min-width|--max-width` -> `--spacing` -> `--container`, nên nếu thiếu khối `--max-width-*`/`--width-*`/`--min-width-*` trong `index.css` thì `max-w-md` thành `1rem` (lỗi thẻ đăng nhập co còn ~48px). Giữ nguyên khối đó; không thêm `--spacing-<tên>` mới trùng tên kích thước (`3xs..7xl`) mà không thêm namespace bề rộng tương ứng. Test hồi quy: `web/src/styles/theme.test.ts` (biên dịch `index.css` bằng `@tailwindcss/node`).
- Bố cục responsive: < 768px header + bottom nav, lưới tủ đồ 2 cột, chip lọc cuộn ngang; 768-1023px sidebar dạng rail (`w-rail` = `--size-rail` 88px, icon + nhãn nhỏ, `ml-rail p-lg`); >= 1024px sidebar đầy đủ (`lg:w-sidebar`, `lg:ml-sidebar lg:p-xl`). Không trang nào được cuộn ngang ở 375/768/820/1440.
- Lịch sale (`pages/Calendar.tsx`, `components/SaleCalendar.tsx`, toán ngày `lib/calendarDates.ts` trên chuỗi `YYYY-MM-DD` theo UTC, tuần bắt đầu T2, "hôm nay" theo giờ VN): Tháng/Tuần/Ngày tự viết (không dùng thư viện lịch). Lấy dữ liệu bằng `useCalendarRange(from, to)` -> `GET /api/calendar?from&to` (tối đa 62 ngày; gồm ngày hết hạn sản phẩm `kind:'expiry'`); thẻ đếm ngược dùng `useCalendar(90)`. Mobile (< 768px): tháng = chấm màu + danh sách ngày đang chọn, tuần = danh sách 7 ngày. Lưới dùng roving tabindex (mũi tên, Home/End, PageUp/PageDown; pill trong lưới tabIndex -1, Enter trên ô ngày mở hộp thoại liệt kê sự kiện), nhãn ô "Thứ Năm, 3 tháng 12, 2 sự kiện". Sửa/xoá sản phẩm invalidate cả `['calendar']`. Form sản phẩm có ô "Hạn sử dụng" (`expiryAt`).
- Form nhiều bước: nút "Tiếp tục" và nút submit phải có `key` khác nhau, nếu không React dùng lại cùng `<button>` và nó thành `type="submit"` ngay trong lúc click -> form bị gửi ở bước 2.
- **Hiệu năng trang đầu (Lighthouse mobile):** Login/Register/ProductForm/Settings/Calendar/ProductDetail lazy (zod + react-hook-form + Recharts không ở bundle chính); trang nào dùng zod gọi `setupZodVi()` ở đầu module (không gọi ở `main.tsx`). Font tự host qua `styles/fonts.css`, không thêm `<link>` Google Fonts. `--font-heading`/`--font-body` có font dự phòng chỉnh số đo (`"Cormorant Garamond Fallback"`, `"Manrope Fallback"`) để swap không gây CLS; đổi font thì đo lại `size-adjust`. Trên mobile (< 768px) cảnh 3D (hero, tủ trống) chỉ tải sau tương tác đầu tiên (`lib/useFirstInteraction.ts`); desktop tải khi rảnh.
- **A11y khung app:** `AppShell` có skip link "Bỏ qua, tới nội dung chính" -> `<main id="noi-dung" tabIndex={-1}>`; đổi route thì focus `main` (trừ lần đầu, trừ khi trang đã tự focus phần tử bên trong). Ô mật khẩu dùng `PasswordField` (nút "Hiện mật khẩu", `aria-pressed`). Tiêu đề card sản phẩm là `h2` (thứ tự heading). Tự bấm "Đăng xuất" -> về Landing `/` (`didUserLogOut()` trong `lib/queries.ts`, xử lý ở `RequireAuth`); hết phiên/401 -> `/login?next=`. Không `navigate()` trong `useLogout`: BrowserRouter điều hướng trong `startTransition` nên `me = null` (đồng bộ) luôn thắng.
- Ngoại lệ vùng chạm đã chấp nhận: pill sự kiện trong lưới lịch tháng/tuần cao 24px (WCAG 2.5.8 >= 24px; `tabIndex -1`, ô ngày chứa nó >= 44px và Enter mở hộp thoại).
- Chạy script skill từ gốc repo: `python -I ".claude/skills/ui-ux-pro-max/scripts/search.py" "<query>" ...`.

## Server (Task 3)
- `createApp(deps?)` ở `server/src/app.ts`; mọi route dưới `/api`; ZodError → 400 `{error:'validation',issues}`, lỗi khác → 500 `{error:'internal'}`.
- Env dùng: `MONGODB_URI` (`connectDb()` cache trên `globalThis`), `JWT_SECRET` (thiếu thì ném lỗi khi ký/xác minh). Cookie session `gs_session` do `server/src/auth/session.ts`; route cần đăng nhập dùng middleware `requireUser` (đặt `c.var.userId`).
- Models ở `server/src/models/` (7 model; `SaleEvent` chỉ lưu sự kiện người dùng thêm). Test helper: `server/src/test/helpers.ts` (`startMemoryDb`, `registerAndLogin`).
- Vercel: `api/index.ts` export Web Standard `{ fetch(request) }` gọi `createApp().fetch` (không cần adapter `@hono/node-server`); `vercel.json` rewrite `/api/(.*)` -> `/api` (Vercel giữ URL gốc nên Hono thấy `/api/...`). Xem mục E2E, Lighthouse, deploy.

## Products & links API (Task 4)
- `createApp({ fetchImpl? })` (một object deps duy nhất; Task 5 thêm `sendTelegram`). Routes: `server/src/routes/products.ts` (`/api/products`, `/api/products/:id/links`), `server/src/routes/links.ts` (`/api/links/:id`, `/history`).
- Mọi truy vấn lọc theo `userId`; không thuộc user hoặc ObjectId sai → 404 `{error:'not-found'}`. Link rút gọn được `server/src/lib/resolveUrl.ts` (`resolveShortUrl`) theo redirect; id TikTok lưu ở `tiktokProductId`.

## Calendar, settings, push, Telegram (Task 5)
- `createApp({ fetchImpl?, sendTelegram? })`. Routes: `routes/calendar.ts` (`todayVn()` = ngày VN; `days` kẹp 1-366, mặc định 60; hoặc `from`+`to` YYYY-MM-DD gồm 2 đầu, tối đa `MAX_RANGE_DAYS`=62, sai -> 400, trả thêm `{kind:'expiry',productId}` từ `Product.expiryAt` (so tiền tố chuỗi ngày; bỏ sản phẩm `status: 'het'`)), `settings.ts`, `push.ts`, `telegram.ts`. Sale có sẵn tính từ `@glowshelf/shared`, `SaleEvent` model chỉ chứa sự kiện riêng của user.
- `server/src/lib/telegram.ts` là sender thật duy nhất (`sendTelegram(chatId, {text, photoUrl?, buttonUrl?}, token?)`), export từ `@glowshelf/server`; worker (Task 9) import lại, không viết bản thứ hai. Không log/đưa token vào lỗi.
- Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` (chưa đặt -> `POST /api/telegram/link-token` trả 503 `{error:'telegram-not-configured'}`), `TELEGRAM_WEBHOOK_SECRET` (so sánh constant-time; chưa đặt -> webhook 401). `POST /api/push/subscribe` chỉ nhận `endpoint` https. `connectDb` đặt `serverSelectionTimeoutMS: 8000`, `maxPoolSize: 10`; `PriceSnapshot` có index `{linkId:1, checkedAt:-1}`. Đặt webhook: `setWebhook?url=$APP_URL/api/telegram/webhook&secret_token=$TELEGRAM_WEBHOOK_SECRET`.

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
- `worker/src/sources/tiktok.ts`: `extractTiktokPrice(html, tiktokProductId?)` (thuần, test bằng fixture `__fixtures__/tiktok-*.html`; có id thì chỉ nhận giá trong object JSON mang đúng `product_id`/`productId`/`item_id`/`id` đó, không đi vào object của sản phẩm khác (gợi ý), JSON-LD nhiều Product thì chỉ lấy Product khớp id; không có -> `not-found`), `fetchTiktokPrice(url, tiktokProductId)` import `playwright` **lười** (test/Shopee-only không cần trình duyệt), trình duyệt dùng chung tự mở lại nếu bị ngắt/crash, `closeTiktokBrowser()`.
- `worker/src/notify/webpush.ts`: `sendPushToUser(userId, {title, body, url, image?}, deps?)`; 404/410 -> xoá subscription, lỗi khác log rồi đi tiếp. `url` của push là đường dẫn cùng origin (`/sp/<productId>`, `/lich-sale`); nút Telegram dùng `offerLink` affiliate hoặc URL link (sale-event: `APP_URL/lich-sale`).
- `worker/src/run.ts`: `runBot({ dryRun, now?, deps? })` (deps tiêm được: `fetchShopee`, `fetchTiktok(url, tiktokProductId)`, `sendTelegram`, `sendPush`, `sleep`, `log`, `appUrl`), `formatRunOutput(report, {verbose})` và CLI. Log lỗi không in userId. Telegram dùng `sendTelegram` từ `@glowshelf/server/telegram` (không viết sender thứ hai).
- Worker import server qua subpath nhẹ, **không** import `@glowshelf/server` (nạp cả Hono app): `@glowshelf/server/models` (models + `connectDb`/`disconnectDb`), `@glowshelf/server/db`, `@glowshelf/server/telegram`. Test DB dùng `worker/src/test/memoryDb.ts`.
- Bất biến (Review Focus 2, 5): fetch không `ok` -> không snapshot, không đổi `lastPrice`/`lowestPrice`, không báo, chỉ `trackStatus` (`blocked`, hoặc `unsupported` khi Shopee thiếu env, log 1 lần/lượt). `min30d` tính TRƯỚC khi ghi snapshot mới và bỏ qua chuỗi snapshot mới nhất có giá <= giá hiện tại chưa được báo (ghi sau lần báo gần nhất), để price-drop gặp giờ im lặng hoặc gửi lỗi vẫn được báo ở lượt sau (`baselineMin30d` trong `run.ts`). Mốc price-drop bị hoãn (giờ im lặng hoặc mọi kênh lỗi) được lưu ở `ProductLink.pendingDropBaseline`; lượt sau dùng `max(min30d tính được, pendingDropBaseline)` để giá giảm tiếp theo bậc (100k -> 90k -> 85k trong đêm) vẫn báo đúng 15% vào buổi sáng; xoá khi đã gửi hoặc giá quay lại >= mốc. Giá đáng ngờ (< 40% `lastPrice`): không snapshot, không báo, `trackStatus` giữ nguyên, ghi `suspectPrice`/`suspectAt`; lượt sau cùng giá (±2%) mới nhận (`report.summary.suspect`). Dedupe: `Notification` mới nhất theo (user, link) cho target-hit/price-drop; theo (user, `eventDate`) cho sale-event (lỗi của 1 user trong vòng sale-event được bắt riêng, không chặn user khác). Giờ im lặng: không gửi, không ghi `Notification`. Chỉ ghi `Notification` khi ít nhất 1 kênh gửi thành công.
- Workflow `.github/workflows/price-bot.yml`: Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `npm run bot`, secrets `MONGODB_URI, TELEGRAM_BOT_TOKEN, VAPID_*, SHOPEE_AFFILIATE_*, APP_URL`.

## E2E, Lighthouse, deploy (Task 10)
- `e2e/main-flow.spec.ts`: đăng ký (email duy nhất theo project + thời gian) -> `/tu-do` trống -> thêm sản phẩm link `https://shopee.vn/...-i.<shop>.<item>` + giá nhập tay -> chi tiết có biểu đồ 1 điểm (`role="img"` "Biểu đồ giá 1 lần kiểm tra") -> card ở Tủ đồ có `289.000 ₫` -> Lịch sale Tháng (grid "Lịch tháng") / Tuần / Ngày (`aria-pressed`) -> "Đăng xuất" về `/` -> `/tu-do` chuyển `/login`. Mỗi trang assert `scrollWidth <= innerWidth`. Selector theo role/label tiếng Việt; đổi nhãn UI thì sửa spec.
- Lighthouse (2026-12-04, mobile, `vite preview` + API dev, Chromium của Playwright): `/` Perf 92-97 (một lần 78 khi máy bận), A11y 100, CLS 0.001; `/tu-do` (đăng nhập bằng cookie) Perf 88-90, A11y 100, CLS 0. Trước Task 10: `/` Perf 64 (TBT 4.4s do tải three.js trên mobile), `/tu-do` lỗi heading-order.
- `vercel.json`: `framework: vite`, `installCommand: npm ci`, `buildCommand: npm run build -w web`, `outputDirectory: web/dist`, `functions["api/index.ts"].maxDuration = 30`, rewrites `/api/(.*)` -> `/api` rồi `/((?!api/|api$|assets/)(?!.*\.[A-Za-z0-9]+$).*)` -> `/index.html` (filesystem được ưu tiên trước rewrite; `/assets/*` và mọi đường dẫn có đuôi file KHÔNG rơi về index.html, để chunk cũ đã xoá trả 404 thay vì HTML 200 làm `import()` hỏng; test `web/src/test/vercelRewrite.test.ts`), header cache cho `/assets/*` (immutable) và `/sw.js` (no-cache). Không dùng `:path*` trong source rewrite API (Vercel nối `?path=...` vào query).
- `api/tsconfig.json` (Vercel dùng tsconfig gần entry nhất, viết tsconfig tạm trong thư mục tạm rồi `extends` nó): phải có `typeRoots: ["../node_modules/@types"]` (không thì TS2688 không tìm thấy `node`), KHÔNG đặt `noEmit` (typecheck dùng `tsc -p api --noEmit`).
- Thử build Vercel không cần đăng nhập: tạo `.vercel/project.json` = `{"projectId":"_local","orgId":"_local","settings":{"framework":"vite","nodeVersion":"24.x"}}`, dừng mọi Vite/preview đang giữ file trong `node_modules` (`npm ci` sẽ xoá), rồi `TMP=D:\vercel-tmp TEMP=D:\vercel-tmp npx vercel@latest build --yes` (Windows: thư mục tạm phải cùng ổ đĩa với repo, nếu không source map khác ổ làm Vercel báo "TypeScript did not emit an output"). Kiểm tra `.vercel/output/functions/api/index.func`: chép ra ngoài repo, chép `shared/` vào `node_modules/@glowshelf/shared` (mô phỏng `filePathMap`), `import('./api/index.js')` rồi gọi `default.fetch(new Request(...))`. Xoá `.vercel/` sau khi xong (gitignore). Không deploy, không `vercel login` khi người dùng chưa đồng ý.
