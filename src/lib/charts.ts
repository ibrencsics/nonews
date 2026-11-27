/** Registry of chart pages, listed on the home page. */
export interface ChartEntry {
  slug: string;
  title: string;
  summary: string;
  source: string;
}

export const charts: ChartEntry[] = [
  {
    slug: 'population',
    title: 'Population over time',
    summary: 'Population on 1 January of a selectable European country over the last N years.',
    source: 'Eurostat · demo_pjan',
  },
  {
    slug: 'gdp',
    title: 'GDP over time',
    summary: 'Annual GDP at current prices for a selectable European country over the last N years.',
    source: 'Eurostat · nama_10_gdp',
  },
];

/** Prefixes a site-relative path with the configured base, for GitHub Pages project sites. */
export const href = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
