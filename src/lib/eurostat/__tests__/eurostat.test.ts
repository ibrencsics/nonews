import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearDatasetCache, datasetUrl, EurostatError, fetchDataset } from '../client';
import { fetchGdp, gdpSeriesFrom } from '../gdp';
import {
  categories,
  flatIndex,
  getObservation,
  observations,
  unflattenIndex,
  type JsonStatDataset,
} from '../jsonstat';
import { countriesFrom, populationSeriesFrom } from '../population';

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
