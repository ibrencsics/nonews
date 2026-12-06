import { fetchDataset } from './client';
import { type JsonStatDataset } from './jsonstat';
import { yearlySeriesFrom, type YearlySeries } from './series';

export const INFLATION_DATASET = 'prc_hicp_ainr';
const INFLATION_FILTERS = { unit: 'RCH_A_AVG', coicop18: 'TOTAL' } as const;

export function inflationSeriesFrom(dataset: JsonStatDataset, geo: string): YearlySeries {
  return yearlySeriesFrom(dataset, geo, INFLATION_FILTERS);
}

export async function fetchInflation(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(INFLATION_DATASET, {
    ...INFLATION_FILTERS,
    geo,
    lastTimePeriod: years,
  });
  return inflationSeriesFrom(dataset, geo);
}
