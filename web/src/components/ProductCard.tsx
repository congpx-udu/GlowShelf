import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ImageOff, Tag } from 'lucide-react';
import { formatVnd } from '@glowshelf/shared';
import type { ProductDTO } from '../lib/types';
import { CATEGORY_LABELS, STATUS_LABELS } from '../lib/labels';
import { saleBadgeText } from '../lib/sale';

export function ProductCard({ product }: { product: ProductDTO }) {
  const reduce = useReducedMotion();
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduce ? undefined : { opacity: 0, scale: 0.96 }}
      transition={{ duration: reduce ? 0 : 0.2 }}
      className="list-none"
    >
      <Link
        to={`/sp/${product._id}`}
        className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm transition-shadow duration-200 hover:shadow-md"
      >
        <div className="relative aspect-square w-full bg-muted">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              width={400}
              height={400}
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <div className="grid size-full place-items-center text-muted-foreground">
              <ImageOff aria-hidden="true" className="size-10" />
              <span className="sr-only">Chưa có ảnh</span>
            </div>
          )}
          {product.onSale && (
            <span className="absolute left-sm top-sm inline-flex items-center gap-xs rounded-full bg-primary px-sm py-xs text-sm font-semibold text-on-primary">
              <Tag aria-hidden="true" className="size-4" />
              {saleBadgeText(product)}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-xs p-md">
          {product.brand && <p className="m-0 text-sm text-muted-foreground">{product.brand}</p>}
          <h3 className="m-0 line-clamp-2 font-sans text-base font-semibold">{product.name}</h3>
          <p className="m-0 text-sm text-muted-foreground">
            {CATEGORY_LABELS[product.category]} · {STATUS_LABELS[product.status]}
          </p>
          <p className="m-0 mt-auto pt-sm text-lg font-semibold text-primary-strong">
            {product.bestPrice != null ? formatVnd(product.bestPrice) : 'Chưa có giá'}
          </p>
        </div>
      </Link>
    </motion.li>
  );
}

/** Skeleton cùng kích thước card (ảnh vuông + 4 dòng) để giữ CLS < 0.1. */
export function ProductCardSkeleton() {
  return (
    <li className="list-none overflow-hidden rounded-lg border border-border bg-card" aria-hidden="true">
      <div className="aspect-square w-full animate-pulse bg-muted" />
      <div className="flex flex-col gap-sm p-md">
        <div className="h-4 w-1/3 animate-pulse rounded-md bg-muted" />
        <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded-md bg-muted" />
        <div className="h-7 w-2/5 animate-pulse rounded-md bg-muted" />
      </div>
    </li>
  );
}
