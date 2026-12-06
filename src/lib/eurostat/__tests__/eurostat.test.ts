import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearDatasetCache, datasetUrl, EurostatError, fetchDataset } from '../client';
import { fetchGdp, gdpSeriesFrom } from '../gdp';
import { fetchHousePrices, housePricesSeriesFrom } from '../housePrices';
import {
  fetchAffordabilityCountries,
  fetchHousingAffordability,
  housingAffordabilitySeriesFrom,
} from '../housingAffordability';
import { fetchInflation, inflationSeriesFrom } from '../inflation';
import {
  categories,
  flatIndex,
  getObservation,
  observations,
  unflattenIndex,
  type JsonStatDataset,
} from '../jsonstat';
import { countriesFrom, populationSeriesFrom } from '../population';
import { fetchSalary, salarySeriesFrom } from '../salary';

/** demo_pjan-shaped cube: freq(1) × unit(1) × age(1) × sex(2) × geo(3) × time(3). */
function fixture(): JsonStatDataset {
  return {
    version: '2.0',
    class: 'dataset',
    label: 'Population on 1 January by age and sex',
    source: 'ESTAT',
    updated: '2026-11-26T11:00:00+0100',
    id: ['freq', 'unit', 'age', 'sex', 'geo', 'time'],
    size: [1, 1, 1, 2, 3, 3],
    // sex=T rows: EU27_2020, HU, UK; sex=F rows follow. UK has no 2025 value.
    value: { '0': 447, '1': 448, '2': 449, '3': 9.6, '4': 9.58, '5': 9.54, '6': 67.0, '7': 67.1, '10': 4.9 },
    status: { '5': 'p' },
    dimension: {
      freq: { label: 'Time frequency', category: { index: { A: 0 }, label: { A: 'Annual' } } },
      unit: { label: 'Unit', category: { index: { NR: 0 }, label: { NR: 'Number' } } },
      age: { label: 'Age', category: { index: { TOTAL: 0 }, label: { TOTAL: 'Total' } } },
      sex: { label: 'Sex', category: { index: { T: 0, F: 1 }, label: { T: 'Total', F: 'Females' } } },
      geo: {
        label: 'Geo',
        category: {
          index: { UK: 2, EU27_2020: 0, HU: 1 },
          label: { EU27_2020: 'European Union', HU: 'Hungary', UK: 'United Kingdom' },
        },
      },
      time: { label: 'Time', category: { index: ['2023', '2024', '2025'] } },
    },
    extension: { status: { label: { p: 'provisional' } } },
  };
}

describe('jsonstat', () => {
  it('computes row-major flat indices with the last dimension varying fastest', () => {
    const size = [1, 1, 103, 3, 59, 66];
    // Germany (geo 10), 2025 (time 65), all ages/sexes — the example from the Go backend.
    expect(flatIndex(size, [0, 0, 0, 0, 10, 65])).toBe(10 * 66 + 65);
    expect(flatIndex(size, [0, 0, 1, 0, 10, 65])).toBe(3 * 59 * 66 + 10 * 66 + 65);
    expect(unflattenIndex(size, 3 * 59 * 66 + 10 * 66 + 65)).toEqual([0, 0, 1, 0, 10, 65]);
    expect(() => flatIndex(size, [0, 0, 0, 3, 0, 0])).toThrow(RangeError);
  });

  it('orders categories by position for both object and array indices', () => {
    const ds = fixture();
    expect(categories(ds, 'geo').map((c) => c.code)).toEqual(['EU27_2020', 'HU', 'UK']);
    expect(categories(ds, 'time')).toEqual([
      { code: '2023', label: '2023', index: 0 },
      { code: '2024', label: '2024', index: 1 },
      { code: '2025', label: '2025', index: 2 },
    ]);
  });

  it('looks up observations by code, defaulting single-category dimensions', () => {
    const ds = fixture();
    expect(getObservation(ds, { sex: 'T', geo: 'HU', time: '2025' })).toEqual({
      coords: { freq: 'A', unit: 'NR', age: 'TOTAL', sex: 'T', geo: 'HU', time: '2025' },
      value: 9.54,
      status: 'p',
    });
    expect(getObservation(ds, { sex: 'F', geo: 'EU27_2020', time: '2024' })?.value).toBe(4.9);
    expect(getObservation(ds, { sex: 'T', geo: 'UK', time: '2025' })).toBeNull();
    expect(() => getObservation(ds, { geo: 'HU', time: '2025' })).toThrow(/sex/);
    expect(() => getObservation(ds, { sex: 'T', geo: 'XX', time: '2025' })).toThrow(/XX/);
  });

  it('expands sparse values into observations', () => {
    const all = observations(fixture());
    expect(all).toHaveLength(9);
    expect(all.at(-1)!.coords).toMatchObject({ sex: 'F', geo: 'EU27_2020', time: '2024' });
  });
});

describe('population', () => {
  it('lists only countries, not aggregates, sorted by name', () => {
    expect(countriesFrom(fixture())).toEqual([
      { code: 'HU', name: 'Hungary' },
      { code: 'UK', name: 'United Kingdom' },
    ]);
  });

  it('builds a yearly series that skips missing years and keeps status flags', () => {
    const hu = populationSeriesFrom(fixture(), 'HU');
    expect(hu.country).toEqual({ code: 'HU', name: 'Hungary' });
    expect(hu.points).toEqual([
      { year: 2023, value: 9.6, status: undefined, statusLabel: undefined },
      { year: 2024, value: 9.58, status: undefined, statusLabel: undefined },
      { year: 2025, value: 9.54, status: 'p', statusLabel: 'provisional' },
    ]);
    expect(populationSeriesFrom(fixture(), 'UK').points.map((p) => p.year)).toEqual([2023, 2024]);
  });

  it('returns an empty series for a country missing from the response', () => {
    expect(populationSeriesFrom(fixture(), 'XX').points).toEqual([]);
  });
});

describe('GDP', () => {
  function gdpFixture(): JsonStatDataset {
    return {
      version: '2.0',
      class: 'dataset',
      label: 'GDP and main components',
      source: 'ESTAT',
      updated: '2026-11-27T23:00:00+0100',
      id: ['freq', 'unit', 'na_item', 'geo', 'time'],
      size: [1, 1, 1, 1, 3],
      value: { '0': 197284.9, '2': 219492.8 },
      status: { '2': 'p' },
      dimension: {
        freq: { label: 'Frequency', category: { index: { A: 0 } } },
        unit: { label: 'Unit', category: { index: { CP_MEUR: 0 } } },
        na_item: { label: 'Indicator', category: { index: { B1GQ: 0 } } },
        geo: { label: 'Geo', category: { index: { HU: 0 }, label: { HU: 'Hungary' } } },
        time: { label: 'Time', category: { index: ['2023', '2024', '2025'] } },
      },
      extension: { status: { label: { p: 'provisional' } } },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    clearDatasetCache();
  });

  it('decodes GDP, preserving decimals and flags while omitting missing observations', () => {
    expect(gdpSeriesFrom(gdpFixture(), 'HU')).toEqual({
      country: { code: 'HU', name: 'Hungary' },
      points: [
        { year: 2023, value: 197284.9, status: undefined, statusLabel: undefined },
        { year: 2025, value: 219492.8, status: 'p', statusLabel: 'provisional' },
      ],
      datasetLabel: 'GDP and main components',
      updated: '2026-11-27T23:00:00+0100',
    });
    expect(gdpSeriesFrom(gdpFixture(), 'AZ').points).toEqual([]);
  });

  it('requests the selected country and years in current-price million euro', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(gdpFixture())));
    vi.stubGlobal('fetch', fetchMock);
    await fetchGdp('HU', 3);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/nama_10_gdp');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', lastTimePeriod: '3', unit: 'CP_MEUR', na_item: 'B1GQ',
    });
  });
});

describe('house prices', () => {
  function housePricesFixture(): JsonStatDataset {
    return {
      version: '2.0',
      class: 'dataset',
      label: 'House price index - annual data',
      source: 'ESTAT',
      updated: '2026-10-01T11:00:00+0200',
      id: ['freq', 'purchase', 'unit', 'geo', 'time'],
      size: [1, 2, 2, 1, 3],
      value: { '0': 151, '3': 74.34, '5': 100, '9': 80, '11': 110 },
      status: { '5': 'p' },
      dimension: {
        freq: { label: 'Frequency', category: { index: { A: 0 } } },
        purchase: { label: 'Purchases', category: { index: { TOTAL: 0, DW_NEW: 1 } } },
        unit: { label: 'Unit', category: { index: { I15_A_AVG: 0, I25_A_AVG: 1 } } },
        geo: { label: 'Geo', category: { index: { HU: 0 }, label: { HU: 'Hungary' } } },
        time: { label: 'Time', category: { index: ['2023', '2024', '2025'] } },
      },
      extension: { status: { label: { p: 'provisional' } } },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    clearDatasetCache();
  });

  it('decodes the total index in the 2025 base, preserving flags and skipping missing years', () => {
    expect(housePricesSeriesFrom(housePricesFixture(), 'HU')).toEqual({
      country: { code: 'HU', name: 'Hungary' },
      points: [
        { year: 2023, value: 74.34, status: undefined, statusLabel: undefined },
        { year: 2025, value: 100, status: 'p', statusLabel: 'provisional' },
      ],
      datasetLabel: 'House price index - annual data',
      updated: '2026-10-01T11:00:00+0200',
    });
    expect(housePricesSeriesFrom(housePricesFixture(), 'XX').points).toEqual([]);
  });

  it('requests the selected country and years with total purchases and the 2025 base', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(housePricesFixture())));
    vi.stubGlobal('fetch', fetchMock);
    await fetchHousePrices('HU', 3);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/prc_hpi_a');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', lastTimePeriod: '3', purchase: 'TOTAL', unit: 'I25_A_AVG',
    });
  });
});

describe('inflation and salary', () => {
  function inflationFixture(): JsonStatDataset {
    return {
      version: '2.0',
      class: 'dataset',
      label: 'HICP annual data',
      source: 'ESTAT',
      updated: '2026-09-17T11:00:00+0200',
      id: ['freq', 'unit', 'coicop18', 'geo', 'time'],
      size: [1, 2, 2, 1, 3],
      value: { '0': 100, '6': -0.2, '8': 4.4, '9': 15 },
      status: { '8': 'p' },
      dimension: {
        freq: { label: 'Frequency', category: { index: { A: 0 } } },
        unit: { label: 'Unit', category: { index: { INX_A_AVG: 0, RCH_A_AVG: 1 } } },
        coicop18: { label: 'Consumption', category: { index: { TOTAL: 0, CP01: 1 } } },
        geo: { label: 'Geo', category: { index: { HU: 0 }, label: { HU: 'Hungary' } } },
        time: { label: 'Time', category: { index: ['2023', '2024', '2025'] } },
      },
      extension: { status: { label: { p: 'provisional' } } },
    };
  }

  function salaryFixture(): JsonStatDataset {
    return {
      version: '2.0',
      class: 'dataset',
      label: 'Average full time adjusted salary per employee',
      source: 'ESTAT',
      updated: '2026-11-06T11:00:00+0100',
      id: ['freq', 'unit', 'geo', 'time'],
      size: [1, 2, 1, 3],
      value: { '0': 17102, '2': 20138, '3': 6000000 },
      status: { '2': 'e' },
      dimension: {
        freq: { label: 'Frequency', category: { index: { A: 0 } } },
        unit: { label: 'Unit', category: { index: { EUR: 0, NAC: 1 } } },
        geo: { label: 'Geo', category: { index: { HU: 0 }, label: { HU: 'Hungary' } } },
        time: { label: 'Time', category: { index: ['2023', '2024', '2025'] } },
      },
      extension: { status: { label: { e: 'estimated' } } },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    clearDatasetCache();
  });

  it('decodes all-items inflation rates including negatives, missing observations and flags', () => {
    expect(inflationSeriesFrom(inflationFixture(), 'HU').points).toEqual([
      { year: 2023, value: -0.2, status: undefined, statusLabel: undefined },
      { year: 2025, value: 4.4, status: 'p', statusLabel: 'provisional' },
    ]);
    expect(inflationSeriesFrom(inflationFixture(), 'XX').points).toEqual([]);
  });

  it('decodes euro salaries, skipping missing observations and retaining flags', () => {
    const series = salarySeriesFrom(salaryFixture(), 'HU');
    expect(series.country).toEqual({ code: 'HU', name: 'Hungary' });
    expect(series.points).toEqual([
      { year: 2023, value: 17102, status: undefined, statusLabel: undefined },
      { year: 2025, value: 20138, status: 'e', statusLabel: 'estimated' },
    ]);
    expect(salarySeriesFrom(salaryFixture(), 'XX').points).toEqual([]);
  });

  it('requests the selected country, period and annual inflation filters', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(inflationFixture())));
    vi.stubGlobal('fetch', fetchMock);
    await fetchInflation('HU', 3);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_ainr');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', lastTimePeriod: '3', unit: 'RCH_A_AVG', coicop18: 'TOTAL',
    });
  });

  it('requests the selected country, period and euro salary unit', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(salaryFixture())));
    vi.stubGlobal('fetch', fetchMock);
    await fetchSalary('HU', 3);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/nama_10_fte');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', lastTimePeriod: '3', unit: 'EUR',
    });
  });
});

describe('housing buying power', () => {
  function affordabilityFixture(): JsonStatDataset {
    return {
      version: '2.0',
      class: 'dataset',
      label: 'Standardised house price-to-income ratio - annual data',
      source: 'ESTAT',
      updated: '2026-11-03T11:00:00+0100',
      id: ['freq', 'unit', 'geo', 'time'],
      size: [1, 2, 3, 6],
      value: { '0': 0, '19': 100, '24': 125, '25': 100, '26': 80, '27': null, '28': 100 },
      status: { '24': 'p', '25': 'e' },
      dimension: {
        freq: { label: 'Frequency', category: { index: { A: 0 } } },
        unit: { label: 'Unit', category: { index: { RCH_A_AVG: 0, PTIR_I25: 1 } } },
        geo: {
          label: 'Geo',
          category: {
            index: { EU27_2020: 0, HU: 1, DE: 2 },
            label: { EU27_2020: 'European Union', HU: 'Hungary', DE: 'Germany' },
          },
        },
        time: { label: 'Time', category: { index: ['2025', '2015', '2022', '2023', '2024', '2026'] } },
      },
      extension: { status: { label: { p: 'provisional', e: 'estimated' } } },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    clearDatasetCache();
  });

  it('inverts the selected ratio around 2015, sorts years and propagates reference flags', () => {
    const series = housingAffordabilitySeriesFrom(affordabilityFixture(), 'HU', 27);
    expect(series.country).toEqual({ code: 'HU', name: 'Hungary' });
    expect(series.availableYears).toBe(27);
    expect(series.points).toEqual([
      { year: 2015, value: 100, status: 'e', statusLabel: 'estimated' },
      { year: 2022, value: 125, status: 'e', statusLabel: '2015 reference: estimated' },
      { year: 2024, value: 100, status: 'e', statusLabel: '2015 reference: estimated' },
      { year: 2025, value: 80, status: 'p', statusLabel: 'provisional; 2015 reference: estimated' },
    ]);
    expect(series.datasetLabel).toBe(affordabilityFixture().label);
    expect(series.updated).toBe(affordabilityFixture().updated);
  });

  it('keeps a fixed reference outside the window and counts published periods, not observations', () => {
    const ds = affordabilityFixture();
    expect(housingAffordabilitySeriesFrom(ds, 'HU', 2).points.map((p) => [p.year, p.value]))
      .toEqual([[2025, 80]]);
    expect(housingAffordabilitySeriesFrom(ds, 'HU', 4).points.map((p) => [p.year, p.value]))
      .toEqual([[2024, 100], [2025, 80]]);
  });

  it('is independent of the normalization of the source ratio', () => {
    const original = affordabilityFixture();
    const scaled = { ...original, value: { '24': 250, '25': 200, '26': 160, '28': 200 } };
    expect(housingAffordabilitySeriesFrom(scaled, 'HU', 27).points)
      .toEqual(housingAffordabilitySeriesFrom(original, 'HU', 27).points);
  });

  it('does not invent scores for missing countries or missing reference years', () => {
    const ds = affordabilityFixture();
    expect(housingAffordabilitySeriesFrom(ds, 'XX', 2).points).toEqual([]);
    expect(housingAffordabilitySeriesFrom(ds, 'DE', 2).points).toEqual([]);
    const missingReference = { ...ds, value: { '24': 125 } };
    expect(() => housingAffordabilitySeriesFrom(missingReference, 'HU', 2))
      .toThrow(/No 2015 reference data for Hungary/);
    const noRecentValues = { ...ds, value: { '25': 100 } };
    expect(housingAffordabilitySeriesFrom(noRecentValues, 'HU', 2).points).toEqual([]);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('reports invalid source ratios (%s)', (value) => {
    const ds = affordabilityFixture();
    expect(() => housingAffordabilitySeriesFrom({ ...ds, value: { '24': value, '25': 100 } }, 'HU', 2))
      .toThrow(/Invalid price-to-income ratio/);
    expect(() => housingAffordabilitySeriesFrom({ ...ds, value: { '24': 125, '25': value } }, 'HU', 2))
      .toThrow(/Invalid price-to-income ratio/);
  });

  it('reports invalid windows and derived scores explicitly', () => {
    const ds = affordabilityFixture();
    expect(() => housingAffordabilitySeriesFrom(ds, 'HU', 1)).toThrow(/at least two whole years/);
    expect(() => housingAffordabilitySeriesFrom(ds, 'HU', 2.5)).toThrow(/at least two whole years/);
    expect(() => housingAffordabilitySeriesFrom({
      ...ds, value: { '24': Number.MIN_VALUE, '25': Number.MAX_VALUE },
    }, 'HU', 2)).toThrow(/Invalid derived buying-power score/);
  });

  it('fetches annual country history including the baseline and shares requests across windows', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(affordabilityFixture())));
    vi.stubGlobal('fetch', fetchMock);
    const first = await fetchHousingAffordability('HU', 2);
    const second = await fetchHousingAffordability('HU', 27);
    expect(first.points.at(-1)?.value).toBe(80);
    expect(second.points[0]?.year).toBe(2015);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/tipsho60');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', freq: 'A', unit: 'PTIR_I25', sinceTimePeriod: '2000',
    });
    expect(url.searchParams.has('lastTimePeriod')).toBe(false);
  });

  it('lists only countries with reference data from the affordability dataset', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(affordabilityFixture())));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchAffordabilityCountries()).toEqual([{ code: 'HU', name: 'Hungary' }]);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toContain('/tipsho60');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      freq: 'A', unit: 'PTIR_I25', sinceTimePeriod: '2015', untilTimePeriod: '2015',
    });
    expect(url.searchParams.has('geo')).toBe(false);
  });

  it('reports unavailable country coverage instead of silently returning an empty selector', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      ...affordabilityFixture(), value: {},
    }))));
    await expect(fetchAffordabilityCountries()).rejects.toThrow(/No countries have 2015/);
  });
});

describe('client', () => {
  it('encodes filters as repeated query parameters', () => {
    const url = new URL(datasetUrl('demo_pjan', { geo: ['HU', 'DE'], sex: 'T', lastTimePeriod: 10 }));
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/demo_pjan');
    expect(url.searchParams.getAll('geo')).toEqual(['HU', 'DE']);
    expect(url.searchParams.get('lastTimePeriod')).toBe('10');
    expect(url.searchParams.get('format')).toBe('JSON');
  });

  it('shares identical requests and surfaces API error labels without caching failures', async () => {
    let calls = 0;
    const ok = (async () => {
      calls++;
      return new Response(JSON.stringify(fixture()));
    }) as typeof fetch;

    const [a, b] = await Promise.all([
      fetchDataset('cache_test', { geo: 'HU' }, ok),
      fetchDataset('cache_test', { geo: 'HU' }, ok),
    ]);
    expect(a).toBe(b);
    expect(calls).toBe(1);

    let failures = 0;
    const failing = (async () => {
      failures++;
      return new Response(JSON.stringify({ error: [{ status: 400, label: 'Invalid filter' }] }), {
        status: 400,
      });
    }) as typeof fetch;
    const request = () => fetchDataset('error_test', {}, failing);
    await expect(request()).rejects.toThrow(EurostatError);
    await expect(request()).rejects.toThrow(/Invalid filter/);
    expect(failures).toBe(2);
  });
});
