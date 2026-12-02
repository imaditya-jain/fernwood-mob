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
  /** Reminders stop after this moment; `null` = no end (older plans, or plans made on the website). */
  remindUntil: string | null;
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

/** Feeding is often weeks apart, so its "last fed" choices reach further back. */
export const FEED_AGO_OPTIONS = [
  ...AGO_OPTIONS,
  { days: 30, label: "A month ago" },
  { days: 60, label: "2 months ago" },
];

/** How long reminders run. "Custom" lets the person pick a number of months in this range (the server allows up to ~2 years). */
export const REMIND_PRESETS = [
  { months: 3, label: "3 months" },
  { months: 6, label: "6 months" },
  { months: 12, label: "1 year" },
] as const;
export const CUSTOM_MONTHS = { min: 1, max: 24 } as const;
export const DEFAULT_REMIND_MONTHS = 6;

/**
 * The end of a reminder period of `months` starting today: the same calendar day that many months later, at the end of
 * that day. A day that the target month does not have (31 Jan + 1 month) becomes that month's last day.
 */
export function remindUntilFrom(now: Date, months: number): Date {
  const year = now.getFullYear();
  const month = now.getMonth() + months;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(now.getDate(), lastDay), 23, 59, 0, 0);
}

/** "12 Jun 2027". */
export const shortDate = (date: Date) =>
  `${date.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getMonth()]} ${date.getFullYear()}`;

export type CareTask = "water" | "feed";

/** A plant's tasks that have both an interval and a next due date. */
export function plantTasks(plant: CarePlant): { task: CareTask; due: Date; every: number }[] {
  const tasks: { task: CareTask; due: string | null; every: number | null }[] = [
    { task: "water", due: plant.nextWater, every: plant.waterEveryDays },
    { task: "feed", due: plant.nextFeed, every: plant.feedEveryDays },
  ];
  return tasks.flatMap(({ task, due, every }) => (due && every ? [{ task, due: new Date(due), every }] : []));
}

/**
 * The days a task falls on, as local midnights: from its due day (an overdue task counts from `first` instead, i.e.
 * "do it now"), then every `every` days (as if done on time; marking it done moves the series), up to and including
 * `last`. Calendar-day arithmetic, so daylight-saving changes never shift a day. Capped at `max` days.
 */
export function taskDays(due: Date, every: number, first: Date, last: Date, max: number): Date[] {
  const start = startOfDay(due) < startOfDay(first) ? first : due;
  const days: Date[] = [];
  let day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (day.getTime() <= last.getTime() && days.length < max) {
    days.push(day);
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + every);
  }
  return days;
}

/** Local-day key ("2026-12-02") used to group calendar events. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export type CareEvent = { plantId: string; name: string; task: CareTask };

/**
 * Every watering and feeding between `from` and `to` (inclusive, by day) for the calendar, grouped by day. Each plant
 * stops at its own reminder end. Overdue tasks appear today.
 */
export function careEvents(plants: CarePlant[], now: Date, from: Date, to: Date): Map<string, CareEvent[]> {
  const events = new Map<string, CareEvent[]>();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const plant of plants) {
    const until = plant.remindUntil ? new Date(plant.remindUntil) : null;
    const last = until && until.getTime() < to.getTime() ? until : to;
    const name = plant.nickname || plant.commonName;
    for (const { task, due, every } of plantTasks(plant)) {
      for (const day of taskDays(due, every, today, last, 1000)) {
        if (day.getTime() < startOfDay(from)) continue;
        const key = dayKey(day);
        events.set(key, [...(events.get(key) ?? []), { plantId: plant.id, name, task }]);
      }
    }
  }
  return events;
}
