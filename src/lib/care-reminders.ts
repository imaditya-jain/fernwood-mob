import type { CarePlant } from "@/lib/plant-care";

/** Reminders go out at this local hour. */
export const REMINDER_HOUR = 9;
/** How many repeats of each task are scheduled ahead (they are renewed whenever the app opens or a task is done). */
const OCCURRENCES = 3;
/** iOS keeps at most 64 pending local notifications; stay below it. */
export const MAX_PENDING = 60;
const DAY_MS = 86_400_000;

export type PlannedReminder = {
  /** Stable id: plant, task and which occurrence. */
  id: string;
  date: Date;
  title: string;
  body: string;
  plantId: string;
  task: "water" | "feed";
};

const atHour = (day: Date, hour: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);

/** The first moment a reminder may fire: today at 9:00 if that is still ahead, otherwise tomorrow at 9:00. */
function firstSlot(now: Date): Date {
  const today = atHour(now, REMINDER_HOUR);
  return today.getTime() > now.getTime() ? today : atHour(new Date(now.getTime() + DAY_MS), REMINDER_HOUR);
}

/**
 * Works out which local notifications should exist: for every plant task with an interval, the next due day and the
 * following repeats (as if it is done on time; finishing a task reschedules). Overdue tasks are reminded at the next
 * 9:00. Sorted by time and capped, so the phone never holds more than it allows.
 */
export function planReminders(plants: CarePlant[], now: Date): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  for (const plant of plants) {
    const name = plant.nickname || plant.commonName;
    const tasks = [
      { task: "water" as const, due: plant.nextWater, every: plant.waterEveryDays, verb: "water" },
      { task: "feed" as const, due: plant.nextFeed, every: plant.feedEveryDays, verb: "feed" },
    ];
    for (const { task, due, every, verb } of tasks) {
      if (!due || !every) continue;
      const earliest = firstSlot(now);
      const dueDay = atHour(new Date(due), REMINDER_HOUR);
      const first = dueDay.getTime() < earliest.getTime() ? earliest : dueDay;
      for (let n = 0; n < OCCURRENCES; n += 1) {
        const day = new Date(first.getTime() + n * every * DAY_MS);
        const date = atHour(day, REMINDER_HOUR);
        if (date.getTime() <= now.getTime()) continue;
        planned.push({
          id: `care-${plant.id}-${task}-${n}`,
          date,
          title: task === "water" ? `Time to water ${name}` : `Time to feed ${name}`,
          body:
            n === 0 && dueDay.getTime() < earliest.getTime()
              ? `${name} is overdue. Give it a ${verb === "water" ? "drink" : "feed"} today.`
              : `${name} is due for a ${verb === "water" ? "drink" : "feed"} today.`,
          plantId: plant.id,
          task,
        });
      }
    }
  }
  return planned.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_PENDING);
}
