import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { startingVisitPrice, useGardenerService } from "@/features/gardener/useGardener";
import { formatPrice } from "@/lib/format";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

/** Where a service card is shown. The wording follows what the person is doing at that moment. */
export type ServiceContext = "home" | "cart" | "doctor";

const GARDENER_COPY: Record<ServiceContext, { eyebrow: string; title: string; text: string; cta: string }> = {
  home: {
    eyebrow: "Gardener visits",
    title: "A Fernwood gardener, on a schedule",
    text: "We water, feed and prune your plants, monthly, fortnightly or weekly, in Nagpur, Pune and Mumbai.",
    cta: "See gardener plans",
  },
  cart: {
    eyebrow: "Keep them thriving",
    title: "Let a gardener look after your new plants",
    text: "Regular visits to water, feed and prune.",
    cta: "See gardener plans",
  },
  doctor: {
    eyebrow: "Rather not do it yourself?",
    title: "A gardener can care for it on a schedule",
    text: "Watering, feeding and treatment, done for you.",
    cta: "See gardener plans",
  },
};

/**
 * The recurring-revenue service. The price is the real cheapest plan from Shopify; if the service is not bookable
 * (or the price is not available) the card simply leaves the price out, it never states one it does not have.
 */
export function GardenerCard({ context }: { context: ServiceContext }) {
  const router = useRouter();
  const copy = GARDENER_COPY[context];
  const service = useGardenerService();
  // The service is not for sale (draft/unavailable): promoting it would only lead to a "booking opens soon" page.
  if (service.isSuccess && service.data === null) return null;
  const from = startingVisitPrice(service.data);
  const dark = context === "home";
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${copy.title}. ${copy.cta}`}
      onPress={() => router.push("/gardener")}
      style={[styles.card, dark ? styles.dark : styles.light, context !== "home" && { padding: 16 }]}
    >
      <Text variant="eyebrow" style={{ color: dark ? colors.sage : colors.clay }}>
        {copy.eyebrow}
      </Text>
      <Text variant="title" style={{ color: dark ? colors.cream : colors.forest, fontSize: context === "home" ? 24 : 18, lineHeight: context === "home" ? 30 : 24, marginTop: 4 }}>
        {copy.title}
      </Text>
      <Text variant="small" style={{ color: dark ? "rgba(250,243,229,0.8)" : colors.muted, marginTop: 6 }}>
        {copy.text}
        {from !== null ? ` From ${formatPrice(from)} a visit.` : ""}
      </Text>
      <View style={styles.cta}>
        <Text variant="small" style={{ color: dark ? colors.forest : colors.cream, fontFamily: fonts.bodySemibold }}>
          {copy.cta}
        </Text>
        <Ionicons name="arrow-forward" size={15} color={dark ? colors.forest : colors.cream} />
      </View>
    </Pressable>
  );
}

/** The trade channel for cafés, florists, designers and retailers. */
export function WholesaleCard() {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Planting for a business? Apply for wholesale" onPress={() => router.push("/wholesale")} style={[styles.card, styles.light]}>
      <Text variant="eyebrow" style={{ color: colors.clay }}>
        Wholesale
      </Text>
      <Text variant="title" style={{ color: colors.forest, fontSize: 24, lineHeight: 30, marginTop: 4 }}>
        Planting for a business?
      </Text>
      <Text variant="small" style={{ color: colors.muted, marginTop: 6 }}>
        Trade pricing for cafés, florists, designers and retailers. Tell us about your business and we will be in touch.
      </Text>
      <View style={[styles.cta, { backgroundColor: colors.forest }]}>
        <Text variant="small" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>
          Apply for wholesale
        </Text>
        <Ionicons name="arrow-forward" size={15} color={colors.cream} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 22 },
  dark: { backgroundColor: colors.forestDeep, ...shadow.card },
  light: { backgroundColor: colors.sageLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  cta: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.forest, borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 44, marginTop: 14 },
});
