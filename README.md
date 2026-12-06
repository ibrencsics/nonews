# nonews

Charts built directly from public statistics APIs — in the browser, without a backend.

**[View the live site](https://ibrencsics.github.io/nonews/)**

The charts show population and GDP for a selectable European country over a selectable number
of recent years, using Eurostat's
[`demo_pjan`](https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table) and
[`nama_10_gdp`](https://ec.europa.eu/eurostat/databrowser/view/nama_10_gdp/default/table) datasets.
GDP is shown in million euro at current prices (not adjusted for inflation).

## Chart families

The homepage selector groups the existing charts under **Charts from Eurostat** and derived
indicators under **Aggregate Charts from Eurostat**. Selection is saved in the URL hash.
Without JavaScript, both families remain listed.

The aggregate family's **Housing buying power over time** chart uses Eurostat's
[`tipsho60`](https://ec.europa.eu/eurostat/databrowser/view/tipsho60/default/table)
annual price-to-income index (`PTIR_I25`). For each country:

`score(year) = 100 * ratio(2015) / ratio(year)`

Higher means easier purchasing relative to income; 2015 equals 100. A score of 80 means
20% less relative buying power than in 2015, not a 20% increase in the price-to-income burden.
The fixed baseline is retained regardless of the displayed period. Missing baseline data
are reported rather than replaced with another reference year.

This is a national house-price proxy, not actual square-metre prices, mortgage affordability
or a ranking of absolute affordability between countries. Income is adjusted household gross
disposable income per person (B7G), including social transfers in kind, not take-home pay.
The chart explains the formula and limitations alongside its latest-available-year counter.
Data load directly in the browser; unit tests use fixtures.

## Why no backend?

The [Eurostat dissemination API](https://wikis.ec.europa.eu/display/EUROSTATHELP/API+Statistics+-+data+query)
responds with `Access-Control-Allow-Origin: *` (including on errors), needs no API key, and
supports server-side filtering, so the browser can query it directly:

```
https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan
  ?format=JSON&lang=en&geo=HU&sex=T&age=TOTAL&lastTimePeriod=30
```

Responses are [JSON-stat 2.0](https://json-stat.org/format/): a flattened N-dimensional cube.
`id`/`size` list the dimensions and their lengths, and a cell's position in the sparse `value`
map is the row-major index of its category positions (last dimension varies fastest). See
[`src/lib/eurostat/jsonstat.ts`](src/lib/eurostat/jsonstat.ts).

## Development

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # unit tests
npm run check    # Astro type check
npm run build    # static site in dist/
```

## Adding a chart

1. Add data access/transformation in `src/lib/<source>/` with unit tests.
2. Create a React island in `src/components/charts/`.
3. Add a page in `src/pages/charts/` and register it in `src/lib/charts.ts` with its `family`.
4. For a new family (for example, Destatis), add its identifier and title to `chartFamilies`
   in the same registry. The homepage selector and lists are generated from that registry.
   Any new provider's API must support browser CORS requests.
