import { useInfiniteQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/AuthProvider";
import { apiRequest, publicRequest } from "@/lib/api";
import type { ReelPage, ReelTopic } from "@/lib/reels";

/** Reads work for guests and members alike; a member's request carries their token so "liked" is right. */
export const readReels = <T,>(signedIn: boolean, path: string): Promise<T> =>
  signedIn ? apiRequest<T>(path) : publicRequest<T>(path, "GET");

/**
 * The home feed: people you follow come first, then everyone else (the server ranks it). Public reels and posts
 * can be watched without an account.
 */
export const useReelsFeed = (topic: ReelTopic | null) => {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return useInfiniteQuery({
    queryKey: ["reels", topic ?? "all", signedIn],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (topic) query.set("topic", topic);
      if (pageParam) query.set("cursor", pageParam);
      const suffix = query.toString();
      return readReels<ReelPage>(signedIn, `/api/reels${suffix ? `?${suffix}` : ""}`);
    },
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status !== "loading",
    retry: (count, error) => !(error instanceof Error && "code" in error && error.code === "reels_not_configured") && count < 1,
  });
};
