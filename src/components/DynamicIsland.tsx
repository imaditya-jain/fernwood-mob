import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Pressable, useWindowDimensions, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCart } from "@/features/cart/CartProvider";
import { useUnreadCount } from "@/features/notifications/useUnreadCount";
import { colors, fonts } from "@/theme/tokens";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const COLLAPSED = { width: 140, height: 40, radius: 20 } as const;
const EXPANDED_HEIGHT = 128;
const SPRING = { damping: 20, stiffness: 230, mass: 0.7 } as const;

/**
 * A small black pill at the top of the tab screens, inspired by the iPhone's Dynamic Island. Tap it and it
 * grows into a quick menu: share to Pulse, your posts, wishlist, order updates and the cart. On phones that have the
 * hardware island it sits exactly over it, so the menu appears to grow out of the device itself.
 */
export function DynamicIsland() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { status } = useAuth();
  const { cart } = useCart();
  const unread = useUnreadCount();
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);

  const cartCount = cart?.totalQuantity ?? 0;
  const hasHardwareIsland = insets.top >= 51;
  // Phones without a hardware island (Samsung and most Android): sit just BELOW the status bar, where a tap is not
  // competing with the system's pull-down gesture, instead of inside it.
  const top = hasHardwareIsland ? 11 : insets.top + 6;
  const expandedWidth = Math.min(screenWidth - 32, 360);

  // Everything below runs on the UI thread and nothing is mounted or unmounted mid-animation, so the pill
  // never waits for React: the layers cross-fade while the shape springs open.
  const shape = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [COLLAPSED.width, expandedWidth]),
    height: interpolate(progress.value, [0, 1], [COLLAPSED.height, EXPANDED_HEIGHT]),
    borderRadius: interpolate(progress.value, [0, 1], [COLLAPSED.radius, 30]),
  }));
  const restingLayer = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP) }));
  const menuLayer = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.45, 0.9], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.9, 1]) }],
  }));
  const scrim = useAnimatedStyle(() => ({ opacity: progress.value * 0.4 }));

  const toggle = (next: boolean) => {
    setOpen(next);
    progress.value = withSpring(next ? 1 : 0, SPRING);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (next) AccessibilityInfo.announceForAccessibility("Quick menu open");
  };

  const go = (href: Href) => {
    toggle(false);
    router.push(href);
  };

    const items: { icon: IconName; label: string; href: Href; badge?: number; accent?: boolean }[] = [
    { icon: "search", label: "Search", href: { pathname: "/shop", params: { focus: String(Date.now()) } } },
    { icon: "videocam-outline", label: "My posts", href: "/reel/mine" },
    { icon: "heart-outline", label: "Wishlist", href: "/wishlist" },
    { icon: "notifications-outline", label: "Updates", href: "/notifications", badge: unread },
  ];

  return (
    <>
      <Animated.View
        pointerEvents={open ? "auto" : "none"}
        style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#000000", zIndex: 40 }, scrim]}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Close quick menu" accessible={open} onPress={() => toggle(false)} style={{ flex: 1 }} />
      </Animated.View>
      <View pointerEvents="box-none" style={{ position: "absolute", top, left: 0, right: 0, alignItems: "center", zIndex: 50 }}>
        <Animated.View style={[{ backgroundColor: "#000000", overflow: "hidden" }, shape]}>
          <Animated.View pointerEvents={open ? "none" : "auto"} style={[{ position: "absolute", top: 0, left: 0, right: 0, height: COLLAPSED.height }, restingLayer]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open quick menu"
              hitSlop={{ top: 10, bottom: 14, left: 24, right: 24 }}
              accessible={!open}
              onPress={() => toggle(true)}
              style={{ height: COLLAPSED.height, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <Ionicons name="leaf" size={14} color={colors.sage} />
              <Text variant="small" style={{ color: colors.cream, fontFamily: fonts.bodyMedium, fontSize: 12 }}>
                {cartCount > 0 ? `${cartCount} in cart` : status === "authenticated" ? "Fernwood" : "Welcome"}
              </Text>
            </Pressable>
          </Animated.View>
          <Animated.View
            pointerEvents={open ? "auto" : "none"}
            style={[{ position: "absolute", top: 0, left: 0, width: expandedWidth, height: EXPANDED_HEIGHT, justifyContent: "center", paddingHorizontal: 10 }, menuLayer]}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {items.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  accessibilityLabel={item.badge ? `${item.label}, ${item.badge}` : item.label}
                  accessible={open}
                  onPress={() => go(item.href)}
                  style={{ width: 72, alignItems: "center", gap: 6, paddingVertical: 6 }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: item.accent ? colors.clay : "#1c1c1e", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name={item.icon} size={22} color={colors.cream} />
                    {item.badge ? (
                      <View style={{ position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.clay, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                        <Text variant="small" style={{ color: colors.cream, fontSize: 10, lineHeight: 12, fontWeight: "700" }}>
                          {item.badge > 9 ? "9+" : item.badge}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text variant="small" style={{ color: colors.cream, fontSize: 11 }} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Animated.View>
        </Animated.View>
      </View>
    </>
  );
}
