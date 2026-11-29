import { apiRequest } from "@/lib/api";

/** Already reported in this session, so scrolling back and forth never sends the same watch twice. */
const reported = new Set<string>();

/** How long something must stay on screen before it counts as watched (a quick flick past does not). */
export const WATCH_DWELL_MS = 1200;

/**
 * Tells the server a Frame or Flick was watched, so the feed puts watched items last and never serves a watched
 * Flick again. A hint only: a failure is ignored and tried again the next time it is seen.
 */
export function markWatched(reelId: string): void {
  if (reported.has(reelId)) return;
  reported.add(reelId);
  void apiRequest<void>(`/api/reels/${reelId}/view`, { method: "POST" }).catch(
    () => {
      reported.delete(reelId);
    },
  );
}
