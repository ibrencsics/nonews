# nonews

Charts built directly from public statistics APIs — in the browser, without a backend.

**[View the live site](https://ibrencsics.github.io/nonews/)**

The charts show population and GDP for a selectable European country over a selectable number
of recent years, using Eurostat's
[`demo_pjan`](https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table) and
[`nama_10_gdp`](https://ec.europa.eu/eurostat/databrowser/view/nama_10_gdp/default/table) datasets.
GDP is shown in million euro at current prices (not adjusted for inflation).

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
3. Add a page in `src/pages/charts/` and register it in `src/lib/charts.ts`.
