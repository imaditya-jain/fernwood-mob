import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { type ColorValue, Platform, View } from "react-native";

import { useLayout } from "@/theme/responsive";
import { GlassTabBar } from "@/components/GlassTabBar";
import { HeaderAvatar } from "@/components/HeaderAvatar";
import { DynamicIsland } from "@/components/DynamicIsland";

import { useCart } from "@/features/cart/CartProvider";
import { colors, fonts } from "@/theme/tokens";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const tab = (title: string, icon: IconName, focused: IconName) => ({
  title,
  tabBarIcon: ({ color, focused: isFocused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons name={isFocused ? focused : icon} size={size} color={typeof color === "string" ? color : colors.forest} />
  ),
});

export default function TabsLayout() {
  const { cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  const { railWidth } = useLayout();
  return (
    <View style={{ flex: 1 }}>
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      // A light tick on every tab press, as on a native tab bar.
      screenListeners={{ tabPress: () => void Haptics.selectionAsync() }}
      screenOptions={{
        headerShown: false,
        // Inactive tabs stop rendering, and switching tabs cross-fades instead of cutting.
        freezeOnBlur: true,
        sceneStyle: { paddingLeft: railWidth },
        animation: "fade",
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: Platform.OS === "ios" ? 88 : 68,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab("Home", "leaf-outline", "leaf")} />
      <Tabs.Screen name="shop" options={tab("Shop", "storefront-outline", "storefront")} />
      <Tabs.Screen name="reels" options={tab("Reels", "play-circle-outline", "play-circle")} />
      <Tabs.Screen
        name="cart"
        options={{
          ...tab("Cart", "bag-outline", "bag"),
          ...(count > 0 ? { tabBarBadge: count } : {}),
          tabBarBadgeStyle: { backgroundColor: colors.clay, color: colors.cream, fontFamily: fonts.bodySemibold },
        }}
      />
      <Tabs.Screen name="account" options={tab("Account", "person-outline", "person")} />
    </Tabs>
    <HeaderAvatar />
    <DynamicIsland />
    </View>
  );
}
