import { type CarePlant, type CareTask, plantTasks, taskDays } from "@/lib/plant-care";

/** Reminders go out at this local hour. */
export const REMINDER_HOUR = 9;
/** How far ahead reminders are planned for a plan without an end date. */
const NO_END_HORIZON_DAYS = 365;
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
  task: CareTask;
};

const atHour = (day: Date, hour: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);

/** The first moment a reminder may fire: today at 9:00 if that is still ahead, otherwise tomorrow at 9:00. */
function firstSlot(now: Date): Date {
  const today = atHour(now, REMINDER_HOUR);
  return today.getTime() > now.getTime() ? today : atHour(new Date(now.getTime() + DAY_MS), REMINDER_HOUR);
}

/**
 * Works out which local notifications should exist: for every plant task with an interval, each due day from the next
 * one until the plant's reminder period ends (a year ahead when it has none), as if every task is done on time
 * (finishing a task moves its series, and the list is rebuilt). Overdue tasks are reminded at the next 9:00. The
 * earliest ones across all plants are kept, because the phone holds at most MAX_PENDING; the rest are added as earlier
 * ones fire (the list is rebuilt whenever the app opens).
 */
export function planReminders(plants: CarePlant[], now: Date): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  const earliest = firstSlot(now);
  const horizon = new Date(now.getTime() + NO_END_HORIZON_DAYS * DAY_MS);
  for (const plant of plants) {
    const name = plant.nickname || plant.commonName;
    const until = plant.remindUntil ? new Date(plant.remindUntil) : null;
    const last = until && until.getTime() < horizon.getTime() ? until : horizon;
    for (const { task, due, every } of plantTasks(plant)) {
      const overdue = atHour(due, REMINDER_HOUR).getTime() < earliest.getTime();
      const verb = task === "water" ? "a drink" : "a feed";
      taskDays(due, every, earliest, last, MAX_PENDING).forEach((day, n) => {
        planned.push({
          id: `care-${plant.id}-${task}-${n}`,
          date: atHour(day, REMINDER_HOUR),
          title: task === "water" ? `Time to water ${name}` : `Time to feed ${name}`,
          body: n === 0 && overdue ? `${name} is overdue. Give it ${verb} today.` : `${name} is due for ${verb} today.`,
          plantId: plant.id,
          task,
        });
      });
    }
  }
  return planned.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_PENDING);
}
