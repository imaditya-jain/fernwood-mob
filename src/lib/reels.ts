/** Same limits and shapes as the website's `src/lib/reels.ts` (the server enforces them again). */
export const REEL_LIMITS = {
  imageBytes: 2 * 1024 * 1024,
  videoBytes: 5 * 1024 * 1024,
  videoMaxMs: 30_000,
  captionChars: 300,
  commentChars: 300,
  productLinks: 4,
} as const;

export const REEL_TOPICS = ["gardening", "home-planting", "landscaping"] as const;
export type ReelTopic = (typeof REEL_TOPICS)[number];

export const REEL_TOPIC_LABELS: Record<ReelTopic, string> = {
  gardening: "Gardening",
  "home-planting": "Home planting",
  landscaping: "Landscaping",
};

export type ReelStatus = "uploading" | "pending" | "approved" | "rejected" | "removed";

export type ReelProduct = { handle: string; name: string; price: number; image: string; inStock: boolean };

export type Reel = {
  id: string;
  kind: "image" | "video";
  mediaUrl: string;
  durationMs: number | null;
  caption: string;
  topic: ReelTopic;
  author: string;
  mine: boolean;
  likes: number;
  comments: number;
  liked: boolean;
  products: ReelProduct[];
  status: ReelStatus;
  createdAt: string;
};

export type ReelComment = { id: string; text: string; author: string; mine: boolean; createdAt: string };

export type ReelPage = { reels: Reel[]; nextCursor: string | null };

export const REPORT_REASONS = [
  { id: "spam", label: "Spam" },
  { id: "unsafe", label: "Unsafe or inappropriate" },
  { id: "off-topic", label: "Not about plants or gardens" },
  { id: "other", label: "Something else" },
] as const;
