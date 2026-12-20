export const PRODUCT_CATEGORIES = [
  'Consumables',
  'Chemicals',
  'Services',
  'Enzymes',
  'Office Supplies',
  'Lab equipment',
  'Computing',
] as const;

export function isProductCategory(value: unknown): value is typeof PRODUCT_CATEGORIES[number] {
  return typeof value === 'string' && PRODUCT_CATEGORIES.some((category) => category === value);
}
