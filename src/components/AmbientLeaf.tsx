import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { colors } from "@/theme/tokens";

const KINDS = [
  { name: "leaf" as const, color: colors.sage },
  { name: "leaf" as const, color: colors.moss },
  { name: "flower" as const, color: "#e3a58c" },
  { name: "leaf-outline" as const, color: colors.sage },
] as const;

const DURATION = 11000;

/**
 * One leaf or petal that drifts down the screen now and then, swaying and turning, then fades. It is decoration only:
 * it never takes touches (pointerEvents none), sits at low opacity, appears at most once every ~20 s, and is switched
 * off entirely when the phone's reduce-motion setting is on.
 */
export function AmbientLeaf() {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [round, setRound] = useState(0);
  const progress = useSharedValue(0);
  const kind = KINDS[round % KINDS.length];
  // Start side and sway vary per round so it never looks like a loop.
  const startX = (((round * 137) % 70) / 100) * width + width * 0.08;
  const sway = 26 + (round % 3) * 14;
  const dir = round % 2 === 0 ? 1 : -1;

  useEffect(() => {
    if (reduced) return;
    progress.value = 0;
    const gap = round === 0 ? 2500 : 9000 + ((round * 53) % 9) * 1000;
    progress.value = withDelay(
      gap,
      withTiming(1, { duration: DURATION, easing: Easing.linear }, (done) => {
        if (done) runOnJS(setRound)(round + 1);
      }),
    );
  }, [round, reduced, progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: t <= 0 ? 0 : 0.8 * Math.min(t / 0.12, 1, (1 - t) / 0.18),
      transform: [
        { translateX: Math.sin(t * Math.PI * 3) * sway * dir },
        { translateY: -30 + t * (height + 60) },
        { rotate: `${t * 300 * dir}deg` },
        { rotateX: `${Math.sin(t * Math.PI * 4) * 55}deg` },
      ],
    };
  });

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[{ position: "absolute", left: startX, top: 0 }, style]}
      >
        <Ionicons
          name={kind.name}
          size={round % 2 === 0 ? 30 : 22}
          color={kind.color}
        />
      </Animated.View>
    </View>
  );
}
