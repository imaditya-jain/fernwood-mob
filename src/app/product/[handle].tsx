import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Glass } from "@/components/Glass";
import { ErrorState, Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { WishlistHeart } from "@/components/WishlistHeart";
import { GiftFields } from "@/features/gifts/GiftFields";
import { useGiftForm } from "@/features/gifts/useGiftForm";
import { isBouquet, isGift } from "@/lib/gift";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/features/cart/CartProvider";
import { BoughtTogether } from "@/components/BoughtTogether";
import { ProductDescription } from "@/components/ProductDescription";
import { useProduct, useProductDescription } from "@/lib/shopify/hooks";
import { useLayout } from "@/theme/responsive";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, radius, shadow } from "@/theme/tokens";

export default function ProductScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(() => refetch());
  const { data: product, isPending, isError, refetch } = useProduct(handle);
  const { add, error } = useCart();
  const description = useProductDescription(handle);
  const { twoPane, width: windowWidth } = useLayout();
  const [failed, setFailed] = useState(false);
  const gift = isGift(product ?? { category: "" });
  const bouquet = isBouquet(product ?? { category: "" });
  const giftForm = useGiftForm(bouquet);

  if (isPending) return <Loading />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!product) {
    return (
      <View style={{ padding: 32 }}>
        <Text variant="title">We couldn&apos;t find that plant</Text>
      </View>
    );
  }

  const details = [
    { label: "Light", value: product.light, icon: "sunny-outline" as const },
    { label: "Size", value: product.size, icon: "resize-outline" as const },
    { label: "Availability", value: product.inStock ? "In stock" : "Sold out", icon: "cube-outline" as const },
  ];

  // Wide screens: the picture fills the left pane for the full height and the details scroll beside it.
  const picture = (
        <View>
          <Image
            source={{ uri: product.image }}
            style={twoPane ? { width: "100%", height: "100%" } : styles.image}
            contentFit="cover"
            transition={300}
          />
          <WishlistHeart handle={product.slug} name={product.name} style={{ position: "absolute", right: 16, top: insets.top + 8 }} size={42} />
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.back, { top: insets.top + 8 }]}
          >
            <Glass intensity={45} style={styles.backGlass}>
              <Ionicons name="chevron-back" size={22} color={colors.forest} />
            </Glass>
          </Pressable>
        </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: twoPane ? "row" : "column", backgroundColor: colors.cream }}>
      <Stack.Screen options={{ headerShown: false }} />
      {twoPane ? (
        <View style={{ width: Math.round(windowWidth * 0.46), backgroundColor: colors.sand }}>
          <View style={{ flex: 1 }}>{picture}</View>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
      <KeyboardAwareScrollView bottomOffset={120} refreshControl={pullRefreshControl(pull)} contentContainerStyle={{ paddingBottom: 160 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {twoPane ? null : picture}
        <Animated.View entering={FadeInDown.duration(500)} style={[styles.sheet, twoPane && { marginTop: 0, padding: 36, paddingTop: insets.top + 48, maxWidth: 640 }]}>
          <Text variant="eyebrow">{product.category}</Text>
          <Text variant="display" style={{ marginTop: 6, fontSize: 32, lineHeight: 36 }}>
            {product.name}
          </Text>
          <View style={styles.priceRow}>
            <Text variant="title" style={{ fontSize: 28 }}>
              {formatPrice(product.price)}
            </Text>
            {product.compareAtPrice !== undefined ? (
              <Text variant="body" style={{ textDecorationLine: "line-through", color: colors.muted }}>
                {formatPrice(product.compareAtPrice)}
              </Text>
            ) : null}
          </View>
          <View style={styles.details}>
            {details.map((detail) => (
              <View key={detail.label} style={styles.detail}>
                <View style={styles.detailIcon}>
                  <Ionicons name={detail.icon} size={17} color={colors.forest} />
                </View>
                <Text variant="small" style={{ marginTop: 10 }}>
                  {detail.label}
                </Text>
                <Text variant="body" style={{ fontSize: 14, lineHeight: 19, marginTop: 2 }}>
                  {detail.value || "—"}
                </Text>
              </View>
            ))}
          </View>
          {gift ? <GiftFields form={giftForm} bouquet={bouquet} /> : null}
          {description.data ? <ProductDescription html={description.data} /> : null}
          {!gift && product.inStock && product.variantId ? (
            <BoughtTogether
              main={{ slug: product.slug, name: product.name, image: product.image, price: product.price, variantId: product.variantId }}
              onAdded={() => router.navigate("/cart")}
            />
          ) : null}
        </Animated.View>
      </KeyboardAwareScrollView>
      <Glass intensity={70} style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {failed && error ? (
          <Text accessibilityRole="alert" variant="small" style={{ color: colors.danger, marginBottom: 8 }}>
            {error}
          </Text>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View>
            <Text variant="small">Price</Text>
            <Text variant="title" style={{ fontSize: 24, lineHeight: 28 }}>
              {formatPrice(product.price)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={product.inStock ? "Add to cart" : "Sold out"}
              accessibilityLabel={product.inStock ? `Add to cart: ${product.name}` : "Sold out"}
              disabled={!product.inStock || !product.variantId}
              onPress={async () => {
                if (!product.variantId) return;
                const attributes = gift ? giftForm.validate() : undefined;
                if (gift && !attributes) return;
                const added = await add(product.variantId, attributes ? { attributes } : undefined);
                setFailed(!added);
                if (added) router.navigate("/cart");
              }}
            />
          </View>
        </View>
      </Glass>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.sand },
  back: {
    position: "absolute",
    left: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  backGlass: { flex: 1, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  sheet: {
    marginTop: -28,
    backgroundColor: colors.cream,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: 24,
  },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 12, marginTop: 10 },
  details: { flexDirection: "row", gap: 10, marginTop: 20 },
  detail: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.soft },
  detailIcon: { width: 32, height: 32, borderRadius: 11, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
});
