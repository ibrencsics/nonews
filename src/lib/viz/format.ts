import { format } from 'd3-format';

const compact = format('.3~s');
const full = format(',');

/** Axis-friendly magnitude, e.g. 9.6M or 450M (d3 uses G for giga; billions read better). */
export const formatCompact = (value: number) => compact(value).replace('G', 'B');

export const formatInteger = (value: number) => full(Math.round(value));

export const formatYear = (value: number) => String(Math.round(value));

export function formatChange(from: number, to: number): string {
  const delta = to - from;
  const pct = from === 0 ? 0 : (delta / from) * 100;
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  return `${sign}${formatInteger(Math.abs(delta))} (${sign}${Math.abs(pct).toFixed(1)}%)`;
}
