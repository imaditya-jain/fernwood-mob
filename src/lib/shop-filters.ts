import type { Product } from "@/lib/types";

export const SORT_OPTIONS = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "alpha-asc", label: "Name: A to Z" },
  { id: "alpha-desc", label: "Name: Z to A" },
] as const;
export type SortId = (typeof SORT_OPTIONS)[number]["id"];

/** Price bands in the shop currency. `max` is exclusive; `null` means no upper limit. */
export const PRICE_BANDS = [
  { id: "under-25", label: "Under $25", min: 0, max: 25 },
  { id: "25-50", label: "$25 to $50", min: 25, max: 50 },
  { id: "50-100", label: "$50 to $100", min: 50, max: 100 },
  { id: "over-100", label: "$100 and up", min: 100, max: null },
] as const;
export type PriceBandId = (typeof PRICE_BANDS)[number]["id"];

export const LIGHT_BUCKETS = [
  { id: "low", label: "Low light" },
  { id: "indirect", label: "Bright, indirect" },
  { id: "direct", label: "Direct sun" },
] as const;
export type LightId = (typeof LIGHT_BUCKETS)[number]["id"];

export type ShopFilters = {
  sort: SortId;
  inStockOnly: boolean;
  price: PriceBandId | null;
  light: LightId | null;
};

export const NO_FILTERS: ShopFilters = { sort: "featured", inStockOnly: false, price: null, light: null };

/**
 * Which light band the catalogue's own light text belongs to, or `null` for products without one (pots, tools).
 * "indirect" must not count as "direct", so direct sun is matched on a word boundary.
 */
export function lightBucket(text: string): LightId | null {
  const value = text.toLowerCase();
  if (/full sun|\bdirect/.test(value)) return "direct";
  if (/\blow\b/.test(value)) return "low";
  if (/indirect|filtered|soft|medium|bright/.test(value)) return "indirect";
  return null;
}

/** How many of the three filters (not the sort order) are switched on. */
export const activeFilterCount = (f: ShopFilters): number =>
  Number(f.inStockOnly) + Number(f.price !== null) + Number(f.light !== null);

export function applyShopFilters(products: readonly Product[], filters: ShopFilters): Product[] {
  const band = PRICE_BANDS.find((b) => b.id === filters.price);
  const filtered = products.filter((product) => {
    if (filters.inStockOnly && !product.inStock) return false;
    if (band && (product.price < band.min || (band.max !== null && product.price >= band.max))) return false;
    if (filters.light && lightBucket(product.light) !== filters.light) return false;
    return true;
  });
  const sorted = [...filtered];
  switch (filters.sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "alpha-asc":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case "alpha-desc":
      return sorted.sort((a, b) => b.name.localeCompare(a.name));
    default:
      return sorted;
  }
}
