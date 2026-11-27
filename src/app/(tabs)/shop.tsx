import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { FlatList, RefreshControl, ScrollView, StyleSheet, TextInput, View, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown } from "react-native-reanimated";
import { CategoryChips } from "@/components/CategoryChips";
import { Glass } from "@/components/Glass";
import { useLayout } from "@/theme/responsive";
import { ProductCard } from "@/components/ProductCard";
import { ErrorState, Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { useProducts } from "@/lib/shopify/hooks";
import { useTabBarSpace } from "@/theme/useTabBarSpace";
import { AVATAR_BAND, CARD_GAP, SCREEN_PADDING } from "@/theme/layout";
import { colors, fonts, shadow } from "@/theme/tokens";

export default function ShopScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { columns } = useLayout();
  const cols = columns(180);
  const { data, isPending, isError, refetch, isRefetching } = useProducts();
  const [query, setQuery] = useState("");
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!focus) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [focus]);
  const [category, setCategory] = useState<string | null>(null);

  const categories = useMemo(() => [...new Set((data ?? []).map((p) => p.category).filter(Boolean))], [data]);
  const products = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data ?? []).filter(
      (p) =>
        (!category || p.category === category) &&
        (!needle || `${p.name} ${p.category} ${p.light}`.toLowerCase().includes(needle)),
    );
  }, [data, query, category]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 12 + AVATAR_BAND }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Text variant="eyebrow">Fernwood</Text>
        <Text variant="display" style={{ marginTop: 4 }}>
          Shop all
        </Text>
        <Animated.View entering={FadeInDown.delay(60).duration(420)}>
          <Glass intensity={40} style={styles.search}>
            <Ionicons name="search" size={20} color={colors.muted} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Search plants, pots, tools"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search products"
              returnKeyType="search"
              style={styles.input}
            />
            {query.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery("")}>
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            ) : null}
          </Glass>
        </Animated.View>
      </View>
      {categories.length > 0 ? (
        <Animated.View entering={FadeInDown.delay(120).duration(420)} style={{ marginTop: 16, marginBottom: 4 }}>
          <CategoryChips names={categories} selected={category} onSelect={setCategory} />
        </Animated.View>
      ) : null}
      {isPending ? (
        <Loading />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          key={cols}
          numColumns={cols}
          columnWrapperStyle={{ gap: CARD_GAP }}
          contentContainerStyle={{ padding: SCREEN_PADDING, gap: CARD_GAP, paddingBottom: tabSpace }}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.forest} />}
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: "center" }}>
              <Text variant="title">Nothing matches</Text>
              <Text variant="small">Try another word or clear the filter.</Text>
            </View>
          }
          renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    borderRadius: 22,
    paddingHorizontal: 16,
    ...shadow.soft,
  },
  input: { flex: 1, minHeight: 52, fontFamily: fonts.body, fontSize: 16, color: colors.text },
});
