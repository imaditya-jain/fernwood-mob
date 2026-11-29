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
import { ShopFilterSheet } from "@/components/ShopFilterSheet";
import { ErrorState, Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { activeFilterCount, applyShopFilters, type LightId, lightBucket, NO_FILTERS, type ShopFilters } from "@/lib/shop-filters";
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
  const [filters, setFilters] = useState<ShopFilters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);

  const categories = useMemo(() => [...new Set((data ?? []).map((p) => p.category).filter(Boolean))], [data]);
  // Category and search narrow the list first; the sheet's filters and sort then apply on top.
  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data ?? []).filter(
      (p) =>
        (!category || p.category === category) &&
        (!needle || `${p.name} ${p.category} ${p.light}`.toLowerCase().includes(needle)),
    );
  }, [data, query, category]);
  const products = useMemo(() => applyShopFilters(searched, filters), [searched, filters]);
  const lightAvailable = useMemo(() => [...new Set(searched.map((p) => lightBucket(p.light)).filter((b): b is LightId => b !== null))], [searched]);
  const filterCount = activeFilterCount(filters);
  const sorted = filters.sort !== "featured";

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + AVATAR_BAND }}>
      <View style={{ paddingHorizontal: SCREEN_PADDING, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Animated.View entering={FadeInDown.delay(60).duration(420)} style={{ flex: 1 }}>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filterCount > 0 ? `Sort and filter, ${filterCount} on` : "Sort and filter"}
          onPress={() => setSheet(true)}
          style={[styles.filterButton, (filterCount > 0 || sorted) && { backgroundColor: colors.forest }]}
        >
          <Ionicons name="options-outline" size={22} color={filterCount > 0 || sorted ? colors.cream : colors.forest} />
          {filterCount > 0 ? (
            <View style={styles.badge}>
              <Text variant="small" style={{ color: colors.cream, fontSize: 11, lineHeight: 14, fontFamily: fonts.bodySemibold }}>
                {filterCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>
      {categories.length > 0 ? (
        <Animated.View entering={FadeInDown.delay(120).duration(420)} style={{ marginTop: 10, marginBottom: 2 }}>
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
          ListHeaderComponent={
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 20 }}>
              <Text variant="small">{products.length} {products.length === 1 ? "product" : "products"}</Text>
              {filterCount > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear filters" hitSlop={10} onPress={() => setFilters(NO_FILTERS)}>
                  <Text variant="small" style={{ color: colors.clay, fontFamily: fonts.bodySemibold }}>Clear filters</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: "center", gap: 6 }}>
              <Text variant="title">Nothing matches</Text>
              <Text variant="small" style={{ textAlign: "center" }}>Try another word or clear the filters.</Text>
              {filterCount > 0 ? (
                <Pressable accessibilityRole="button" onPress={() => setFilters(NO_FILTERS)} style={{ minHeight: 44, justifyContent: "center" }}>
                  <Text variant="body" style={{ color: colors.forest, textDecorationLine: "underline" }}>Clear filters</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
        />
      )}
      <ShopFilterSheet
        visible={sheet}
        filters={filters}
        lightAvailable={lightAvailable}
        countFor={(draft) => applyShopFilters(searched, draft).length}
        onApply={setFilters}
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filterButton: { width: 48, height: 48, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  badge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.clay, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 18,
    paddingHorizontal: 14,
    ...shadow.soft,
  },
  input: { flex: 1, minHeight: 46, fontFamily: fonts.body, fontSize: 16, color: colors.text },
});
