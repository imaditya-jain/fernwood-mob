/** Same limits and shapes as the website's `src/lib/reels.ts` (the server enforces them again). */
export const REEL_LIMITS = {
  imageBytes: 20 * 1024 * 1024,
  videoBytes: 20 * 1024 * 1024,
  videoMaxMs: 30_000,
  captionChars: 300,
  commentChars: 300,
  productLinks: 4,
} as const;

/** Shapes allowed, as width / height: 4:9 (tall) up to 16:9 (wide). 1:1, 4:5, 7:11 and 9:16 all fit. */
export const REEL_ASPECT = { min: 0.44, max: 1.8 } as const;

/** Photos may be any shape; only absurd slivers are refused. */
export const PHOTO_ASPECT = { min: 0.2, max: 5 } as const;

export const REEL_TOPICS = ["gardening", "home-planting", "landscaping"] as const;
export type ReelTopic = (typeof REEL_TOPICS)[number];

export const REEL_TOPIC_LABELS: Record<ReelTopic, string> = {
  gardening: "Gardening",
  "home-planting": "Home planting",
  landscaping: "Landscaping",
};

export type ReelStatus = "uploading" | "pending" | "approved" | "rejected" | "removed";

export type ReelFormat = "story" | "post" | "reel";

export type ReelProduct = {
  handle: string;
  name: string;
  price: number;
  image: string;
  inStock: boolean;
  /** What a cart line is made from; absent when the product cannot be bought from here. */
  variantId?: string;
};

export type Reel = {
  id: string;
  kind: "image" | "video";
  /** Posts (photos) stay; stories and reels disappear 24 hours after they go live. */
  format: ReelFormat;
  /** Opaque public handle of the author, used for profiles and following. */
  authorKey: string;
  /** The viewer's follow state for this author ("none" for guests). */
  followStatus: FollowStatus;
  mediaUrl: string;
  durationMs: number | null;
  /** Width divided by height. */
  aspectRatio: number;
  caption: string;
  topic: ReelTopic;
  author: string;
  mine: boolean;
  likes: number;
  comments: number;
  liked: boolean;
  /** In the viewer's Vault. */
  saved: boolean;
  products: ReelProduct[];
  status: ReelStatus;
  createdAt: string;
  expiresAt: string | null;
};

export type ReelComment = { id: string; text: string; author: string; mine: boolean; createdAt: string };

/** One author's live stories (Drops), oldest first, for the tray and viewer. */
export type StoryGroup = {
  authorKey: string;
  author: string;
  mine: boolean;
  followStatus: FollowStatus;
  allViewed: boolean;
  items: (Reel & { viewed: boolean })[];
};

export type ReelPage = { reels: Reel[]; nextCursor: string | null };

export const REPORT_REASONS = [
  { id: "spam", label: "Spam" },
  { id: "unsafe", label: "Unsafe or inappropriate" },
  { id: "off-topic", label: "Not about plants or gardens" },
  { id: "other", label: "Something else" },
] as const;

export type FollowStatus = "none" | "requested" | "following" | "self";

export type AuthorProfile = {
  key: string;
  name: string;
  isPrivate: boolean;
  followers: number;
  following: number;
  items: number;
  /** Photo posts (they stay until deleted). */
  posts: number;
  /** Reels still inside their 24 hours. */
  reels: number;
  followStatus: FollowStatus;
  canView: boolean;
};

export type FollowRequest = { key: string; name: string; createdAt: string };

/** "Disappears in 5 h" / "in 40 min" for a live reel. */
export function timeLeft(expiresAt: string | null, now = Date.now()): string | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "Disappearing";
  const minutes = Math.round(ms / 60_000);
  return minutes >= 90 ? `Disappears in ${Math.round(minutes / 60)} h` : `Disappears in ${Math.max(1, minutes)} min`;
}
