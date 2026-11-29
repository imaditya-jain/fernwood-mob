import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { memo, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { WishlistHeart } from "@/components/WishlistHeart";
import { useCart } from "@/features/cart/CartProvider";
import { formatPrice } from "@/lib/format";
import { isGift } from "@/lib/gift";
import type { Product } from "@/lib/types";
import { colors, radius, shadow } from "@/theme/tokens";

/** Cards that have already fanned in this session. A card scrolled away and back, or a revisited tab, stays still. */
const entered = new Set<string>();

function ProductCardView({ product, width, index = 0 }: { product: Product; width?: number; index?: number }) {
  const { add } = useCart();
  const router = useRouter();
  const press = useSharedValue(1);
  const firstTime = !entered.has(product.id);
  useEffect(() => {
    entered.add(product.id);
  }, [product.id]);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    // The entrance animation and the press-scale transform live on separate views: Reanimated would overwrite
    // a `transform` that shares a view with a layout/entering animation.
    <Animated.View entering={firstTime ? FadeInDown.delay(Math.min(index, 8) * 45).duration(380) : undefined} style={width ? { width } : { flex: 1 }}>
    <Animated.View style={[{ flex: 1 }, pressStyle]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`View ${product.name}`}
        onPress={() => router.push({ pathname: "/product/[handle]", params: { handle: product.slug } })}
        onPressIn={() => (press.value = withSpring(0.97, { damping: 18, stiffness: 320 }))}
        onPressOut={() => (press.value = withSpring(1, { damping: 16, stiffness: 260 }))}
        style={styles.card}
      >
        <View>
          <Image
            source={{ uri: product.image }}
            style={styles.image}
            contentFit="cover"
            transition={250}
            recyclingKey={product.id}
          />
          <WishlistHeart handle={product.slug} name={product.name} size={36} style={{ position: "absolute", right: 10, top: 10 }} />
          {product.badge ? (
            <Glass tint="dark" intensity={40} style={[styles.badge, product.badge === "Sale" && styles.badgeSale]}>
              <Text variant="small" style={styles.badgeText}>
                {product.badge.toUpperCase()}
              </Text>
            </Glass>
          ) : null}
          {product.inStock && product.variantId && !isGift(product) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add to cart: ${product.name}`}
              hitSlop={12}
              onPress={() => void add(product.variantId as string)}
              style={({ pressed }) => [styles.quickAdd, pressed && { transform: [{ scale: 0.9 }] }]}
            >
              <Ionicons name="add" size={22} color={colors.cream} />
            </Pressable>
          ) : null}
          {!product.inStock ? (
            <View style={styles.soldOut}>
              <Text variant="small" style={{ color: colors.cream }}>
                SOLD OUT
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.info}>
          <Text variant="small" numberOfLines={1} style={{ textTransform: "uppercase", letterSpacing: 1.4, fontSize: 11, color: colors.moss }}>
            {product.category}
          </Text>
          <Text variant="title" numberOfLines={2} style={{ fontSize: 17, lineHeight: 22, marginTop: 2, minHeight: 44 }}>
            {product.name}
          </Text>
          <View style={styles.priceRow}>
            <Text variant="body" style={{ fontWeight: "600", color: colors.forest }}>
              {formatPrice(product.price)}
            </Text>
            {product.compareAtPrice !== undefined ? (
              <Text variant="small" style={{ textDecorationLine: "line-through" }}>
                {formatPrice(product.compareAtPrice)}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
    </Animated.View>
  );
}

export const ProductCard = memo(ProductCardView);

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.card, borderRadius: radius.xl, padding: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.soft },
  image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.sand, borderRadius: radius.lg },
  info: { flex: 1, paddingHorizontal: 8, paddingTop: 12, paddingBottom: 6, justifyContent: "space-between" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 },
  badge: {
    position: "absolute",
    left: 10,
    top: 10,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  badgeSale: { backgroundColor: "rgba(191,98,61,0.82)" },
  badgeText: { color: colors.cream, fontSize: 10, letterSpacing: 1.2 },
  quickAdd: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  soldOut: {
    position: "absolute",
    left: 10,
    bottom: 10,
    backgroundColor: "rgba(37,50,30,0.75)",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
});
