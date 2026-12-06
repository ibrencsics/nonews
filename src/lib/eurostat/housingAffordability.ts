import { fetchDataset } from './client';
import { categories, type JsonStatDataset } from './jsonstat';
import { countriesFrom } from './population';
import { yearlySeriesFrom, type Country, type YearlySeries } from './series';

export const HOUSING_AFFORDABILITY_DATASET = 'tipsho60';
export const AFFORDABILITY_BASE_YEAR = 2015;
export const AFFORDABILITY_FIRST_YEAR = 2000;
const FILTERS = { freq: 'A', unit: 'PTIR_I25' } as const;

export function housingAffordabilitySeriesFrom(
  dataset: JsonStatDataset,
  geo: string,
  years: number,
): YearlySeries {
  if (!Number.isInteger(years) || years < 2) {
    throw new Error('The housing buying-power period must be at least two whole years.');
  }
  const series = yearlySeriesFrom(dataset, geo, FILTERS);
  const publishedYears = categories(dataset, 'time').map((time) => Number(time.code));
  if (publishedYears.some((year) => !Number.isInteger(year))) {
    throw new Error('Eurostat returned an invalid annual housing buying-power period.');
  }
  const latestYear = Math.max(...publishedYears);
  const availableYears = publishedYears.length ? latestYear - AFFORDABILITY_FIRST_YEAR + 1 : 0;
  const result = { ...series, availableYears };
  if (series.points.length === 0) return result;

  for (const point of series.points) {
    if (!Number.isFinite(point.value) || point.value <= 0) {
      throw new Error(`Invalid price-to-income ratio for ${geo} in ${point.year}.`);
    }
  }
  const baseline = series.points.find((point) => point.year === AFFORDABILITY_BASE_YEAR);
  if (!baseline) {
    throw new Error(`No ${AFFORDABILITY_BASE_YEAR} reference data for ${series.country.name}; buying power cannot be calculated.`);
  }

  return {
    ...result,
    points: series.points
      .filter((point) => point.year >= latestYear - years + 1)
      .sort((a, b) => a.year - b.year)
      .map((point) => {
        const value = 100 * (baseline.value / point.value);
        if (!Number.isFinite(value) || value <= 0) {
          throw new Error(`Invalid derived buying-power score for ${geo} in ${point.year}.`);
        }
        const notes = [
          point.status ? point.statusLabel ?? point.status : undefined,
          baseline.status && point.year !== AFFORDABILITY_BASE_YEAR
            ? `${AFFORDABILITY_BASE_YEAR} reference: ${baseline.statusLabel ?? baseline.status}`
            : undefined,
        ].filter(Boolean);
        return {
          ...point,
          value,
          status: point.status ?? baseline.status,
          statusLabel: notes.length ? notes.join('; ') : undefined,
        };
      }),
  };
}

export async function fetchAffordabilityCountries(): Promise<Country[]> {
  const dataset = await fetchDataset(HOUSING_AFFORDABILITY_DATASET, {
    ...FILTERS,
    sinceTimePeriod: AFFORDABILITY_BASE_YEAR,
    untilTimePeriod: AFFORDABILITY_BASE_YEAR,
  });
  const countries = countriesFrom(dataset).filter((country) =>
    yearlySeriesFrom(dataset, country.code, FILTERS).points
      .some((point) => point.year === AFFORDABILITY_BASE_YEAR),
  );
  if (countries.length === 0) {
    throw new Error(`No countries have ${AFFORDABILITY_BASE_YEAR} housing buying-power reference data.`);
  }
  return countries;
}

export async function fetchHousingAffordability(geo: string, years: number): Promise<YearlySeries> {
  const dataset = await fetchDataset(HOUSING_AFFORDABILITY_DATASET, {
    ...FILTERS,
    geo,
    sinceTimePeriod: AFFORDABILITY_FIRST_YEAR,
  });
  return housingAffordabilitySeriesFrom(dataset, geo, years);
}
