/** Colour-blind-safe qualitative palette (Okabe–Ito), reused across every chart. */
export const PALETTE = [
  '#0072b2',
  '#d55e00',
  '#009e73',
  '#cc79a7',
  '#e69f00',
  '#56b4e9',
  '#f0e442',
  '#333333',
] as const;

export const seriesColor = (index: number) => PALETTE[index % PALETTE.length]!;
