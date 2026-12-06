import { fetchSalary, SALARY_DATASET } from '../../lib/eurostat/salary';
import CountryTimeSeriesChart from './CountryTimeSeriesChart';

const title = (country: string) => `Average salary in ${country}`;

export default function SalaryChart() {
  return (
    <CountryTimeSeriesChart
      id="salary"
      metric="salary"
      title={title}
      yLabel="Euro per year"
      dataset={SALARY_DATASET}
      fetchSeries={fetchSalary}
    />
  );
}
