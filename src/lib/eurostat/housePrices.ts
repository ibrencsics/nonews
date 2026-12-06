import { fetchDataset } from './client';
import { type JsonStatDataset } from './jsonstat';
import { yearlySeriesFrom, type YearlySeries } from './series';

export const HOUSE_PRICES_DATASET = 'prc_hpi_a';
const HOUSE_PRICES_FILTERS = { purchase: 'TOTAL', unit: 'I25_A_AVG' } as const;

export function housePricesSeriesFrom(dataset: JsonStatDataset, geo: string): YearlySeries {
  return yearlySeriesFrom(dataset, geo, HOUSE_PRICES_FILTERS);
}

export async function fetchHousePrices(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(HOUSE_PRICES_DATASET, {
    ...HOUSE_PRICES_FILTERS,
    geo,
    lastTimePeriod: years,
  });
  return housePricesSeriesFrom(dataset, geo);
}
