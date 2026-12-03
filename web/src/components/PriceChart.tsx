import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatVnd } from '@glowshelf/shared';
import type { PricePoint } from '../lib/types';

const dayFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const fullFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const compact = (v: number) => (v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`);

type Props = { points: PricePoint[]; targetPrice?: number };

/** Biểu đồ lịch sử giá (Recharts). Chiều cao cố định để không gây CLS; có tóm tắt bằng chữ cho trình đọc màn hình. */
export default function PriceChart({ points, targetPrice }: Props) {
  const data = points.map((p) => ({ ts: Date.parse(p.t), price: p.price }));
  const prices = data.map((d) => d.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const last = prices[prices.length - 1];
  const summary = `Biểu đồ giá ${data.length} lần kiểm tra: thấp nhất ${formatVnd(min)}, cao nhất ${formatVnd(max)}, mới nhất ${formatVnd(last ?? 0)}.`;

  return (
    <figure className="m-0">
      <div role="img" aria-label={summary} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--color-border-strong)" strokeOpacity={0.6} vertical={false} />
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v: number) => dayFmt.format(v)}
              stroke="var(--color-border-strong)"
              tickLine={false}
              tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
              minTickGap={32}
            />
            <YAxis
              width={48}
              domain={['auto', 'auto']}
              tickFormatter={compact}
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
            />
            <Tooltip
              formatter={(v) => [formatVnd(Number(v)), 'Giá']}
              labelFormatter={(v) => fullFmt.format(Number(v))}
              cursor={{ stroke: 'var(--color-border-strong)', strokeWidth: 1 }}
              contentStyle={{
                background: 'var(--color-surface-sunken)',
                border: '1px solid var(--color-border-strong)',
                borderRadius: 12,
                color: 'var(--color-foreground)',
                boxShadow: 'var(--shadow-lg)',
              }}
              labelStyle={{ color: 'var(--color-muted-foreground)', marginBottom: 4 }}
              itemStyle={{ color: 'var(--color-foreground)', fontWeight: 600 }}
            />
            {targetPrice != null && (
              <ReferenceLine
                y={targetPrice}
                stroke="var(--color-gold)"
                strokeDasharray="6 4"
                label={{ value: 'Mục tiêu', fill: 'var(--color-gold)', fontSize: 12, fontWeight: 600, position: 'insideTopRight' }}
              />
            )}
            <Line
              type="monotone"
              dataKey="price"
              stroke="var(--color-primary)"
              strokeWidth={2.5}
              dot={data.length < 30 ? { r: 3, fill: 'var(--color-primary)', stroke: 'var(--color-card)', strokeWidth: 1.5 } : false}
              activeDot={{ r: 6, fill: 'var(--color-primary)', stroke: 'var(--color-background)', strokeWidth: 2 }}
              isAnimationActive={!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-sm text-sm text-muted-foreground">{summary}</figcaption>
    </figure>
  );
}
