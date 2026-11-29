import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { startingVisitPrice, useGardenerService } from "@/features/gardener/useGardener";
import { formatPrice } from "@/lib/format";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

/** Where a service card is shown. The wording follows what the person is doing at that moment. */
export type ServiceContext = "home" | "cart" | "doctor";

const COPY: Record<ServiceContext, { eyebrow: string; title: string; text: string }> = {
  home: { eyebrow: "Gardener visits", title: "We care for your plants, on repeat", text: "Watering, feeding and pruning by a Fernwood gardener. Monthly, fortnightly or weekly." },
  cart: { eyebrow: "Keep them thriving", title: "Add a gardener to look after them", text: "Regular visits to water, feed and prune." },
  doctor: { eyebrow: "Rather not do it yourself?", title: "A gardener can care for it for you", text: "Watering, feeding and treatment on a schedule." },
};

/** The arrow gently nudges forward so the button reads as the thing to press (still when reduce-motion is on). */
function NudgeArrow({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    x.value = withRepeat(withSequence(withTiming(4, { duration: 700, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 700, easing: Easing.inOut(Easing.quad) })), -1);
  }, [reduced, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name="arrow-forward" size={16} color={color} />
    </Animated.View>
  );
}

/**
 * The recurring-revenue service. The price is the real cheapest plan from Shopify; if it is not available the card
 * leaves the price out (it never states one it does not have), and if the service is not bookable it is hidden.
 */
export function GardenerCard({ context }: { context: ServiceContext }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const copy = COPY[context];
  const service = useGardenerService();
  if (service.isSuccess && service.data === null) return null;
  const from = startingVisitPrice(service.data);
  const open = () => router.push("/gardener");

  if (context !== "home") {
    return (
      <Animated.View entering={FadeInDown.duration(400)}>
        <Pressable accessibilityRole="link" accessibilityLabel={`${copy.title}. See gardener plans`} onPress={open} style={({ pressed }) => [styles.compact, pressed && { transform: [{ scale: 0.985 }] }]}>
          <LottieView source={require("../../assets/lottie/watering.json")} autoPlay={!reduced} loop={!reduced} {...(reduced ? { progress: 0.4 } : {})} style={styles.compactLottie} />
          <View style={{ flex: 1 }}>
            <Text variant="eyebrow" style={{ color: colors.clay }}>{copy.eyebrow}</Text>
            <Text variant="body" style={{ color: colors.forest, fontFamily: fonts.bodySemibold, marginTop: 2 }}>{copy.title}</Text>
            <Text variant="small" style={{ marginTop: 2 }}>
              {copy.text}
              {from !== null ? ` From ${formatPrice(from)} a visit.` : ""}
            </Text>
          </View>
          <View style={styles.compactGo}>
            <Ionicons name="arrow-forward" size={18} color={colors.cream} />
          </View>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(500)}>
      <Pressable accessibilityRole="link" accessibilityLabel={`${copy.title}. See gardener plans`} onPress={open} style={({ pressed }) => [styles.feature, pressed && { transform: [{ scale: 0.985 }] }]}>
        <Image source={require("../../assets/gardener-card.jpg")} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
        <LinearGradient colors={["rgba(26,44,22,0.15)", "rgba(26,44,22,0.92)"]} locations={[0.1, 0.85]} style={StyleSheet.absoluteFill} />
        <View style={styles.featureTop}>
          <Glass tint="dark" intensity={30} style={styles.pill}>
            <Ionicons name="location-outline" size={13} color={colors.cream} />
            <Text variant="small" style={styles.pillText}>Nagpur · Pune · Mumbai</Text>
          </Glass>
          <LottieView source={require("../../assets/lottie/watering.json")} autoPlay={!reduced} loop={!reduced} {...(reduced ? { progress: 0.4 } : {})} style={styles.featureLottie} />
        </View>
        <View style={styles.featureBody}>
          <Text variant="eyebrow" style={{ color: colors.sage }}>{copy.eyebrow}</Text>
          <Text variant="display" style={{ color: colors.cream, fontSize: 28, lineHeight: 33, marginTop: 6 }}>{copy.title}</Text>
          <Text variant="body" style={{ color: "rgba(250,243,229,0.85)", marginTop: 8 }}>{copy.text}</Text>
          <View style={styles.featureFoot}>
            <View style={styles.cta}>
              <Text variant="body" style={{ color: colors.forest, fontFamily: fonts.bodySemibold }}>See plans</Text>
              <NudgeArrow color={colors.forest} />
            </View>
            {from !== null ? (
              <Text variant="small" style={{ color: colors.cream, fontFamily: fonts.bodyMedium }}>From {formatPrice(from)} a visit</Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The trade channel for cafés, florists, designers and retailers. */
export function WholesaleCard() {
  const router = useRouter();
  const reduced = useReducedMotion();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Planting for a business? Apply for wholesale" onPress={() => router.push("/wholesale")} style={({ pressed }) => [styles.trade, pressed && { transform: [{ scale: 0.985 }] }]}>
      <View style={{ flex: 1 }}>
        <Text variant="eyebrow" style={{ color: colors.clay }}>Wholesale</Text>
        <Text variant="title" style={{ color: colors.forest, fontSize: 22, lineHeight: 28, marginTop: 4 }}>Planting for a business?</Text>
        <Text variant="small" style={{ marginTop: 6 }}>Trade pricing for cafés, florists, designers and retailers.</Text>
        <View style={[styles.cta, { backgroundColor: colors.forest, marginTop: 14 }]}>
          <Text variant="body" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>Apply for wholesale</Text>
          <NudgeArrow color={colors.cream} />
        </View>
      </View>
      <LottieView source={require("../../assets/lottie/trade.json")} autoPlay={!reduced} loop={!reduced} {...(reduced ? { progress: 0.6 } : {})} style={{ width: 96, height: 96 }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  feature: { borderRadius: radius.xl, overflow: "hidden", minHeight: 380, justifyContent: "space-between", backgroundColor: colors.forestDeep, ...shadow.card },
  featureTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: 14 },
  featureLottie: { width: 110, height: 110, marginTop: -8, marginRight: -6 },
  featureBody: { padding: 22, paddingTop: 0 },
  featureFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, gap: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, overflow: "hidden" },
  pillText: { color: colors.cream, fontFamily: fonts.bodyMedium, fontSize: 12.5 },
  cta: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: colors.cream, borderRadius: radius.pill, paddingHorizontal: 20, minHeight: 48 },
  compact: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.xl, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.soft },
  compactLottie: { width: 64, height: 64 },
  compactGo: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  trade: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.sageLight, borderRadius: radius.xl, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
