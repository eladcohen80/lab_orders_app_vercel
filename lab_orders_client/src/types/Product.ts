export const PRODUCT_CATEGORIES = [
    'Consumables',
    'Chemicals',
    'Services',
    'Enzymes',
    'Office Supplies',
    'Lab equipment',
    'Computing',
] as const;

export type ProductCategory = typeof PRODUCT_CATEGORIES[number];

export type Product = {
    product_id?: number;
    product_name: string;
    cat_number: string;
    supplier: string;
    category: string;
    price_in_last_order?: string | null;
}
