import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { WishlistHeart } from "@/components/WishlistHeart";
import { useCart } from "@/features/cart/CartProvider";
import { formatPrice } from "@/lib/format";
import type { ReelProduct } from "@/lib/reels";
import { colors, fonts, radius } from "@/theme/tokens";

/** One tagged product: open it, save it to the wishlist or put it in the cart without leaving the post. */
export function ShopRow({ product, onNavigate, dark = false }: { product: ReelProduct; onNavigate?: () => void; dark?: boolean }) {
  const router = useRouter();
  const { add, busy } = useCart();
  const ink = dark ? colors.cream : colors.forest;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: dark ? "rgba(26,44,22,0.6)" : colors.cream, borderRadius: radius.md, padding: 10 }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`View ${product.name}`}
        onPress={() => {
          onNavigate?.();
          router.push({ pathname: "/product/[handle]", params: { handle: product.handle } });
        }}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <Image source={{ uri: product.image }} style={{ width: 56, height: 70, borderRadius: radius.sm }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text variant="body" numberOfLines={2} style={{ fontFamily: fonts.bodySemibold, color: ink, fontSize: 15, lineHeight: 20 }}>
            {product.name}
          </Text>
          <Text variant="small" style={{ color: dark ? colors.sageLight : colors.muted }}>
            {product.inStock ? formatPrice(product.price) : "Sold out"}
          </Text>
        </View>
      </Pressable>
      <WishlistHeart handle={product.handle} name={product.name} size={40} />
      {product.inStock && product.variantId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add to cart: ${product.name}`}
          disabled={busy}
          onPress={() => {
            if (product.variantId) void add(product.variantId);
          }}
          style={{ minHeight: 44, minWidth: 56, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.forest, paddingHorizontal: 16, opacity: busy ? 0.5 : 1 }}
        >
          <Ionicons name="add" size={20} color={colors.cream} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The products the author linked to this post. Opens over it so the video keeps its place. */
export function ShopSheet({ products, visible, onClose }: { products: ReelProduct[]; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: "rgba(26,44,22,0.45)" }} onPress={onClose} />
      <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: insets.bottom + 16, maxHeight: "70%" }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 10 }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 }}>
          <Text variant="title">Shop this</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.forest} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
          {products.map((product) => (
            <ShopRow key={product.handle} product={product} onNavigate={onClose} />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}
