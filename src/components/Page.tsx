import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

import { useLayout } from "@/theme/responsive";

/**
 * Keeps reading content a comfortable width on tablets (centered column) while phones use the full width.
 * Wide layouts are built as separate designs (panes, grids); this is only for single-column pages.
 */
export function Page({ children, maxWidth = 720, style }: { children: ReactNode; maxWidth?: number; style?: StyleProp<ViewStyle> }) {
  const { isTablet } = useLayout();
  return <View style={[{ flex: 1, width: "100%", alignSelf: "center" }, isTablet ? { maxWidth } : null, style]}>{children}</View>;
}
