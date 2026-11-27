import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from "@/theme/layout";
import { RAIL_ITEM_HEIGHT, RAIL_MARGIN, RAIL_PADDING, RAIL_WIDTH, useLayout } from "@/theme/responsive";
import { colors } from "@/theme/tokens";

/** Where the shopper last touched the screen: the leaf starts there, so it leaves from the button they pressed. */
export const lastTouch = { x: 0, y: 0 };

type Listener = () => void;
const listeners = new Set<Listener>();

/** Sends one small leaf from the last touch to the cart tab. Called after a product is really in the cart. */
export const launchLeaf = () => listeners.forEach((listener) => listener());

const cancelListeners = new Set<Listener>();
/** The add failed: the leaf disappears instead of "arriving" at a cart that did not change. */
export const cancelLeaf = () => cancelListeners.forEach((listener) => listener());

const land = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

const SIZE = 26;
const TAB_COUNT = 5;
const CART_TAB_INDEX = 3;

/** One leaf at a time: it flies in an arc to the cart tab, shrinking, then the tab gives a soft tap. */
export function FlyLeafHost() {
  const { width, height } = useWindowDimensions();
  const { isTablet } = useLayout();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(false);
  const progress = useSharedValue(0);
  const origin = useSharedValue({ x: 0, y: 0 });

  const barWidth = width - TAB_BAR_MARGIN * 2;
  const railTop = (height - (insets.top + insets.bottom + RAIL_MARGIN * 2 - 0) - TAB_COUNT * RAIL_ITEM_HEIGHT - RAIL_PADDING * 2) / 2;
  const targetX = isTablet ? RAIL_MARGIN + RAIL_WIDTH / 2 : TAB_BAR_MARGIN + (barWidth / TAB_COUNT) * (CART_TAB_INDEX + 0.5);
  const targetY = isTablet
    ? insets.top + RAIL_MARGIN + railTop + RAIL_PADDING + (CART_TAB_INDEX + 0.5) * RAIL_ITEM_HEIGHT
    : height - insets.bottom - TAB_BAR_MARGIN - TAB_BAR_HEIGHT / 2;

  useEffect(() => {
    const start = () => {
      if (active) return;
      origin.value = { x: lastTouch.x, y: lastTouch.y };
      progress.value = 0;
      setActive(true);
      progress.value = withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }, (finished) => {
        if (finished) {
          runOnJS(setActive)(false);
          // The buzz is the leaf touching the cart tab.
          runOnJS(land)();
        }
      });
    };
    const stop = () => {
      cancelAnimation(progress);
      setActive(false);
    };
    listeners.add(start);
    cancelListeners.add(stop);
    return () => {
      listeners.delete(start);
      cancelListeners.delete(stop);
    };
  }, [active, origin, progress]);

  // Drifts down like an autumn leaf: it lifts a little, then sways side to side (less and less) while it settles
  // onto the cart tab, turning slowly as it goes.
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const sway = Math.sin(p * Math.PI * 3.5) * 22 * (1 - p);
    const x = origin.value.x + (targetX - origin.value.x) * p + sway;
    const y = origin.value.y + (targetY - origin.value.y) * p - Math.sin(Math.PI * Math.min(p * 1.6, 1)) * 38;
    return {
      opacity: p < 0.9 ? 1 : 1 - (p - 0.9) / 0.1,
      transform: [
        { translateX: x - SIZE / 2 },
        { translateY: y - SIZE / 2 },
        { scale: 1.1 - 0.55 * p },
        { rotate: `${Math.sin(p * Math.PI * 3) * 38 + p * 60}deg` },
      ],
    };
  });

  if (!active) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, zIndex: 100 }, style]}>
      <Ionicons name="leaf" size={SIZE} color={colors.moss} />
    </Animated.View>
  );
}
