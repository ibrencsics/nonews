import { fetchInflation, INFLATION_DATASET } from '../../lib/eurostat/inflation';
import { formatDecimal, formatPercentagePointChange } from '../../lib/viz/format';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

const title = (country: string) => `Inflation in ${country}`;
const formatPercent = (value: number) => `${formatDecimal(value)}%`;

export default function InflationChart() {
  return (
    <CountryTimeSeriesChart
      id="inflation"
      metric="inflation"
      title={title}
      yLabel="Annual inflation (%)"
      dataset={INFLATION_DATASET}
      fetchSeries={fetchInflation}
      formatValue={formatPercent}
      formatAxis={formatDecimal}
      formatSeriesChange={formatPercentagePointChange}
    />
  );
}
