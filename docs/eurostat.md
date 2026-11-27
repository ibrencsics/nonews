# Eurostat data

The code in [`src/lib/eurostat/`](../src/lib/eurostat/) requests Eurostat's public
Dissemination API. It needs no API token. The API returns JSON-stat 2.0 data, a
multidimensional table whose dimensions describe each observation.

## Fetching and decoding

[`client.ts`](../src/lib/eurostat/client.ts) builds URLs of the form
`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{dataset}?format=JSON&lang=en`
and appends the requested filters. It caches identical requests in memory, shares
in-flight requests, and evicts failed requests so they can be retried.

[`jsonstat.ts`](../src/lib/eurostat/jsonstat.ts) interprets the response:

- `id` gives the dimension order; `size` gives the number of categories in each.
- `dimension[dimensionId].category.index` maps category codes to positions, and
  `label` maps those codes to display names.
- `value` and `status` are sparse maps keyed by the flattened observation index.
  The index follows `id` order, with the last dimension varying fastest.
  `categories()` lists a dimension's categories; `getObservation()` calculates
  an observation's index from category codes and retrieves its value and status.

For example, `demo_pjan` has dimensions `freq, unit, age, sex, geo, time`.
With the request below, all dimensions except `geo` have one category, so a
value key is also the position of its country in `geo`:

```text
https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=en&sex=T&age=TOTAL&lastTimePeriod=1
```

An excerpt of the JSON-stat response (unrelated fields and categories omitted):

```json
{
  "label": "Population on 1 January by age and sex",
  "updated": "2026-11-26T11:00:00+0100",
  "id": ["freq", "unit", "age", "sex", "geo", "time"],
  "size": [1, 1, 1, 1, 59, 1],
  "dimension": {
    "geo": {
      "category": {
        "index": { "BE": 5, "BG": 6, "CZ": 7, "DE": 9 },
        "label": {
          "BE": "Belgium",
          "BG": "Bulgaria",
          "CZ": "Czechia",
          "DE": "Germany"
        }
      }
    },
    "time": { "category": { "index": { "2025": 0 } } }
  },
  "value": {
    "5": 11883495,
    "6": 6437360,
    "7": 10909500,
    "9": 83577140
  },
  "status": { "5": "p", "9": "ep" }
}
```

For instance, `geo` position `5` is Belgium, and `value["5"]` is its 2025
population (`11,883,495`). The `p` and `ep` flags mean provisional and estimated,
provisional; status labels are included in the response extension.

## Population helpers

[`population.ts`](../src/lib/eurostat/population.ts) uses dataset `demo_pjan`
and requests total population (`sex=T`, `age=TOTAL`):

- `fetchCountries(): Promise<Country[]>` requests the latest period, extracts
  the `geo` categories, keeps two-letter uppercase codes (excluding aggregates),
  and sorts by country name. Each result is `{ code, name }`, for example
  `{ code: "BE", name: "Belgium" }`.
- `fetchPopulation(geo, years): Promise<PopulationSeries>` requests the latest
  `years` periods for one country and decodes each available observation. The
  result contains `country: { code, name }`, `points` (each with `year` and
  `value`, plus optional `status` and `statusLabel`), `datasetLabel`, and
  `updated`. Missing observations are omitted from `points`.
