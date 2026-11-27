import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from "@/theme/layout";

/** Bottom padding that keeps the last item of a tab screen clear of the floating tab bar. */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + TAB_BAR_MARGIN * 2 + bottom;
}
