import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, ImageOff, Pause, Pencil, Play, Plus, Tag, Trash2 } from 'lucide-react';
import { formatVnd } from '@glowshelf/shared';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ApiError } from '../lib/api';
import { CATEGORY_LABELS, PLATFORM_LABELS, STATUS_LABELS, TRACK_STATUS_LABELS } from '../lib/labels';
import { saleBadgeText } from '../lib/sale';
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

function PriceStat({ label, value }: { label: string; value?: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="m-0 font-semibold text-foreground">{value != null ? formatVnd(value) : '—'}</dd>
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
    <li className={`list-none rounded-lg border bg-card p-md ${selected ? 'border-primary' : 'border-border'}`}>
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <p className="m-0 font-semibold text-card-foreground">{PLATFORM_LABELS[link.platform]}</p>
        <p className="m-0 inline-flex items-center gap-xs text-sm text-muted-foreground">
          <StatusIcon aria-hidden="true" className="size-4" />
          {link.tracking ? status.text : 'Đã tạm dừng theo dõi'}
        </p>
      </div>
      <dl className="my-md grid grid-cols-3 gap-sm">
        <PriceStat label="Hiện tại" value={link.lastPrice ?? link.manualPrice} />
        <PriceStat label="Thấp nhất" value={link.lowestPrice} />
        <PriceStat label="Mục tiêu" value={link.targetPrice} />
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
            className="min-h-touch min-w-0 flex-1 rounded-md border border-border-strong bg-card px-md text-base text-foreground"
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
          className="inline-flex min-h-touch items-center gap-sm rounded-md bg-primary px-lg font-semibold text-on-primary hover:opacity-90"
        >
          <ExternalLink aria-hidden="true" className="size-5" />
          Mua ngay
        </a>
        <Button variant="secondary" aria-pressed={selected} onClick={onSelect}>
          Xem biểu đồ
        </Button>
        <Button
          variant="ghost"
          loading={update.isPending}
          onClick={() => update.mutate({ id: link._id, tracking: !link.tracking })}
          aria-label={link.tracking ? 'Tạm dừng theo dõi link này' : 'Bật lại theo dõi link này'}
        >
          {link.tracking ? <Pause aria-hidden="true" className="size-5" /> : <Play aria-hidden="true" className="size-5" />}
          {link.tracking ? 'Tạm dừng' : 'Theo dõi'}
        </Button>
        <Button variant="ghost" onClick={onDelete} aria-label="Xoá link này">
          <Trash2 aria-hidden="true" className="size-5" />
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
    <form noValidate onSubmit={submit} className="flex flex-col gap-sm rounded-lg border border-border bg-card p-md">
      <label htmlFor="add-link-url" className="text-sm font-medium text-foreground">
        Link sản phẩm
      </label>
      <input id="add-link-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} className="min-h-touch rounded-md border border-border-strong bg-card px-md text-base text-foreground" />
      <label htmlFor="add-link-target" className="text-sm font-medium text-foreground">
        Giá mục tiêu (₫, không bắt buộc)
      </label>
      <input id="add-link-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className="min-h-touch rounded-md border border-border-strong bg-card px-md text-base text-foreground" />
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive-strong">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-sm">
        <Button variant="secondary" onClick={onDone}>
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
    <section aria-labelledby="history-title" className="rounded-lg border border-border bg-card p-md">
      <h2 id="history-title" className="m-0 mb-md text-xl font-semibold text-card-foreground">
        Lịch sử giá · {PLATFORM_LABELS[link.platform]}
      </h2>
      {history.isPending ? (
        <div className="h-64 animate-pulse rounded-md bg-muted" aria-busy="true" role="status" aria-label="Đang tải biểu đồ" />
      ) : history.isError ? (
        <p role="alert" className="m-0 text-destructive-strong">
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
        <div className="aspect-square animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  if (product.isError) {
    const notFound = product.error instanceof ApiError && product.error.status === 404;
    return (
      <div role="alert" className="flex flex-col items-start gap-md">
        <p className="m-0 text-destructive-strong">{notFound ? 'Không tìm thấy sản phẩm này.' : 'Không tải được sản phẩm.'}</p>
        <Link to="/tu-do" className="font-semibold text-primary-strong underline">
          Về tủ đồ
        </Link>
      </div>
    );
  }

  const p = product.data;
  const selected = p.links.find((l) => l._id === selectedId) ?? p.links[0];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-lg">
      <header className="flex items-center gap-sm">
        <Link to="/tu-do" aria-label="Quay lại tủ đồ" className="flex size-touch items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
          <ArrowLeft aria-hidden="true" className="size-6" />
        </Link>
        <h1 className="m-0 flex-1 text-2xl font-semibold text-foreground md:text-3xl">{p.name}</h1>
      </header>

      <div className="grid gap-lg md:grid-cols-2">
        {/* Mobile: khung 4:3 (ảnh vuông full-width đẩy giá/nút xuống quá sâu), ảnh contain để không cắt sản phẩm. */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted md:aspect-square">
          {p.imageUrl ? (
            <img src={p.imageUrl} alt={p.name} width={600} height={600} className="size-full object-contain md:object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-muted-foreground">
              <ImageOff aria-hidden="true" className="size-12" />
              <span className="sr-only">Chưa có ảnh</span>
            </div>
          )}
          {p.onSale && (
            <span className="absolute left-sm top-sm inline-flex items-center gap-xs rounded-full bg-primary px-sm py-xs text-sm font-semibold text-on-primary">
              <Tag aria-hidden="true" className="size-4" />
              {saleBadgeText(p)}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-md">
          {p.brand && <p className="m-0 text-muted-foreground">{p.brand}</p>}
          <p className="m-0 text-muted-foreground">
            {CATEGORY_LABELS[p.category]} · {STATUS_LABELS[p.status]}
          </p>
          <p className="m-0 text-2xl font-semibold text-primary-strong">{p.bestPrice != null ? formatVnd(p.bestPrice) : 'Chưa có giá'}</p>
          {p.notes ? <p className="m-0 whitespace-pre-wrap text-foreground">{p.notes}</p> : <p className="m-0 text-muted-foreground">Chưa có ghi chú.</p>}
          <div className="mt-auto flex flex-wrap gap-sm">
            <Link
              to={`/sp/${p._id}/sua`}
              className="inline-flex min-h-touch items-center gap-sm rounded-md border-2 border-primary px-lg font-semibold text-foreground hover:bg-muted"
            >
              <Pencil aria-hidden="true" className="size-5" />
              Sửa
            </Link>
            <Button variant="ghost" onClick={() => setConfirm({ kind: 'product' })}>
              <Trash2 aria-hidden="true" className="size-5" />
              Xoá sản phẩm
            </Button>
          </div>
        </div>
      </div>

      <section aria-labelledby="links-title" className="flex flex-col gap-md">
        <div className="flex items-center justify-between gap-md">
          <h2 id="links-title" className="m-0 text-xl font-semibold text-foreground">
            Link theo dõi
          </h2>
          {!adding && (
            <Button variant="secondary" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" className="size-5" />
              Thêm link
            </Button>
          )}
        </div>
        {adding && <AddLinkForm productId={p._id} onDone={() => setAdding(false)} />}
        {p.links.length === 0 && !adding ? (
          <p className="m-0 rounded-lg bg-muted p-md text-muted-foreground">Chưa có link nào. Thêm link Shopee hoặc TikTok Shop để theo dõi giá.</p>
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
