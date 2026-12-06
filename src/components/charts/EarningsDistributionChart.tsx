import { bisector } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { useEffect, useMemo, useState, type PointerEvent } from 'react';

import {
  EARNINGS_DATASET,
  EARNINGS_INDICATORS,
  fetchEarnings,
  fetchEarningsCountries,
  type EarningsSeries,
} from '../../lib/eurostat/earnings';
import { type Country } from '../../lib/eurostat/series';
import { formatCompact, formatInteger } from '../../lib/viz/format';
import { seriesColor } from '../../lib/viz/palette';
import { useElementWidth } from '../../lib/viz/useElementWidth';
import Figure from '../viz/Figure';

const DASHES = ['2 3', '', '8 4', '8 3 2 3'];
const MARGIN = { top: 16, right: 20, bottom: 32, left: 64 };
const HEIGHT = 340;
const byYear = bisector<number, number>((year) => year).center;
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

function EarningsPlot({ data }: { data: EarningsSeries }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const { sx, sy, years } = useMemo(() => {
    const years = data.years.map((point) => point.year);
    const values = data.years.flatMap((point) =>
      EARNINGS_INDICATORS.flatMap(({ code }) => {
        const value = point.values[code];
        return value ? [value.value] : [];
      }),
    );
    const first = years[0]!;
    const last = years[years.length - 1]!;
    const sx = scaleLinear()
      .domain(first === last ? [first - 1, last + 1] : [first, last])
      .range([0, innerWidth]);
    const sy = scaleLinear()
      .domain([0, Math.max(1, ...values)])
      .range([innerHeight, 0])
      .nice();
    return { sx, sy, years };
  }, [data, innerWidth, innerHeight]);

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setHover(byYear(years, sx.invert(event.clientX - box.left)));
  };
  const hovered = hover === null ? undefined : data.years[hover];

  return (
    <>
      <div className="chart" ref={ref}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={`Annual earnings distribution in ${data.country.name}`}>
            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              <g className="chart-grid">
                {sy.ticks(6).map((tick) => <line key={tick} x1={0} x2={innerWidth} y1={sy(tick)} y2={sy(tick)} />)}
              </g>
              {EARNINGS_INDICATORS.map(({ code }, index) => {
                const path = line<(typeof data.years)[number]>()
                  .defined((point) => point.values[code] !== null)
                  .x((point) => sx(point.year))
                  .y((point) => sy(point.values[code]!.value))(data.years);
                return (
                  <g key={code}>
                    <path d={path ?? ''} fill="none" stroke={seriesColor(index)} strokeWidth={2}
                      strokeDasharray={DASHES[index]} strokeLinejoin="round" />
                    {data.years.map((point) => {
                      const value = point.values[code];
                      return value && (
                        <circle key={point.year} cx={sx(point.year)} cy={sy(value.value)} r={3}
                          fill={value.statusLabel ? 'var(--bg)' : seriesColor(index)} stroke={seriesColor(index)}>
                          {value.statusLabel && <title>{value.statusLabel}</title>}
                        </circle>
                      );
                    })}
                  </g>
                );
              })}
              <g className="chart-axis">
                <line x1={0} x2={innerWidth} y1={innerHeight} y2={innerHeight} />
                {years.map((year) => <text key={year} x={sx(year)} y={innerHeight + 18} textAnchor="middle">{year}</text>)}
                {sy.ticks(6).map((tick) => (
                  <text key={tick} x={-8} y={sy(tick)} textAnchor="end" dominantBaseline="middle">{formatCompact(tick)}</text>
                ))}
              </g>
              <text className="chart-label" transform={`translate(${-MARGIN.left + 12},${innerHeight / 2}) rotate(-90)`}
                textAnchor="middle">Euro per year</text>
              {hovered && <line className="chart-crosshair" x1={sx(hovered.year)} x2={sx(hovered.year)} y1={0} y2={innerHeight} />}
              <rect width={innerWidth} height={innerHeight} fill="transparent"
                onPointerMove={onPointerMove} onPointerLeave={() => setHover(null)} />
            </g>
          </svg>
        )}
        {hovered && (
          <div className="chart-tooltip earnings-tooltip" style={{
            left: MARGIN.left + sx(hovered.year),
            top: MARGIN.top,
            transform: `translateX(${sx(hovered.year) > innerWidth / 2 ? 'calc(-100% - 12px)' : '12px'})`,
          }}>
            <strong>{hovered.year}</strong>
            {EARNINGS_INDICATORS.map(({ code, label }) => {
              const value = hovered.values[code];
              return <span key={code}>{label}: {value ? formatInteger(value.value) : 'not available'}
                {value?.statusLabel && ` (${value.statusLabel})`}</span>;
            })}
          </div>
        )}
      </div>
      <details className="earnings-table">
        <summary>View earnings data</summary>
        <div className="earnings-table-scroll">
          <table>
            <thead>
              <tr><th scope="col">Year</th>{EARNINGS_INDICATORS.map(({ code, label }) => <th scope="col" key={code}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {data.years.map((point) => (
                <tr key={point.year}>
                  <th scope="row">{point.year}</th>
                  {EARNINGS_INDICATORS.map(({ code }) => {
                    const value = point.values[code];
                    return <td key={code}>{value ? formatInteger(value.value) : '—'}
                      {value?.statusLabel && ` (${value.statusLabel})`}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

export default function EarningsDistributionChart() {
  const [country, setCountry] = useState('HU');
  const [countries, setCountries] = useState<Load<Country[]>>({ state: 'loading' });
  const [series, setSeries] = useState<Load<EarningsSeries>>({ state: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchEarningsCountries().then(
      (data) => active && setCountries({ state: 'ready', data }),
      (error) => active && setCountries({ state: 'error', message: message(error) }),
    );
    return () => { active = false; };
  }, [retry]);

  useEffect(() => {
    let active = true;
    setSeries({ state: 'loading' });
    fetchEarnings(country).then(
      (data) => active && setSeries({ state: 'ready', data }),
      (error) => active && setSeries({ state: 'error', message: message(error) }),
    );
    return () => { active = false; };
  }, [country, retry]);

  const options = countries.state === 'ready' ? countries.data : [{ code: country, name: country }];
  const countryName = options.find((option) => option.code === country)?.name ?? country;
  const error = series.state === 'error' ? series.message : countries.state === 'error' ? countries.message : null;
  const hasData = series.state === 'ready' && series.data.years.some((year) =>
    EARNINGS_INDICATORS.some(({ code }) => year.values[code] !== null),
  );

  const controls = (
    <div className="controls">
      <div className="controls-grid">
        <label htmlFor="earnings-country">
          <span className="controls-name">Country</span>
          <select id="earnings-country" value={country} onChange={(event) => setCountry(event.target.value)}
            disabled={countries.state !== 'ready'}>
            {options.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}
          </select>
        </label>
      </div>
      <ul className="earnings-legend" aria-label="Chart series">
        {EARNINGS_INDICATORS.map(({ code, label }, index) => (
          <li key={code}>
            <svg width="26" height="10" aria-hidden="true">
              <line x1="0" x2="26" y1="5" y2="5" stroke={seriesColor(index)} strokeWidth="2" strokeDasharray={DASHES[index]} />
            </svg>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );

  const caption = series.state === 'ready' ? (
    <p>
      Source: Eurostat, <em>{series.data.datasetLabel}</em> (
      <a href={`https://ec.europa.eu/eurostat/databrowser/view/${EARNINGS_DATASET}/default/table`}>{EARNINGS_DATASET}</a>
      ), updated {new Date(series.data.updated).toLocaleDateString()}. Hollow markers indicate flagged values;
      missing observations are shown as gaps.
    </p>
  ) : undefined;

  return (
    <Figure title={`Annual earnings distribution in ${countryName}`} controls={controls} caption={caption}>
      {error ? (
        <div className="viz-fallback">
          <p>Could not load data: {error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </div>
      ) : series.state !== 'ready' ? (
        <div className="viz-fallback">Loading data from Eurostat…</div>
      ) : !hasData ? (
        <div className="viz-fallback">No annual earnings data for {countryName}.</div>
      ) : (
        <EarningsPlot data={series.data} />
      )}
    </Figure>
  );
}
