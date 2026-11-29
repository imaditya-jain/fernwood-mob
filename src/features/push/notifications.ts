import type * as NotificationsModule from "expo-notifications";

export type NotificationsApi = typeof NotificationsModule;
export type NotificationResponse = NotificationsModule.NotificationResponse;

let loading: Promise<NotificationsApi | null> | null = null;

/**
 * Loads expo-notifications the first time something needs it, not while the app's JavaScript is still being set up.
 * The package reads native values (through expo-application) the moment it is imported; doing that during a reload or
 * a dev-client launch can hit a native context that is being torn down ("The ExpoContext ... is closed"), which used
 * to take the whole app down at start-up. Loaded here, a failure is just "notifications unavailable" and the rest of
 * the app keeps working. The foreground display rule is set once, on first load.
 */
export function loadNotifications(): Promise<NotificationsApi | null> {
  loading ??= import("expo-notifications")
    .then((module) => {
      module.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      return module;
    })
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}
