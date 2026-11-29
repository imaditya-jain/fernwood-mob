import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { LIGHT_BUCKETS, type LightId, NO_FILTERS, PRICE_BANDS, type ShopFilters, SORT_OPTIONS } from "@/lib/shop-filters";
import { colors, fonts, radius } from "@/theme/tokens";

type Props = {
  visible: boolean;
  filters: ShopFilters;
  /** Light bands that at least one product belongs to (others would only lead to an empty list). */
  lightAvailable: readonly LightId[];
  /** How many products a set of filters would show, so the button can say so before it is applied. */
  countFor: (filters: ShopFilters) => number;
  onApply: (filters: ShopFilters) => void;
  onClose: () => void;
};

function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: "center", borderWidth: 1, borderColor: selected ? colors.forest : colors.border, backgroundColor: selected ? colors.forest : colors.card }}
    >
      <Text variant="small" style={{ color: selected ? colors.cream : colors.forest, fontFamily: fonts.bodySemibold }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text variant="eyebrow">{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>
    </View>
  );
}

/** Sort and filters in a bottom sheet. Choices are held as a draft until "Show" is pressed, with the live result count on the button. */
export function ShopFilterSheet({ visible, filters, lightAvailable, countFor, onApply, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(filters);
  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);
  const count = countFor(draft);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close filters" style={{ flex: 1, backgroundColor: "rgba(26,44,22,0.45)" }} onPress={onClose} />
      <View style={{ backgroundColor: colors.cream, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: "82%", paddingBottom: insets.bottom + 12 }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 10 }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 }}>
          <Text variant="title">Sort and filter</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.forest} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 22 }} showsVerticalScrollIndicator={false}>
          <Section title="Sort by">
            {SORT_OPTIONS.map((option) => (
              <Option key={option.id} label={option.label} selected={draft.sort === option.id} onPress={() => setDraft((d) => ({ ...d, sort: option.id }))} />
            ))}
          </Section>

          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: draft.inStockOnly }}
            accessibilityLabel="In stock only"
            onPress={() => setDraft((d) => ({ ...d, inStockOnly: !d.inStockOnly }))}
            style={{ minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 16 }}
          >
            <View>
              <Text variant="body" style={{ fontFamily: fonts.bodySemibold, color: colors.forest }}>
                In stock only
              </Text>
              <Text variant="small">Hide what is sold out</Text>
            </View>
            <ToggleSwitch label="In stock only" value={draft.inStockOnly} onValueChange={(value) => setDraft((d) => ({ ...d, inStockOnly: value }))} />
          </Pressable>

          <Section title="Price">
            {PRICE_BANDS.map((band) => (
              <Option key={band.id} label={band.label} selected={draft.price === band.id} onPress={() => setDraft((d) => ({ ...d, price: d.price === band.id ? null : band.id }))} />
            ))}
          </Section>

          {lightAvailable.length > 0 ? (
            <Section title="Light">
              {LIGHT_BUCKETS.filter((bucket) => lightAvailable.includes(bucket.id)).map((bucket) => (
                <Option key={bucket.id} label={bucket.label} selected={draft.light === bucket.id} onPress={() => setDraft((d) => ({ ...d, light: d.light === bucket.id ? null : bucket.id }))} />
              ))}
            </Section>
          ) : null}
        </ScrollView>
        <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 8 }}>
          <View style={{ flex: 1 }}>
            <Button label="Reset" variant="outline" onPress={() => setDraft(NO_FILTERS)} />
          </View>
          <View style={{ flex: 2 }}>
            <Button
              label={count === 0 ? "No products match" : `Show ${count} ${count === 1 ? "product" : "products"}`}
              disabled={count === 0}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
