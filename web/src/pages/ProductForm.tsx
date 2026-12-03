import { useEffect, useRef, useState, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { ArrowLeft, Check, CircleCheck, Link2 } from 'lucide-react';
import {
  CATEGORIES,
  InvalidUrlError,
  PRODUCT_STATUSES,
  parseProductUrl,
  type Category,
  type Platform,
  type ProductStatus,
} from '@glowshelf/shared';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { api, ApiError } from '../lib/api';
import { CATEGORY_LABELS, PLATFORM_LABELS, STATUS_LABELS } from '../lib/labels';
import { useProduct, useUpdateProduct } from '../lib/queries';
import type { ProductDTO } from '../lib/types';

function detectPlatform(raw: string): Platform | null {
  try {
    return parseProductUrl(raw).platform;
  } catch (e) {
    if (e instanceof InvalidUrlError) return null;
    throw e;
  }
}

/** Số tiền nhập tay: bỏ dấu chấm/phẩy/khoảng trắng phân cách; rỗng là hợp lệ. */
const parseMoney = (s: string) => Number(s.replace(/[.,\s₫đ]/g, ''));
const moneyField = z.string().refine((v) => {
  if (v.trim() === '') return true;
  const n = parseMoney(v);
  return Number.isInteger(n) && n > 0;
}, 'Nhập số tiền hợp lệ');

const formSchema = z.object({
  url: z.string().trim().refine((v) => v === '' || detectPlatform(v) !== null, 'Link không hợp lệ'),
  name: z.string().trim().min(1, 'Nhập tên sản phẩm').max(120, 'Tên tối đa 120 ký tự'),
  brand: z.string().trim().max(60, 'Thương hiệu tối đa 60 ký tự'),
  category: z.enum(CATEGORIES),
  status: z.enum(PRODUCT_STATUSES),
  imageUrl: z.string().trim().refine((v) => v === '' || URL.canParse(v), 'Link ảnh không hợp lệ'),
  notes: z.string().max(2000, 'Ghi chú tối đa 2000 ký tự'),
  targetPrice: moneyField,
  manualPrice: moneyField,
  alertOnAnyDrop: z.boolean(),
});
type FormValues = z.infer<typeof formSchema>;

const STEPS = ['Link', 'Thông tin', 'Theo dõi giá'] as const;
const STEP_FIELDS: (keyof FormValues)[][] = [['url'], ['name', 'brand', 'category', 'status', 'imageUrl', 'notes'], ['targetPrice', 'manualPrice']];

const controlClass =
  'rounded-md border bg-card px-md py-sm text-base text-foreground border-border-strong';

function LabeledControl({ label, error, htmlFor, children }: { label: string; error?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {error && (
        <p className="text-sm text-destructive-strong" id={`${htmlFor}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function Select({ label, error, id, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; id: string }) {
  return (
    <LabeledControl label={label} error={error} htmlFor={id}>
      <select id={id} {...rest} className={`min-h-touch ${controlClass}`}>
        {children}
      </select>
    </LabeledControl>
  );
}

function Textarea({ label, error, id, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; id: string }) {
  return (
    <LabeledControl label={label} error={error} htmlFor={id}>
      <textarea id={id} rows={4} {...rest} className={controlClass} />
    </LabeledControl>
  );
}

function Stepper({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <nav aria-label="Các bước">
      <p className="m-0 mb-sm text-sm text-muted-foreground">
        Bước {current + 1}/{steps.length}
      </p>
      <ol className="m-0 flex list-none gap-sm p-0">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === current ? 'step' : undefined} className="flex-1">
            <div className={`h-1 rounded-full ${i <= current ? 'bg-primary' : 'bg-border'}`} />
            <span className={`mt-xs flex items-center gap-xs text-sm ${i === current ? 'font-semibold text-primary-strong' : 'text-muted-foreground'}`}>
              {i < current && <Check aria-hidden="true" className="size-4" />}
              {s}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const toValues = (p: ProductDTO): Partial<FormValues> => ({
  name: p.name,
  brand: p.brand ?? '',
  category: p.category,
  status: p.status,
  imageUrl: p.imageUrl ?? '',
  notes: p.notes ?? '',
});

export default function ProductForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const product = useProduct(id);
  const update = useUpdateProduct(id ?? '');
  const [step, setStep] = useState(editing ? 1 : 0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    reset,
    getValues,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: 'onChange',
    defaultValues: {
      url: '',
      name: '',
      brand: '',
      category: 'skincare' satisfies Category,
      status: 'muon-mua' satisfies ProductStatus,
      imageUrl: '',
      notes: '',
      targetPrice: '',
      manualPrice: '',
      alertOnAnyDrop: true,
    },
  });

  useEffect(() => {
    if (product.data) reset({ ...getValues(), ...toValues(product.data) });
  }, [product.data, reset, getValues]);

  const url = useWatch({ control, name: 'url' });
  const trimmed = url.trim();
  const platform = trimmed ? detectPlatform(trimmed) : null;

  const createdId = useRef<string | null>(null);
  const create = useMutation({
    mutationFn: async (v: FormValues) => {
      const input = {
        name: v.name.trim(),
        category: v.category,
        status: v.status,
        ...(v.brand.trim() && { brand: v.brand.trim() }),
        ...(v.imageUrl.trim() && { imageUrl: v.imageUrl.trim() }),
        ...(v.notes.trim() && { notes: v.notes.trim() }),
      };
      // Giữ id sản phẩm đã tạo: nếu POST link lỗi, bấm thử lại chỉ POST lại link (không tạo trùng sản phẩm).
      if (!createdId.current) {
        const { product: created } = await api<{ product: { _id: string } }>('/api/products', { method: 'POST', json: input });
        createdId.current = created._id;
      }
      const productId = createdId.current;
      if (v.url.trim()) {
        await api(`/api/products/${productId}/links`, {
          method: 'POST',
          json: {
            url: v.url.trim(),
            alertOnAnyDrop: v.alertOnAnyDrop,
            ...(v.targetPrice.trim() && { targetPrice: parseMoney(v.targetPrice) }),
            ...(v.manualPrice.trim() && { manualPrice: parseMoney(v.manualPrice) }),
          },
        });
      }
      return productId;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  const goNext = async () => {
    if (await trigger(STEP_FIELDS[step])) setStep((s) => s + 1);
  };

  const save = handleSubmit(async (v) => {
    setSubmitError(null);
    try {
      if (editing && id) {
        await update.mutateAsync({
          name: v.name.trim(),
          // null = xoá trường (server $unset); undefined sẽ bị JSON bỏ nên không xoá được.
          brand: v.brand.trim() || null,
          category: v.category,
          status: v.status,
          imageUrl: v.imageUrl.trim() || null,
          notes: v.notes.trim() || null,
        });
        navigate(`/sp/${id}`);
      } else {
        const newId = await create.mutateAsync(v);
        navigate(`/sp/${newId}`);
      }
    } catch (e) {
      setSubmitError(
        createdId.current
          ? 'Đã lưu sản phẩm nhưng chưa thêm được link. Bấm lưu để thử lại, hoặc thêm link sau trong trang chi tiết.'
          : e instanceof ApiError && e.status === 400
            ? 'Thông tin chưa hợp lệ, vui lòng kiểm tra lại.'
            : 'Không lưu được. Vui lòng thử lại.',
      );
    }
  });

  if (editing && product.isPending) {
    return (
      <p role="status" className="text-muted-foreground">
        Đang tải…
      </p>
    );
  }
  if (editing && product.isError) {
    return (
      <p role="alert" className="text-destructive-strong">
        Không tìm thấy sản phẩm.
      </p>
    );
  }

  const lastStep = editing ? 1 : STEPS.length - 1;
  const saving = create.isPending || update.isPending;
  const steps = editing ? (['Thông tin'] as const) : STEPS;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-lg">
      <header className="flex items-center gap-sm">
        <Link
          to={editing ? `/sp/${id}` : '/tu-do'}
          aria-label="Quay lại"
          className="flex size-touch items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <ArrowLeft aria-hidden="true" className="size-6" />
        </Link>
        <h1 className="m-0 text-3xl font-semibold text-foreground">{editing ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</h1>
      </header>

      <Stepper steps={steps} current={editing ? 0 : step} />

      <form
        noValidate
        className="flex flex-col gap-md"
        onSubmit={(e) => {
          e.preventDefault();
          if (step < lastStep) void goNext();
          else void save();
        }}
      >
        {submitError && (
          <p role="alert" className="m-0 rounded-md bg-muted p-md text-sm text-destructive-strong">
            {submitError}
          </p>
        )}

        {step === 0 && !editing && (
          <>
            <Field
              label="Link sản phẩm"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="Dán link Shopee hoặc TikTok Shop"
              error={errors.url?.message}
              {...register('url')}
            />
            {platform && (
              <p role="status" className="m-0 flex items-center gap-sm text-sm text-muted-foreground">
                <CircleCheck aria-hidden="true" className="size-5 text-primary-strong" />
                Đã nhận diện sàn: <strong className="text-foreground">{PLATFORM_LABELS[platform]}</strong>
              </p>
            )}
            <p className="m-0 flex items-start gap-sm text-sm text-muted-foreground">
              <Link2 aria-hidden="true" className="mt-xs size-4 shrink-0" />
              Chưa có link? Bạn có thể bỏ qua và thêm link sau trong trang chi tiết.
            </p>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="Tên sản phẩm" autoComplete="off" error={errors.name?.message} {...register('name')} />
            <Field label="Thương hiệu (không bắt buộc)" autoComplete="off" error={errors.brand?.message} {...register('brand')} />
            <div className="grid gap-md sm:grid-cols-2">
              <Select id="field-category" label="Danh mục" {...register('category')}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
              <Select id="field-status" label="Trạng thái" {...register('status')}>
                {PRODUCT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>
            <Field
              label="Link ảnh (không bắt buộc)"
              type="url"
              inputMode="url"
              autoComplete="off"
              error={errors.imageUrl?.message}
              {...register('imageUrl')}
            />
            <Textarea id="field-notes" label="Ghi chú (không bắt buộc)" error={errors.notes?.message} {...register('notes')} />
          </>
        )}

        {step === 2 && !editing && (
          <>
            {trimmed ? (
              <>
                <Field
                  label="Giá mục tiêu (₫)"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ví dụ 250000"
                  error={errors.targetPrice?.message}
                  {...register('targetPrice')}
                />
                <Field
                  label="Giá hiện tại, nhập tay (₫, không bắt buộc)"
                  inputMode="numeric"
                  autoComplete="off"
                  error={errors.manualPrice?.message}
                  {...register('manualPrice')}
                />
                <label className="flex min-h-touch items-center gap-sm text-foreground">
                  <input type="checkbox" className="size-5 accent-primary" {...register('alertOnAnyDrop')} />
                  Báo cho tôi mỗi khi giá giảm
                </label>
              </>
            ) : (
              <p className="m-0 rounded-md bg-muted p-md text-muted-foreground">
                Sản phẩm này chưa có link nên chưa theo dõi giá. Bạn có thể lưu vào tủ và thêm link sau.
              </p>
            )}
          </>
        )}

        <div className="mt-md flex justify-between gap-sm">
          {step > 0 && !editing ? (
            <Button variant="secondary" onClick={() => setStep((s) => s - 1)}>
              Quay lại
            </Button>
          ) : (
            <span />
          )}
          {step < lastStep ? (
            <Button onClick={() => void goNext()}>{step === 0 && !trimmed ? 'Bỏ qua' : 'Tiếp tục'}</Button>
          ) : (
            <Button type="submit" loading={saving}>
              {saving ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Lưu vào tủ'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
