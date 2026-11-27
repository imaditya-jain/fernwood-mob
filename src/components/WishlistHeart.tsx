import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { Glass } from "@/components/Glass";
import { useWishlist } from "@/features/wishlist/WishlistProvider";
import { colors } from "@/theme/tokens";

/** Heart that saves a plant. Visitors who are not signed in are taken to sign in first. */
export function WishlistHeart({ handle, name, style, size = 40 }: { handle: string; name: string; style?: StyleProp<ViewStyle>; size?: number }) {
  const { has, toggle } = useWishlist();
  const router = useRouter();
  const saved = has(handle);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      hitSlop={6}
      onPress={async () => {
        if (!(await toggle(handle))) router.push("/auth/login");
      }}
      style={[{ width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <Glass intensity={45} style={[styles.base, { borderRadius: size / 2 }]}>
        <Ionicons name={saved ? "heart" : "heart-outline"} size={size * 0.52} color={saved ? colors.clay : colors.forest} />
      </Glass>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flex: 1, alignItems: "center", justifyContent: "center" },
});
