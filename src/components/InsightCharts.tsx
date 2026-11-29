import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Activity, ArrowUpRight, Info, Sparkles, TrendingUp } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { appleSpring } from '../motion';
import type { AppLanguage } from '../types';
import './insightCharts.css';

export type ChartPeriod = '7D' | '30D' | '90D' | '1Y';
export type ChartCurve = 'linear' | 'soft' | 'step';

export interface TrendPoint {
  label: string;
  value: number;
  comparison?: number;
  delta?: string;
  note?: string;
}

export interface MetricItem {
  id: string;
  label: string;
  value: string;
  unit?: string;
  detail: string;
  delta?: string;
  status?: string;
  tone?: 'neutral' | 'green' | 'red' | 'blue' | 'yellow' | 'purple';
  icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
}

interface MetricDeckProps {
  items: MetricItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
}

export function MetricDeck({ items, activeId, onSelect }: MetricDeckProps) {
  return (
    <div className="insight-metric-deck">
      {items.map((item) => {
        const active = item.id === activeId;
        const Icon = item.icon ?? TrendingUp;
        const className = `insight-metric ${active ? 'is-active' : ''} tone-${item.tone ?? 'neutral'}`;
        const content = (
          <>
            <span className="insight-metric-icon"><Icon size={17} strokeWidth={1.8} /></span>
            <span className="insight-metric-copy">
              <span className="insight-metric-topline">
                <span>{item.label}</span>
                {item.status && <em>{item.status}</em>}
              </span>
              <strong>{item.value}{item.unit && <> <small>{item.unit}</small></>}</strong>
              <span className="insight-metric-footline">
                {item.delta && <b>{item.delta}</b>}
                <small>{item.detail}</small>
              </span>
            </span>
          </>
        );

        if (!onSelect) return <div key={item.id} className={className}>{content}</div>;
        return (
          <button
            key={item.id}
            type="button"
            className={className}
            onClick={() => onSelect(item.id)}
            aria-pressed={active}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

interface PointGeometry {
  x: number;
  y: number;
}

interface SeriesGeometry {
  points: PointGeometry[];
  comparison: PointGeometry[];
}

interface NormalizedSeries extends SeriesGeometry {
  ticks: number[];
}

const PLOT_TOP = 18;
const PLOT_BOTTOM = 278;
const VIEWBOX_HEIGHT = 300;

interface ChartTooltipProps {
  point?: PointGeometry;
  target?: HTMLElement | null;
  variant?: 'compact' | 'bar';
  children: ReactNode;
}

function ChartTooltip({ point, target, variant, children }: ChartTooltipProps) {
  const pointAnchor = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const card = tooltip.current;
    const anchor = target ?? pointAnchor.current;
    const stage = card?.offsetParent;
    if (!card || !anchor || !(stage instanceof HTMLElement)) return;

    const place = () => {
      const edge = 8;
      const gap = 12;
      const box = stage.getBoundingClientRect();
      const mark = anchor.getBoundingClientRect();
      const x = (mark.left + mark.right) / 2 - box.left;
      const y = mark.top - box.top;
      const rightLimit = stage.clientWidth - card.offsetWidth - edge;
      const bottomLimit = stage.clientHeight - card.offsetHeight - edge;
      const right = x + gap;
      const left = x - card.offsetWidth - gap;
      const above = y - card.offsetHeight - gap;
      const below = y + gap;
      card.style.left = `${Math.max(edge, Math.min(rightLimit, right <= rightLimit ? right : left))}px`;
      card.style.top = `${Math.max(edge, Math.min(bottomLimit, above >= edge ? above : below))}px`;
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    observer.observe(card);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [point, target]);

  return (
    <>
      {point && (
        <span ref={pointAnchor} className="insight-tooltip-anchor" aria-hidden="true" style={{
          left: `calc(var(--plot-left) + (100% - var(--plot-left) - var(--plot-right)) * ${point.x / 1000})`,
          top: `calc(var(--plot-top) + (100% - var(--plot-top) - var(--plot-bottom)) * ${point.y / VIEWBOX_HEIGHT})`,
        }} />
      )}
      <motion.div
        ref={tooltip}
        className={`insight-chart-tooltip${variant ? ` ${variant}` : ''}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: .12 }}
      >
        {children}
      </motion.div>
    </>
  );
}

function nearestPoint(plot: HTMLDivElement | null, clientX: number, pointCount: number) {
  if (!plot || !pointCount) return null;
  const rect = plot.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
  return Math.round(ratio * (pointCount - 1));
}

function niceStep(span: number, count: number) {
  const rough = Math.max(span / Math.max(count - 1, 1), Number.EPSILON);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

function normalizePoints(data: TrendPoint[], tickCount = 5, alignToGrid = false): NormalizedSeries {
  const values = data.flatMap((point) => point.comparison === undefined ? [point.value] : [point.value, point.comparison]);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const rawSpan = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.08, 1);
  const step = niceStep(rawSpan * 1.18, tickCount);
  let min = Math.floor((rawMin - rawSpan * 0.08) / step) * step;
  let max = Math.ceil((rawMax + rawSpan * 0.08) / step) * step;
  if (min === max) max = min + step * (tickCount - 1);
  const range = Math.max(max - min, 1);
  const ticks = Array.from({ length: tickCount }, (_, index) => max - ((max - min) * index) / (tickCount - 1));
  const plotTop = alignToGrid ? 0 : PLOT_TOP;
  const plotBottom = alignToGrid ? VIEWBOX_HEIGHT : PLOT_BOTTOM;
  const makePoint = (value: number, index: number): PointGeometry => ({
    x: data.length === 1 ? 500 : (index / (data.length - 1)) * 1000,
    y: plotBottom - ((value - min) / range) * (plotBottom - plotTop),
  });

  return {
    ticks,
    points: data.map((point, index) => makePoint(point.value, index)),
    comparison: data.map((point, index) => makePoint(point.comparison ?? point.value, index)),
  };
}

function useSeriesGeometry(normalized: NormalizedSeries, animateGeometry: boolean): SeriesGeometry {
  const reducedMotion = useReducedMotion();
  const [geometry, setGeometry] = useState<SeriesGeometry>(normalized);
  const current = useRef<SeriesGeometry>(normalized);

  useLayoutEffect(() => {
    const from = current.current;
    if (from === normalized) return;
    // Change straight to the destination when the series has a different number of samples.
    if (!animateGeometry || reducedMotion || from.points.length !== normalized.points.length) {
      current.current = normalized;
      setGeometry(normalized);
      return;
    }

    let request = 0;
    const start = performance.now();
    function frame(now: number) {
      const elapsed = Math.max(0, Math.min((now - start) / 360, 1));
      const progress = 1 - ((1 - elapsed) ** 3);
      const interpolate = (series: PointGeometry[], destination: PointGeometry[]) =>
        series.map((point, index) => ({
          x: point.x + (destination[index].x - point.x) * progress,
          y: point.y + (destination[index].y - point.y) * progress,
        }));

      current.current = elapsed < 1 ? {
        points: interpolate(from.points, normalized.points),
        comparison: interpolate(from.comparison, normalized.comparison),
      } : normalized;
      setGeometry(current.current);
      if (elapsed < 1) request = window.requestAnimationFrame(frame);
    }
    request = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(request);
  }, [animateGeometry, normalized, reducedMotion]);

  return animateGeometry && !reducedMotion && geometry.points.length === normalized.points.length ? geometry : normalized;
}

function buildPath(points: PointGeometry[], curve: ChartCurve) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x},${points[0].y}`;

  if (curve === 'step') {
    return points.slice(1).reduce((path, point, index) => {
      const previous = points[index];
      const middle = (previous.x + point.x) / 2;
      return `${path} H ${middle} V ${point.y} H ${point.x}`;
    }, `M ${points[0].x},${points[0].y}`);
  }

  if (curve === 'soft') {
    return points.slice(1).reduce((path, point, index) => {
      const previous = points[index];
      const dx = point.x - previous.x;
      return `${path} C ${previous.x + dx * 0.34},${previous.y} ${point.x - dx * 0.34},${point.y} ${point.x},${point.y}`;
    }, `M ${points[0].x},${points[0].y}`);
  }

  return points.slice(1).reduce((path, point) => `${path} L ${point.x},${point.y}`, `M ${points[0].x},${points[0].y}`);
}

function formatCompact(value: number, prefix = '') {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${prefix}${(value / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${prefix}${(value / 1_000).toFixed(1)}K`;
  return `${prefix}${Number.isInteger(value) ? value : value.toFixed(1)}`;
}

interface PeriodSwitcherProps {
  value: ChartPeriod;
  onChange: (period: ChartPeriod) => void;
  periods?: ChartPeriod[];
}

export function PeriodSwitcher({ value, onChange, periods = ['7D', '30D', '90D', '1Y'] }: PeriodSwitcherProps) {
  return (
    <div className="insight-period-switcher" role="group" aria-label="Chart period">
      {periods.map((period) => (
        <button
          key={period}
          type="button"
          className={period === value ? 'is-active' : ''}
          onClick={() => onChange(period)}
          aria-pressed={period === value}
        >
          {period}
        </button>
      ))}
    </div>
  );
}

interface AreaTrendChartProps {
  title: string;
  eyebrow: string;
  data: TrendPoint[];
  period: ChartPeriod;
  onPeriodChange: (period: ChartPeriod) => void;
  valueLabel: string;
  formatValue?: (value: number) => string;
  footer?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'green' | 'purple' | 'blue' | 'red';
  comparisonLabel?: string;
  language?: AppLanguage;
  curve?: ChartCurve;
  animateGeometry?: boolean;
  legend?: ReactNode;
}

export function AreaTrendChart({
  title,
  eyebrow,
  data,
  period,
  onPeriodChange,
  valueLabel,
  formatValue = (value) => formatCompact(value),
  footer,
  actionLabel,
  onAction,
  tone = 'green',
  comparisonLabel,
  language = 'en',
  curve = 'linear',
  animateGeometry = false,
  legend,
}: AreaTrendChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const pointLayer = useRef<HTMLDivElement>(null);
  const gradientId = useId().replace(/:/g, '');
  const normalized = useMemo(() => normalizePoints(data, 5, animateGeometry), [animateGeometry, data]);
  const geometry = useSeriesGeometry(normalized, animateGeometry);
  const path = useMemo(() => buildPath(geometry.points, curve), [curve, geometry.points]);
  const comparisonPath = useMemo(() => buildPath(geometry.comparison, curve), [curve, geometry.comparison]);
  const active = activeIndex === null ? null : data[activeIndex];
  const activePoint = activeIndex === null ? null : geometry.points[activeIndex];

  useEffect(() => {
    setActiveIndex(null);
  }, [data, period, valueLabel]);

  return (
    <section className={`insight-chart-card tone-${tone}`}>
      <header className="insight-chart-header">
        <div className="insight-chart-title">
          <span>{eyebrow}</span>
          <strong>{title}</strong>
          <div className="insight-chart-legend">
            {legend ?? (
              <>
                <span className="is-primary">{valueLabel}</span>
                {comparisonLabel && <span>{comparisonLabel}</span>}
              </>
            )}
          </div>
        </div>
        <PeriodSwitcher value={period} onChange={onPeriodChange} />
      </header>

      <div
        className={`insight-chart-plot ${animateGeometry ? 'insight-morph-plot' : ''}`}
        onPointerMove={(event) => setActiveIndex(nearestPoint(pointLayer.current, event.clientX, data.length))}
        onPointerLeave={() => setActiveIndex(null)}
      >
        <div className="insight-y-axis" aria-hidden="true">
          {normalized.ticks.map((value) => <span key={value}>{formatValue(value)}</span>)}
        </div>

        <div className="insight-grid-horizontal" aria-hidden="true">
          {normalized.ticks.map((value) => <i key={value} />)}
        </div>
        <div className="insight-grid-vertical" aria-hidden="true">
          {data.map((point, index) => <i key={`${point.label}-${index}`} />)}
        </div>

        {animateGeometry ? (
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`${title} ${period}`}>
            <defs>
              <linearGradient id={`${gradientId}-morph-area`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity=".14" />
                <stop offset="70%" stopColor="currentColor" stopOpacity=".035" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            {path && <path className="insight-area-fill" d={`${path} L ${geometry.points.at(-1)?.x},${VIEWBOX_HEIGHT} L ${geometry.points[0].x},${VIEWBOX_HEIGHT} Z`} fill={`url(#${gradientId}-morph-area)`} />}
            {comparisonLabel && <path className="insight-comparison-line" d={comparisonPath} fill="none" vectorEffect="non-scaling-stroke" />}
            <path className="insight-main-line" d={path} fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : <AnimatePresence mode="sync" initial={false}>
          <motion.svg
            key={`${period}-${valueLabel}-${curve}`}
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
            role="img"
            aria-label={`${title} ${period}`}
            initial={{ opacity: 0.72 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.72 }}
            transition={{ duration: 0.09, ease: 'easeOut' }}
          >
            <defs>
              <linearGradient id={`${gradientId}-${period}-area`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.14" />
                <stop offset="70%" stopColor="currentColor" stopOpacity="0.035" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
              <clipPath id={`${gradientId}-${period}-reveal`}>
                <motion.rect x="0" y="0" height="300" initial={{ width: 0 }} animate={{ width: 1000 }} transition={{ duration: .62, ease: [0.22, 1, 0.36, 1] }} />
              </clipPath>
            </defs>
            <motion.path
              className="insight-area-fill"
              d={`${path} L 1000,${PLOT_BOTTOM} L 0,${PLOT_BOTTOM} Z`}
              fill={`url(#${gradientId}-${period}-area)`}
              clipPath={`url(#${gradientId}-${period}-reveal)`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: .3, delay: .08, ease: 'easeOut' }}
            />
            {comparisonLabel && <motion.path className="insight-comparison-line" d={comparisonPath} fill="none" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0, opacity: .18 }} animate={{ pathLength: 1, opacity: .82 }} transition={{ duration: .72, ease: [0.22, 1, 0.36, 1] }} />}
            <motion.path className="insight-main-line" d={path} fill="none" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0, opacity: .4 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: .68, ease: [0.22, 1, 0.36, 1] }} />
          </motion.svg>
        </AnimatePresence>}

        {activePoint && <span className="insight-guide" style={{ left: `calc(var(--plot-left) + (100% - var(--plot-left) - var(--plot-right)) * ${activePoint.x / 1000})` }} />}

        <div ref={pointLayer} className="insight-point-layer">
          {geometry.points.map((point, index) => (
            <motion.button
              type="button"
              className={`insight-chart-point ${activeIndex === index ? 'is-active' : ''}`}
              style={{ left: `${point.x / 10}%`, top: `${(point.y / 300) * 100}%` }}
              {...(animateGeometry ? {} : {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                transition: { duration: .18, delay: .28 + index * .035, ease: 'easeOut' },
              })}
              key={animateGeometry ? index : `${period}-point-${index}`}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
              onPointerEnter={() => setActiveIndex(index)}
              aria-label={`${data[index].label}, ${valueLabel}: ${formatValue(data[index].value)}`}
            />
          ))}
          {comparisonLabel && geometry.comparison.map((point, index) => (
            <motion.span
              className={`insight-comparison-point ${activeIndex === index ? 'is-active' : ''}`}
              style={{ left: `${point.x / 10}%`, top: `${(point.y / 300) * 100}%` }}
              {...(animateGeometry ? {} : {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                transition: { duration: .16, delay: .25 + index * .03, ease: 'easeOut' },
              })}
              key={animateGeometry ? `comparison-${index}` : `${period}-comparison-${index}`}
            />
          ))}
        </div>

        <AnimatePresence>
          {active && activePoint && (
            <ChartTooltip point={activePoint}>
              <span>{active.label}</span>
              <div className="insight-tooltip-series is-primary"><i /><b>{valueLabel}</b><strong>{formatValue(active.value)}</strong></div>
              {comparisonLabel && active.comparison !== undefined && (
                <div className="insight-tooltip-series"><i /><b>{comparisonLabel}</b><strong>{formatValue(active.comparison)}</strong></div>
              )}
              {active.delta && <small>{active.delta}</small>}
              {active.note && <p>{active.note}</p>}
            </ChartTooltip>
          )}
        </AnimatePresence>

        <div className="insight-x-axis" aria-hidden="true">
          {data.map((point, index) => <span key={`${point.label}-${index}`}>{point.label}</span>)}
        </div>
      </div>

      <footer className="insight-chart-footer">
        <span><Info size={13} /> {footer ?? (language === 'id' ? 'Data demo lokal' : 'Local demo data')}</span>
        {actionLabel && (
          <button type="button" onClick={onAction}>
            {actionLabel} <Sparkles size={14} />
          </button>
        )}
      </footer>
    </section>
  );
}

interface BarDatum {
  label: string;
  value: number;
  detail?: string;
}

interface InteractiveBarChartProps {
  title: string;
  eyebrow: string;
  data: BarDatum[];
  formatValue?: (value: number) => string;
  tone?: 'purple' | 'green' | 'blue';
}

export function InteractiveBarChart({ title, eyebrow, data, formatValue = formatCompact, tone = 'purple' }: InteractiveBarChartProps) {
  const [selection, setSelection] = useState<{ index: number; target: HTMLElement } | null>(null);
  const active = selection && data[selection.index];
  const max = Math.max(...data.map((item) => item.value), 1);

  useEffect(() => { setSelection(null); }, [data]);

  const selectBar = (index: number, button: HTMLButtonElement) => {
    setSelection({ index, target: button.querySelector('i') ?? button });
  };

  return (
    <section className={`insight-mini-panel bar-panel tone-${tone}`}>
      <header><div><span>{eyebrow}</span><strong>{title}</strong></div><Activity size={16} /></header>
      <div className="insight-bar-stage">
        <div className="insight-mini-grid" aria-hidden="true"><i /><i /><i /><i /></div>
        {data.map((item, index) => (
          <button
            type="button"
            key={item.label}
            className={selection?.index === index ? 'is-active' : ''}
            onPointerEnter={(event) => selectBar(index, event.currentTarget)}
            onPointerLeave={() => setSelection(null)}
            onFocus={(event) => selectBar(index, event.currentTarget)}
            onBlur={() => setSelection(null)}
            aria-label={`${item.label}: ${formatValue(item.value)}`}
          >
            <motion.i
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(6, (item.value / max) * 100)}%` }}
              transition={{ ...appleSpring, delay: index * 0.025 }}
            />
            <span>{item.label}</span>
          </button>
        ))}
        <AnimatePresence>
          {active && selection && (
            <ChartTooltip target={selection.target} variant="bar">
              <strong>{formatValue(active.value)}</strong><small>{active.detail ?? active.label}</small>
            </ChartTooltip>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

interface DualTrendChartProps {
  title: string;
  eyebrow: string;
  data: TrendPoint[];
  primaryLabel: string;
  comparisonLabel: string;
  formatValue?: (value: number) => string;
  curve?: ChartCurve;
}

export function DualTrendChart({ title, eyebrow, data, primaryLabel, comparisonLabel, formatValue = formatCompact, curve = 'linear' }: DualTrendChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const pointLayer = useRef<HTMLDivElement>(null);
  const normalized = useMemo(() => normalizePoints(data, 4), [data]);
  const primaryPath = useMemo(() => buildPath(normalized.points, curve), [curve, normalized.points]);
  const comparisonPath = useMemo(() => buildPath(normalized.comparison, curve), [curve, normalized.comparison]);
  const active = activeIndex === null ? null : data[activeIndex];
  const activePoint = activeIndex === null ? null : normalized.points[activeIndex];

  return (
    <section className="insight-mini-panel dual-panel">
      <header>
        <div><span>{eyebrow}</span><strong>{title}</strong></div>
        <div className="insight-legend"><span className="is-primary">{primaryLabel}</span><span>{comparisonLabel}</span></div>
      </header>
      <div
        className="insight-dual-stage"
        onPointerMove={(event) => setActiveIndex(nearestPoint(pointLayer.current, event.clientX, data.length))}
        onPointerLeave={() => setActiveIndex(null)}
      >
        <div className="insight-y-axis compact" aria-hidden="true">{normalized.ticks.map((tick) => <span key={tick}>{formatValue(tick)}</span>)}</div>
        <div className="insight-grid-horizontal compact" aria-hidden="true">{normalized.ticks.map((tick) => <i key={tick} />)}</div>
        <div className="insight-grid-vertical compact" aria-hidden="true">{data.map((point, index) => <i key={`${point.label}-${index}`} />)}</div>
        <motion.svg key={data.map((point) => `${point.label}:${point.value}:${point.comparison ?? ''}`).join('|')} viewBox="0 0 1000 300" preserveAspectRatio="none" aria-label={title} initial={{ opacity: .76 }} animate={{ opacity: 1 }} transition={{ duration: .08 }}>
          <motion.path className="insight-comparison-line" d={comparisonPath} fill="none" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0, opacity: .35 }} animate={{ pathLength: 1, opacity: .82 }} transition={{ duration: .46, ease: [0.22, 1, 0.36, 1] }} />
          <motion.path className="insight-main-line" d={primaryPath} fill="none" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .54, ease: [0.22, 1, 0.36, 1] }} />
        </motion.svg>
        {activePoint && <span className="insight-guide" style={{ left: `calc(var(--plot-left) + (100% - var(--plot-left) - var(--plot-right)) * ${activePoint.x / 1000})` }} />}
        <div ref={pointLayer} className="insight-point-layer">
          {normalized.points.map((point, index) => (
            <motion.button
              type="button"
              key={`dual-primary-${index}-${data[index].label}`}
              className={`insight-chart-point ${activeIndex === index ? 'is-active' : ''}`}
              style={{ left: `${point.x / 10}%`, top: `${(point.y / 300) * 100}%` }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: .16, delay: .25 + index * .03, ease: 'easeOut' }}
              onPointerEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
              aria-label={`${data[index].label}: ${formatValue(data[index].value)}`}
            />
          ))}
          {normalized.comparison.map((point, index) => (
            <motion.span className={`insight-comparison-point ${activeIndex === index ? 'is-active' : ''}`} style={{ left: `${point.x / 10}%`, top: `${(point.y / 300) * 100}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .16, delay: .22 + index * .028, ease: 'easeOut' }} key={`dual-comparison-${index}-${data[index].label}`} />
          ))}
        </div>
        <AnimatePresence>
          {active && activePoint && (
            <ChartTooltip point={activePoint} variant="compact">
              <span>{active.label}</span>
              <div className="insight-tooltip-series is-primary"><i /><b>{primaryLabel}</b><strong>{formatValue(active.value)}</strong></div>
              <div className="insight-tooltip-series"><i /><b>{comparisonLabel}</b><strong>{formatValue(active.comparison ?? active.value)}</strong></div>
            </ChartTooltip>
          )}
        </AnimatePresence>
        <div className="insight-x-axis" aria-hidden="true">{data.map((point) => <span key={point.label}>{point.label}</span>)}</div>
      </div>
    </section>
  );
}

export function InsightStatus({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'yellow' | 'red' }) {
  return <span className={`insight-status tone-${tone}`}><ArrowUpRight size={12} />{children}</span>;
}
