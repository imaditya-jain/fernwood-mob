import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { useCart } from "@/features/cart/CartProvider";
import { formatPrice } from "@/lib/format";
import { useUpsell } from "@/lib/shopify/hooks";
import type { UpsellItem } from "@/lib/upsell";
import { colors, fonts, radius } from "@/theme/tokens";

type Props = { main: UpsellItem; onAdded: () => void };

/** "Bought together": this plant plus the care items that suit it. Each can be unticked; one tap adds the rest. */
export function BoughtTogether({ main, onAdded }: Props) {
  const suggestions = useUpsell([main.slug]).data?.slice(0, 2) ?? [];
  const { add, busy } = useCart();
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  if (suggestions.length === 0) return null;

  const items = [main, ...suggestions];
  const picked = items.filter((item) => !unticked.has(item.slug));
  const total = picked.reduce((sum, item) => sum + item.price, 0);
  const toggle = (slug: string) =>
    setUnticked((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const addAll = async () => {
    setFailed(false);
    for (const item of picked) {
      if (!(await add(item.variantId))) {
        setFailed(true);
        return;
      }
    }
    onAdded();
  };

  return (
    <View style={styles.card}>
      <Text variant="eyebrow">Bought together</Text>
      <Text variant="title" style={{ marginTop: 4 }}>
        Complete the set
      </Text>
      <View style={{ marginTop: 12, gap: 8 }}>
        {items.map((item) => {
          const on = !unticked.has(item.slug);
          return (
            <Pressable
              key={item.slug}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${item.name}, ${formatPrice(item.price)}`}
              onPress={() => toggle(item.slug)}
              style={[styles.row, on && styles.rowOn]}
            >
              <View style={[styles.box, on && styles.boxOn]}>
                {on ? <Ionicons name="checkmark" size={14} color={colors.cream} /> : null}
              </View>
              <Image source={{ uri: item.image }} style={styles.thumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text variant="body" numberOfLines={1} style={{ fontFamily: fonts.bodySemibold, color: colors.forest }}>
                  {item.name}
                </Text>
                <Text variant="small">
                  {formatPrice(item.price)}
                  {item.slug === main.slug ? " · this plant" : ""}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.footer}>
        <Text variant="small">
          Total for {picked.length} {picked.length === 1 ? "item" : "items"}
        </Text>
        <Text variant="title" style={{ fontSize: 22 }}>
          {formatPrice(total)}
        </Text>
      </View>
      {failed ? (
        <Text accessibilityRole="alert" variant="small" style={{ color: colors.danger, marginBottom: 8 }}>
          Something couldn&apos;t be added. Check your cart and try again.
        </Text>
      ) : null}
      <Button
        label={`Add ${picked.length} to cart`}
        loading={busy}
        disabled={picked.length === 0}
        onPress={() => void addAll()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 28, padding: 18, borderRadius: radius.xl, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cream, minHeight: 64 },
  rowOn: { backgroundColor: colors.sageLight, borderColor: colors.forest },
  box: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  boxOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  thumb: { width: 44, height: 54, borderRadius: radius.md, backgroundColor: colors.sand },
  footer: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginVertical: 14 },
});
