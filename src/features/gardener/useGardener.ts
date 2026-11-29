import { useQuery } from "@tanstack/react-query";

import { fetchGardenerService, type GardenerService } from "@/lib/gardener";

/** The gardener service with its real selling plans from Shopify. Shared by the booking screen and every promotion, so it is fetched once. */
export function useGardenerService() {
  return useQuery({ queryKey: ["gardener"], queryFn: fetchGardenerService, staleTime: 5 * 60 * 1000 });
}

/** The cheapest per-visit price across the plans (what "from $X a visit" quotes), or null when there are none. */
export function startingVisitPrice(service: GardenerService | null | undefined): number | null {
  if (!service || service.plans.length === 0) return null;
  const prices = service.plans.map((plan) => Number(plan.price)).filter((price) => Number.isFinite(price) && price > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
}
