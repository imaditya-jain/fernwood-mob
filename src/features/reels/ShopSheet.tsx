import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { formatPrice } from "@/lib/format";
import type { ReelProduct } from "@/lib/reels";
import { colors, radius } from "@/theme/tokens";

/** The products the author linked to this reel. Opens over the reel so the video keeps its place. */
export function ShopSheet({ products, visible, onClose }: { products: ReelProduct[]; visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: "rgba(26,44,22,0.45)" }} onPress={onClose} />
      <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: insets.bottom + 16, maxHeight: "65%" }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 10 }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 }}>
          <Text variant="title">Shop this reel</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.forest} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
          {products.map((product) => (
            <Pressable
              key={product.handle}
              accessibilityRole="link"
              accessibilityLabel={`View ${product.name}`}
              onPress={() => {
                onClose();
                router.push({ pathname: "/product/[handle]", params: { handle: product.handle } });
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.cream, borderRadius: radius.md, padding: 10 }}
            >
              <Image source={{ uri: product.image }} style={{ width: 64, height: 64, borderRadius: radius.sm }} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text variant="body" numberOfLines={2} style={{ fontWeight: "600" }}>
                  {product.name}
                </Text>
                <Text variant="small">{product.inStock ? formatPrice(product.price) : "Sold out"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}
