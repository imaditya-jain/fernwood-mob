import type { Tabs } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from "@/theme/layout";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

const SPRING = { damping: 20, stiffness: 260, mass: 0.7 } as const;

/** A floating, frosted tab bar with a pill that glides to the selected tab. */
export function GlassTabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const barWidth = width - TAB_BAR_MARGIN * 2;
  const itemWidth = barWidth / state.routes.length;
  const index = useSharedValue(state.index);

  useEffect(() => {
    index.value = withSpring(state.index, SPRING);
  }, [state.index, index]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: index.value * itemWidth }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_MARGIN }]}>
      <Glass intensity={70} style={[styles.bar, { width: barWidth }]}>
        <Animated.View pointerEvents="none" style={[styles.pill, { width: itemWidth - 10 }, pill]} />
        {state.routes.map((route, i) => {
          const { options } = descriptors[route.key] as (typeof descriptors)[string];
          const focused = state.index === i;
          const label = typeof options.title === "string" ? options.title : route.name;
          const color = focused ? colors.forest : colors.muted;
          const badge = options.tabBarBadge;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.item}
            >
              {options.tabBarIcon?.({ focused, color, size: 24 })}
              <Text variant="small" style={{ fontFamily: focused ? fonts.bodySemibold : fonts.bodyMedium, fontSize: 10.5, lineHeight: 13, color }}>
                {label}
              </Text>
              {badge !== undefined && badge !== null && badge !== 0 ? (
                <View style={styles.badge}>
                  <Text variant="small" style={{ color: colors.cream, fontSize: 10, lineHeight: 12, fontFamily: fonts.bodySemibold }}>
                    {badge}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  bar: { height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2, flexDirection: "row", alignItems: "center", ...shadow.soft, shadowOpacity: 0.16, elevation: 8 },
  pill: { position: "absolute", left: 5, top: 7, bottom: 7, borderRadius: radius.pill, backgroundColor: "rgba(49,67,41,0.12)" },
  item: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center", gap: 2 },
  badge: { position: "absolute", top: 8, right: "24%", minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.clay, alignItems: "center", justifyContent: "center" },
});
