import { categories, getObservation, statusLabel, type JsonStatDataset } from './jsonstat';

export interface Country {
  code: string;
  name: string;
}

export interface YearlyPoint {
  year: number;
  value: number;
  status?: string;
  statusLabel?: string;
}

export interface YearlySeries {
  country: Country;
  points: YearlyPoint[];
  datasetLabel: string;
  updated: string;
  /** Full published history length, when the displayed series is a subset. */
  availableYears?: number;
}

export function yearlySeriesFrom(
  dataset: JsonStatDataset,
  geo: string,
  filters: Record<string, string>,
): YearlySeries {
  const geoCategory = categories(dataset, 'geo').find((c) => c.code === geo);
  const points: YearlyPoint[] = [];

  for (const time of categories(dataset, 'time')) {
    const obs = geoCategory && getObservation(dataset, { ...filters, geo, time: time.code });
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
