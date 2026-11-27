import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { formatPrice } from "@/lib/format";
import { REEL_LIMITS } from "@/lib/reels";
import { useProducts } from "@/lib/shopify/hooks";
import { colors, fonts, radius } from "@/theme/tokens";

/** Pick up to four shop products to link to a post. Used when creating and when editing. */
export function ProductPicker({ selected, onChange, visible, onClose }: { selected: string[]; onChange: (handles: string[]) => void; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { data } = useProducts();
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const list = (data ?? []).filter((product) => !term || product.name.toLowerCase().includes(term));
  const toggle = (handle: string) => {
    if (selected.includes(handle)) onChange(selected.filter((h) => h !== handle));
    else if (selected.length < REEL_LIMITS.productLinks) onChange([...selected, handle]);
    else Alert.alert("That's the limit", `You can link up to ${REEL_LIMITS.productLinks} products.`);
  };
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 }}>
          <Text variant="title">Link products ({selected.length}/{REEL_LIMITS.productLinks})</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Done" hitSlop={12} onPress={onClose}>
            <Text variant="body" style={{ color: colors.forest, fontWeight: "600" }}>
              Done
            </Text>
          </Pressable>
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search the shop"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search the shop"
          style={{ marginHorizontal: 20, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.body, color: colors.text, borderWidth: 1, borderColor: colors.border }}
        />
        <ScrollView contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
          {list.map((product) => {
            const on = selected.includes(product.slug);
            return (
              <Pressable
                key={product.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={product.name}
                onPress={() => toggle(product.slug)}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: on ? colors.forest : "transparent" }}
              >
                <Image source={{ uri: product.image }} style={{ width: 56, height: 56, borderRadius: radius.sm }} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text variant="body" numberOfLines={1} style={{ fontWeight: "600" }}>
                    {product.name}
                  </Text>
                  <Text variant="small">{formatPrice(product.price)}</Text>
                </View>
                <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? colors.forest : colors.muted} />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
