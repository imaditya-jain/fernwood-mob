import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ProductCard } from "@/components/ProductCard";
import { ErrorState, Loading } from "@/components/QueryState";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { useWishlist } from "@/features/wishlist/WishlistProvider";
import { apiRequest } from "@/lib/api";
import type { Product } from "@/lib/types";
import { CARD_GAP, SCREEN_PADDING } from "@/theme/layout";
import { colors } from "@/theme/tokens";

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { status } = useAuth();
  const { handles } = useWishlist();
  const query = useQuery({
    queryKey: ["wishlist-products", handles.join(",")],
    queryFn: () => apiRequest<{ products: Product[] }>("/api/wishlist/products").then((r) => r.products),
    enabled: status === "authenticated",
    placeholderData: (previous) => previous,
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()} style={{ alignSelf: "flex-start", padding: 12, marginLeft: 8 }}>
        <Ionicons name="chevron-back" size={26} color={colors.forest} />
      </Pressable>
      <View style={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 4 }}>
        <Text variant="eyebrow">Fernwood</Text>
        <Text variant="display" style={{ marginTop: 4 }}>
          Wishlist
        </Text>
      </View>
      {status === "loading" ? (
        <Loading />
      ) : status === "anonymous" ? (
        <SignInPrompt icon="heart-outline" title="Keep your favourites" text="Sign in to save plants and find them again on any device." />
      ) : query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }}>
          <Text variant="title">Nothing saved yet</Text>
          <Text variant="small" style={{ textAlign: "center" }}>
            Tap the heart on any plant to keep it here for later.
          </Text>
          <Button label="Browse plants" onPress={() => router.navigate("/shop")} />
        </View>
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={{ gap: CARD_GAP }}
          contentContainerStyle={{ padding: SCREEN_PADDING, gap: CARD_GAP, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.forest} />}
          renderItem={({ item, index }) => <ProductCard product={item} index={index} />}
        />
      )}
    </View>
  );
}
