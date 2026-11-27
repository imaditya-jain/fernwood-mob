import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from "@/theme/layout";
import { useLayout } from "@/theme/responsive";

/** Bottom padding that keeps the last item of a tab screen clear of the floating tab bar (none needed beside a rail). */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  const { isTablet } = useLayout();
  return isTablet ? bottom + 24 : TAB_BAR_HEIGHT + TAB_BAR_MARGIN * 2 + bottom;
}
