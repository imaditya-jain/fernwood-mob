import {
  loadNotifications,
  type NotificationResponse,
} from "@/features/push/notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

import { useAuth } from "@/features/auth/AuthProvider";
import {
  clearCareReminders,
  syncCareReminders,
} from "@/features/care/reminders";
import { useCarePlants } from "@/features/care/useCare";

/**
 * Keeps this phone's local care reminders in step with the person's plants (on open, whenever the plants change and
 * when the app returns to the foreground), removes them on sign-out, and opens "My plants" when one is tapped.
 * Renders nothing.
 */
export function CareReminderSync() {
  const { status } = useAuth();
  const plants = useCarePlants();
  const router = useRouter();
  const data = plants.data;

  useEffect(() => {
    if (status === "anonymous")
      void clearCareReminders().catch(() => undefined);
  }, [status]);

  useEffect(() => {
    if (!data) return;
    void syncCareReminders(data);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncCareReminders(data);
    });
    return () => subscription.remove();
  }, [data]);

  useEffect(() => {
    const open = (response: NotificationResponse | null) => {
      if (response?.notification.request.content.data?.["kind"] === "care")
        router.push("/care");
    };
    let subscription: { remove: () => void } | undefined;
    let cancelled = false;
    void loadNotifications().then((Notifications) => {
      if (!Notifications || cancelled) return;
      try {
        subscription =
          Notifications.addNotificationResponseReceivedListener(open);
      } catch {
        subscription = undefined;
      }
      void Notifications.getLastNotificationResponseAsync()
        .then(open)
        .catch(() => undefined);
    });
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [router]);

  return null;
}
