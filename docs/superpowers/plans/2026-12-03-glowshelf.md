# GlowShelf Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web đa người dùng để lưu mỹ phẩm (kèm link Shopee/TikTok Shop), theo dõi giá và báo sale qua Telegram + Web Push, UI mobile-first có animation và 3D.

**Architecture:** npm workspaces monorepo. `shared/` (Zod schemas, URL parser, lịch sale, định dạng giá) dùng chung cho `server/` (Hono app + Mongoose, chạy trên Vercel qua `api/[...route].ts`), `web/` (Vite + React SPA, PWA) và `worker/` (bot giá chạy bằng GitHub Actions cron). Phần logic thuần (parser, luật báo giá, chữ ký Shopee) tách riêng để unit test.

**Tech Stack:** Node 22+, TypeScript strict, Hono + @hono/node-server, Mongoose 8, jose (JWT), bcryptjs, Zod, Vitest, mongodb-memory-server, React 19, Vite, Tailwind CSS v4, Framer Motion, @react-three/fiber + drei, TanStack Query, React Router 7, Recharts, lucide-react, vite-plugin-pwa (injectManifest), web-push, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-glowshelf-design.md`

**Lệch so với spec (quyết định khi lập plan):** spec ghi thư mục `api/` chứa handlers; plan đặt logic API ở workspace `server/` (Hono app) và `api/[...route].ts` chỉ là entry 1 dòng cho Vercel, để test bằng `app.request()` mà không cần mock req/res.

## Global Constraints

- Tên sản phẩm: **GlowShelf** (đúng hoa/thường như vậy ở mọi nơi hiển thị); phụ đề: **"Tủ mỹ phẩm & săn sale cho người thương"**; `<title>` = `GlowShelf`; PWA `name: "GlowShelf"`, `short_name: "GlowShelf"`; root package `name: "glowshelf"`, workspace scope `@glowshelf/*`.
- Mọi chữ hiển thị cho người dùng bằng **tiếng Việt**; mã nguồn/tên biến tiếng Anh.
- Giá lưu là **số nguyên VND**; hiển thị bằng `formatVnd()` (`Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })`).
- Ngày/giờ nghiệp vụ theo múi giờ **`Asia/Ho_Chi_Minh`**; ngày sale biểu diễn dạng chuỗi `YYYY-MM-DD`.
- Enum cố định: `Platform = 'shopee' | 'tiktok' | 'other'`; `Category = 'skincare' | 'makeup' | 'body' | 'hair' | 'perfume' | 'other'`; `ProductStatus = 'dang-dung' | 'het' | 'muon-mua'`; `TrackStatus = 'ok' | 'blocked' | 'unsupported' | 'pending'`; `AlertType = 'target-hit' | 'price-drop' | 'sale-event'`.
- Session: JWT HS256 (jose) trong cookie `gs_session`, `httpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` (30 ngày). Mật khẩu ≥ 8 ký tự, bcryptjs cost 10.
- Mặc định cài đặt người dùng: `dropThresholdPct = 10`, giờ im lặng `23:00–07:00`, cả 2 kênh bật nếu đã kết nối.
- Bot cron: `0 */3 * * *` (UTC) + `workflow_dispatch`.
- UI theo skill ui-ux-pro-max: contrast ≥ 4.5:1, vùng chạm ≥ 44×44px, CLS < 0.1, chỉ dùng icon SVG lucide-react (không dùng emoji làm icon), tôn trọng `prefers-reduced-motion`, bottom nav ≤ 5 mục trên mobile (< 768px), sidebar từ 768px trở lên.
- Màu/font/spacing chỉ lấy từ token CSS sinh từ design system (`web/src/styles/tokens.css`), không viết hex thô trong component.
- **Git workflow (do người dùng yêu cầu):** remote `origin = https://github.com/congpx-udu/GlowShelf.git`, nhánh chính `main`. Mỗi task làm trên nhánh riêng `feature/NN-<slug>` tách từ `main` mới nhất (NN = số task 2 chữ số). Implementer chỉ commit trên nhánh feature, không merge, không push. Controller sau khi review sạch: `git push -u origin feature/NN-<slug>` → `git checkout main && git merge --no-ff feature/NN-<slug>` → `git push origin main`. Commit theo Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không bao giờ commit `.env*` (trừ `.env.example`), `node_modules`, `dist`, `.superpowers/`.
- **Tài liệu bắt buộc:** `README.md` (cho người dùng/dev: giới thiệu, tính năng, cấu trúc thư mục, cài đặt & chạy local, biến môi trường, quy trình nhánh & push git, kiểm thử, deploy) và `CLAUDE.md` (cho agent: lệnh build/test/dev, quy ước code, file nào đặt ở đâu, quy trình nhánh/commit/push ở trên, checklist kiểm thử trước khi commit, ràng buộc UI của skill ui-ux-pro-max). Task 1 tạo cả hai bản khung; mỗi task sau **cập nhật** phần liên quan (lệnh mới, thư mục mới, biến env mới); Task 10 hoàn thiện.
- Secrets chỉ qua biến môi trường (liệt kê ở `.env.example`): `MONGODB_URI, JWT_SECRET, APP_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, SHOPEE_AFFILIATE_APP_ID, SHOPEE_AFFILIATE_SECRET`. Web dùng `VITE_VAPID_PUBLIC_KEY`.

## Review Focus

1. **Link rút gọn** (`s.shopee.vn/…`, `vt.tiktok.com/…`, `vm.tiktok.com/…`) — người dùng hay copy từ app; server phải tự theo redirect để lấy shopId/itemId, không báo lỗi. → test ở Task 5.
2. **Scraper trả trang captcha / giá rỗng / giá 0** — không được ghi snapshot, không được báo "giảm 100%"; đặt `trackStatus='blocked'`. → test ở Task 9.
3. **Chuỗi giá kiểu Việt Nam** (`"₫1.234.000"`, `"1.234.000 ₫"`, `"123000.00"` của Shopee API, khoảng giá `"₫99.000 - ₫150.000"`) — lấy đúng giá thấp nhất dưới dạng số nguyên. → test ở Task 2.
4. **Truy cập chéo dữ liệu** — user A gọi GET/PATCH/DELETE với id sản phẩm/link của user B phải nhận 404. → test ở Task 5.
5. **Push subscription hết hạn** (web-push trả 404/410) — xoá subscription đó và gửi tiếp cho các subscription khác, không làm hỏng cả lượt chạy. → test ở Task 9.

---

## File Structure

```
package.json                 workspaces: shared, server, web, worker; scripts test/typecheck/dev
tsconfig.base.json           strict, moduleResolution bundler, target ES2022
vitest.workspace.ts          gom test của shared/server/worker/web
vercel.json                  build web → web/dist; rewrite SPA; functions api/**
api/[...route].ts            export default handle(app)  (Vercel Node runtime)
.env.example
.github/workflows/price-bot.yml
.claude/skills/ui-ux-pro-max/   skill (clone từ GitHub)
design-system/glowshelf/     MASTER.md, tokens.css (sinh bởi skill)

shared/src/
  enums.ts          hằng & type enum ở Global Constraints
  schemas.ts        Zod: registerSchema, loginSchema, productInputSchema, linkInputSchema, settingsSchema
  parseUrl.ts       parseProductUrl()
  price.ts          parseVndPrice(), formatVnd()
  saleCalendar.ts   getSaleEvents(), upcomingSaleEvents(), tetDates
  index.ts          re-export

server/src/
  app.ts            createApp(): Hono — mount routes, error handler JSON {error}
  db.ts             connectDb(uri) cache kết nối cho serverless
  models/           User.ts Product.ts ProductLink.ts PriceSnapshot.ts PushSubscription.ts Notification.ts SaleEvent.ts
  auth/session.ts   signSession(), verifySession(), requireUser middleware
  routes/auth.ts products.ts links.ts calendar.ts settings.ts push.ts telegram.ts
  lib/resolveUrl.ts resolveShortUrl()
  test/helpers.ts   startMemoryDb(), registerAndLogin()

worker/src/
  rules.ts          evaluatePrice(), shouldNotify(), inQuietHours()
  sources/shopeeAffiliate.ts   signShopeeRequest(), fetchShopeePrice()
  sources/tiktok.ts            extractTiktokPrice(html), fetchTiktokPrice()
  notify/webpush.ts            sendPushToUser()
  run.ts            runBot({ dryRun }) — orchestration, CLI entry

web/src/
  main.tsx, App.tsx (router), styles/tokens.css, styles/index.css
  lib/api.ts (fetch wrapper), lib/queries.ts (TanStack hooks)
  components/AppShell.tsx BottomNav.tsx Sidebar.tsx ProductCard.tsx PriceChart.tsx Field.tsx Button.tsx
  three/HeroScene.tsx CosmeticModels.tsx MiniBottle.tsx useCanRender3D.ts
  pages/Landing.tsx Login.tsx Register.tsx Shelf.tsx ProductForm.tsx ProductDetail.tsx Calendar.tsx Settings.tsx
  sw.ts             service worker: precache + push + notificationclick
e2e/                Playwright specs
```

---

### Task 1: Scaffold monorepo, cài skill thiết kế, sinh design system

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `vitest.workspace.ts`, `.gitignore`, `.env.example`, `shared/package.json`, `shared/tsconfig.json`, `shared/src/index.ts`, `shared/src/enums.ts`
- Create: `.claude/skills/ui-ux-pro-max/**` (copy từ repo), `design-system/glowshelf/MASTER.md`, `design-system/glowshelf/tokens.css`
- Delete: `SKILL.md` (bản lẻ ở gốc, sau khi đã chuyển vào `.claude/skills/ui-ux-pro-max/`)

**Interfaces:**
- Produces: workspace `@glowshelf/shared` (import `@glowshelf/shared`); `enums.ts` export `PLATFORMS, CATEGORIES, PRODUCT_STATUSES, TRACK_STATUSES, ALERT_TYPES` (mảng `as const`) và các type tương ứng; file `design-system/glowshelf/tokens.css`.

- [ ] **Step 1:** Clone `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git` vào scratchpad (thư mục riêng, trống). Tìm thư mục chứa `SKILL.md` + `scripts/search.py` trong repo, đọc qua `scripts/search.py` trước khi chạy, copy nguyên thư mục đó vào `.claude/skills/ui-ux-pro-max/`. Xoá `SKILL.md` ở gốc.
- [ ] **Step 2:** Từ `D:\notemipham` chạy `python -I ".claude/skills/ui-ux-pro-max/scripts/search.py" "beauty cosmetics personal tracker mobile" --design-system --motion 7 --persist --tokens css -p "GlowShelf" --output-dir "D:/notemipham"`. Expected: tạo `design-system/glowshelf/MASTER.md` và `tokens.css`. Kiểm tra kết quả hợp với sản phẩm (beauty, pastel/soft, mobile); nếu lệch thì chạy lại 1 lần với `"beauty skincare wishlist app soft pastel"`. Chạy thêm `--stack react`, `--stack threejs` và in ra để tham khảo ở Task 6–8 (không persist).
- [ ] **Step 2b:** Tạo `CLAUDE.md` và `README.md` bản khung theo mục "Tài liệu bắt buộc" ở Global Constraints (đủ các mục tiêu đề; phần chưa có code ghi "sẽ bổ sung ở Task N"). Phần Git workflow viết đầy đủ ngay từ đầu, kèm lệnh cụ thể (tạo nhánh, commit, push nhánh, merge `--no-ff`, push main, cách xem nhánh: `git branch -a`, `git log --oneline --graph --all`).
- [ ] **Step 3:** Tạo root `package.json` (`"private": true`, `"workspaces": ["shared","server","web","worker"]`, scripts `test: vitest run`, `typecheck: tsc -b`), `tsconfig.base.json`, `vitest.workspace.ts`, `.gitignore` (node_modules, dist, .env*, !.env.example, .vercel, playwright-report), `.env.example` (đủ biến ở Global Constraints), workspace `shared` với `enums.ts`.
- [ ] **Step 4:** `npm install -D typescript vitest` ở root; chạy `npm run typecheck`. Expected: exit 0.
- [ ] **Step 5:** Commit `chore: scaffold monorepo, ui-ux-pro-max skill, design system`.

---

### Task 2: shared — parser URL, giá VND, schema, lịch sale

**Files:**
- Create: `shared/src/parseUrl.ts`, `shared/src/price.ts`, `shared/src/schemas.ts`, `shared/src/saleCalendar.ts`
- Test: `shared/src/parseUrl.test.ts`, `shared/src/price.test.ts`, `shared/src/saleCalendar.test.ts`

**Interfaces:**
- Consumes: `enums.ts` (Task 1).
- Produces:
  - `parseProductUrl(raw: string): ParsedLink` với `type ParsedLink = { platform: Platform; canonicalUrl: string; shopId?: string; itemId?: string; productId?: string; needsResolve: boolean }`. Ném `InvalidUrlError` nếu không phải URL http(s).
  - `parseVndPrice(input: string | number | null | undefined): number | null` — trả giá nguyên dương thấp nhất, hoặc `null` nếu không đọc được hoặc ≤ 0.
  - `formatVnd(n: number): string`.
  - `registerSchema {email, password(min 8), name(1–50)}`, `loginSchema`, `productInputSchema {name(1–120), brand?, category, status, imageUrl?(url), rating?(1–5 int), notes?(≤2000), openedAt?, expiryAt?, tags?(string[] ≤10)}`, `linkInputSchema {url, targetPrice?(int>0), alertOnAnyDrop(default true), manualPrice?(int>0)}`, `settingsSchema {dropThresholdPct(1–90), quietStart('HH:mm'), quietEnd('HH:mm'), notifyTelegram bool, notifyPush bool}`; export type `z.infer` cho từng schema.
  - `type SaleEvent = { date: string; name: string; kind: 'double-day' | 'payday' | 'black-friday' | 'tet' }`; `getSaleEvents(year: number): SaleEvent[]` (sắp theo ngày); `upcomingSaleEvents(fromDate: string, days: number): SaleEvent[]` (bao gồm `fromDate`, có thể vắt sang năm sau).

Quy tắc parse URL (thuật toán không suy ra được từ chữ ký):
- Shopee host `shopee.vn` / `*.shopee.vn`: path dạng `…-i.{shopId}.{itemId}` hoặc `/product/{shopId}/{itemId}` → lấy id, `canonicalUrl = https://shopee.vn/product/{shopId}/{itemId}`. Host `s.shopee.vn` hoặc `shp.ee` → `needsResolve: true`.
- TikTok host `shop.tiktok.com` / `www.tiktok.com` / `vt.tiktok.com` / `vm.tiktok.com` / `shop-vn.tiktok.com`: path có `/product/{digits}` (hoặc query `product_id`) → `productId`; host `vt.`/`vm.` → `needsResolve: true`.
- Host khác → `platform: 'other'`, `needsResolve: false`. Bỏ query tracking (`utm_*`, `sp_atk`, `xptdk`) khỏi `canonicalUrl`.

- [ ] **Step 1: Viết test thất bại**

```ts
// parseUrl.test.ts
expect(parseProductUrl('https://shopee.vn/Kem-Chong-Nang-i.123456.7890123?sp_atk=x'))
  .toEqual({ platform: 'shopee', shopId: '123456', itemId: '7890123', canonicalUrl: 'https://shopee.vn/product/123456/7890123', needsResolve: false })
expect(parseProductUrl('https://shopee.vn/product/123456/7890123').itemId).toBe('7890123')
expect(parseProductUrl('https://s.shopee.vn/AbCd12').needsResolve).toBe(true)
expect(parseProductUrl('https://shop.tiktok.com/view/product/1729384756123456789?region=VN'))
  .toMatchObject({ platform: 'tiktok', productId: '1729384756123456789', needsResolve: false })
expect(parseProductUrl('https://vt.tiktok.com/ZSabc123/')).toMatchObject({ platform: 'tiktok', needsResolve: true })
expect(parseProductUrl('https://hasaki.vn/san-pham/abc.html').platform).toBe('other')
expect(() => parseProductUrl('not a url')).toThrow(InvalidUrlError)

// price.test.ts
expect(parseVndPrice('₫1.234.000')).toBe(1234000)
expect(parseVndPrice('1.234.000 ₫')).toBe(1234000)
expect(parseVndPrice('123000.00')).toBe(123000)
expect(parseVndPrice('₫99.000 - ₫150.000')).toBe(99000)
expect(parseVndPrice(250000)).toBe(250000)
expect(parseVndPrice('0')).toBeNull(); expect(parseVndPrice('')).toBeNull(); expect(parseVndPrice(null)).toBeNull()
expect(formatVnd(1234000)).toBe('1.234.000 ₫')   // so sánh sau khi chuẩn hoá NBSP → space

// saleCalendar.test.ts
const e2026 = getSaleEvents(2026)
expect(e2026.filter(e => e.kind === 'double-day').map(e => e.date)).toHaveLength(12)
expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-12-12', kind: 'double-day' }))
expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-11-27', kind: 'black-friday' }))
expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-02-17', kind: 'tet' }))
expect(e2026.filter(e => e.kind === 'payday')).toHaveLength(24)
expect(upcomingSaleEvents('2026-12-30', 5).map(e => e.date)).toContain('2027-01-01')
```

- [ ] **Step 2:** `npx vitest run shared` → FAIL (module chưa tồn tại).
- [ ] **Step 3:** Cài `zod` cho shared; implement 4 file. Chuỗi giá: tách theo `-`/`–` nếu là khoảng giá, mỗi phần: nếu khớp `^\d+\.\d{2}$` thì là số thập phân kiểu API, còn lại bỏ mọi ký tự không phải số (dấu `.` là phân cách hàng nghìn), lấy min. Black Friday = thứ Sáu sau thứ Năm thứ 4 của tháng 11. Tết dương lịch hardcode `tetDates = {2026:'2026-02-17',2027:'2027-02-06',2028:'2028-01-26',2029:'2029-02-13',2030:'2030-02-03'}`. Tên sự kiện: `"Sale 12.12"`, `"Ngày lương 15/12"`, `"Black Friday"`, `"Tết Nguyên Đán"`.
- [ ] **Step 4:** `npx vitest run shared` → PASS; `npm run typecheck` → exit 0.
- [ ] **Step 5:** Commit `feat(shared): url parser, vnd price, schemas, sale calendar`.

---

### Task 3: server — DB, models, auth

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`, `server/src/db.ts`, `server/src/models/*.ts` (đủ 7 model), `server/src/auth/session.ts`, `server/src/routes/auth.ts`, `server/src/app.ts`, `server/src/test/helpers.ts`, `api/[...route].ts`
- Test: `server/src/routes/auth.test.ts`

**Interfaces:**
- Consumes: schemas từ `@glowshelf/shared`.
- Produces:
  - `createApp(): Hono` — mọi route nằm dưới `/api`; lỗi Zod → 400 `{ error: 'validation', issues }`; lỗi khác → 500 `{ error: 'internal' }`.
  - `connectDb(uri?: string): Promise<typeof mongoose>` (cache trên `globalThis`).
  - `signSession(userId: string): Promise<string>`, `verifySession(token: string): Promise<{ userId: string } | null>`, middleware `requireUser` đặt `c.var.userId`, không có/sai cookie → 401 `{ error: 'unauthorized' }`.
  - Models theo spec (mục "Dữ liệu"), cộng: `User.settings` theo `settingsSchema` với mặc định ở Global Constraints; `User.telegramLinkToken` (unique sparse); `ProductLink` có `tracking: boolean` (mặc định true), `manualPrice?`, `resolvedUrl?`, `productId` (TikTok) và index `{userId:1}`, `{trackStatus:1}`; `PriceSnapshot` index TTL `checkedAt` 180 ngày (`expireAfterSeconds: 15552000`); `Notification {userId, linkId?, type, price?, eventDate?, sentAt}`; `PushSubscription.endpoint` unique.
  - Routes: `POST /api/auth/register` → 201 `{ user: {id,email,name} }` + set cookie; email trùng → 409 `{ error: 'email-taken' }`. `POST /api/auth/login` → 200 + cookie; sai → 401 `{ error: 'invalid-credentials' }`. `POST /api/auth/logout` → 204, xoá cookie. `GET /api/auth/me` → 200 `{ user }` hoặc 401.
  - Test helpers: `startMemoryDb(): Promise<() => Promise<void>>`, `registerAndLogin(app, email?): Promise<string /* cookie header */>`.
  - `api/[...route].ts`: `import { handle } from '@hono/node-server/vercel'; export default handle(createApp())` + `export const config = { api: { bodyParser: false } }` (kiểm tra lại với tài liệu Hono-on-Vercel hiện hành lúc implement).

- [ ] **Step 1: Viết test thất bại** — `auth.test.ts` (mongodb-memory-server, gọi `app.request`):
  - `register then me returns the user` → 201, `Set-Cookie` chứa `gs_session=` và `HttpOnly`; `/api/auth/me` với cookie đó trả `user.email`.
  - `register rejects short password` → 400, `error === 'validation'`.
  - `register duplicate email` → 409 `email-taken` (email so sánh không phân biệt hoa thường).
  - `login wrong password` → 401 `invalid-credentials`.
  - `me without cookie` → 401.
  - `logout clears cookie` → 204, `Set-Cookie` có `Max-Age=0`.
  - Response không bao giờ chứa `passwordHash`.
- [ ] **Step 2:** `npx vitest run server` → FAIL.
- [ ] **Step 3:** Cài `hono @hono/node-server mongoose jose bcryptjs`, dev `mongodb-memory-server`; implement.
- [ ] **Step 4:** `npx vitest run server` → PASS.
- [ ] **Step 5:** Commit `feat(server): mongo models, session auth`.

---

### Task 4: server — products & links CRUD, lịch sử giá

**Files:**
- Create: `server/src/routes/products.ts`, `server/src/routes/links.ts`, `server/src/lib/resolveUrl.ts`
- Modify: `server/src/app.ts` (mount)
- Test: `server/src/routes/products.test.ts`, `server/src/routes/links.test.ts`

**Interfaces:**
- Consumes: `requireUser`, models, `parseProductUrl`, `productInputSchema`, `linkInputSchema`.
- Produces (tất cả yêu cầu đăng nhập, mọi truy vấn lọc theo `userId`; không thuộc user → 404 `{ error: 'not-found' }`):
  - `GET /api/products?status=&category=&q=` → `{ products: ProductDTO[] }`, sort `updatedAt desc`; `ProductDTO = Product + { links: LinkDTO[], bestPrice?: number, onSale: boolean }` với `onSale = có link mà lastPrice < giá gốc hoặc ≤ targetPrice`.
  - `POST /api/products` → 201 `{ product }`; `GET/PATCH/DELETE /api/products/:id` (DELETE xoá luôn link + snapshot liên quan) .
  - `POST /api/products/:id/links` → 201 `{ link }`: parse URL; nếu `needsResolve` gọi `resolveShortUrl` rồi parse lại; Shopee có id hoặc TikTok có productId → `trackStatus: 'pending'`, ngược lại `'unsupported'`. `manualPrice` nếu có → `lastPrice = lowestPrice = manualPrice` + tạo 1 snapshot.
  - `PATCH/DELETE /api/links/:id` (sửa `targetPrice`, `alertOnAnyDrop`, `manualPrice`, `tracking: boolean`).
  - `GET /api/links/:id/history?days=90` → `{ points: { t: string; price: number }[] }` sort tăng dần.
  - `resolveShortUrl(url: string, fetchImpl = fetch): Promise<string>` — `redirect: 'manual'`, đi tối đa 5 bước `Location`, timeout 5s; lỗi → trả url gốc.

- [ ] **Step 1: Viết test thất bại**
  - `create, list, get, patch, delete product` (luồng đầy đủ, list lọc `status=muon-mua` chỉ trả sp đúng trạng thái, `q` tìm theo name/brand không phân biệt hoa thường).
  - `cross-user access returns 404` — user B gọi GET/PATCH/DELETE product của A và PATCH/DELETE link của A, và `POST /api/products/:idA/links` → đều 404 *(Review Focus 4)*.
  - `adding shopee link parses ids` → `link.platform==='shopee'`, `itemId==='7890123'`, `trackStatus==='pending'`.
  - `adding short link resolves redirect` — truyền `fetchImpl` giả: `https://s.shopee.vn/AbCd12` → 302 `Location: https://shopee.vn/x-i.111.222` ⇒ link có `shopId '111'`, `itemId '222'` *(Review Focus 1)*. (Cho phép inject fetch qua `createApp({ fetchImpl })`.)
  - `other platform link is unsupported`.
  - `manual price seeds history` → history trả đúng 1 điểm.
  - `invalid url` → 400.
- [ ] **Step 2:** `npx vitest run server` → FAIL.
- [ ] **Step 3:** Implement; đổi chữ ký thành `createApp(deps?: { fetchImpl?: typeof fetch }): Hono`.
- [ ] **Step 4:** `npx vitest run server` → PASS.
- [ ] **Step 5:** Commit `feat(server): products and links api`.

---

### Task 5: server — lịch sale, cài đặt, push subscribe, Telegram

**Files:**
- Create: `server/src/routes/calendar.ts`, `settings.ts`, `push.ts`, `telegram.ts`, `server/src/lib/telegram.ts` (sender thật: `sendTelegram(chatId: string | number, msg: { text: string; photoUrl?: string; buttonUrl?: string }, token = process.env.TELEGRAM_BOT_TOKEN): Promise<void>` — `sendPhoto` khi có ảnh, ngược lại `sendMessage`; nút inline "Mua ngay" khi có `buttonUrl`; là giá trị mặc định của dep `sendTelegram`; worker ở Task 9 import lại hàm này, không viết bản thứ hai)
- Modify: `server/src/app.ts`
- Test: `server/src/routes/calendar.test.ts`, `settings.test.ts`, `telegram.test.ts`

**Interfaces:**
- Consumes: `upcomingSaleEvents`, `settingsSchema`, model `SaleEvent` (sự kiện riêng của user: `{userId, date, name}`).
- Produces:
  - `GET /api/calendar?days=60` → `{ events: (SaleEvent & { custom?: boolean; id?: string })[] }` = lịch có sẵn + sự kiện riêng của user, sort theo ngày, tính từ hôm nay theo giờ VN. `POST /api/calendar` `{date,name}` → 201; `DELETE /api/calendar/:id`.
  - `GET /api/settings` → `{ settings, telegramConnected: boolean, telegramBotUsername }`; `PATCH /api/settings` (validate `settingsSchema.partial()`).
  - `POST /api/telegram/link-token` → `{ url: 'https://t.me/<TELEGRAM_BOT_USERNAME>?start=<token>' }` (token ngẫu nhiên 24 byte base64url, lưu vào user). `DELETE /api/telegram/link` → huỷ kết nối.
  - `POST /api/telegram/webhook` (không cần đăng nhập): header `X-Telegram-Bot-Api-Secret-Token` phải bằng `TELEGRAM_WEBHOOK_SECRET`, sai → 401. `/start <token>` → gán `chatId` cho user có token, xoá token, trả lời "Đã kết nối với GlowShelf". `/stop` → bỏ chatId của user có chatId đó. `/list` → trả danh sách link đang theo dõi (tên + giá hiện tại). Luôn trả 200 cho Telegram. Gửi tin qua `sendTelegram` được inject (`createApp({ sendTelegram })`).
  - `POST /api/push/subscribe` `{endpoint, keys:{p256dh,auth}}` → 201 (upsert theo endpoint); `POST /api/push/unsubscribe` `{endpoint}` → 204.

- [ ] **Step 1: Viết test thất bại**
  - `calendar returns built-in and custom events in date order` (dùng `vi.setSystemTime(new Date('2026-12-03T10:00:00+07:00'))` → sự kiện đầu tiên là `2026-12-12` hoặc ngày lương `2026-12-15` đúng thứ tự; có sự kiện custom user tạo).
  - `settings patch validates` → `dropThresholdPct: 0` → 400; `quietStart: '22:30'` → 200 và GET phản ánh.
  - `telegram webhook rejects bad secret` → 401.
  - `telegram /start links chat` → sau link-token + webhook `{message:{chat:{id:42},text:'/start <token>'}}`, `GET /api/settings` có `telegramConnected: true`; dùng lại token lần 2 không gán được user khác.
  - `telegram /stop unlinks`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** `npx vitest run server` → PASS.
- [ ] **Step 5:** Commit `feat(server): calendar, settings, push subscribe, telegram webhook`.

---

### Task 6: web — khung app, design tokens, auth, điều hướng

**Files:**
- Create: `web/package.json`, `web/vite.config.ts`, `web/index.html`, `web/src/main.tsx`, `App.tsx`, `styles/tokens.css` (copy từ `design-system/glowshelf/tokens.css`), `styles/index.css`, `lib/api.ts`, `lib/queries.ts`, `components/AppShell.tsx`, `BottomNav.tsx`, `Sidebar.tsx`, `Button.tsx`, `Field.tsx`, `pages/Login.tsx`, `pages/Register.tsx`
- Test: `web/src/lib/api.test.ts`, `web/src/components/AppShell.test.tsx`

**Interfaces:**
- Consumes: API Task 3–5; schemas shared (dùng chung cho validate form với `react-hook-form` + `@hookform/resolvers/zod`).
- Produces:
  - `api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T>` — `credentials: 'include'`, ném `ApiError { status: number; code: string }` khi `!ok`.
  - Hooks: `useMe()`, `useProducts(filters)`, `useProduct(id)`, `useLinkHistory(linkId)`, `useCalendar()`, `useSettings()` + các mutation tương ứng (invalidate `['products']` sau khi ghi).
  - Routes: `/` Landing (public), `/login`, `/register`, và trong `<RequireAuth>` + `<AppShell>`: `/tu-do`, `/them`, `/sp/:id`, `/sp/:id/sua`, `/lich-sale`, `/cai-dat`. 401 ở route bảo vệ → chuyển `/login?next=…`.
  - Nav 4 mục: Tủ đồ (`/tu-do`), Thêm (`/them`, nút nổi giữa), Lịch sale, Cài đặt. Vite dev proxy `/api` → `http://localhost:3000` (server dev chạy `@hono/node-server` qua script `npm run dev -w server`).

- [ ] **Step 1: Viết test thất bại** (Vitest + jsdom + Testing Library)
  - `api throws ApiError with code` — fetch giả trả 409 `{error:'email-taken'}` → `ApiError{status:409, code:'email-taken'}`.
  - `AppShell shows bottom nav under 768px and sidebar from 768px` (giả lập `matchMedia`) và mỗi mục nav có accessible name tiếng Việt, ≤ 5 mục.
- [ ] **Step 2:** FAIL. **Step 3:** Scaffold Vite React TS, Tailwind v4 (`@tailwindcss/vite`, `@theme` map từ biến tokens), React Router, TanStack Query, Framer Motion page transition (fade + translateY 8px, 200–250ms, tắt khi reduced-motion), form Đăng nhập/Đăng ký (label hiển thị, lỗi ngay dưới ô, nút có trạng thái loading). Thêm `server/src/dev.ts` chạy app ở port 3000.
- [ ] **Step 4:** `npx vitest run web` → PASS; `npm run build -w web` → exit 0; mở dev ở 375px và 1024px xem nav đúng.
- [ ] **Step 5:** Commit `feat(web): app shell, design tokens, auth pages`.

---

### Task 7: web — Tủ đồ, Thêm/Sửa, Chi tiết, Lịch sale, Cài đặt, PWA push

**Files:**
- Create: `web/src/pages/Shelf.tsx`, `ProductForm.tsx`, `ProductDetail.tsx`, `Calendar.tsx`, `Settings.tsx`, `components/ProductCard.tsx`, `PriceChart.tsx`, `web/src/sw.ts`, `web/src/lib/push.ts`
- Modify: `web/vite.config.ts` (vite-plugin-pwa `strategies: 'injectManifest'`, manifest tên "GlowShelf", icon 192/512, `display: 'standalone'`)
- Test: `web/src/pages/ProductForm.test.tsx`, `web/src/lib/push.test.ts`

**Interfaces:**
- Consumes: hooks Task 6, `parseProductUrl`, `formatVnd`, `upcomingSaleEvents`.
- Produces:
  - `enablePush(): Promise<'granted' | 'denied' | 'unsupported'>` — xin quyền, `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VITE_VAPID_PUBLIC_KEY })`, gọi `/api/push/subscribe`. iOS chưa cài PWA → `'unsupported'` kèm hướng dẫn "Thêm vào màn hình chính".
  - `sw.ts`: `push` event hiển thị notification từ payload `{ title, body, url, image? }`; `notificationclick` mở/focus `url`.
  - Màn hình đúng mô tả ở spec mục "Màn hình" 3–7: Tủ đồ (chip lọc trạng thái + danh mục, ô tìm kiếm debounce 300ms, lưới 1/2/3/4 cột theo 0/640/1024/1280px, `layout` animation khi lọc, skeleton có kích thước cố định để CLS < 0.1, badge "Đang sale −x%"); Form 3 bước (Link → Thông tin → Theo dõi giá) với nhận diện sàn ngay khi dán link; Chi tiết (ảnh, ghi chú, danh sách link với giá hiện tại/thấp nhất/mục tiêu và trạng thái theo dõi bằng chữ + icon, biểu đồ `PriceChart` Recharts có tooltip, nút "Mua ngay" mở link tab mới); Lịch sale (timeline + đếm ngược tới sự kiện gần nhất, thêm sự kiện riêng); Cài đặt (kết nối/huỷ Telegram, bật Push, ngưỡng giảm %, giờ im lặng, đăng xuất).

- [ ] **Step 1: Viết test thất bại**
  - `ProductForm detects platform on paste` — dán `https://shopee.vn/a-i.1.2` → hiển thị chữ "Shopee"; dán URL sai → lỗi "Link không hợp lệ" ngay dưới ô.
  - `ProductForm blocks step 2 without name` → lỗi "Nhập tên sản phẩm".
  - `enablePush returns unsupported without serviceWorker`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** `npx vitest run web` → PASS; `npm run build -w web` → exit 0, có `dist/sw.js`.
- [ ] **Step 5:** Commit `feat(web): shelf, product form/detail, sale calendar, settings, push`.

---

### Task 8: web — Landing, 3D, animation

**Files:**
- Create: `web/src/pages/Landing.tsx`, `web/src/three/HeroScene.tsx`, `CosmeticModels.tsx`, `MiniBottle.tsx`, `useCanRender3D.ts`
- Modify: `web/src/pages/Shelf.tsx` (empty state dùng `MiniBottle`)
- Test: `web/src/three/useCanRender3D.test.ts`

**Interfaces:**
- Produces:
  - `useCanRender3D(): { enabled: boolean; dpr: [number, number]; animate: boolean }` — `enabled=false` khi không có WebGL hoặc `navigator.hardwareConcurrency <= 2`; `animate=false` khi `prefers-reduced-motion`; `dpr = [1, 1.5]` trên mobile (< 768px), `[1, 2]` còn lại.
  - `HeroScene` (lazy qua `React.lazy`, bọc `Suspense` với ảnh/gradient tĩnh có cùng kích thước): 3 vật thể dựng từ primitive — chai serum (cylinder + nắp), thỏi son (cylinder + đầu son vát), chai nước hoa (rounded box + nắp cầu); `MeshPhysicalMaterial` có `transmission`, `iridescence`, `roughness` thấp; `Float` + nghiêng theo con trỏ (hoặc `deviceorientation` trên mobile nếu được phép); `Environment` preset nhẹ, ánh sáng pastel theo màu token; `frameloop="demand"` khi `animate=false`.
  - Landing: hero (tiêu đề, mô tả, CTA "Bắt đầu miễn phí" → `/register`, "Đăng nhập"), 3 khối tính năng (Lưu tủ đồ · Theo dõi giá Shopee/TikTok · Báo sale qua Telegram & thông báo) hiện dần khi cuộn (Framer Motion `whileInView`, stagger 80ms), section lịch sale sắp tới, footer.

- [ ] **Step 1: Viết test thất bại** — `useCanRender3D` với `matchMedia('(prefers-reduced-motion: reduce)')` = true → `animate=false`; không có WebGL → `enabled=false`; width 375 → `dpr [1,1.5]`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement; tham khảo kết quả `--stack threejs` và `--domain gsap`/`ux` của skill (Task 1) cho timing/easing.
- [ ] **Step 4:** `npx vitest run web` → PASS; `npm run build -w web`: chunk 3D tách riêng khỏi bundle chính (kiểm tra output Vite có chunk chứa `three`). Mở dev ở 375px: không cuộn ngang, hero hiện fallback trước rồi 3D.
- [ ] **Step 5:** Commit `feat(web): landing with 3D hero and motion`.

---

### Task 9: worker — luật báo giá, nguồn giá, gửi thông báo, cron

**Files:**
- Create: `worker/package.json`, `worker/src/rules.ts`, `sources/shopeeAffiliate.ts`, `sources/tiktok.ts`, `notify/webpush.ts`, `run.ts`, `.github/workflows/price-bot.yml`
- Modify: `server/package.json` (export models + `connectDb` qua `@glowshelf/server/models` cho worker dùng lại)
- Test: `worker/src/rules.test.ts`, `sources/shopeeAffiliate.test.ts`, `sources/tiktok.test.ts`, `notify/webpush.test.ts`, `run.test.ts`, fixtures `worker/src/sources/__fixtures__/tiktok-ok.html`, `tiktok-captcha.html`

**Interfaces:**
- Consumes: models + `connectDb` (Task 3), `parseVndPrice`, `formatVnd`, `upcomingSaleEvents`.
- Produces:
  - `evaluatePrice(i: { newPrice: number; targetPrice?: number; alertOnAnyDrop: boolean; min30d?: number; dropThresholdPct: number }): AlertType[]` — `'target-hit'` khi có target và `newPrice <= targetPrice`; `'price-drop'` khi `alertOnAnyDrop` và `min30d` có và `newPrice <= min30d * (1 - dropThresholdPct/100)`.
  - `shouldNotify(prev: { sentAt: Date; price?: number } | undefined, newPrice: number | undefined, now: Date): boolean` — gửi nếu chưa từng gửi, hoặc đã quá 24h, hoặc `newPrice < prev.price`.
  - `inQuietHours(now: Date, start: string, end: string, tz = 'Asia/Ho_Chi_Minh'): boolean` (hỗ trợ khoảng vắt qua nửa đêm).
  - `signShopeeRequest(appId: string, secret: string, timestamp: number, payload: string): string` → header `Authorization: SHA256 Credential={appId}, Timestamp={timestamp}, Signature={sha256hex(appId+timestamp+payload+secret)}`.
  - `fetchShopeePrice(ref: { shopId: string; itemId: string }, cfg, fetchImpl = fetch): Promise<PriceResult>` — POST `https://open-api.affiliate.shopee.vn/graphql` query `productOfferV2(shopId, itemId)` lấy `priceMin, priceMax, priceDiscountRate, productName, imageUrl, offerLink` (đối chiếu lại tài liệu Shopee Affiliate Open API lúc implement). `type PriceResult = { ok: true; price: number; originalPrice?: number; discountPct?: number; affiliateUrl?: string } | { ok: false; reason: 'blocked' | 'not-found' | 'error' | 'not-configured' }`. Thiếu env → `not-configured`.
  - `extractTiktokPrice(html: string): PriceResult` (JSON-LD `offers.price`/`lowPrice` → fallback JSON nhúng có `"sale_price"`/`"real_price"`; trang có dấu hiệu captcha/verify → `blocked`); `fetchTiktokPrice(url): Promise<PriceResult>` dùng Playwright chromium headless, UA mobile, timeout 25s, gọi `extractTiktokPrice(await page.content())`.
  - Gửi Telegram: import `sendTelegram` từ `@glowshelf/server` (đã có ở Task 5), không tạo file sender mới.
  - `sendPushToUser(userId: string, payload: { title; body; url; image? }, deps?): Promise<{ sent: number; removed: number }>` — lỗi `statusCode` 404/410 → xoá subscription; lỗi khác ghi log và đi tiếp.
  - `runBot(opts: { dryRun: boolean; now?: Date; deps?: Partial<BotDeps> }): Promise<BotReport>` — cho mỗi link `tracking` có platform hỗ trợ: lấy giá (Shopee tuần tự cách 1s, TikTok tối đa 2 song song); `ok` → ghi snapshot, cập nhật `lastPrice/lowestPrice/lastCheckedAt/trackStatus='ok'`, chạy `evaluatePrice`; không `ok` → chỉ cập nhật `trackStatus` (`blocked` / `unsupported` khi `not-configured`), **không ghi snapshot, không báo**. Sau đó, sự kiện sale **ngày mai** → mỗi user có link `muon-mua` hoặc có targetPrice nhận 1 tin `sale-event` (dedupe theo `eventDate`). Bỏ gửi trong giờ im lặng (không ghi Notification để lượt sau gửi). `dryRun` → không ghi DB và không gửi, chỉ in report. CLI: `node --import tsx worker/src/run.ts [--dry-run]`.
  - Nội dung tin (tiếng Việt, không emoji) — target-hit: `"Chạm giá mục tiêu: {tên} còn {formatVnd(price)} (mục tiêu {formatVnd(target)})"`; price-drop: `"Giảm giá: {tên} còn {giá}, thấp hơn {x}% so với 30 ngày qua"`; sale-event: `"Ngày mai là {tên sự kiện} — {n} món trong danh sách muốn mua của bạn"`.
  - Workflow: Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `npm run bot`, secrets `MONGODB_URI, TELEGRAM_BOT_TOKEN, VAPID_*, SHOPEE_AFFILIATE_*, APP_URL`, `timeout-minutes: 20`, `concurrency: price-bot`.

- [ ] **Step 1: Viết test thất bại**
  - rules: `evaluatePrice({newPrice:90000,targetPrice:100000,alertOnAnyDrop:false,dropThresholdPct:10})` → `['target-hit']`; `{newPrice:89000,min30d:100000,alertOnAnyDrop:true,dropThresholdPct:10}` → `['price-drop']`; `newPrice:95000` cùng input → `[]`. `shouldNotify` → true khi `undefined`; false khi gửi 2h trước cùng giá; true khi 25h; true khi giá thấp hơn. `inQuietHours(new Date('2026-12-03T17:30:00Z'),'23:00','07:00')` → true (00:30 giờ VN); `'2026-12-03T05:00:00Z'` → false.
  - shopee: `signShopeeRequest('123','secret',1700000000,'{"query":"x"}')` bằng `sha256('1231700000000{"query":"x"}secret')` hex trong header đúng định dạng; `fetchShopeePrice` với fetch giả trả `{data:{productOfferV2:{nodes:[{priceMin:'99000.00',priceMax:'150000.00',priceDiscountRate:20}]}}}` → `{ok:true, price:99000, discountPct:20}`; nodes rỗng → `not-found`; thiếu env → `not-configured`.
  - tiktok: fixture ok → `{ok:true, price:…}` đúng; fixture captcha → `{ok:false, reason:'blocked'}`; HTML có giá `"0"` → không `ok` *(Review Focus 2)*.
  - webpush: 2 subscription, `sendNotification` giả ném `{statusCode:410}` ở cái đầu → `{sent:1, removed:1}` và subscription đầu bị xoá *(Review Focus 5)*.
  - run (memory DB, deps giả): link Shopee target 100000, nguồn trả 90000 → 1 snapshot, 1 tin Telegram chứa "Chạm giá mục tiêu"; chạy lại ngay → không gửi thêm; nguồn trả `blocked` → không snapshot, `trackStatus==='blocked'`, không gửi *(Review Focus 2)*; `dryRun` → DB không đổi; `now` trong giờ im lặng → không gửi, không ghi Notification.
- [ ] **Step 2:** `npx vitest run worker` → FAIL.
- [ ] **Step 3:** Cài `web-push playwright tsx`; implement; thêm script root `"bot": "node --import tsx worker/src/run.ts"`.
- [ ] **Step 4:** `npx vitest run worker` → PASS. Chạy thật `npm run bot -- --dry-run` với `.env` local trỏ Atlas có vài link thật → report in giá (TikTok có thể `blocked`, chấp nhận).
- [ ] **Step 5:** Commit `feat(worker): price bot with shopee affiliate, tiktok, telegram and push`.

---

### Task 10: E2E, kiểm tra chất lượng UI, deploy & tài liệu

**Files:**
- Create: `playwright.config.ts`, `e2e/main-flow.spec.ts`, `vercel.json`
- Modify: `README.md`, `CLAUDE.md` (hoàn thiện: mọi lệnh đã chạy thật, bảng biến môi trường, bảng "file nào ở đâu", checklist kiểm thử đầy đủ unit/e2e/Lighthouse/dry-run bot)
- Modify: những chỗ UI cần sửa theo checklist

**Interfaces:**
- Consumes: toàn bộ.
- Produces: `vercel.json` (`buildCommand: npm run build -w web`, `outputDirectory: web/dist`, rewrite mọi path không phải `/api/*` → `/index.html`); README hướng dẫn: tạo MongoDB Atlas free, biến môi trường trên Vercel, đăng ký Shopee Affiliate và lấy AppId/Secret, tạo bot qua BotFather + `setWebhook` với `secret_token`, sinh VAPID (`npx web-push generate-vapid-keys`), secrets GitHub Actions, cài PWA trên iOS để nhận push.

- [ ] **Step 1: Viết e2e** `main-flow.spec.ts`, chạy 3 project viewport `iPhone 13`, `iPad (gen 7)`, `Desktop Chrome`, webServer = server dev (memory DB qua `E2E=1`) + Vite: đăng ký → vào `/tu-do` thấy empty state → thêm sản phẩm từ link Shopee với giá nhập tay → thấy card ở Tủ đồ với giá định dạng `₫` → mở chi tiết thấy biểu đồ 1 điểm → đăng xuất về Landing. Thêm assert `document.documentElement.scrollWidth <= innerWidth` ở mỗi trang.
- [ ] **Step 2:** `npx playwright test` → PASS cả 3 viewport.
- [ ] **Step 3:** Lighthouse mobile cho `/` và `/tu-do` (bản `vite preview`): Accessibility ≥ 95, Performance ≥ 80, CLS < 0.1; sửa đến khi đạt. Đi qua checklist `.claude/skills/ui-ux-pro-max/references/pro-rules.md` và `quick-reference.md` §1–9, sửa các mục chưa đạt.
- [ ] **Step 4:** `npm test && npm run typecheck && npm run build -w web` → tất cả exit 0.
- [ ] **Step 5:** Commit `chore: e2e, ui audit fixes, vercel config, readme`. Deploy thật (Vercel/Atlas/BotFather/secrets) chỉ làm khi người dùng có tài khoản và đồng ý — hỏi trước.
