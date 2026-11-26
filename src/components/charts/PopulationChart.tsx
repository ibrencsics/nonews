import { useEffect, useMemo, useState } from 'react';

import {
  fetchCountries,
  fetchPopulation,
  type Country,
  type PopulationSeries,
} from '../../lib/eurostat/population';
import { formatChange, formatCompact, formatInteger, formatYear } from '../../lib/viz/format';
import Figure from '../viz/Figure';
import TimeSeriesChart, { type TimePoint } from '../viz/TimeSeriesChart';

export interface PopulationChartProps {
  defaultCountry?: string;
  defaultYears?: number;
}

const MIN_YEARS = 2;
/** demo_pjan starts in 1960. */
const MAX_YEARS = new Date().getFullYear() - 1960;

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

/** Keeps the last successful result on screen while a new request is in flight. */
interface SeriesState {
  data: PopulationSeries | null;
  loading: boolean;
  error: string | null;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function PopulationChart({
  defaultCountry = 'HU',
  defaultYears = 30,
}: PopulationChartProps) {
  const [country, setCountry] = useState(defaultCountry);
  const [years, setYears] = useState(defaultYears);
  const [debouncedYears, setDebouncedYears] = useState(defaultYears);
  const [countries, setCountries] = useState<Load<Country[]>>({ state: 'loading' });
  const [series, setSeries] = useState<SeriesState>({ data: null, loading: true, error: null });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchCountries().then(
      (data) => active && setCountries({ state: 'ready', data }),
      (error) => active && setCountries({ state: 'error', message: message(error) }),
    );
    return () => {
      active = false;
    };
  }, [retry]);

  // Dragging the slider would otherwise fire one request per step.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedYears(years), 250);
    return () => clearTimeout(timer);
  }, [years]);

  useEffect(() => {
    let active = true;
    setSeries((s) => ({ ...s, loading: true, error: null }));
    fetchPopulation(country, debouncedYears).then(
      (data) => active && setSeries({ data, loading: false, error: null }),
      (error) => active && setSeries((s) => ({ ...s, loading: false, error: message(error) })),
    );
    return () => {
      active = false;
    };
  }, [country, debouncedYears, retry]);

  const points = useMemo<TimePoint[]>(
    () => series.data?.points.map((p) => ({ x: p.year, y: p.value, note: p.statusLabel })) ?? [],
    [series.data],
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
        <label htmlFor="population-country">
          <span className="controls-name">Country</span>
          <select
            id="population-country"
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
        <label htmlFor="population-years">
          <span className="controls-name">
            Last years
            <output htmlFor="population-years">{years}</output>
          </span>
          <input
            id="population-years"
            type="range"
            min={MIN_YEARS}
            max={MAX_YEARS}
            step={1}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
        </label>
      </div>

      {first && last && first !== last && (
        <dl className="stats">
          <dt>{first.x}</dt>
          <dd>{formatInteger(first.y)}</dd>
          <dt>{last.x}</dt>
          <dd>{formatInteger(last.y)}</dd>
          <dt>Change</dt>
          <dd>{formatChange(first.y, last.y)}</dd>
        </dl>
      )}
    </div>
  );

  const caption =
    series.data ? (
      <p>
        Source: Eurostat, <em>{series.data.datasetLabel}</em> (
        <a href="https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table">
          demo_pjan
        </a>
        ), updated {new Date(series.data.updated).toLocaleDateString()}. Hollow markers are
        flagged values (e.g. provisional or estimated). Years without data are omitted.
      </p>
    ) : undefined;

  return (
    <Figure title={`Population of ${countryName} on 1 January`} controls={controls} caption={caption}>
      {error ? (
        <div className="viz-fallback">
          <p>Could not load data: {error}</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : !series.data ? (
        <div className="viz-fallback">Loading data from Eurostat…</div>
      ) : points.length === 0 ? (
        <div className="viz-fallback">No population data for {countryName} in this period.</div>
      ) : (
        <div className={series.loading ? 'chart-stale' : undefined} aria-busy={series.loading}>
          <TimeSeriesChart
            points={points}
            label={`Population of ${countryName}`}
            xFormat={formatYear}
            yFormat={formatCompact}
            yReadout={formatInteger}
            yLabel="Population"
          />
        </div>
      )}
    </Figure>
  );
}
