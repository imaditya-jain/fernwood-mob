import { useQuery } from "@tanstack/react-query";

import { rankUpsell } from "@/lib/upsell";

import {
  fetchCollectionProducts,
  fetchCollections,
  fetchProduct,
  fetchProductDescription,
  fetchProducts,
  fetchRecommendedHandles,
} from "./catalog";

const FIVE_MINUTES = 5 * 60 * 1000;
const options = { staleTime: FIVE_MINUTES } as const;

export const useCollections = () =>
  useQuery({ queryKey: ["collections"], queryFn: fetchCollections, ...options });

export const useProducts = () =>
  useQuery({ queryKey: ["products"], queryFn: fetchProducts, ...options });

export const useProduct = (handle: string) =>
  useQuery({ queryKey: ["product", handle], queryFn: () => fetchProduct(handle), ...options });

/** Home best sellers: the `home-best-sellers` collection, exactly as on the website. */
export const useBestSellers = () =>
  useQuery({
    queryKey: ["collection-products", "home-best-sellers"],
    queryFn: () => fetchCollectionProducts("home-best-sellers"),
    ...options,
  });

/**
 * "Complete the set" for the cart: Shopify's complementary then related picks for the last two lines,
 * topped up with care products. A failed recommendation call only means fewer suggestions.
 */
export const useUpsell = (cartHandles: string[]) =>
  useQuery({
    queryKey: ["upsell", cartHandles.join(",")],
    enabled: cartHandles.length > 0,
    ...options,
    queryFn: async () => {
      const catalogue = await fetchProducts();
      const seeds = cartHandles.slice(-2);
      const settle = (promise: Promise<string[]>) => promise.catch(() => [] as string[]);
      const complementary = await Promise.all(
        seeds.map((handle) => settle(fetchRecommendedHandles(handle, "COMPLEMENTARY"))),
      );
      const related = await Promise.all(
        seeds.map((handle) => settle(fetchRecommendedHandles(handle, "RELATED"))),
      );
      return rankUpsell({
        inCart: cartHandles,
        complementary: complementary.flat(),
        related: related.flat(),
        catalogue,
      });
    },
  });

export const useProductDescription = (handle: string) =>
  useQuery({
    queryKey: ["product-description", handle],
    queryFn: () => fetchProductDescription(handle),
    ...options,
  });
