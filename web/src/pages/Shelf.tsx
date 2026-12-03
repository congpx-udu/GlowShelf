import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { Plus, Search, SearchX } from 'lucide-react';
import { CATEGORIES, PRODUCT_STATUSES, type Category, type ProductStatus } from '@glowshelf/shared';
import { Button } from '../components/Button';
import { EmptyShelfArt } from '../components/EmptyShelfArt';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { CATEGORY_LABELS, STATUS_LABELS } from '../lib/labels';
import { useProducts } from '../lib/queries';
import { useDebouncedValue } from '../lib/useDebouncedValue';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-touch shrink-0 whitespace-nowrap rounded-full border px-md text-sm font-medium transition-colors duration-200 ${
        active ? 'border-primary bg-primary text-on-primary' : 'border-border-strong bg-card text-foreground hover:bg-muted'
      }`}
    >
      {children}
    </button>
  );
}

// Mobile: mỗi nhóm chip là 1 hàng cuộn ngang (tràn sát mép, không làm trang cuộn ngang); từ sm thì xuống dòng.
const CHIP_ROW = '-mx-md flex gap-sm overflow-x-auto px-md py-sm sm:mx-0 sm:flex-wrap sm:overflow-visible sm:p-0';
// 2 cột ngay từ mobile (1 cột làm ảnh vuông chiếm trọn màn hình). Tablet có rail nên vùng nội dung ~630px: 3 cột từ md.
const GRID = 'm-0 grid list-none grid-cols-2 gap-sm p-0 sm:gap-md md:grid-cols-3 xl:grid-cols-4';

export default function Shelf() {
  const [status, setStatus] = useState<ProductStatus | undefined>();
  const [category, setCategory] = useState<Category | undefined>();
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const products = useProducts({ status, category, q: q || undefined });
  const filtering = Boolean(status || category || q);

  const clearFilters = () => {
    setStatus(undefined);
    setCategory(undefined);
    setSearch('');
  };

  return (
    <div className="flex flex-col gap-lg">
      <header className="flex flex-wrap items-center justify-between gap-md">
        <h1 className="m-0 text-3xl font-semibold text-foreground">Tủ đồ</h1>
        <Link
          to="/them"
          className="inline-flex min-h-touch items-center gap-sm rounded-md bg-primary px-lg font-semibold text-on-primary hover:opacity-90"
        >
          <Plus aria-hidden="true" className="size-5" />
          Thêm sản phẩm
        </Link>
      </header>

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
          className="min-h-touch w-full rounded-md border border-border-strong bg-card py-sm pl-2xl pr-md text-base text-foreground"
        />
      </div>

      <div className="flex flex-col sm:gap-sm">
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

      <div className="-my-sm h-1 overflow-hidden rounded-full" aria-hidden="true">
        {products.isPlaceholderData && <div className="h-full w-full animate-pulse rounded-full bg-primary" />}
      </div>

      {products.isPending ? (
        <ul className={GRID} aria-busy="true" aria-label="Đang tải sản phẩm">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </ul>
      ) : products.isError ? (
        <div role="alert" className="flex flex-col items-start gap-sm rounded-lg bg-muted p-lg">
          <p className="m-0 text-destructive-strong">Không tải được tủ đồ. Vui lòng thử lại.</p>
          <Button variant="secondary" onClick={() => void products.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : products.data.length === 0 ? (
        <div className="flex flex-col items-center gap-md rounded-lg border border-dashed border-border-strong bg-card p-2xl text-center">
          {filtering ? <SearchX aria-hidden="true" className="size-12 text-muted-foreground" /> : <EmptyShelfArt />}
          <p className="m-0 text-lg font-semibold text-foreground">
            {filtering ? 'Không tìm thấy sản phẩm phù hợp' : 'Tủ đồ của bạn còn trống'}
          </p>
          <p className="m-0 text-muted-foreground">
            {filtering ? 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' : 'Dán link sản phẩm đầu tiên để bắt đầu theo dõi giá.'}
          </p>
          {filtering ? (
            <Button variant="secondary" onClick={clearFilters}>
              Xoá bộ lọc
            </Button>
          ) : (
            <Link to="/them" className="inline-flex min-h-touch items-center rounded-md bg-primary px-lg font-semibold text-on-primary">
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
