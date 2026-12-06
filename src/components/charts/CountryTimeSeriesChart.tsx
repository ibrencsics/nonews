import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { fetchCountries, type Country } from '../../lib/eurostat/population';
import { type YearlySeries } from '../../lib/eurostat/series';
import { formatChange, formatCompact, formatInteger, formatYear } from '../../lib/viz/format';
import Figure from '../viz/Figure';
import TimeSeriesChart, { type TimePoint } from '../viz/TimeSeriesChart';

export interface CountryTimeSeriesChartProps {
  defaultCountry?: string;
  defaultYears?: number;
  id: string;
  metric: string;
  title: (country: string) => string;
  yLabel: string;
  dataset: string;
  fetchSeries: (country: string, years: number) => Promise<YearlySeries>;
  formatValue?: (value: number) => string;
  formatAxis?: (value: number) => string;
  formatSeriesChange?: (from: number, to: number) => string;
  fetchCountryOptions?: () => Promise<Country[]>;
  maxYears?: number;
  renderSummary?: (series: YearlySeries) => ReactNode;
  explanation?: ReactNode;
}

const MIN_YEARS = 2;
/** demo_pjan starts in 1960. */
const MAX_YEARS = new Date().getFullYear() - 1960;

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

/** Keeps the last successful result on screen while a new request is in flight. */
interface SeriesState {
  data: YearlySeries | null;
  loading: boolean;
  error: string | null;
  years: number | null;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function CountryTimeSeriesChart({
  defaultCountry = 'HU',
  defaultYears = 30,
  id,
  metric,
  title,
  yLabel,
  dataset,
  fetchSeries,
  formatValue = formatInteger,
  formatAxis = formatCompact,
  formatSeriesChange,
  fetchCountryOptions = fetchCountries,
  maxYears = MAX_YEARS,
  renderSummary,
  explanation,
}: CountryTimeSeriesChartProps) {
  const [country, setCountry] = useState(defaultCountry);
  const [years, setYears] = useState(defaultYears);
  const [debouncedYears, setDebouncedYears] = useState(defaultYears);
  const [countries, setCountries] = useState<Load<Country[]>>({ state: 'loading' });
  const [series, setSeries] = useState<SeriesState>({ data: null, loading: true, error: null, years: null });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchCountryOptions().then(
      (data) => active && setCountries({ state: 'ready', data }),
      (error) => active && setCountries({ state: 'error', message: message(error) }),
    );
    return () => {
      active = false;
    };
  }, [retry, fetchCountryOptions]);

  const availableYears = series.data?.country.code === country
    ? series.data.availableYears
    : undefined;
  const yearLimit = availableYears && availableYears >= MIN_YEARS
    ? Math.min(maxYears, availableYears)
    : maxYears;

  useEffect(() => {
    if (years > yearLimit) setYears(yearLimit);
  }, [years, yearLimit]);

  // Dragging the slider would otherwise fire one request per step.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedYears(years), 250);
    return () => clearTimeout(timer);
  }, [years]);

  useEffect(() => {
    let active = true;
    setSeries((s) => ({ ...s, loading: true, error: null }));
    fetchSeries(country, debouncedYears).then(
      (data) => active && setSeries({ data, loading: false, error: null, years: debouncedYears }),
      (error) => active && setSeries((s) => ({ ...s, loading: false, error: message(error) })),
    );
    return () => {
      active = false;
    };
  }, [country, debouncedYears, retry, fetchSeries]);

  const dataIsCurrent = !series.loading && !series.error
    && series.data?.country.code === country && series.years === years;
  const data = renderSummary && !dataIsCurrent ? null : series.data;
  const points = useMemo<TimePoint[]>(
    () => data?.points.map((p) => ({ x: p.year, y: p.value, note: p.statusLabel })) ?? [],
    [data],
  );

  const countryOptions =
    countries.state === 'ready' ? countries.data : [{ code: country, name: country }];
  const countryName = countryOptions.find((c) => c.code === country)?.name ?? country;
  const error = series.error ?? (countries.state === 'error' ? countries.message : null);

  const first = points[0];
  const last = points.at(-1);

  const controls = (
    <div className="controls">
      <div className="controls-grid">
        <label htmlFor={`${id}-country`}>
          <span className="controls-name">Country</span>
          <select
            id={`${id}-country`}
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            disabled={countries.state !== 'ready'}
          >
            {countryOptions.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-years`}>
          <span className="controls-name">
            Last years
            <output htmlFor={`${id}-years`}>{years}</output>
          </span>
          <input
            id={`${id}-years`}
            type="range"
            min={MIN_YEARS}
            max={yearLimit}
            step={1}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
        </label>
      </div>

      {renderSummary ? data && !error && renderSummary(data) : first && last && first !== last && (
        <dl className="stats">
          <dt>{first.x}</dt>
          <dd>{formatValue(first.y)}</dd>
          <dt>{last.x}</dt>
          <dd>{formatValue(last.y)}</dd>
          <dt>Change</dt>
          <dd>{formatSeriesChange ? formatSeriesChange(first.y, last.y) : formatChange(first.y, last.y, formatValue)}</dd>
        </dl>
      )}
      {explanation}
    </div>
  );

  const caption =
    data ? (
      <p>
        Source: Eurostat, <em>{data.datasetLabel}</em> (
        <a href={`https://ec.europa.eu/eurostat/databrowser/view/${dataset}/default/table`}>
          {dataset}
        </a>
        ), updated {new Date(data.updated).toLocaleDateString()}. Hollow markers are
        flagged values (e.g. provisional or estimated). Years without data are omitted.
      </p>
    ) : undefined;

  return (
    <Figure title={title(countryName)} controls={controls} caption={caption}>
      {error ? (
        <div className="viz-fallback">
          <p>Could not load data: {error}</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : !data ? (
        <div className="viz-fallback">Loading data from Eurostat…</div>
      ) : points.length === 0 ? (
        <div className="viz-fallback">No {metric} data for {countryName} in this period.</div>
      ) : (
        <div className={series.loading ? 'chart-stale' : undefined} aria-busy={series.loading}>
          <TimeSeriesChart
            points={points}
            label={title(countryName)}
            xFormat={formatYear}
            yFormat={formatAxis}
            yReadout={formatValue}
            yLabel={yLabel}
          />
        </div>
      )}
    </Figure>
  );
}
