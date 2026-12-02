import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Link } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Glass } from "@/components/Glass";
import { GardenerCard } from "@/components/ServiceCards";
import { Text } from "@/components/Text";
import { useCart } from "@/features/cart/CartProvider";
import { MAX_LINE_QUANTITY } from "@/lib/cart";
import { GARDENER_HANDLE } from "@/lib/gardener";
import { useUpsell } from "@/lib/shopify/hooks";
import { useLayout } from "@/theme/responsive";
import { useTabBarSpace } from "@/theme/useTabBarSpace";
import { AVATAR_BAND } from "@/theme/layout";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, fonts, radius } from "@/theme/tokens";

const money = (amount: string, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(amount));

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(() => refresh());
  const { cart, busy, error, setQuantity, remove, refresh, add } = useCart();
  const upsell = useUpsell(cart?.lines.map((line) => line.slug) ?? []);
  const tabSpace = useTabBarSpace();
  const { twoPane } = useLayout();

  if (!cart || cart.lines.length === 0) {
    return (
      <View style={[styles.screen, styles.empty, { paddingTop: insets.top + AVATAR_BAND }]}>
        <Ionicons name="bag-outline" size={44} color={colors.sage} />
        <Text variant="title" style={{ color: colors.cream, marginTop: 14 }}>
          Your cart is empty
        </Text>
        <Text variant="small" style={{ color: colors.sage, marginTop: 6, textAlign: "center" }}>
          Plants you add will wait for you here.
        </Text>
        <View style={{ marginTop: 22 }}>
          <Link href="/shop" asChild>
            <Button label="Continue shopping" variant="light" />
          </Link>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 + AVATAR_BAND }]}>
      <Text variant="display" style={{ color: colors.cream, paddingHorizontal: 20 }}>
        Your cart
      </Text>
      <View style={{ flex: 1, flexDirection: twoPane ? "row" : "column" }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 24 }} refreshControl={pullRefreshControl(pull)} showsVerticalScrollIndicator={false}>
        {cart.lines.map((line) => (
          <Animated.View
            key={line.id}
            layout={LinearTransition.springify().damping(18)}
            entering={FadeInDown.duration(300)}
            style={styles.line}
          >
            <Image source={{ uri: line.image }} style={styles.thumb} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={2} style={{ color: colors.cream, fontSize: 17, lineHeight: 22 }}>
                {line.name}
              </Text>
              {line.variantTitle ? (
                <Text variant="small" style={{ color: colors.sage }}>
                  {line.variantTitle}
                </Text>
              ) : null}
              <View style={styles.row}>
                <View style={styles.stepper}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease quantity of ${line.name}`}
                    hitSlop={{ top: 4, bottom: 4, left: 4 }}
                    disabled={busy || line.quantity <= 1}
                    onPress={() => void setQuantity(line.id, line.quantity - 1)}
                    style={[styles.stepBtn, (busy || line.quantity <= 1) && { opacity: 0.4 }]}
                  >
                    <Ionicons name="remove" size={18} color={colors.cream} />
                  </Pressable>
                  <Text variant="body" accessibilityLabel={`Quantity ${line.quantity}`} style={styles.qty}>
                    {line.quantity}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Increase quantity of ${line.name}`}
                    hitSlop={{ top: 4, bottom: 4, right: 4 }}
                    disabled={busy || line.quantity >= MAX_LINE_QUANTITY}
                    onPress={() => void setQuantity(line.id, line.quantity + 1)}
                    style={[styles.stepBtn, (busy || line.quantity >= MAX_LINE_QUANTITY) && { opacity: 0.4 }]}
                  >
                    <Ionicons name="add" size={18} color={colors.cream} />
                  </Pressable>
                </View>
                <Text variant="body" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>
                  {money(line.lineTotal, cart.subtotal.currency)}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${line.name}`}
              disabled={busy}
              onPress={() => void remove(line.id)}
              hitSlop={10}
            >
              <Ionicons name="close" size={20} color={colors.sage} />
            </Pressable>
          </Animated.View>
        ))}
        {upsell.data && upsell.data.length > 0 ? (
          <View style={{ marginTop: 6 }}>
            <Text variant="title" style={{ color: colors.cream, fontSize: 18, marginBottom: 10 }}>
              Complete the set
            </Text>
            <View style={{ gap: 10 }}>
              {upsell.data.map((item) => (
                <View key={item.slug} style={styles.suggest}>
                  <Link href={`/product/${item.slug}`} asChild>
                    <Pressable accessibilityRole="link" accessibilityLabel={item.name} style={{ flexDirection: "row", flex: 1, alignItems: "center", gap: 12 }}>
                      <Image source={{ uri: item.image }} style={styles.suggestThumb} contentFit="cover" />
                      <View style={{ flex: 1 }}>
                        <Text variant="body" numberOfLines={1} style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>
                          {item.name}
                        </Text>
                        <Text variant="small" style={{ color: colors.sage }}>
                          {money(String(item.price), cart.subtotal.currency)}
                        </Text>
                      </View>
                    </Pressable>
                  </Link>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Add to cart: ${item.name}`}
                    disabled={busy}
                    onPress={() => void add(item.variantId)}
                    style={[styles.suggestAdd, busy && { opacity: 0.5 }]}
                  >
                    <Text variant="small" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>
                      Add
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        {cart.lines.some((line) => line.slug !== GARDENER_HANDLE) && !cart.lines.some((line) => line.slug === GARDENER_HANDLE) ? (
          <GardenerCard context="cart" />
        ) : null}
      </ScrollView>
      <Glass tint="dark" intensity={50} style={[styles.footer, twoPane ? { width: 380, alignSelf: "flex-start", marginTop: 20, marginRight: 24 } : { marginBottom: tabSpace - 12 }]}>
        {error ? (
          <Text accessibilityRole="alert" variant="small" style={{ color: colors.dangerOnDark, marginBottom: 8 }}>
            {error}
          </Text>
        ) : null}
        <View style={styles.row}>
          <Text variant="small" style={{ color: colors.sage }}>
            Subtotal
          </Text>
          <Text variant="title" style={{ color: colors.cream }}>
            {money(cart.subtotal.amount, cart.subtotal.currency)}
          </Text>
        </View>
        <Text variant="small" style={{ color: colors.sage, marginVertical: 8 }}>
          Shipping and taxes are calculated at checkout.
        </Text>
        <Button
          label="Checkout"
          variant="light"
          loading={busy}
          onPress={() => void WebBrowser.openBrowserAsync(cart.checkoutUrl)}
        />
      </Glass>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest },
  empty: { alignItems: "center", justifyContent: "center", padding: 32 },
  line: { flexDirection: "row", gap: 14, backgroundColor: "rgba(250,243,229,0.08)", borderRadius: radius.xl, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(250,243,229,0.18)" },
  thumb: { width: 84, height: 104, borderRadius: radius.md, backgroundColor: colors.sand },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  stepper: { flexDirection: "row", alignItems: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: "rgba(250,243,229,0.3)" },
  stepBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 24, textAlign: "center", color: colors.cream },
  suggest: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(250,243,229,0.06)", borderRadius: radius.xl, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(250,243,229,0.18)" },
  suggestThumb: { width: 52, height: 64, borderRadius: radius.md, backgroundColor: colors.sand },
  suggestAdd: { minHeight: 44, minWidth: 64, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: "rgba(250,243,229,0.3)", paddingHorizontal: 16 },
  footer: { marginHorizontal: 16, padding: 18, borderRadius: radius.xl },
});
