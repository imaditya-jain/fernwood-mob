import { useInfiniteQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/AuthProvider";
import { apiRequest } from "@/lib/api";
import type { ReelPage, ReelTopic } from "@/lib/reels";

/** Approved reels, newest first, loaded a page at a time. Signed-in only, like the rest of the API. */
export const useReelsFeed = (topic: ReelTopic | null) => {
  const { status } = useAuth();
  return useInfiniteQuery({
    queryKey: ["reels", topic ?? "all"],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (topic) query.set("topic", topic);
      if (pageParam) query.set("cursor", pageParam);
      const suffix = query.toString();
      return apiRequest<ReelPage>(`/api/reels${suffix ? `?${suffix}` : ""}`);
    },
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status === "authenticated",
    retry: (count, error) => !(error instanceof Error && "code" in error && error.code === "reels_not_configured") && count < 1,
  });
};
