import { useId } from 'react';
import type { TrendPoint } from '../components/InsightCharts';
import './messageTrendChart.css';

const chartRequest = /\b(?:grafik|chart|plot|visualisasi|visuali[sz]e)\b/iu;
const namedPeriod = 'senin|selasa|rabu|kamis|jumat|jum[\'’]at|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|january|januari|february|februari|march|maret|april|may|mei|june|juni|july|juli|august|agustus|september|october|oktober|november|december|desember|jan|feb|mar|apr|jun|jul|aug|agu|sep|oct|okt|nov|dec|des';
const datedPeriod = '(?:19|20)\\d{2}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\\d|3[01]))?)?';
const numberedPeriod = '(?:day|hari|week|pekan|minggu|month|bulan) +\\d+|Q[1-4](?: +(?:19|20)\\d{2})?';
const periodPattern = `(?<![\\p{L}\\p{N}-])(${datedPeriod}|${numberedPeriod}|${namedPeriod})`;
const pointPattern = new RegExp(`${periodPattern}(?:\\s*[:=]\\s*|\\s+)([+−-]?\\d+(?:[.,]\\d+)*)(\\s*%)?(?![\\p{L}\\p{N}%]|[.,]\\d)`, 'giu');
const unmatchedPoint = new RegExp(`${periodPattern}\\s*(?:[:=]\\s*\\S|\\p{Sc})`, 'iu');
const pointSeparator = /^(?:[\s,;|•*-]|\b(?:dan|and)\b)*$/iu;
const textEnd = /^(?:[\s.!?;,)]|\b(?:please|tolong)\b)*$/iu;

function readNumber(input: string) {
  const value = input.replace('−', '-');
  // A single separator followed by exactly three digits can mean a decimal
  // or a thousands group. Accept it only when the text resolves the notation.
  const ambiguous = /^[+-]?[1-9]\d*[.,]\d{3}$/u.test(value);
  if (ambiguous) return null;
  if (/^[+-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,6})?$/u.test(value)) return Number(value.replaceAll(',', ''));
  if (/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,6})?$/u.test(value)) return Number(value.replaceAll('.', '').replace(',', '.'));
  return /^[+-]?\d+(?:[.,]\d{1,6})?$/u.test(value) ? Number(value.replace(',', '.')) : null;
}

function readTrend(text: string): { points: TrendPoint[]; percent: boolean } | null {
  const request = chartRequest.exec(text);
  if (!request || text.length > 10_000) return null;
  const series = text.slice(request.index + request[0].length);
  const matches = [...series.matchAll(pointPattern)];
  if (matches.length < 2 || matches.length > 12 || unmatchedPoint.test(series.slice(0, matches[0].index))) return null;
  const percent = Boolean(matches[0][3]);
  const points: TrendPoint[] = [];
  const labels = new Set<string>();

  for (const [index, match] of matches.entries()) {
    const previous = matches[index - 1];
    if (previous && !pointSeparator.test(series.slice(previous.index + previous[0].length, match.index))) return null;
    const [, period, rawValue, symbol] = match;
    const label = period.toLowerCase().replace(/[’']/g, '').replace(/ +/g, ' ');
    const value = readNumber(rawValue);
    if (labels.has(label) || value === null || Math.abs(value) > 1e12 || Boolean(symbol) !== percent) return null;
    labels.add(label);
    points.push({ label: period, value });
  }

  const last = matches[matches.length - 1];
  if (!textEnd.test(series.slice(last.index + last[0].length))) return null;
  return { points, percent };
}

export function hasMessageTrend(text: string) {
  return readTrend(text) !== null;
}

function chartScale(points: TrendPoint[]) {
  const values = points.map((point) => point.value);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const roughStep = Math.max((high - low) / 4, high === low ? 0.25 : 0.000001);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= roughStep) ?? 10) * magnitude;
  const bottom = Math.floor(low / step);
  const top = Math.max(Math.ceil(high / step), bottom + 1);
  const total = top - bottom;
  return {
    ticks: Array.from({ length: total + 1 }, (_, index) => (top - index) * step),
    y: (value: number) => (top - value / step) / total,
  };
}

export function MessageTrendChart({ text, language }: { text: string; language: 'en' | 'id' }) {
  const gradientId = useId();
  const trend = readTrend(text);
  if (!trend) return null;

  const { points, percent } = trend;
  const scale = chartScale(points);
  const coordinates = points.map(({ value }, index) => ({
    x: ((index + 0.5) / points.length) * 1000,
    y: scale.y(value) * 100,
  }));
  // The horizontal control points borrow the soft curve used in InsightCharts.
  // Each segment stays inside the interval between its two observed values.
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  const curve = coordinates.slice(1).reduce((path, point, index) => {
    const previous = coordinates[index];
    const handle = (point.x - previous.x) * 0.34;
    return `${path} C ${previous.x + handle},${previous.y} ${point.x - handle},${point.y} ${point.x},${point.y}`;
  }, `M ${first.x},${first.y}`);
  const baseline = scale.y(0) * 100;
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  const values = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const axisValues = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 6 });
  const suffix = percent ? '%' : '';

  return (
    <figure className="message-trend">
      <figcaption>{language === 'id' ? 'Tren dari data Anda' : 'Trend from your data'}</figcaption>
      <div className="message-trend__chart" aria-hidden="true">
        <div className="message-trend__axis">
          {scale.ticks.map((tick) => (
            <span key={tick} style={{ top: `${scale.y(tick) * 100}%` }}>{axisValues.format(tick)}{suffix}</span>
          ))}
        </div>
        <div className="message-trend__plot">
          {scale.ticks.map((tick) => (
            <span key={tick} className="message-trend__grid" style={{ top: `${scale.y(tick) * 100}%` }} />
          ))}
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" focusable="false">
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".2" />
                <stop offset="100%" stopColor="currentColor" stopOpacity=".04" />
              </linearGradient>
            </defs>
            <path d={`${curve} L ${last.x},${baseline} L ${first.x},${baseline} Z`} fill={`url(#${gradientId})`} />
            <path d={curve} fill="none" stroke="currentColor" strokeWidth="2.25" vectorEffect="non-scaling-stroke" />
          </svg>
          {coordinates.map(({ x, y }) => (
            <i key={x} className="message-trend__point" style={{ left: `${x / 10}%`, top: `${y}%` }} />
          ))}
        </div>
      </div>
      <ul className="message-trend__values" aria-label={language === 'id' ? 'Nilai pada grafik' : 'Chart values'}>
        {points.map((point) => (
          <li key={point.label}><span>{point.label}</span><strong>{values.format(point.value)}{suffix}</strong></li>
        ))}
      </ul>
    </figure>
  );
}
