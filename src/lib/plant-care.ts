/** Shapes of the plant care API (the website's `lib/plant-care.ts`) and the date rules the reminders use. */
import type { Product } from "@/lib/types";

export const MAX_CARE_PLANTS = 30;
const DAY_MS = 86_400_000;

export type CareSource = { title: string; url: string };

export type CareAdvice = {
  light: string;
  humidity: string;
  waterHow: string;
  feedHow: string;
  winterNote: string;
  repot: string;
  petSafety: string;
};

export type CareSchedule = { waterEveryDays: number | null; feedEveryDays: number | null };

export type CarePreview = {
  identified: boolean;
  commonName: string;
  scientificName: string | null;
  health: string;
  summary: string;
  advice: CareAdvice | null;
  schedule: CareSchedule;
  sources: CareSource[];
  products: { product: Product; reason: string }[];
};

export type CarePlant = {
  id: string;
  commonName: string;
  scientificName: string | null;
  nickname: string;
  advice: CareAdvice | null;
  waterEveryDays: number | null;
  feedEveryDays: number | null;
  lastWatered: string;
  lastFed: string | null;
  nextWater: string | null;
  nextFeed: string | null;
  sources: CareSource[];
  products: { product: Product; reason: string }[];
  createdAt: string;
};

export type DueState = "overdue" | "today" | "soon" | "later" | "none";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** How urgent a due date is, by calendar day, relative to `now`. */
export function dueState(due: Date | null, now: Date): DueState {
  if (!due) return "none";
  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY_MS);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return days <= 2 ? "soon" : "later";
}

/** "Due today", "In 3 days", "2 days overdue". */
export function dueText(due: Date | null, now: Date): string {
  const state = dueState(due, now);
  if (!due || state === "none") return "No reminder";
  if (state === "today") return "Due today";
  const days = Math.abs(Math.round((startOfDay(due) - startOfDay(now)) / DAY_MS));
  if (state === "overdue") return days === 1 ? "1 day overdue" : `${days} days overdue`;
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

export const COMMON_WATER_DAYS = [2, 3, 4, 5, 7, 10, 14, 21, 30];
export const COMMON_FEED_DAYS = [14, 21, 30, 45, 60, 90];
export const AGO_OPTIONS = [
  { days: 0, label: "Today" },
  { days: 1, label: "Yesterday" },
  { days: 2, label: "2 days ago" },
  { days: 3, label: "3 days ago" },
  { days: 5, label: "5 days ago" },
  { days: 7, label: "A week ago" },
  { days: 14, label: "2 weeks ago" },
];
