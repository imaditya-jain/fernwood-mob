import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { colors, radius } from "@/theme/tokens";

const PROMOS = {
  gardener: { eyebrow: "Gardener visits", title: "Too busy to garden? We'll come to you.", text: "Regular visits to water, feed and prune, on a plan that suits you.", href: "/gardener", cta: "See gardener plans" },
  wholesale: { eyebrow: "Wholesale", title: "Planting for a business or a project?", text: "Trade pricing for cafés, offices, landscapers and resellers.", href: "/wholesale", cta: "Apply for wholesale" },
} as const;

/** A quiet card between posts that points to the services that bring repeat customers. */
export function PromoCard({ kind }: { kind: keyof typeof PROMOS }) {
  const router = useRouter();
  const promo = PROMOS[kind];
  return (
    <View style={{ backgroundColor: colors.forestDeep, borderRadius: radius.xl, padding: 20, gap: 8 }}>
      <Text variant="eyebrow" style={{ color: colors.sage }}>
        {promo.eyebrow}
      </Text>
      <Text variant="title" style={{ color: colors.cream, fontSize: 21 }}>
        {promo.title}
      </Text>
      <Text variant="small" style={{ color: colors.sageLight }}>
        {promo.text}
      </Text>
      <View style={{ marginTop: 6 }}>
        <Button label={promo.cta} variant="light" onPress={() => router.push(promo.href)} />
      </View>
    </View>
  );
}
