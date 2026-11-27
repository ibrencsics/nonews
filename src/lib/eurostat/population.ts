import { fetchDataset } from './client';
import { categories, type JsonStatDataset } from './jsonstat';
import { yearlySeriesFrom, type Country, type YearlySeries } from './series';

export type { Country, YearlyPoint as PopulationPoint, YearlySeries as PopulationSeries } from './series';

/** Population on 1 January by age and sex. Dimensions: freq, unit, age, sex, geo, time. */
export const POPULATION_DATASET = 'demo_pjan';

const TOTAL_POPULATION = { sex: 'T', age: 'TOTAL' } as const;

/** Aggregates (EU27_2020, EA20, EEA31, DE_TOT, …) have longer codes than ISO-style countries. */
const COUNTRY_CODE = /^[A-Z]{2}$/;

export function countriesFrom(dataset: JsonStatDataset): Country[] {
  return categories(dataset, 'geo')
    .filter((c) => COUNTRY_CODE.test(c.code))
    .map((c) => ({ code: c.code, name: c.label }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function populationSeriesFrom(dataset: JsonStatDataset, geo: string): YearlySeries {
  return yearlySeriesFrom(dataset, geo, TOTAL_POPULATION);
}

/** Countries available in the dataset, from a one-period request (~60 values). */
export async function fetchCountries(): Promise<Country[]> {
  const dataset = await fetchDataset(POPULATION_DATASET, { ...TOTAL_POPULATION, lastTimePeriod: 1 });
  return countriesFrom(dataset);
}

/** Total population of one country over the most recent `years` annual periods. */
export async function fetchPopulation(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(POPULATION_DATASET, {
    ...TOTAL_POPULATION,
    geo,
    lastTimePeriod: years,
  });
  return populationSeriesFrom(dataset, geo);
}
