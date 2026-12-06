import { fetchHousePrices, HOUSE_PRICES_DATASET } from '../../lib/eurostat/housePrices';
import { formatDecimal } from '../../lib/viz/format';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

const title = (country: string) => `House prices in ${country}`;

export default function HousePricesChart() {
  return (
    <CountryTimeSeriesChart
      id="house-prices"
      metric="house price"
      title={title}
      yLabel="Index (2025 = 100)"
      dataset={HOUSE_PRICES_DATASET}
      fetchSeries={fetchHousePrices}
      formatValue={formatDecimal}
      formatAxis={formatDecimal}
    />
  );
}
