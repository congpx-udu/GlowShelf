import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { formatVnd, type Category } from '@glowshelf/shared';
import type { ProductDTO } from '../lib/types';
import { CATEGORY_LABELS, STATUS_LABELS } from '../lib/labels';
import { priceWithOriginal, salePercent } from '../lib/sale';
import { BottleArt } from './BottleArt';

/** Badge sale vàng champagne: "−x%" khi biết phần trăm, ngược lại "Đang sale". Chữ luôn có (không chỉ dựa vào màu). */
export function SaleBadge({ product, className = '' }: { product: ProductDTO; className?: string }) {
  if (!product.onSale) return null;
  const pct = salePercent(product);
  return (
    <span
      className={`inline-flex items-center rounded-full bg-gold px-sm py-[3px] text-xs font-bold tracking-wide text-on-gold shadow-sm ${className}`}
    >
      {pct ? (
        <>
          <span className="sr-only">Đang sale </span>−{pct}%
        </>
      ) : (
        'Đang sale'
      )}
    </span>
  );
}

/** Ảnh sản phẩm; chưa có ảnh hoặc ảnh lỗi -> hình chai mờ (BottleArt). */
export function ProductImage({
  src,
  alt,
  category,
  fit = 'cover',
  size = 400,
}: {
  src?: string;
  alt: string;
  category?: Category;
  fit?: 'cover' | 'contain';
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <BottleArt category={category} />;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`size-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
    />
  );
}

export function ProductCard({ product }: { product: ProductDTO }) {
  const reduce = useReducedMotion();
  const { price, original } = priceWithOriginal(product);
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduce ? undefined : { opacity: 0, scale: 0.97 }}
      transition={{ duration: reduce ? 0 : 0.2 }}
      className="list-none"
    >
      <Link
        to={`/sp/${product._id}`}
        className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-lg"
      >
        <div className="thumb-bg relative aspect-square w-full overflow-hidden">
          <ProductImage src={product.imageUrl} alt={product.name} category={product.category} />
          <SaleBadge product={product} className="absolute left-sm top-sm" />
        </div>
        <div className="flex flex-1 flex-col gap-xs p-sm sm:p-md">
          {product.brand && (
            <p className="m-0 truncate text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{product.brand}</p>
          )}
          <h2 className="m-0 line-clamp-2 font-sans text-sm font-semibold leading-snug sm:text-[0.9375rem]">{product.name}</h2>
          <p className="m-0 truncate text-xs text-muted-foreground">
            {CATEGORY_LABELS[product.category]} · {STATUS_LABELS[product.status]}
          </p>
          <p className="m-0 mt-auto flex flex-wrap items-baseline gap-x-sm pt-sm">
            {price != null ? (
              <>
                <span className="text-base font-bold text-foreground">{formatVnd(price)}</span>
                {original != null && (
                  <s className="text-xs text-muted-foreground">
                    <span className="sr-only">Giá gốc </span>
                    {formatVnd(original)}
                  </s>
                )}
              </>
            ) : (
              <span className="text-sm text-muted-foreground">Chưa có giá</span>
            )}
          </p>
        </div>
      </Link>
    </motion.li>
  );
}

/** Skeleton cùng kích thước card (ảnh vuông + 4 dòng) để giữ CLS < 0.1. */
export function ProductCardSkeleton() {
  return (
    <li className="list-none overflow-hidden rounded-xl border border-border bg-card" aria-hidden="true">
      <div className="aspect-square w-full animate-pulse bg-muted" />
      <div className="flex flex-col gap-sm p-sm sm:p-md">
        <div className="h-3 w-1/3 animate-pulse rounded-full bg-muted" />
        <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
        <div className="h-5 w-2/5 animate-pulse rounded-full bg-muted" />
      </div>
    </li>
  );
}
