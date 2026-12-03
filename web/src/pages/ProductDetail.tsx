import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CircleAlert, ExternalLink, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { formatVnd } from '@glowshelf/shared';
import { Button, buttonClass } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { controlClass } from '../components/Field';
import { ProductImage, SaleBadge } from '../components/ProductCard';
import { ApiError } from '../lib/api';
import { CATEGORY_LABELS, PLATFORM_LABELS, STATUS_LABELS, TRACK_STATUS_LABELS } from '../lib/labels';
import { priceWithOriginal } from '../lib/sale';
import {
  useAddLink,
  useDeleteLink,
  useDeleteProduct,
  useLinkHistory,
  useProduct,
  useUpdateLink,
} from '../lib/queries';
import type { LinkDTO } from '../lib/types';

// Recharts nặng: chỉ tải khi có dữ liệu để vẽ.
const PriceChart = lazy(() => import('../components/PriceChart'));

const dateTimeFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

function PriceStat({ label, value, tone = 'default' }: { label: string; value?: number; tone?: 'default' | 'gold' }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-sunken px-sm py-sm sm:px-md">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`m-0 truncate text-sm font-bold sm:text-base ${tone === 'gold' ? 'text-gold' : 'text-foreground'}`}>
        {value != null ? formatVnd(value) : '—'}
      </dd>
    </div>
  );
}

function LinkCard({ link, selected, onSelect, onDelete }: { link: LinkDTO; selected: boolean; onSelect: () => void; onDelete: () => void }) {
  const update = useUpdateLink();
  const [manual, setManual] = useState('');
  const status = TRACK_STATUS_LABELS[link.trackStatus];
  const StatusIcon = status.icon;
  const needsManual = link.trackStatus === 'blocked' || link.trackStatus === 'unsupported';
  const manualValue = Number(manual.replace(/[.,\s]/g, ''));
  const manualValid = Number.isInteger(manualValue) && manualValue > 0;

  return (
    <li className={`list-none rounded-xl border bg-card p-md transition-colors duration-200 sm:p-lg ${selected ? 'border-primary/70' : 'border-border'}`}>
      {/* Nút xoá ở góc phải đầu thẻ: không bao giờ rơi một mình xuống dòng dưới hàng nút. */}
      <div className="flex items-start justify-between gap-sm">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-sm gap-y-xs pt-[0.4rem]">
          <p className="m-0 font-heading text-xl font-semibold text-card-foreground">{PLATFORM_LABELS[link.platform]}</p>
          <p className="m-0 inline-flex items-center gap-xs text-sm text-muted-foreground">
            <StatusIcon aria-hidden="true" className="size-4" />
            {link.tracking ? status.text : 'Đã tạm dừng theo dõi'}
          </p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Xoá link này"
          className="-mr-sm -mt-xs flex size-touch shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-destructive-strong"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </button>
      </div>
      <dl className="my-md grid grid-cols-3 gap-sm">
        <PriceStat label="Hiện tại" value={link.lastPrice ?? link.manualPrice} />
        <PriceStat label="Thấp nhất" value={link.lowestPrice} />
        <PriceStat label="Mục tiêu" value={link.targetPrice} tone="gold" />
      </dl>
      {link.lastCheckedAt && <p className="mb-md mt-0 text-sm text-muted-foreground">Kiểm tra lần cuối: {dateTimeFmt.format(new Date(link.lastCheckedAt))}</p>}

      {needsManual && (
        <form
          className="mb-md flex gap-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (manualValid) update.mutate({ id: link._id, manualPrice: manualValue }, { onSuccess: () => setManual('') });
          }}
        >
          <label className="sr-only" htmlFor={`manual-${link._id}`}>
            Cập nhật giá nhập tay (₫)
          </label>
          <input
            id={`manual-${link._id}`}
            inputMode="numeric"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Nhập giá hiện tại (₫)"
            className={`min-h-touch min-w-0 flex-1 border-input ${controlClass}`}
          />
          <Button type="submit" variant="secondary" disabled={!manualValid} loading={update.isPending}>
            Lưu giá
          </Button>
        </form>
      )}

      <div className="flex flex-wrap gap-sm">
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass(selected ? 'primary' : 'secondary')}
        >
          <ExternalLink aria-hidden="true" className="size-5" />
          Mua ngay
        </a>
        {!selected && (
          <Button variant="secondary" aria-pressed={selected} onClick={onSelect}>
            Xem biểu đồ
          </Button>
        )}
        <Button
          variant="ghost"
          loading={update.isPending}
          onClick={() => update.mutate({ id: link._id, tracking: !link.tracking })}
          aria-label={link.tracking ? 'Tạm dừng theo dõi link này' : 'Bật lại theo dõi link này'}
        >
          {link.tracking ? <Pause aria-hidden="true" className="size-5" /> : <Play aria-hidden="true" className="size-5" />}
          {link.tracking ? 'Tạm dừng' : 'Theo dõi'}
        </Button>
      </div>
    </li>
  );
}

function AddLinkForm({ productId, onDone }: { productId: string; onDone: () => void }) {
  const add = useAddLink(productId);
  const [url, setUrl] = useState('');
  const [target, setTarget] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!URL.canParse(url.trim()) || !/^https?:/i.test(url.trim())) return setError('Link không hợp lệ');
    const t = Number(target.replace(/[.,\s]/g, ''));
    if (target.trim() && !(Number.isInteger(t) && t > 0)) return setError('Nhập số tiền hợp lệ');
    setError(null);
    add.mutate(
      { url: url.trim(), alertOnAnyDrop: true, ...(target.trim() && { targetPrice: t }) },
      {
        onSuccess: onDone,
        onError: (err) => setError(err instanceof ApiError && err.code === 'invalid-url' ? 'Link không hợp lệ' : 'Không thêm được link. Vui lòng thử lại.'),
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-sm rounded-xl border border-border-strong bg-card p-md sm:p-lg">
      <label htmlFor="add-link-url" className="text-sm font-semibold text-foreground">
        Link sản phẩm
      </label>
      <input id="add-link-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} className={`min-h-touch border-input ${controlClass}`} />
      <label htmlFor="add-link-target" className="mt-xs text-sm font-semibold text-foreground">
        Giá mục tiêu (₫, không bắt buộc)
      </label>
      <input id="add-link-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className={`min-h-touch border-input ${controlClass}`} />
      {error && (
        <p role="alert" className="m-0 flex items-center gap-xs text-sm text-destructive-strong">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="mt-xs flex justify-end gap-sm">
        <Button variant="ghost" onClick={onDone}>
          Huỷ
        </Button>
        <Button type="submit" loading={add.isPending}>
          Thêm link
        </Button>
      </div>
    </form>
  );
}

function HistorySection({ link }: { link: LinkDTO }) {
  const history = useLinkHistory(link._id);
  return (
    <section aria-labelledby="history-title" className="rounded-2xl border border-border bg-card p-md sm:p-lg">
      <h2 id="history-title" className="m-0 mb-md text-2xl text-card-foreground">
        Lịch sử giá · {PLATFORM_LABELS[link.platform]}
      </h2>
      {history.isPending ? (
        <div className="h-64 animate-pulse rounded-md bg-muted" aria-busy="true" role="status" aria-label="Đang tải biểu đồ" />
      ) : history.isError && !history.data ? (
        <p role="alert" className="m-0 flex items-center gap-sm text-destructive-strong">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          Không tải được lịch sử giá.
        </p>
      ) : history.data.length === 0 ? (
        <p className="m-0 flex h-64 items-center justify-center text-center text-muted-foreground">
          Chưa có dữ liệu giá. Biểu đồ sẽ xuất hiện sau lần kiểm tra giá đầu tiên.
        </p>
      ) : (
        <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />}>
          <PriceChart points={history.data} targetPrice={link.targetPrice} />
        </Suspense>
      )}
    </section>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useProduct(id);
  const deleteProduct = useDeleteProduct();
  const deleteLink = useDeleteLink();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'product' } | { kind: 'link'; id: string } | null>(null);
  const [adding, setAdding] = useState(false);

  if (product.isPending) {
    return (
      <div aria-busy="true" role="status" aria-label="Đang tải" className="mx-auto grid max-w-4xl gap-lg md:grid-cols-2">
        <div className="aspect-[4/3] animate-pulse rounded-2xl bg-muted md:aspect-square" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (product.isError && !product.data) {
    const notFound = product.error instanceof ApiError && product.error.status === 404;
    return (
      <div role="alert" className="mx-auto flex max-w-xl flex-col items-start gap-md rounded-xl border border-destructive/40 bg-destructive-soft p-lg">
        <p className="m-0 flex items-center gap-sm text-destructive-strong">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          {notFound ? 'Không tìm thấy sản phẩm này.' : 'Không tải được sản phẩm.'}
        </p>
        <Link to="/tu-do" className={buttonClass('secondary')}>
          Về tủ đồ
        </Link>
      </div>
    );
  }

  const p = product.data;
  const selected = p.links.find((l) => l._id === selectedId) ?? p.links[0];
  const { price, original } = priceWithOriginal(p);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-lg">
      <header className="flex items-center gap-sm">
        <Link
          to="/tu-do"
          aria-label="Quay lại tủ đồ"
          className="flex size-touch shrink-0 items-center justify-center rounded-full border border-border-strong text-foreground transition-colors duration-200 hover:bg-muted"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        <p className="m-0 text-sm text-muted-foreground">Tủ đồ</p>
      </header>

      <div className="grid gap-lg md:grid-cols-2">
        {/* Mobile: khung 4:3 (ảnh vuông full-width đẩy giá/nút xuống quá sâu), ảnh contain để không cắt sản phẩm. */}
        <div className="thumb-bg relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border md:aspect-square">
          <ProductImage src={p.imageUrl} alt={p.name} category={p.category} fit="contain" size={600} />
          <SaleBadge product={p} className="absolute left-md top-md px-md py-xs text-sm" />
        </div>
        <div className="flex flex-col gap-md">
          {p.brand && <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{p.brand}</p>}
          <h1 className="m-0 text-4xl leading-tight text-foreground md:text-5xl">{p.name}</h1>
          <p className="m-0 flex flex-wrap gap-xs">
            <span className="rounded-full border border-border-strong px-sm py-[3px] text-xs text-muted-foreground">{CATEGORY_LABELS[p.category]}</span>
            <span className="rounded-full border border-border-strong px-sm py-[3px] text-xs text-muted-foreground">{STATUS_LABELS[p.status]}</span>
          </p>
          <p className="m-0 flex flex-wrap items-baseline gap-x-md gap-y-xs">
            {price != null ? (
              <>
                <span className="text-3xl font-bold text-foreground">{formatVnd(price)}</span>
                {original != null && (
                  <s className="text-base text-muted-foreground">
                    <span className="sr-only">Giá gốc </span>
                    {formatVnd(original)}
                  </s>
                )}
              </>
            ) : (
              <span className="text-xl text-muted-foreground">Chưa có giá</span>
            )}
          </p>
          <div className="rounded-xl border border-border bg-card p-md">
            <p className="m-0 mb-xs text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Ghi chú</p>
            {p.notes ? <p className="m-0 whitespace-pre-wrap text-foreground">{p.notes}</p> : <p className="m-0 text-muted-foreground">Chưa có ghi chú.</p>}
          </div>
          <div className="mt-auto flex flex-wrap gap-sm">
            <Link to={`/sp/${p._id}/sua`} className={buttonClass('secondary')}>
              <Pencil aria-hidden="true" className="size-5" />
              Sửa
            </Link>
            <Button variant="ghost" className="hover:text-destructive-strong" onClick={() => setConfirm({ kind: 'product' })}>
              <Trash2 aria-hidden="true" className="size-5" />
              Xoá sản phẩm
            </Button>
          </div>
        </div>
      </div>

      <section aria-labelledby="links-title" className="flex flex-col gap-md">
        <div className="flex items-center justify-between gap-md">
          <h2 id="links-title" className="m-0 text-2xl text-foreground">
            Link theo dõi
          </h2>
          {!adding && (
            <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" className="size-5" />
              Thêm link
            </Button>
          )}
        </div>
        {adding && <AddLinkForm productId={p._id} onDone={() => setAdding(false)} />}
        {p.links.length === 0 && !adding ? (
          <p className="m-0 rounded-xl border border-dashed border-border-strong p-lg text-center text-muted-foreground">Chưa có link nào. Thêm link Shopee hoặc TikTok Shop để theo dõi giá.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-md p-0">
            {p.links.map((l) => (
              <LinkCard
                key={l._id}
                link={l}
                selected={l._id === selected?._id}
                onSelect={() => setSelectedId(l._id)}
                onDelete={() => setConfirm({ kind: 'link', id: l._id })}
              />
            ))}
          </ul>
        )}
      </section>

      {selected && <HistorySection link={selected} />}

      <ConfirmDialog
        open={confirm?.kind === 'product'}
        title="Xoá sản phẩm này?"
        description="Sản phẩm, các link và lịch sử giá sẽ bị xoá vĩnh viễn."
        confirmLabel="Xoá sản phẩm"
        loading={deleteProduct.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => deleteProduct.mutate(p._id, { onSuccess: () => navigate('/tu-do', { replace: true }) })}
      />
      <ConfirmDialog
        open={confirm?.kind === 'link'}
        title="Xoá link này?"
        description="Lịch sử giá của link cũng sẽ bị xoá."
        confirmLabel="Xoá link"
        loading={deleteLink.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm?.kind === 'link' && deleteLink.mutate(confirm.id, { onSettled: () => setConfirm(null) })}
      />
    </div>
  );
}
