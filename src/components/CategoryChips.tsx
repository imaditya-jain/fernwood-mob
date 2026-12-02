import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Pressable, ScrollView } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { SCREEN_PADDING } from "@/theme/layout";
import { colors, fonts, radius } from "@/theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedText = Animated.createAnimatedComponent(Text);

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const on = useSharedValue(active ? 1 : 0);
  const press = useSharedValue(1);
  useEffect(() => {
    on.value = withTiming(active ? 1 : 0, { duration: 260 });
  }, [active, on]);

  const container = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["rgba(49,67,41,0.07)", colors.forest]),
    transform: [{ scale: press.value }],
  }));
  const text = useAnimatedStyle(() => ({ color: interpolateColor(on.value, [0, 1], [colors.forest, colors.cream]) }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPressIn={() => (press.value = withSpring(0.94, { damping: 18, stiffness: 340 }))}
      onPressOut={() => (press.value = withSpring(1, { damping: 16, stiffness: 260 }))}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[{ height: 36, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: "center" }, container]}
    >
      <AnimatedText variant="small" style={[{ fontFamily: fonts.bodySemibold, fontSize: 13 }, text]}>
        {label}
      </AnimatedText>
    </AnimatedPressable>
  );
}

/** Soft filled chips (no outlines): the chosen one fills with forest green, the others stay a quiet tint. */
export function CategoryChips({ names, selected, onSelect }: { names: string[]; selected: string | null; onSelect: (name: string | null) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, flexShrink: 0, height: 42 }}
      contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: 10, alignItems: "center" }}
    >
      {[null, ...names].map((name) => (
        <Chip key={name ?? "all"} label={name ?? "All"} active={name === selected} onPress={() => onSelect(name)} />
      ))}
    </ScrollView>
  );
}
