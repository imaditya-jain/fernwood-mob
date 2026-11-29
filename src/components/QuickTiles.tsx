import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";

import { Text } from "@/components/Text";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

type Tile = {
  href: "/plant-finder" | "/doctor" | "/gifts";
  icon: "sparkles" | "medkit" | "gift";
  label: string;
  hint: string;
  gradient: readonly [string, string];
  ink: string;
  chip: string;
  accent: string;
};

const TILES: readonly Tile[] = [
  {
    href: "/plant-finder",
    icon: "sparkles",
    label: "Plant finder",
    hint: "Swipe to find your match",
    gradient: ["#e9e8d0", "#cfd5b6"],
    ink: colors.forest,
    chip: colors.card,
    accent: colors.clay,
  },
  {
    href: "/doctor",
    icon: "medkit",
    label: "Plant doctor",
    hint: "Snap a photo, get a plan",
    gradient: ["#f3e6cb", "#e6cfa6"],
    ink: colors.forest,
    chip: colors.card,
    accent: colors.clay,
  },
  {
    href: "/gifts",
    icon: "gift",
    label: "Gifts",
    hint: "Plants and fresh bouquets",
    gradient: ["#3d5233", "#1f3319"],
    ink: colors.cream,
    chip: "rgba(250,243,229,0.18)",
    accent: colors.cream,
  },
];

/** The icon pops in once with a spring when the card appears, then stays calm (no looping, nothing flickers). */
function TileIcon({ tile, delay }: { tile: Tile; delay: number }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    v.value = withDelay(delay, withSpring(1, { damping: 11, stiffness: 140 }));
  }, [reduced, v, delay]);
  const icon = useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [
      { scale: 0.4 + v.value * 0.6 },
      { rotate: `${(1 - v.value) * -25}deg` },
    ],
  }));
  return (
    <View style={[styles.chip, { backgroundColor: tile.chip }]}>
      <Animated.View style={icon}>
        <Ionicons name={tile.icon} size={20} color={tile.accent} />
      </Animated.View>
    </View>
  );
}

/** The three shortcuts under the hero: equal-height tinted cards with a soft watermark icon. They stay still after they appear. */
export function QuickTiles({ maxWidth }: { maxWidth?: number }) {
  const router = useRouter();
  return (
    <View
      style={[
        styles.row,
        maxWidth ? { maxWidth, alignSelf: "center", width: "100%" } : null,
      ]}
    >
      {TILES.map((tile, index) => (
        <Animated.View
          key={tile.href}
          entering={FadeInDown.delay(120 + index * 90)
            .duration(500)
            .springify()
            .damping(18)}
          style={styles.cell}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${tile.label}. ${tile.hint}`}
            onPress={() => router.push(tile.href)}
            style={({ pressed }) => [
              styles.tile,
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <LinearGradient
              colors={tile.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons
              name={tile.icon}
              size={92}
              color={tile.ink}
              style={styles.watermark}
            />
            <TileIcon tile={tile} delay={320 + index * 90} />
            <View style={{ gap: 3 }}>
              <Text
                variant="body"
                style={{
                  color: tile.ink,
                  fontFamily: fonts.bodySemibold,
                  fontSize: 15,
                  lineHeight: 19,
                }}
              >
                {tile.label}
              </Text>
              <Text
                variant="small"
                style={{
                  color: tile.ink,
                  opacity: 0.75,
                  fontSize: 12,
                  lineHeight: 16,
                }}
              >
                {tile.hint}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    alignItems: "stretch",
  },
  cell: { flex: 1 },
  tile: {
    flex: 1,
    minHeight: 148,
    borderRadius: radius.xl,
    padding: 14,
    justifyContent: "space-between",
    overflow: "hidden",
    ...shadow.soft,
  },
  watermark: {
    position: "absolute",
    right: -18,
    bottom: -16,
    opacity: 0.1,
    transform: [{ rotate: "-14deg" }],
  },
  chip: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
