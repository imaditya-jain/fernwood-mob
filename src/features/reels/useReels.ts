import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/AuthProvider";
import { apiRequest, publicRequest } from "@/lib/api";
import type { ReelPage, ReelTopic, StoryGroup } from "@/lib/reels";

/** Reads work for guests and members alike; a member's request carries their token so "liked" is right. */
export const readReels = <T,>(signedIn: boolean, path: string): Promise<T> =>
  signedIn ? apiRequest<T>(path) : publicRequest<T>(path, "GET");

/**
 * The home feed: people you follow come first, then everyone else (the server ranks it). Public reels and posts
 * can be watched without an account.
 */
export const useReelsFeed = (topic: ReelTopic | null, format: "post" | "reel" | null = null) => {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return useInfiniteQuery({
    queryKey: ["reels", topic ?? "all", format ?? "mixed", signedIn],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (topic) query.set("topic", topic);
      if (format) query.set("format", format);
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

/** The Drops tray: live stories grouped by author. Public; a member's request also says which they have watched. */
export const useStories = () => {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return useQuery({
    queryKey: ["stories", signedIn],
    queryFn: () => readReels<{ groups: StoryGroup[] }>(signedIn, "/api/reels/stories").then((result) => result.groups),
    enabled: status !== "loading",
    staleTime: 60_000,
    retry: false,
  });
};

/** The member's Vault: saved posts and reels that are still live, newest save first. */
export const useSaved = () => {
  const { status } = useAuth();
  return useInfiniteQuery({
    queryKey: ["reels-saved"],
    queryFn: ({ pageParam }) => apiRequest<ReelPage>(`/api/reels/saved${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ""}`),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status === "authenticated",
  });
};
