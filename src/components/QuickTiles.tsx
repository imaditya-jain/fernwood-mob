import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";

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
  motion: "twinkle" | "pulse" | "wobble";
};

const TILES: readonly Tile[] = [
  { href: "/plant-finder", icon: "sparkles", label: "Plant finder", hint: "Swipe to find your match", gradient: ["#e9e8d0", "#cfd5b6"], ink: colors.forest, chip: colors.card, accent: colors.clay, motion: "twinkle" },
  { href: "/doctor", icon: "medkit", label: "Plant doctor", hint: "Snap a photo, get a plan", gradient: ["#f3e6cb", "#e6cfa6"], ink: colors.forest, chip: colors.card, accent: colors.clay, motion: "pulse" },
  { href: "/gifts", icon: "gift", label: "Gifts", hint: "Plants and fresh bouquets", gradient: ["#3d5233", "#1f3319"], ink: colors.cream, chip: "rgba(250,243,229,0.18)", accent: colors.cream, motion: "wobble" },
];

/** Each icon has its own small, endless motion: a twinkle, a heartbeat or a gift-box wobble. Still with reduce-motion. */
function LiveIcon({ tile, delay }: { tile: Tile; delay: number }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    const loop = (to: number, ms: number) => withSequence(withTiming(to, { duration: ms, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: ms, easing: Easing.inOut(Easing.quad) }));
    v.value = withDelay(delay, withRepeat(loop(1, tile.motion === "wobble" ? 420 : 900), -1));
  }, [reduced, v, delay, tile.motion]);
  const icon = useAnimatedStyle(() => {
    if (tile.motion === "twinkle") return { transform: [{ scale: 1 + v.value * 0.18 }, { rotate: `${v.value * 12}deg` }] };
    if (tile.motion === "pulse") return { transform: [{ scale: 1 + v.value * 0.14 }] };
    return { transform: [{ rotate: `${(v.value - 0.5) * 16}deg` }] };
  });
  const halo = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - v.value), transform: [{ scale: 1 + v.value * 0.7 }] }));
  return (
    <View style={styles.iconWrap}>
      <Animated.View style={[styles.halo, { backgroundColor: tile.accent }, halo]} />
      <View style={[styles.chip, { backgroundColor: tile.chip }]}>
        <Animated.View style={icon}>
          <Ionicons name={tile.icon} size={20} color={tile.accent} />
        </Animated.View>
      </View>
    </View>
  );
}

/** The three shortcuts under the hero: equal-height tinted cards, an oversized watermark icon and a live icon. */
export function QuickTiles({ maxWidth }: { maxWidth?: number }) {
  const router = useRouter();
  return (
    <View style={[styles.row, maxWidth ? { maxWidth, alignSelf: "center", width: "100%" } : null]}>
      {TILES.map((tile, index) => (
        <Animated.View key={tile.href} entering={FadeInDown.delay(120 + index * 90).duration(500).springify().damping(18)} style={styles.cell}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${tile.label}. ${tile.hint}`}
            onPress={() => router.push(tile.href)}
            style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.96 }] }]}
          >
            <LinearGradient colors={tile.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <Ionicons name={tile.icon} size={92} color={tile.ink} style={styles.watermark} />
            <LiveIcon tile={tile} delay={index * 350} />
            <View style={{ gap: 3 }}>
              <Text variant="body" style={{ color: tile.ink, fontFamily: fonts.bodySemibold, fontSize: 15, lineHeight: 19 }}>
                {tile.label}
              </Text>
              <Text variant="small" style={{ color: tile.ink, opacity: 0.75, fontSize: 12, lineHeight: 16 }}>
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
  row: { flexDirection: "row", gap: 10, paddingHorizontal: 20, alignItems: "stretch" },
  cell: { flex: 1 },
  tile: { flex: 1, minHeight: 148, borderRadius: radius.xl, padding: 14, justifyContent: "space-between", overflow: "hidden", ...shadow.soft },
  watermark: { position: "absolute", right: -18, bottom: -16, opacity: 0.1, transform: [{ rotate: "-14deg" }] },
  iconWrap: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  halo: { position: "absolute", width: 44, height: 44, borderRadius: 16 },
  chip: { width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
