import { fetchDataset } from './client';
import { categories, getObservation, statusLabel, type JsonStatDataset } from './jsonstat';

/** Population on 1 January by age and sex. Dimensions: freq, unit, age, sex, geo, time. */
export const POPULATION_DATASET = 'demo_pjan';

const TOTAL_POPULATION = { sex: 'T', age: 'TOTAL' } as const;

/** Aggregates (EU27_2020, EA20, EEA31, DE_TOT, …) have longer codes than ISO-style countries. */
const COUNTRY_CODE = /^[A-Z]{2}$/;

export interface Country {
  code: string;
  name: string;
}

export interface PopulationPoint {
  year: number;
  value: number;
  status?: string;
  statusLabel?: string;
}

export interface PopulationSeries {
  country: Country;
  points: PopulationPoint[];
  datasetLabel: string;
  updated: string;
}

export function countriesFrom(dataset: JsonStatDataset): Country[] {
  return categories(dataset, 'geo')
    .filter((c) => COUNTRY_CODE.test(c.code))
    .map((c) => ({ code: c.code, name: c.label }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function populationSeriesFrom(dataset: JsonStatDataset, geo: string): PopulationSeries {
  const geoCategory = categories(dataset, 'geo').find((c) => c.code === geo);
  const points: PopulationPoint[] = [];

  for (const time of categories(dataset, 'time')) {
    const obs = geoCategory && getObservation(dataset, { ...TOTAL_POPULATION, geo, time: time.code });
    if (obs?.value == null) continue;
    points.push({
      year: Number(time.code),
      value: obs.value,
      status: obs.status,
      statusLabel: obs.status ? statusLabel(dataset, obs.status) : undefined,
    });
  }

  return {
    country: { code: geo, name: geoCategory?.label ?? geo },
    points,
    datasetLabel: dataset.label,
    updated: dataset.updated,
  };
}

/** Countries available in the dataset, from a one-period request (~60 values). */
export async function fetchCountries(): Promise<Country[]> {
  const dataset = await fetchDataset(POPULATION_DATASET, { ...TOTAL_POPULATION, lastTimePeriod: 1 });
  return countriesFrom(dataset);
}

/** Total population of one country over the most recent `years` annual periods. */
export async function fetchPopulation(geo: string, years: number): Promise<PopulationSeries> {
  const dataset = await fetchDataset(POPULATION_DATASET, {
    ...TOTAL_POPULATION,
    geo,
    lastTimePeriod: years,
  });
  return populationSeriesFrom(dataset, geo);
}
