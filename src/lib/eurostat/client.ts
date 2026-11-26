import type { JsonStatDataset } from './jsonstat';

/** The Eurostat API sends `Access-Control-Allow-Origin: *`, so the browser can call it directly. */
export const EUROSTAT_BASE_URL = 'https://ec.europa.eu/eurostat/api/dissemination';

/**
 * Filters applied on the server. Keys are dimension ids (`geo`, `sex`, …) or the special
 * time filters `sinceTimePeriod`, `untilTimePeriod` and `lastTimePeriod`. Arrays repeat the key.
 */
export type DatasetQuery = Record<string, string | number | readonly (string | number)[]>;

export class EurostatError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'EurostatError';
  }
}

export function datasetUrl(code: string, query: DatasetQuery = {}, lang = 'en'): string {
  const params = new URLSearchParams({ format: 'JSON', lang });
  for (const [key, value] of Object.entries(query)) {
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, String(item));
  }
  return `${EUROSTAT_BASE_URL}/statistics/1.0/data/${encodeURIComponent(code)}?${params}`;
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const error = Array.isArray(body?.error) ? body.error[0] : body?.error;
    if (error?.label) return String(error.label);
  } catch {
    // Not JSON; fall through to the status text.
  }
  return `${response.status} ${response.statusText}`.trim();
}

const cache = new Map<string, Promise<JsonStatDataset>>();

/**
 * Fetches a (filtered) dataset. Identical requests share one in-flight/settled promise for
 * the lifetime of the page; failed requests are evicted so they can be retried.
 */
export function fetchDataset(
  code: string,
  query: DatasetQuery = {},
  fetchImpl: typeof fetch = fetch,
): Promise<JsonStatDataset> {
  const url = datasetUrl(code, query);
  const cached = cache.get(url);
  if (cached) return cached;

  const request = (async () => {
    const response = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      throw new EurostatError(`Eurostat request failed: ${await errorMessage(response)}`, response.status);
    }
    return (await response.json()) as JsonStatDataset;
  })();

  cache.set(url, request);
  request.catch(() => cache.delete(url));
  return request;
}

export function clearDatasetCache() {
  cache.clear();
}
