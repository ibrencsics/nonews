import { fetchPopulation } from '../../lib/eurostat/population';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

export interface PopulationChartProps {
  defaultCountry?: string;
  defaultYears?: number;
}

const title = (country: string) => `Population of ${country} on 1 January`;

export default function PopulationChart(props: PopulationChartProps) {
  return (
    <CountryTimeSeriesChart
      {...props}
      id="population"
      metric="population"
      title={title}
      yLabel="Population"
      dataset="demo_pjan"
      fetchSeries={fetchPopulation}
    />
  );
}
