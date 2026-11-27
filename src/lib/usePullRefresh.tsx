import * as Haptics from "expo-haptics";
import { useCallback, useRef, useState } from "react";
import { RefreshControl } from "react-native";

import { colors } from "@/theme/tokens";

type Task = () => unknown;

/**
 * Pull-to-refresh for a screen: runs every task (usually the screen's queries' refetch) together and keeps the spinner
 * up until all have finished, whether they succeeded or not. Tasks may be written inline; the latest are always used.
 */
export function usePullRefresh(...tasks: Task[]) {
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef<Task[]>(tasks);
  latest.current = tasks;
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    void Haptics.selectionAsync();
    try {
      await Promise.allSettled(latest.current.map((task) => Promise.resolve(task())));
    } finally {
      setRefreshing(false);
    }
  }, []);
  return { refreshing, onRefresh };
}

/** The app's one pull-to-refresh spinner (forest green). Pass the result of `usePullRefresh`. */
export const pullRefreshControl = (state: { refreshing: boolean; onRefresh: () => void }) => (
  <RefreshControl refreshing={state.refreshing} onRefresh={state.onRefresh} tintColor={colors.forest} colors={[colors.forest]} progressBackgroundColor={colors.card} />
);
