export const chartFamilies = [
  { id: 'eurostat', title: 'Charts from Eurostat' },
  { id: 'aggregate-eurostat', title: 'Aggregate Charts from Eurostat' },
] as const;

export type ChartFamily = (typeof chartFamilies)[number]['id'];

/** Registry of chart pages, listed on the home page. */
export interface ChartEntry {
  family: ChartFamily;
  slug: string;
  title: string;
  summary: string;
  source: string;
}

export const charts: ChartEntry[] = [
  {
    family: 'eurostat',
    slug: 'population',
    title: 'Population over time',
    summary: 'Population on 1 January of a selectable European country over the last N years.',
    source: 'Eurostat · demo_pjan',
  },
  {
    family: 'eurostat',
    slug: 'gdp',
    title: 'GDP over time',
    summary: 'Annual GDP at current prices for a selectable European country over the last N years.',
    source: 'Eurostat · nama_10_gdp',
  },
  {
    family: 'eurostat',
    slug: 'house-prices',
    title: 'House prices over time',
    summary: 'Annual house price index for a selectable European country over the last N years.',
    source: 'Eurostat · prc_hpi_a',
  },
  {
    family: 'eurostat',
    slug: 'inflation',
    title: 'Inflation over time',
    summary: 'Annual inflation for a selectable European country over the last N years.',
    source: 'Eurostat · prc_hicp_ainr',
  },
  {
    family: 'eurostat',
    slug: 'salary',
    title: 'Average salary over time',
    summary: 'Annual full-time adjusted gross salary for a selectable European country over the last N years.',
    source: 'Eurostat · nama_10_fte',
  },
  {
    family: 'eurostat',
    slug: 'earnings-distribution',
    title: 'Annual earnings distribution',
    summary: 'Mean and percentile thresholds for annual gross earnings in European countries.',
    source: 'Eurostat · earn_ses_annual',
  },
  {
    family: 'aggregate-eurostat',
    slug: 'housing-affordability',
    title: 'Housing buying power over time',
    summary: 'How housing buying power has changed relative to income, with 2015 = 100.',
    source: 'Eurostat · tipsho60',
  },
];

/** Prefixes a site-relative path with the configured base, for GitHub Pages project sites. */
export const href = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
