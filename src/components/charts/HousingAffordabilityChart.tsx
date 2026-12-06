import {
  AFFORDABILITY_BASE_YEAR,
  AFFORDABILITY_FIRST_YEAR,
  fetchAffordabilityCountries,
  fetchHousingAffordability,
  HOUSING_AFFORDABILITY_DATASET,
} from '../../lib/eurostat/housingAffordability';
import type { YearlySeries } from '../../lib/eurostat/series';
import { formatDecimal } from '../../lib/viz/format';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

const title = (country: string) => `Housing buying power in ${country}`;
const formatScore = (value: number) => formatDecimal(Number(value.toFixed(2)));
const MAX_YEARS = new Date().getFullYear() - AFFORDABILITY_FIRST_YEAR + 1;

function summary(series: YearlySeries) {
  const latest = series.points.at(-1);
  if (!latest) return null;
  const change = latest.value - 100;
  return (
    <div className="buying-power-summary" aria-live="polite">
      <span>Latest available: {latest.year}</span>
      <output aria-label={`Buying-power score for ${latest.year}`}>{formatScore(latest.value)}</output>
      <span>{AFFORDABILITY_BASE_YEAR} = 100; higher means easier</span>
      <p>
        {Math.abs(change) < 0.005
          ? `Same buying power as ${AFFORDABILITY_BASE_YEAR}.`
          : `${formatScore(Math.abs(change))}% ${change < 0 ? 'less' : 'more'} relative buying power than ${AFFORDABILITY_BASE_YEAR}.`}
      </p>
      {latest.statusLabel && <p>Flag: {latest.statusLabel}.</p>}
    </div>
  );
}

const explanation = (
  <aside className="buying-power-explanation" aria-label="How buying power is calculated">
    <h2>How it works</h2>
    <p>
      R(year) is Eurostat&apos;s house-price-to-income index for this country.
    </p>
    <p className="buying-power-formula">
      Score(year) = 100 &times; R({AFFORDABILITY_BASE_YEAR}) / R(year)
    </p>
    <p>
      This is income growth divided by house-price growth since {AFFORDABILITY_BASE_YEAR}.
      A score of 80 means 20% less relative buying power; 120 means 20% more.
      Falling scores mean housing prices have outpaced income. The reference year stays fixed
      when you change the displayed period.
    </p>
    <a href="https://ec.europa.eu/eurostat/cache/metadata/en/tipsho20_esms.htm">
      Eurostat methodology
    </a>
  </aside>
);

export default function HousingAffordabilityChart() {
  return (
    <CountryTimeSeriesChart
      id="housing-affordability"
      metric="housing buying-power"
      title={title}
      yLabel={`Buying power (${AFFORDABILITY_BASE_YEAR} = 100)`}
      dataset={HOUSING_AFFORDABILITY_DATASET}
      fetchSeries={fetchHousingAffordability}
      fetchCountryOptions={fetchAffordabilityCountries}
      defaultYears={MAX_YEARS}
      maxYears={MAX_YEARS}
      formatValue={formatDecimal}
      formatAxis={formatScore}
      renderSummary={summary}
      explanation={explanation}
    />
  );
}
