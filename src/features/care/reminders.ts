import { Platform } from "react-native";

import {
  loadNotifications,
  type NotificationsApi,
} from "@/features/push/notifications";
import { planReminders } from "@/lib/care-reminders";
import type { CarePlant } from "@/lib/plant-care";
import { colors } from "@/theme/tokens";

const CHANNEL = "care";
const isCare = (request: { identifier: string }) =>
  request.identifier.startsWith("care-");

/**
 * Android needs a channel before it shows a notification. Some environments (Expo Go on certain devices, a
 * half-initialised native module) refuse the call, so a refusal is swallowed: reminders then simply use the default channel.
 */
async function ensureChannel(Notifications: NotificationsApi): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Plant care reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: colors.forest,
    });
  } catch {
    // Not fatal: see above.
  }
}

/** True when reminders may be shown. Asks once (with the system prompt) only when `ask` is set. */
export async function reminderPermission(ask: boolean): Promise<boolean> {
  try {
    const Notifications = await loadNotifications();
    if (!Notifications) return false;
    await ensureChannel(Notifications);
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === "granted") return true;
    if (!ask || !existing.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).status === "granted";
  } catch {
    // The notification module is unavailable here: treat it as "reminders are off" rather than crashing a screen.
    return false;
  }
}

/** Removes every care reminder from this phone (signing out, or no plants left). */
export async function clearCareReminders(): Promise<void> {
  try {
    const Notifications = await loadNotifications();
    if (!Notifications) return;
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      pending
        .filter(isCare)
        .map((request) =>
          Notifications.cancelScheduledNotificationAsync(request.identifier),
        ),
    );
  } catch {
    // Nothing to clear when the module is unavailable.
  }
}

/**
 * Makes the phone's scheduled care reminders match the plants: old care reminders are dropped and the planned ones are
 * scheduled again (other notifications are left alone). Without permission nothing is scheduled. Never throws: a
 * reminder is a convenience and must not break a screen.
 */
export async function syncCareReminders(
  plants: CarePlant[],
  now = new Date(),
): Promise<void> {
  try {
    if (!(await reminderPermission(false))) return;
    await clearCareReminders();
    const Notifications = await loadNotifications();
    if (!Notifications) return;
    for (const reminder of planReminders(plants, now)) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: {
          title: reminder.title,
          body: reminder.body,
          data: {
            kind: "care",
            plantId: reminder.plantId,
            task: reminder.task,
          },
          ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.date,
          ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}),
        },
      });
    }
  } catch {
    // Scheduling failed (permission revoked, OS limit): the care screen still shows what is due.
  }
}
