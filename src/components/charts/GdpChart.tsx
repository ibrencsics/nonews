import { fetchGdp } from '../../lib/eurostat/gdp';
import { formatDecimal, formatMillionsAsBillions } from '../../lib/viz/format';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

const title = (country: string) => `GDP of ${country}`;

export default function GdpChart() {
  return (
    <CountryTimeSeriesChart
      id="gdp"
      metric="GDP"
      title={title}
      yLabel="Billion euro"
      dataset="nama_10_gdp"
      fetchSeries={fetchGdp}
      formatValue={formatDecimal}
      formatAxis={formatMillionsAsBillions}
    />
  );
}
