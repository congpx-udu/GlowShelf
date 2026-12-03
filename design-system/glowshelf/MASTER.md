# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** GlowShelf
**Generated:** 2026-12-03 21:33:13
**Category:** Beauty/Spa/Wellness Service
**Token files:** `tokens.json` (W3C Design Tokens Community Group JSON).
**CSS variables:** `tokens.css` (`:root` custom properties).
Token files are master-level only; `--page` overrides do not emit tokens.
**Design Dials:** Motion 7/10 (Standard)

---

> **Rose Noir redesign (2026-12-03, người dùng duyệt hướng "A · Rose Noir").**
> Bảng màu, font, radius, shadow và quy tắc "không dark mode" bên dưới đã được **thay thế**: GlowShelf giờ
> chỉ có giao diện tối (`color-scheme: dark`). Mockup gốc: `design-system/explorations/2026-12-03-directions.html`
> (mục A). Token chuẩn: `tokens.json` / `tokens.css` ở thư mục này, bản dùng trong app: `web/src/styles/tokens.css`.

## Global Rules

### Color Palette (Rose Noir)

| Role | Hex | CSS Variable | Dùng cho |
|------|-----|--------------|----------|
| Background | `#16101A` | `--color-background` | Nền trang (mận đen) |
| Surface sunken | `#120D16` | `--color-surface-sunken` | Sidebar, bottom nav, ô nhập, dải section |
| Card | `#1F1724` | `--color-card` | Thẻ, hộp thoại |
| Muted | `#2A2030` | `--color-muted` | Nav đang chọn, hover, skeleton |
| Foreground | `#F4ECE7` | `--color-foreground` | Chữ chính |
| Muted foreground | `#B5A6B0` | `--color-muted-foreground` | Chữ phụ |
| Border / strong | `#2C2231` / `#463A4C` | `--color-border(-strong)` | Đường chia, viền nút ghost |
| Input | `#7A6A7E` | `--color-input` | Viền ô nhập, công tắc tắt (>= 3:1) |
| Primary (hồng phấn) | `#E3A8B5` | `--color-primary` | CHỈ làm nền (nút chính, chip chọn), ring, viền nhấn |
| On primary | `#1A0F16` | `--color-on-primary` | Chữ/icon trên nền hồng |
| Primary strong | `#EDB9C4` | `--color-primary-strong` | Chữ/link hồng, chữ nghiêng nhấn |
| Primary soft | `#3A2333` | `--color-primary-soft` | Nền hồng nhạt (ô số liệu nổi bật, icon tròn) |
| Gold (champagne) | `#D4B483` | `--color-gold` | Badge "−x%", logo, điểm nhấn, đếm ngược |
| On gold | `#1A120A` | `--color-on-gold` | Chữ trên nền vàng |
| Destructive | `#E0707A` / text `#F59E8B` / soft `#3A1E24` | `--color-destructive(-strong/-soft)` | Nút xoá (chữ tối), chữ lỗi, nền cảnh báo |
| Event colours | `#E3A8B5` `#D4B483` `#B9A3E3` `#EFAF85` `#9CC9B4` `#F28A8A` | `--color-event-*` | Lịch: sale ngày đôi, ngày lương, Black Friday, Tết, sự kiện riêng, hết hạn (luôn kèm icon + nhãn) |
| Glow | `#4A2C42` → `#221726` | `--color-glow(-mid)` | Quầng sáng hero / auth (trang trí) |

**Color Notes:** Boutique đêm — hồng phấn + vàng champagne trên nền mận đen. Mỗi màn hình chỉ MỘT nút đặc hồng.

**Contrast (WCAG, đã tính):** foreground 16.03 (bg) / 14.92 (card); muted-foreground 8.05 / 7.50 / 6.71 (muted);
primary-strong 10.98 / 10.23; on-primary trên primary 9.37; on-gold trên gold 9.39; destructive-strong 9.03 / 8.41;
input 3.47 trên card; ring 8.73 trên card.

### Typography

- **Heading Font:** Cormorant Garamond (500/600, nghiêng cho chữ nhấn) — luôn `lining-nums` (số kiểu cổ trông như chữ "IO")
- **Body Font:** Manrope (400–700)
- **Mood:** sang, biên tập, boutique, dịu mắt buổi tối
- **Nạp font:** tự host bằng `@fontsource/cormorant-garamond` (500, 600, italic 500/600) + `@fontsource/manrope` (400–700), chỉ subset latin, latin-ext, vietnamese (`web/src/styles/fonts.css`); không dùng Google Fonts CDN (CSS chặn render, Lighthouse mobile). Font dự phòng đã chỉnh số đo `"Cormorant Garamond Fallback"` (Times New Roman) và `"Manrope Fallback"` (Arial) để swap không gây CLS.

### Logo

Gương vòm (champagne) + chai nhỏ (hồng phấn) + lấp lánh, viewBox 40x40. Component `web/src/components/Logo.tsx`
(`Logo` = biểu tượng + chữ, `LogoMark` = biểu tượng; size `sm|md|lg`). Favicon `web/public/favicon.svg`; PNG
(192/512, maskable 192/512, apple-touch 180, favicon 32) sinh bằng `npm run gen:icons -w web` trên nền `#16101A`.

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Radius & Shadow

Radius: ô nhập `12px`, thẻ `16px`, khung lớn/hộp thoại `24px`, nút & chip **dạng viên thuốc** (`9999px`).
Shadow (nền tối, chỉ đổ bóng đen mềm): `--shadow-sm 0 1px 2px rgb(0 0 0/.35)`, `--shadow-md 0 6px 16px rgb(0 0 0/.35)`,
`--shadow-lg 0 12px 32px rgb(0 0 0/.45)`, `--shadow-xl 0 24px 56px rgb(0 0 0/.55)`.

---

## Component Specs

- **Nút** (`buttonClass()` ở `web/src/components/Button.tsx`): cao >= 44px, viên thuốc. `primary` nền hồng + chữ tối (một nút mỗi màn hình);
  `secondary` viền mảnh `--color-border-strong`, chữ sáng; `ghost` chỉ chữ phụ; `danger` nền `--color-destructive` + chữ tối.
- **Header landing:** "Đăng nhập" là link chữ yên tĩnh, "Đăng ký"/"Vào tủ đồ" là nút viền nhỏ; nút đặc duy nhất nằm ở hero.
- **Chip lọc:** viền `--color-border-strong`, chữ phụ; đang chọn = nền `--color-foreground`, chữ `--color-background`.
- **Thẻ sản phẩm:** ảnh vuông trên nền gradient mận (`.thumb-bg`), thiếu/lỗi ảnh -> hình chai mờ (`BottleArt`); thương hiệu
  chữ hoa nhỏ, tên, giá đậm + giá gốc gạch ngang; badge champagne "−x%".
- **Ô nhập:** nền `--color-surface-sunken`, viền `--color-input`, focus viền hồng + ring 2px.
- **Hộp thoại:** nền card, viền `--color-border-strong`, bo 24px, lớp phủ `--color-overlay` + blur; trên mobile là bottom sheet.

---

## Style Guidelines

**Style:** Rose Noir — boutique đêm, biên tập (phát triển từ Soft UI Evolution: bóng mềm, viền mảnh, contrast đo được)

**Keywords:** Evolved soft UI, better contrast, modern aesthetics, subtle depth, accessibility-focused, improved shadows, hybrid

**Best For:** Modern enterprise apps, SaaS platforms, health/wellness, modern business tools, professional, hybrid

**Key Effects:** Improved shadows (softer than flat, clearer than neumorphism), modern (200-300ms), focus visible, measured contrast targets

### Page Pattern

**Pattern Name:** Hero + Testimonials + CTA

- **Conversion Strategy:** Social proof before CTA. Use a concise set of verified testimonials with photo, name, and role. CTA after social proof. Provide previous/next and pause controls; stop rotation on focus, hover, and reduced motion; announce slide position. Previous/next buttons and keyboard controls must expose every slide without dragging.
- **CTA Placement:** Hero (sticky) + Post-testimonials
- **Section Order:** Hero > Problem statement > Solution overview > Testimonials carousel > CTA

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger; Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Bright neon colors
- ❌ Harsh animations
- ❌ Light mode / nền trắng (Rose Noir chỉ có giao diện tối — thay cho quy tắc cũ "không dark mode")
- ❌ Chữ hồng `--color-primary` trên nền tối làm chữ thân bài (dùng `--color-primary-strong`); quá một nút đặc hồng mỗi màn hình

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Dark mode (duy nhất): text contrast 4.5:1 minimum, viền ô nhập/focus >= 3:1
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
