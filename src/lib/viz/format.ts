import { format } from 'd3-format';

const compact = format('.3~s');
const full = format(',');
const billions = format(',.6~f');

/** Axis-friendly magnitude, e.g. 9.6M or 450M (d3 uses G for giga; billions read better). */
export const formatCompact = (value: number) => compact(value).replace('G', 'B');

export const formatInteger = (value: number) => full(Math.round(value));

export const formatDecimal = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 20 });

export const formatMillionsAsBillions = (value: number) => billions(value / 1_000);

export const formatYear = (value: number) => String(Math.round(value));

export function formatPercentagePointChange(from: number, to: number): string {
  const delta = Number((to - from).toPrecision(14));
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  return `${sign}${formatDecimal(Math.abs(delta))} pp`;
}

export function formatChange(from: number, to: number, formatValue = formatInteger): string {
  const delta = to - from;
  const pct = from === 0 ? 0 : (delta / from) * 100;
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  return `${sign}${formatValue(Number(Math.abs(delta).toPrecision(14)))} (${sign}${Math.abs(pct).toFixed(1)}%)`;
}
