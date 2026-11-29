import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { colors, radius } from "@/theme/tokens";

const TRAVEL = 74;

/**
 * A looping demonstration laid over the first card: a hand drags it right ("Like"), back, then left ("Pass"), so
 * nobody has to guess that the cards can be swiped. It disappears at the first touch. With the phone's
 * reduce-motion setting on, the hand stays still and the two arrows carry the message.
 */
export function SwipeGuide() {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    const move = (to: number) => withTiming(to, { duration: 650, easing: Easing.inOut(Easing.quad) });
    x.value = withRepeat(withSequence(withDelay(500, move(TRAVEL)), withDelay(250, move(0)), withDelay(250, move(-TRAVEL)), withDelay(250, move(0))), -1, false);
  }, [reduced, x]);

  const hand = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotate: `${interpolate(x.value, [-TRAVEL, 0, TRAVEL], [-14, 0, 14])}deg` }] }));
  const likeLabel = useAnimatedStyle(() => ({ opacity: reduced ? 1 : interpolate(x.value, [10, TRAVEL], [0.35, 1], "clamp") }));
  const passLabel = useAnimatedStyle(() => ({ opacity: reduced ? 1 : interpolate(x.value, [-TRAVEL, -10], [1, 0.35], "clamp") }));

  return (
    <View pointerEvents="none" style={styles.scrim} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.row}>
        <Animated.View style={[styles.label, passLabel]}>
          <Ionicons name="arrow-back" size={18} color={colors.cream} />
          <Text variant="small" style={styles.labelText}>PASS</Text>
        </Animated.View>
        <Animated.View style={[styles.label, likeLabel]}>
          <Text variant="small" style={styles.labelText}>LIKE</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.cream} />
        </Animated.View>
      </View>
      <Animated.View style={[styles.hand, hand]}>
        <Ionicons name="hand-left" size={46} color={colors.cream} />
      </Animated.View>
      <Text variant="body" style={{ color: colors.cream, textAlign: "center", marginTop: 12 }}>
        Swipe the card
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(26,44,22,0.55)", borderRadius: radius.xl },
  row: { position: "absolute", top: 36, left: 20, right: 20, flexDirection: "row", justifyContent: "space-between" },
  label: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.18)", borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  labelText: { color: colors.cream, fontWeight: "700", letterSpacing: 1.2 },
  hand: { width: 84, height: 84, borderRadius: 42, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
});
