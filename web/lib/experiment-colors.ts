// One color per variant, by position (up to MAX_VARIANTS).
const VARIANT_COLOR = [
  'bg-chart-1',
  'bg-chart-2',
  'bg-chart-3',
  'bg-chart-4',
  'bg-chart-5',
  'bg-foreground',
];

export function variantColor(index: number): string {
  return VARIANT_COLOR[index % VARIANT_COLOR.length];
}
