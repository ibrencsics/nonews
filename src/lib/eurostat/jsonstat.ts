/**
 * Decoder for the JSON-stat 2.0 responses returned by the Eurostat dissemination API.
 *
 * A dataset is an N-dimensional cube flattened into `value`. `id` lists the dimensions in
 * order and `size` their lengths; the flat index is row-major, i.e. the last dimension varies
 * fastest. `value` and `status` are sparse: positions without data are simply absent.
 */

export type Sparse<T> = Record<string, T> | T[];

export interface JsonStatCategory {
  /** Category code → position along the dimension. Arrays list codes in order. */
  index: Record<string, number> | string[];
  label?: Record<string, string>;
}

export interface JsonStatDimension {
  label: string;
  category: JsonStatCategory;
}

export interface JsonStatDataset {
  version: string;
  class: 'dataset';
  label: string;
  source: string;
  updated: string;
  id: string[];
  size: number[];
  value: Sparse<number | null>;
  status?: Sparse<string>;
  dimension: Record<string, JsonStatDimension>;
  extension?: {
    status?: { label?: Record<string, string> };
    [key: string]: unknown;
  };
}

export interface Category {
  code: string;
  label: string;
  index: number;
}

export interface Observation {
  /** Category code for every dimension, keyed by dimension id. */
  coords: Record<string, string>;
  value: number | null;
  /** Eurostat flag, e.g. `p` = provisional, `e` = estimated, `b` = break in series. */
  status?: string;
}

function sparseGet<T>(values: Sparse<T> | undefined, index: number): T | undefined {
  if (!values) return undefined;
  return Array.isArray(values) ? values[index] : values[String(index)];
}

/** Categories of a dimension, ordered by their position in the cube. */
export function categories(dataset: JsonStatDataset, dimension: string): Category[] {
  const dim = dataset.dimension[dimension];
  if (!dim) throw new Error(`Unknown dimension "${dimension}" in dataset "${dataset.label}"`);

  const { index, label = {} } = dim.category;
  const entries: [string, number][] = Array.isArray(index)
    ? index.map((code, i) => [code, i])
    : Object.entries(index);

  return entries
    .map(([code, i]) => ({ code, label: label[code] ?? code, index: i }))
    .sort((a, b) => a.index - b.index);
}

/** Flat position of a cell given one category position per dimension (in `dataset.id` order). */
export function flatIndex(size: readonly number[], positions: readonly number[]): number {
  if (positions.length !== size.length) {
    throw new Error(`Expected ${size.length} positions, got ${positions.length}`);
  }
  let index = 0;
  for (let d = 0; d < size.length; d++) {
    const p = positions[d]!;
    if (p < 0 || p >= size[d]!) throw new RangeError(`Position ${p} out of range for dimension ${d}`);
    index = index * size[d]! + p;
  }
  return index;
}

/** Inverse of {@link flatIndex}. */
export function unflattenIndex(size: readonly number[], index: number): number[] {
  const positions = new Array<number>(size.length);
  for (let d = size.length - 1; d >= 0; d--) {
    positions[d] = index % size[d]!;
    index = Math.floor(index / size[d]!);
  }
  return positions;
}

function categoryPosition(dataset: JsonStatDataset, dimension: string, code: string): number {
  const index = dataset.dimension[dimension]?.category.index;
  const position = Array.isArray(index) ? index.indexOf(code) : index?.[code];
  if (position === undefined || position < 0) {
    throw new Error(`Unknown category "${code}" for dimension "${dimension}"`);
  }
  return position;
}

/**
 * Looks up one cell by category codes. Dimensions with a single category may be omitted.
 * Returns `null` when the cell has no data.
 */
export function getObservation(
  dataset: JsonStatDataset,
  coords: Record<string, string>,
): Observation | null {
  const full: Record<string, string> = {};
  const positions = dataset.id.map((dim, d) => {
    const code = coords[dim];
    if (code === undefined) {
      if (dataset.size[d] !== 1) throw new Error(`Missing category for dimension "${dim}"`);
      full[dim] = categories(dataset, dim)[0]!.code;
      return 0;
    }
    full[dim] = code;
    return categoryPosition(dataset, dim, code);
  });

  const index = flatIndex(dataset.size, positions);
  const value = sparseGet(dataset.value, index);
  if (value === undefined) return null;
  return { coords: full, value, status: sparseGet(dataset.status, index) };
}

/** All observations that carry a value, in cube order. */
export function observations(dataset: JsonStatDataset): Observation[] {
  const codes = dataset.id.map((dim) => categories(dataset, dim).map((c) => c.code));
  const indices = Array.isArray(dataset.value)
    ? dataset.value.map((_, i) => i)
    : Object.keys(dataset.value).map(Number).sort((a, b) => a - b);

  const result: Observation[] = [];
  for (const index of indices) {
    const value = sparseGet(dataset.value, index);
    if (value === undefined) continue;
    const positions = unflattenIndex(dataset.size, index);
    const coords: Record<string, string> = {};
    dataset.id.forEach((dim, d) => (coords[dim] = codes[d]![positions[d]!]!));
    result.push({ coords, value, status: sparseGet(dataset.status, index) });
  }
  return result;
}

/** Human-readable meaning of a status flag, if the dataset provides one. */
export function statusLabel(dataset: JsonStatDataset, status: string): string {
  return dataset.extension?.status?.label?.[status] ?? status;
}
