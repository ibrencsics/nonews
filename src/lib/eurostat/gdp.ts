import { fetchDataset } from './client';
import { type JsonStatDataset } from './jsonstat';
import { yearlySeriesFrom, type YearlySeries } from './series';

export const GDP_DATASET = 'nama_10_gdp';
const GDP_FILTERS = { unit: 'CP_MEUR', na_item: 'B1GQ' } as const;

export function gdpSeriesFrom(dataset: JsonStatDataset, geo: string): YearlySeries {
  return yearlySeriesFrom(dataset, geo, GDP_FILTERS);
}

export async function fetchGdp(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(GDP_DATASET, { ...GDP_FILTERS, geo, lastTimePeriod: years });
  return gdpSeriesFrom(dataset, geo);
}
