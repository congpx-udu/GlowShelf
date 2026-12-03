import bcrypt from 'bcryptjs';
import { parseProductUrl, type Category, type ProductStatus } from '@glowshelf/shared';
import { PriceSnapshot, Product, ProductLink, SaleEvent, User } from '../models/index.ts';

export const DEMO_EMAIL = 'demo@glowshelf.vn';
export const DEMO_PASSWORD = 'GlowShelf@2026';
export const DEMO_NAME = 'Người thương';

type SampleLink = {
  url: string;
  /** Giá niêm yết (giá gốc), VND. */
  basePrice: number;
  /** Giảm % trong 5 ngày gần nhất (tạo badge "Đang sale −x%"). */
  salePct?: number;
  targetPrice?: number;
  /** Link không tự theo dõi được: chỉ có giá nhập tay. */
  manualPrice?: number;
};
type Sample = {
  name: string;
  brand: string;
  category: Category;
  status: ProductStatus;
  rating?: number;
  notes?: string;
  openedAt?: string;
  expiryAt?: string;
  tags: string[];
  link?: SampleLink;
};

const SAMPLES: Sample[] = [
  {
    name: 'Kem chống nắng Anthelios UVMune 400 SPF50+ 50ml',
    brand: 'La Roche-Posay',
    category: 'skincare',
    status: 'dang-dung',
    rating: 5,
    notes: 'Thấm nhanh, không bết, dùng mỗi sáng.',
    openedAt: '2026-10-02',
    expiryAt: '2027-04-02',
    tags: ['chống nắng', 'hằng ngày'],
    link: { url: 'https://shopee.vn/product/88201679/17654321098', basePrice: 495_000, salePct: 25, targetPrice: 390_000 },
  },
  {
    name: 'Serum Freshly Juiced Vitamin Drop 35ml',
    brand: 'Klairs',
    category: 'skincare',
    status: 'dang-dung',
    rating: 4,
    notes: 'Vitamin C dịu, dùng buổi tối.',
    openedAt: '2026-11-10',
    tags: ['serum', 'vitamin C'],
    link: { url: 'https://www.tiktok.com/view/product/1729384756102938475', basePrice: 389_000, salePct: 15 },
  },
  {
    name: 'Son kem Juicy Lasting Tint 06 Figfig',
    brand: 'Romand',
    category: 'makeup',
    status: 'muon-mua',
    tags: ['son', 'quà tặng'],
    link: { url: 'https://shopee.vn/product/36123456/22987654321', basePrice: 159_000, salePct: 21, targetPrice: 129_000 },
  },
  {
    name: 'Nước hoa Coco Mademoiselle EDP 50ml',
    brand: 'Chanel',
    category: 'perfume',
    status: 'muon-mua',
    notes: 'Đợi sale 12.12 rồi mua.',
    tags: ['nước hoa', 'quà sinh nhật'],
    link: { url: 'https://shopee.vn/product/52004367/24111222333', basePrice: 3_950_000, targetPrice: 3_500_000 },
  },
  {
    name: 'Nước tẩy trang Sensibio H2O 500ml',
    brand: 'Bioderma',
    category: 'skincare',
    status: 'het',
    rating: 5,
    notes: 'Hết chai rồi, cần mua lại.',
    tags: ['tẩy trang'],
    link: { url: 'https://shopee.vn/product/71256011/9876543210', basePrice: 435_000, salePct: 30, targetPrice: 320_000 },
  },
  {
    name: 'Nước cân bằng bí đao 310ml',
    brand: 'Cocoon',
    category: 'skincare',
    status: 'dang-dung',
    rating: 4,
    openedAt: '2026-09-15',
    expiryAt: '2027-03-15',
    tags: ['toner', 'thuần chay'],
    link: { url: 'https://www.tiktok.com/view/product/1730011122233344455', basePrice: 295_000 },
  },
  {
    name: 'Dầu gội Premium Moist 490ml',
    brand: 'Tsubaki',
    category: 'hair',
    status: 'dang-dung',
    rating: 4,
    tags: ['tóc'],
    link: { url: 'https://hasaki.vn/san-pham/dau-goi-tsubaki-premium-moist-490ml.html', basePrice: 189_000, manualPrice: 165_000 },
  },
  {
    name: 'Sữa dưỡng thể Healthy Bright 350ml',
    brand: 'Vaseline',
    category: 'body',
    status: 'muon-mua',
    tags: ['dưỡng thể'],
  },
];

const HISTORY_DAYS = 30;
const DAY_MS = 86_400_000;
const WOBBLE = [0, -2, -1, 1, 0, -3, 2];

/** Giá dao động nhẹ, tất định theo ngày (không random, chạy lại cho cùng dữ liệu). */
function priceOn(link: SampleLink, daysAgo: number): { price: number; originalPrice?: number; discountPct?: number } {
  const round = (v: number) => Math.round(v / 1000) * 1000;
  if (link.salePct && daysAgo < 5) {
    return { price: round(link.basePrice * (1 - link.salePct / 100)), originalPrice: link.basePrice, discountPct: link.salePct };
  }
  // Một đợt giảm nhỏ giữa tháng để biểu đồ giá có điểm thấp.
  const dip = daysAgo >= 14 && daysAgo <= 16 ? -0.1 : 0;
  return { price: round(link.basePrice * (1 + WOBBLE[daysAgo % WOBBLE.length]! / 100 + dip)) };
}

/** Ngày VN (YYYY-MM-DD) cách hôm nay `days` ngày. */
function addDaysVn(days: number, now: Date): string {
  return new Date(now.getTime() + 7 * 3_600_000 + days * DAY_MS).toISOString().slice(0, 10);
}

export type SeedResult = { userCreated: boolean; productsCreated: number; eventsCreated: number };

/** Tạo tài khoản demo + dữ liệu mẫu. Idempotent: bỏ qua phần đã có (theo email, tên sản phẩm, tên sự kiện). */
export async function seedDemo(now = new Date()): Promise<SeedResult> {
  let user = await User.findOne({ email: DEMO_EMAIL });
  const userCreated = !user;
  user ??= await User.create({ email: DEMO_EMAIL, name: DEMO_NAME, passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10) });
  const userId = user._id;

  let productsCreated = 0;
  for (const { link: l, ...fields } of SAMPLES) {
    if (await Product.exists({ userId, name: fields.name })) continue;
    const product = await Product.create({ userId, ...fields });
    productsCreated++;
    if (!l) continue;

    const parsed = parseProductUrl(l.url);
    const history = l.manualPrice
      ? [{ price: l.manualPrice, checkedAt: new Date(now.getTime() - 3 * DAY_MS) }]
      : Array.from({ length: HISTORY_DAYS }, (_, i) => {
          const daysAgo = HISTORY_DAYS - 1 - i;
          return { ...priceOn(l, daysAgo), checkedAt: new Date(now.getTime() - daysAgo * DAY_MS) };
        });
    const last = history[history.length - 1]!;
    const link = await ProductLink.create({
      productId: product._id,
      userId,
      platform: parsed.platform,
      url: l.url,
      shopId: parsed.shopId,
      itemId: parsed.itemId,
      tiktokProductId: parsed.productId,
      targetPrice: l.targetPrice,
      manualPrice: l.manualPrice,
      lastPrice: last.price,
      lowestPrice: Math.min(...history.map((h) => h.price)),
      lastCheckedAt: last.checkedAt,
      trackStatus: parsed.platform === 'other' ? 'unsupported' : 'ok',
    });
    await PriceSnapshot.insertMany(history.map((h) => ({ linkId: link._id, ...h })));
  }

  const events = [
    { name: 'Sinh nhật người thương', date: addDaysVn(9, now) },
    { name: 'Hasaki sale lương về', date: addDaysVn(23, now) },
  ];
  let eventsCreated = 0;
  for (const e of events) {
    if (await SaleEvent.exists({ userId, name: e.name })) continue;
    await SaleEvent.create({ userId, ...e });
    eventsCreated++;
  }
  return { userCreated, productsCreated, eventsCreated };
}
