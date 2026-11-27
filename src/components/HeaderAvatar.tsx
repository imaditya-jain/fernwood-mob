import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CreateMenu } from "@/components/CreateMenu";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { useLayout } from "@/theme/responsive";
import { colors } from "@/theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A small profile avatar in the top-left corner of every tab. Tap the picture for your account; tap the little "+"
 * around it to post a photo or create a reel.
 */
export function HeaderAvatar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { railWidth } = useLayout();
  const { user, status } = useAuth();
  const [creating, setCreating] = useState(false);
  const scale = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (status !== "authenticated" || !user) return null;
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <>
      <View style={{ position: "absolute", top: insets.top + 8, left: 16 + railWidth, width: 36, height: 36, zIndex: 30 }}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Your account"
          onPressIn={() => (scale.value = withSpring(0.92, { damping: 18, stiffness: 300 }))}
          onPressOut={() => (scale.value = withSpring(1, { damping: 18, stiffness: 300 }))}
          onPress={() => router.navigate("/account")}
          style={[{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.forest, borderWidth: 1.5, borderColor: colors.cream, alignItems: "center", justifyContent: "center" }, press]}
        >
          <Text variant="small" style={{ color: colors.cream, fontWeight: "700", fontSize: 13 }}>
            {initials}
          </Text>
        </AnimatedPressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a post or reel"
          hitSlop={10}
          onPress={() => setCreating(true)}
          style={{ position: "absolute", right: -5, bottom: -5, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.clay, borderWidth: 1.5, borderColor: colors.cream, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="add" size={13} color={colors.cream} />
        </Pressable>
      </View>
      <CreateMenu visible={creating} onClose={() => setCreating(false)} />
    </>
  );
}
