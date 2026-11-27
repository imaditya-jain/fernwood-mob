import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Glass } from "@/components/Glass";
import { colors } from "@/theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The one back button of the app: a small frosted circle (dark glass over green or photos, light on cream). */
export function BackButton({ onPress, onDark = false, style }: { onPress?: () => void; onDark?: boolean; style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const scale = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={10}
      onPressIn={() => (scale.value = withSpring(0.9, { damping: 18, stiffness: 320 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 16, stiffness: 260 }))}
      onPress={() => {
        void Haptics.selectionAsync();
        (onPress ?? (() => router.back()))();
      }}
      style={[{ width: 44, height: 44, borderRadius: 22 }, press, style]}
    >
      <Glass tint={onDark ? "dark" : "light"} intensity={45} style={{ flex: 1, borderRadius: 22, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="chevron-back" size={23} color={onDark ? colors.cream : colors.forest} />
      </Glass>
    </AnimatedPressable>
  );
}
