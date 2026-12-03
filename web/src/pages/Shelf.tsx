import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { CircleAlert, Plus, Search, SearchX } from 'lucide-react';
import { CATEGORIES, PRODUCT_STATUSES, formatVnd, type Category, type ProductStatus } from '@glowshelf/shared';
import { Button, buttonClass } from '../components/Button';
import { EmptyShelfArt } from '../components/EmptyShelfArt';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { CATEGORY_LABELS, STATUS_LABELS } from '../lib/labels';
import { useProducts } from '../lib/queries';
import { totalDiscount } from '../lib/sale';
import type { ProductDTO } from '../lib/types';
import { useDebouncedValue } from '../lib/useDebouncedValue';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-touch shrink-0 whitespace-nowrap rounded-full border px-md text-sm font-medium transition-colors duration-200 ${
        active
          ? 'border-foreground bg-foreground font-semibold text-background'
          : 'border-border-strong bg-transparent text-muted-foreground hover:border-input hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

function Stat({ label, value, hint, highlight, className = '' }: { label: string; value: string; hint?: string; highlight?: boolean; className?: string }) {
  return (
    <div className={`flex flex-col gap-xs rounded-xl border p-md ${highlight ? 'border-transparent bg-primary-soft' : 'border-border bg-card'} ${className}`}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="m-0 font-heading text-3xl font-semibold leading-none text-foreground">{value}</dd>
      {hint && <dd className="m-0 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

/** Số liệu tổng cả tủ (không theo bộ lọc): sản phẩm đang sale, đang theo dõi giá, tổng tiền đang được giảm. */
function ShelfStats({ products }: { products: ProductDTO[] }) {
  const onSale = products.filter((p) => p.onSale).length;
  const tracking = products.filter((p) => p.links.some((l) => l.tracking)).length;
  const discount = totalDiscount(products);
  return (
    <dl aria-label="Tổng quan tủ đồ" className="m-0 grid grid-cols-2 gap-sm sm:grid-cols-3 sm:gap-md">
      <Stat label="Đang sale" value={String(onSale)} highlight />
      <Stat label="Đang theo dõi giá" value={String(tracking)} />
      <Stat
        label="Tổng đang giảm"
        value={discount > 0 ? formatVnd(discount) : '0 ₫'}
        hint="So với giá gốc sàn báo"
        className="col-span-2 sm:col-span-1"
      />
    </dl>
  );
}

// Mobile: mỗi nhóm chip là 1 hàng cuộn ngang (tràn sát mép, không làm trang cuộn ngang); từ sm thì xuống dòng.
const CHIP_ROW = 'scrollbar-none -mx-md flex gap-sm overflow-x-auto px-md py-xs sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0';
// 2 cột ngay từ mobile (1 cột làm ảnh vuông chiếm trọn màn hình). Tablet có rail nên vùng nội dung ~630px: 3 cột từ md.
const GRID = 'm-0 grid list-none grid-cols-2 gap-sm p-0 sm:gap-md md:grid-cols-3 xl:grid-cols-4';

export default function Shelf() {
  const [status, setStatus] = useState<ProductStatus | undefined>();
  const [category, setCategory] = useState<Category | undefined>();
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const products = useProducts({ status, category, q: q || undefined });
  // Toàn bộ tủ cho ô thống kê (cùng query key với danh sách khi không lọc -> không gọi thêm).
  const all = useProducts();
  const filtering = Boolean(status || category || q);

  const clearFilters = () => {
    setStatus(undefined);
    setCategory(undefined);
    setSearch('');
  };

  return (
    <div className="flex flex-col gap-lg">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div>
          <h1 className="m-0 text-4xl text-foreground md:text-5xl">Tủ đồ</h1>
          {all.data && <p className="m-0 mt-xs text-sm text-muted-foreground">{all.data.length} sản phẩm trong tủ</p>}
        </div>
        {/* Mobile đã có nút "+" nổi ở bottom nav: ẩn nút này để mỗi màn hình chỉ một nút đặc. */}
        <span className="hidden md:contents">
          <Link to="/them" className={buttonClass('primary')}>
            <Plus aria-hidden="true" className="size-5" />
            Thêm sản phẩm
          </Link>
        </span>
      </header>

      {all.data && all.data.length > 0 && <ShelfStats products={all.data} />}

      <div className="relative">
        <label htmlFor="shelf-search" className="sr-only">
          Tìm sản phẩm
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute left-md top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          id="shelf-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc thương hiệu"
          className="min-h-touch w-full rounded-full border border-input bg-surface-sunken py-sm pl-2xl pr-md text-base text-foreground transition-colors duration-200 hover:border-muted-foreground"
        />
      </div>

      <div className="flex flex-col gap-xs sm:gap-sm">
        <div className={CHIP_ROW} role="group" aria-label="Lọc theo trạng thái">
          <Chip active={!status} onClick={() => setStatus(undefined)}>
            Tất cả
          </Chip>
          {PRODUCT_STATUSES.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(status === s ? undefined : s)}>
              {STATUS_LABELS[s]}
            </Chip>
          ))}
        </div>
        <div className={CHIP_ROW} role="group" aria-label="Lọc theo danh mục">
          <Chip active={!category} onClick={() => setCategory(undefined)}>
            Mọi danh mục
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(category === c ? undefined : c)}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      </div>

      <div className="-my-sm h-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {products.isPlaceholderData && <div className="h-full w-full animate-pulse rounded-full bg-primary" />}
      </div>

      {products.isPending ? (
        <ul className={GRID} aria-busy="true" aria-label="Đang tải sản phẩm">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </ul>
      ) : products.isError && !products.data ? (
        <div role="alert" className="flex flex-col items-start gap-md rounded-xl border border-destructive/40 bg-destructive-soft p-lg">
          <p className="m-0 flex items-center gap-sm text-destructive-strong">
            <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
            Không tải được tủ đồ. Vui lòng thử lại.
          </p>
          <Button variant="secondary" onClick={() => void products.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : products.data.length === 0 ? (
        <div className="flex flex-col items-center gap-md rounded-2xl border border-dashed border-border-strong bg-card/60 px-lg py-2xl text-center">
          {filtering ? (
            <span className="grid size-16 place-items-center rounded-full bg-muted text-muted-foreground">
              <SearchX aria-hidden="true" className="size-8" />
            </span>
          ) : (
            <EmptyShelfArt />
          )}
          <p className="m-0 font-heading text-2xl font-semibold text-foreground">
            {filtering ? 'Không tìm thấy sản phẩm phù hợp' : 'Tủ đồ của bạn còn trống'}
          </p>
          <p className="m-0 max-w-sm text-muted-foreground">
            {filtering ? 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' : 'Dán link sản phẩm đầu tiên để bắt đầu theo dõi giá.'}
          </p>
          {filtering ? (
            <Button variant="secondary" onClick={clearFilters}>
              Xoá bộ lọc
            </Button>
          ) : (
            <Link to="/them" className={buttonClass('primary')}>
              <Plus aria-hidden="true" className="size-5" />
              Thêm sản phẩm đầu tiên
            </Link>
          )}
        </div>
      ) : (
        <ul className={GRID} aria-busy={products.isPlaceholderData || undefined}>
          <AnimatePresence mode="popLayout">
            {products.data.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
