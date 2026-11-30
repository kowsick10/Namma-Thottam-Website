import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '../utils/format';

// Single-series charts in the brand green; identity is carried by the chart title, so no legend is needed.
const SERIES = '#2e7d32';
const GRID = '#efe6dc';
const AXIS = { fontSize: 11, fill: '#8d6240' };

function ChartTooltip({ active, payload, label, valueFormatter, extra }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-earth-100 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-earth-800">{label}</p>
      <p className="text-earth-600">
        <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: SERIES }} />
        {valueFormatter(payload[0].value)}
      </p>
      {extra && <p className="text-earth-500">{extra(row)}</p>}
    </div>
  );
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const compactMoney = (v) => (v >= 1000 ? `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `₹${v}`);

/** Daily revenue trend with crosshair tooltip (orders count shown in the tooltip). */
export function RevenueTrend({ data, height = 260 }) {
  const rows = data.map((d) => ({ ...d, label: shortDate(d.date), revenue: Number(d.revenue) }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES} stopOpacity={0.25} />
            <stop offset="100%" stopColor={SERIES} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={compactMoney} />
        <Tooltip cursor={{ stroke: '#c9a684', strokeDasharray: '3 3' }}
          content={<ChartTooltip valueFormatter={money} extra={(r) => `${r.orders} order${r.orders === 1 ? '' : 's'}`} />} />
        <Area type="monotone" dataKey="revenue" stroke={SERIES} strokeWidth={2} fill="url(#revFill)"
          activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Generic single-series bar chart; horizontal layout for long category names. */
export function SimpleBars({ data, xKey, yKey, horizontal = false, height = 260, valueFormatter = (v) => v }) {
  const rows = data.map((d) => ({ ...d, [yKey]: Number(d[yKey]) }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid stroke={GRID} horizontal={!horizontal} vertical={horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={valueFormatter} />
            <YAxis type="category" dataKey={xKey} tick={AXIS} tickLine={false} axisLine={false} width={130} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tick={AXIS} tickLine={false} axisLine={false} interval={0} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={valueFormatter} />
          </>
        )}
        <Tooltip cursor={{ fill: '#f1f8ee' }} content={<ChartTooltip valueFormatter={valueFormatter} />} />
        <Bar dataKey={yKey} fill={SERIES} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = 'leaf' }) {
  const tones = { leaf: 'bg-leaf-50 text-leaf-700', earth: 'bg-earth-100 text-earth-700', sun: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700' };
  return (
    <div className="card flex items-center gap-4 p-4">
      {Icon && <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}><Icon className="h-6 w-6" /></span>}
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-earth-500">{label}</p>
        <p className="truncate text-2xl font-extrabold text-earth-900">{value}</p>
        {hint && <p className="text-xs text-earth-400">{hint}</p>}
      </div>
    </div>
  );
}
