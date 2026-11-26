# nonews

Frontend-only site that downloads data from public statistics APIs, analyzes it in the browser
and renders interactive charts. There is no backend: every API used must allow CORS.

## Stack
- Astro 7 (static output) with React 19 islands
- D3 modules (`d3-scale`, `d3-shape`, `d3-array`, `d3-format`) rendering SVG from React
- TypeScript (strict), Vitest for unit tests
- Deployed to GitHub Pages (`.github/workflows/deploy.yml`)

## Structure
- `src/lib/eurostat/jsonstat.ts` – generic JSON-stat 2.0 decoder (row-major flat index, sparse values/status)
- `src/lib/eurostat/client.ts` – Eurostat REST client with server-side filters and in-memory request cache
- `src/lib/eurostat/population.ts` – `demo_pjan` queries (country list, population time series)
- `src/components/viz/` – reusable chart pieces (`Figure`, `TimeSeriesChart`)
- `src/components/charts/` – one React island per chart, owning data loading and controls
- `src/pages/charts/` – one Astro page per chart; register new charts in `src/lib/charts.ts`

## Conventions
- Filter on the server (`geo`, `sex`, `lastTimePeriod`, …) so responses stay small.
- Keep data access and transformation in `src/lib` and unit-test it with fixtures, not live calls.
- Build internal links with `href()` from `src/lib/charts.ts` so the GitHub Pages base path works.

## Commands
- `npm run dev` – dev server
- `npm test` – unit tests
- `npm run check && npx tsc --noEmit` – type checks
- `npm run build` – static build into `dist/`
