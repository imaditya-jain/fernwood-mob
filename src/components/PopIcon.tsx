import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from "react-native-reanimated";

type Props = { name: React.ComponentProps<typeof Ionicons>["name"]; size: number; color: string; active: boolean };

/** An icon that gives a quick spring "pop" when it becomes active (a like landing, a bookmark being saved). */
export function PopIcon({ name, size, color, active }: Props) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(active);
  useEffect(() => {
    if (active && !was.current && !reduced) {
      scale.value = withSequence(withSpring(1.35, { damping: 8, stiffness: 420 }), withSpring(1, { damping: 12, stiffness: 260 }));
    }
    was.current = active;
  }, [active, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
}
