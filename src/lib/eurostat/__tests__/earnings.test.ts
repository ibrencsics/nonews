import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearDatasetCache } from '../client';
import { earningsSeriesFrom, fetchEarnings, fetchEarningsCountries } from '../earnings';
import { type JsonStatDataset } from '../jsonstat';

function fixture(): JsonStatDataset {
  return {
    version: '2.0',
    class: 'dataset',
    label: 'Structure of earnings survey - annual earnings',
    source: 'ESTAT',
    updated: '2026-02-09T23:00:00+0100',
    id: ['freq', 'nace_r2', 'isco08', 'worktime', 'age', 'sex', 'indic_se', 'geo', 'time'],
    size: [1, 1, 1, 1, 1, 1, 3, 1, 3],
    value: { '0': 10000, '2': 12000, '3': 8000, '4': 9000, '5': 10000, '6': 0, '8': 4000 },
    status: { '2': 'p' },
    dimension: {
      freq: { label: 'Frequency', category: { index: { A: 0 } } },
      nace_r2: { label: 'Activity', category: { index: { 'B-S_X_O': 0 } } },
      isco08: { label: 'Occupation', category: { index: { TOTAL: 0 } } },
      worktime: { label: 'Working time', category: { index: { FT: 0 } } },
      age: { label: 'Age', category: { index: { TOTAL: 0 } } },
      sex: { label: 'Sex', category: { index: { T: 0 } } },
      indic_se: { label: 'Indicator', category: { index: { MEAN_E_EUR: 0, MED_E_EUR: 1, D1_E_EUR: 2 } } },
      geo: { label: 'Country', category: { index: { HU: 0 }, label: { HU: 'Hungary' } } },
      time: { label: 'Time', category: { index: ['2002', '2006', '2010'] } },
    },
    extension: { status: { label: { p: 'provisional' } } },
  };
}

describe('annual earnings distribution', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearDatasetCache();
  });

  it('decodes each threshold by indicator code, keeping gaps, zero values and flags', () => {
    const series = earningsSeriesFrom(fixture(), 'HU');
    expect(series.country).toEqual({ code: 'HU', name: 'Hungary' });
    expect(series.years).toEqual([
      { year: 2002, values: {
        D1_E_EUR: { value: 0, statusLabel: undefined },
        MED_E_EUR: { value: 8000, statusLabel: undefined },
        MEAN_E_EUR: { value: 10000, statusLabel: undefined },
        D9_E_EUR: null,
      } },
      { year: 2006, values: {
        D1_E_EUR: null,
        MED_E_EUR: { value: 9000, statusLabel: undefined },
        MEAN_E_EUR: null,
        D9_E_EUR: null,
      } },
      { year: 2010, values: {
        D1_E_EUR: { value: 4000, statusLabel: undefined },
        MED_E_EUR: { value: 10000, statusLabel: undefined },
        MEAN_E_EUR: { value: 12000, statusLabel: 'provisional' },
        D9_E_EUR: null,
      } },
    ]);
    expect(earningsSeriesFrom(fixture(), 'XX').years).toEqual([]);
  });

  it('requests all four indicators with full-time survey filters and the selected country', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(fixture())));
    vi.stubGlobal('fetch', fetchMock);
    await fetchEarnings('HU');
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/eurostat/api/dissemination/statistics/1.0/data/earn_ses_annual');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      geo: 'HU', nace_r2: 'B-S_X_O', isco08: 'TOTAL', worktime: 'FT', age: 'TOTAL', sex: 'T',
    });
    expect(url.searchParams.getAll('indic_se')).toEqual([
      'D1_E_EUR', 'MED_E_EUR', 'MEAN_E_EUR', 'D9_E_EUR',
    ]);
    expect(url.searchParams.has('lastTimePeriod')).toBe(false);
  });

  it('lists countries from the earnings dataset using the same survey filters', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(fixture())));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchEarningsCountries()).toEqual([{ code: 'HU', name: 'Hungary' }]);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.searchParams.get('worktime')).toBe('FT');
    expect(url.searchParams.has('geo')).toBe(false);
    expect(url.searchParams.getAll('indic_se')).toHaveLength(4);
  });
});
