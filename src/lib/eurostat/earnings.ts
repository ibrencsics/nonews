import { fetchDataset } from './client';
import { categories, getObservation, statusLabel, type JsonStatDataset } from './jsonstat';
import { countriesFrom } from './population';
import { type Country } from './series';

export const EARNINGS_DATASET = 'earn_ses_annual';
export const EARNINGS_INDICATORS = [
  { code: 'D1_E_EUR', label: '10th percentile' },
  { code: 'MED_E_EUR', label: 'Median (50th)' },
  { code: 'MEAN_E_EUR', label: 'Mean' },
  { code: 'D9_E_EUR', label: '90th percentile' },
] as const;

export type EarningsIndicator = (typeof EARNINGS_INDICATORS)[number]['code'];
export interface EarningsValue {
  value: number;
  statusLabel?: string;
}
export interface EarningsYear {
  year: number;
  values: Record<EarningsIndicator, EarningsValue | null>;
}
export interface EarningsSeries {
  country: Country;
  years: EarningsYear[];
  datasetLabel: string;
  updated: string;
}

const EARNINGS_DIMENSIONS = {
  nace_r2: 'B-S_X_O',
  isco08: 'TOTAL',
  worktime: 'FT',
  age: 'TOTAL',
  sex: 'T',
} as const;
const EARNINGS_FILTERS = {
  ...EARNINGS_DIMENSIONS,
  indic_se: EARNINGS_INDICATORS.map((indicator) => indicator.code),
} as const;

export function earningsSeriesFrom(dataset: JsonStatDataset, geo: string): EarningsSeries {
  const country = categories(dataset, 'geo').find((category) => category.code === geo);
  const availableIndicators = new Set(categories(dataset, 'indic_se').map((category) => category.code));
  const years: EarningsYear[] = country ? categories(dataset, 'time').map((time) => {
    const read = (code: EarningsIndicator): EarningsValue | null => {
      const observation = availableIndicators.has(code)
        ? getObservation(dataset, { ...EARNINGS_DIMENSIONS, geo, time: time.code, indic_se: code })
        : null;
      return observation?.value == null ? null : {
        value: observation.value,
        statusLabel: observation.status ? statusLabel(dataset, observation.status) : undefined,
      };
    };
    return {
      year: Number(time.code),
      values: {
        D1_E_EUR: read('D1_E_EUR'),
        MED_E_EUR: read('MED_E_EUR'),
        MEAN_E_EUR: read('MEAN_E_EUR'),
        D9_E_EUR: read('D9_E_EUR'),
      },
    };
  }) : [];

  return {
    country: { code: geo, name: country?.label ?? geo },
    years,
    datasetLabel: dataset.label,
    updated: dataset.updated,
  };
}

export async function fetchEarningsCountries(): Promise<Country[]> {
  return countriesFrom(await fetchDataset(EARNINGS_DATASET, EARNINGS_FILTERS));
}

export async function fetchEarnings(geo: string): Promise<EarningsSeries> {
  const dataset = await fetchDataset(EARNINGS_DATASET, { ...EARNINGS_FILTERS, geo });
  return earningsSeriesFrom(dataset, geo);
}
