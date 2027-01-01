import { useId, useState } from 'react';
import { money, type Allocation, type Portfolio } from '../lib/api';
import { ChartSpline } from 'lucide-react';

export function Sparkline({
  values,
  daily = false,
  positive,
}: {
  values: number[];
  daily?: boolean;
  positive?: boolean;
}) {
  if (values.length < 2) return <span className="muted">No history</span>;
  const low = Math.min(...values),
    span = Math.max(...values) - low;
  const points = values
    .map((v, i) =>
      [(100 * i) / (values.length - 1), span ? 29 - (26 * (v - low)) / span : 16]
        .map((x) => x.toFixed(2))
        .join(','),
    )
    .join(' ');
  return (
    <svg
      className={
        'sparkline ' + ((positive ?? values.at(-1)! >= values[0]) ? 'positive' : 'negative')
      }
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      role="img"
      aria-label={
        (daily ? '24 hour' : 'Seven day') +
        ' trend, ' +
        money(values[0]) +
        ' to ' +
        money(values.at(-1)!)
      }
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function PortfolioChart({ portfolio }: { portfolio: Portfolio }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const [range, setRange] = useState<'24H' | '7D'>('7D');
  const holdings = portfolio.holdings;
  const length = Math.min(...holdings.map((h) => h.sparkline.length));
  if (!holdings.length || length < 2)
    return (
      <div className="chart-empty">
        <ChartSpline />
        <p>{holdings.length ? 'Price history unavailable' : 'No holdings yet'}</p>
        <span>
          {holdings.length
            ? 'Try refreshing prices later.'
            : 'Add your first holding to see its value over time.'}
        </span>
      </div>
    );
  const count = range === '24H' ? Math.max(2, Math.round(length / 7)) : length;
  const values = Array.from({ length: count }, (_, i) =>
    holdings.reduce((sum, h) => sum + h.sparkline[h.sparkline.length - count + i] * h.quantity, 0),
  );
  const min = Math.min(...values),
    span = Math.max(...values) - min;
  const y = (n: number) => (span ? 183 - ((n - min) / span) * 162 : 102);
  const line = values
    .map((v, i) => (i ? 'L' : 'M') + ((720 * i) / (count - 1)).toFixed(2) + ',' + y(v).toFixed(2))
    .join('');
  const index = Math.min(hover ?? count - 1, count - 1);
  const x = (index / (count - 1)) * 100,
    hours = Math.round((1 - x / 100) * (range === '24H' ? 24 : 168));
  const tip = money(values[index]) + ' · ' + (hours ? hours + 'h ago' : 'Latest');
  return (
    <div className="chart-wrap">
      <div className="chart-controls">
        <span>Value trend</span>
        <div className="segmented" role="group" aria-label="Chart time range">
          {(['24H', '7D'] as const).map((r) => (
            <button
              key={r}
              aria-pressed={range === r}
              onClick={() => {
                setRange(r);
                setHover(null);
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div
        className="chart-canvas"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover(
            Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (count - 1)),
          );
        }}
      >
        <svg
          viewBox="0 0 720 204"
          preserveAspectRatio="none"
          role="img"
          aria-label={
            range +
            ' value of current holdings at past prices, ' +
            money(values[0]) +
            ' to ' +
            money(values.at(-1)!)
          }
        >
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor="#ff7021" stopOpacity=".32" />
              <stop offset="1" stopColor="#ff7021" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[21, 75, 129, 183].map((n) => (
            <line key={n} x2="720" y1={n} y2={n} stroke="#ffffff1b" strokeDasharray="3 5" />
          ))}
          <path d={line + ' L720 204H0Z'} fill={'url(#' + id + ')'} />
          <path
            d={line}
            fill="none"
            stroke="#ff782f"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <i
          className="plot-dot"
          style={{ left: x + '%', top: (y(values[index]) / 204) * 100 + '%' }}
        />
        {hover !== null && (
          <>
            <i className="plot-rule" style={{ left: x + '%' }} />
            <span className="plot-tip" style={{ left: 'clamp(82px,' + x + '%,100% - 82px)' }}>
              {tip}
            </span>
          </>
        )}
        <input
          type="range"
          min="0"
          max={count - 1}
          aria-label="Inspect chart values"
          aria-valuetext={tip}
          value={index}
          onChange={(e) => setHover(+e.target.value)}
          onFocus={() => setHover(index)}
          onBlur={() => setHover(null)}
        />
      </div>
      <div className="chart-dates">
        {(range === '7D'
          ? ['7d ago', '5d ago', '3d ago', '1d ago', 'Latest']
          : ['24h ago', '18h ago', '12h ago', '6h ago', 'Latest']
        ).map((v, i) => (
          <span
            key={v}
            style={{ left: (range === '7D' ? [0, 2 / 7, 4 / 7, 6 / 7, 1][i] : i / 4) * 100 + '%' }}
          >
            {v}
          </span>
        ))}
      </div>
      <p className="chart-caption">
        Current holdings at past prices. <a href="/about#methodology">How it’s calculated</a>
      </p>
    </div>
  );
}

export function AllocationRing({ allocation }: { allocation: Allocation[] }) {
  const [active, setActive] = useState<string | null>(null);
  const selected = allocation.find((a) => a.asset_id === active);
  let offset = 0;
  return (
    <div className="allocation-graphic">
      <div className="allocation-ring">
        <svg
          viewBox="0 0 180 180"
          role="img"
          aria-label={
            'Allocation by asset, ' +
            allocation.map((a) => a.name + ' ' + a.pct.toFixed(1) + '%').join(', ')
          }
        >
          <circle cx="90" cy="90" r="77" fill="none" stroke="var(--hair)" strokeWidth="19" />
          {allocation.map((a) => {
            const start = offset;
            offset += a.pct;
            const size = allocation.length === 1 ? 100 : a.pct - Math.min(0.8, a.pct / 4);
            return (
              <circle
                key={a.asset_id}
                cx="90"
                cy="90"
                r="77"
                fill="none"
                stroke={a.color}
                strokeWidth={selected === a ? 23 : 19}
                opacity={selected && selected !== a ? 0.45 : 1}
                pathLength="100"
                strokeDasharray={size + ' ' + (100 - size)}
                strokeDashoffset={-start}
                transform="rotate(-90 90 90)"
                onPointerEnter={() => setActive(a.asset_id)}
                onPointerLeave={() => setActive(null)}
              />
            );
          })}
        </svg>
        <div className="ring-label">
          <strong>{selected ? selected.pct.toFixed(1) + '%' : allocation.length}</strong>
          <span>{selected?.symbol || (allocation.length === 1 ? 'Asset' : 'Assets')}</span>
        </div>
      </div>
      <div className="allocation-legend">
        {allocation.map((a) => (
          <button
            key={a.asset_id}
            aria-pressed={selected === a}
            onClick={() => setActive(selected === a ? null : a.asset_id)}
          >
            <i style={{ background: a.color }} />
            {a.symbol}
            <strong>{a.pct.toFixed(1)}%</strong>
          </button>
        ))}
      </div>
    </div>
  );
}
