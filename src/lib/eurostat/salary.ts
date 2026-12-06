import { fetchDataset } from './client';
import { type JsonStatDataset } from './jsonstat';
import { yearlySeriesFrom, type YearlySeries } from './series';

export const SALARY_DATASET = 'nama_10_fte';
const SALARY_FILTERS = { unit: 'EUR' } as const;

export function salarySeriesFrom(dataset: JsonStatDataset, geo: string): YearlySeries {
  return yearlySeriesFrom(dataset, geo, SALARY_FILTERS);
}

export async function fetchSalary(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(SALARY_DATASET, {
    ...SALARY_FILTERS,
    geo,
    lastTimePeriod: years,
  });
  return salarySeriesFrom(dataset, geo);
}
