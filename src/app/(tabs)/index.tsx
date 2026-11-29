import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { AmbientLeaf } from "@/components/AmbientLeaf";
import { QuickTiles } from "@/components/QuickTiles";
import { ProductCard } from "@/components/ProductCard";
import { GardenerCard, WholesaleCard } from "@/components/ServiceCards";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { timeOfDayGreeting } from "@/features/intro/greeting";
import { useBestSellers, useCollections } from "@/lib/shopify/hooks";
import {
  AVATAR_BAND,
  CARD_GAP,
  SCREEN_PADDING,
  SECTION_GAP,
} from "@/theme/layout";
import { colors, fonts, radius, shadow } from "@/theme/tokens";
import { useLayout } from "@/theme/responsive";
import { useTabBarSpace } from "@/theme/useTabBarSpace";

const HERO = "https://fernwood-ruby.vercel.app/images/hero-plants.jpg";

function SectionHeader({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text variant="eyebrow">{eyebrow}</Text> : null}
        <Text
          variant="title"
          style={{ fontSize: 26, lineHeight: 32, marginTop: eyebrow ? 4 : 0 }}
        >
          {title}
        </Text>
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={action.onPress}
          style={{ flexDirection: "row", alignItems: "center", gap: 2 }}
        >
          <Text
            variant="small"
            style={{ color: colors.forest, fontFamily: fonts.bodySemibold }}
          >
            {action.label}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.forest} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isTablet } = useLayout();
  // Tablets: a shorter, wider hero and larger cards, so the page reads as a tablet design, not a stretched phone.
  const HERO_HEIGHT = isTablet ? 400 : 520;
  const CARD_W = isTablet ? 250 : 210;
  const { user } = useAuth();
  const collections = useCollections();
  const bestSellers = useBestSellers();
  const tabSpace = useTabBarSpace();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const refreshing = collections.isRefetching || bestSellers.isRefetching;
  const refresh = () => {
    void collections.refetch();
    void bestSellers.refetch();
  };

  // The picture drifts slower than the page and stretches when pulled down: a quiet sense of depth.
  const heroImage = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [-200, 0, HERO_HEIGHT],
          [-100, 0, HERO_HEIGHT * 0.35],
          Extrapolation.CLAMP,
        ),
      },
      {
        scale: interpolate(
          scrollY.value,
          [-200, 0],
          [1.35, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));
  const heroText = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [0, HERO_HEIGHT * 0.55],
      [1, 0],
      Extrapolation.CLAMP,
    ),
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [0, HERO_HEIGHT],
          [0, -40],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const first = user?.firstName;

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <Animated.ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingBottom: tabSpace }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.forest}
          />
        }
      >
        <View style={[styles.hero, { height: HERO_HEIGHT }]}>
          <Animated.View style={[StyleSheet.absoluteFill, heroImage]}>
            <Image
              source={{ uri: HERO }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={400}
            />
          </Animated.View>
          <LinearGradient
            colors={[
              "rgba(26,44,22,0.45)",
              "rgba(26,44,22,0.1)",
              "rgba(26,44,22,0.88)",
            ]}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            style={[
              styles.heroText,
              { paddingTop: insets.top + AVATAR_BAND + 16 },
              isTablet && { paddingHorizontal: 48, paddingBottom: 48 },
              heroText,
            ]}
          >
            <Animated.View
              entering={FadeInDown.duration(700).springify().damping(20)}
            >
              <Text variant="eyebrow" style={{ color: colors.sage }}>
                {first
                  ? `${timeOfDayGreeting()}, ${first}`
                  : "Nursery-grown · delivered with care"}
              </Text>
              <Text
                variant="display"
                style={{
                  color: colors.cream,
                  marginTop: 10,
                  fontSize: isTablet ? 64 : 46,
                  lineHeight: isTablet ? 68 : 50,
                }}
              >
                Let&apos;s go{"\n"}green.
              </Text>
            </Animated.View>
          </Animated.View>
        </View>

        <View style={{ marginTop: SECTION_GAP }}>
          <QuickTiles {...(isTablet ? { maxWidth: 720 } : {})} />
        </View>

        <View
          style={{
            marginTop: SECTION_GAP + 8,
            paddingHorizontal: SCREEN_PADDING,
          }}
        >
          <GardenerCard context="home" />
        </View>

        {collections.data && collections.data.length > 0 ? (
          <View style={{ marginTop: SECTION_GAP + 8 }}>
            <SectionHeader
              eyebrow="Browse"
              title="Shop by collection"
              action={{
                label: "All plants",
                onPress: () => router.navigate("/shop"),
              }}
            />
            <FlatList
              horizontal
              data={collections.data}
              keyExtractor={(item) => item.slug}
              showsHorizontalScrollIndicator={false}
              snapToInterval={CARD_W + CARD_GAP}
              decelerationRate="fast"
              contentContainerStyle={{
                paddingHorizontal: SCREEN_PADDING,
                gap: CARD_GAP,
              }}
              renderItem={({ item }) => (
                <View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    onPress={() => router.navigate("/shop")}
                    style={({ pressed }) => [
                      styles.collection,
                      { width: CARD_W },
                      pressed && { transform: [{ scale: 0.98 }] },
                    ]}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={250}
                    />
                    <LinearGradient
                      colors={["transparent", "rgba(26,44,22,0.78)"]}
                      locations={[0.4, 1]}
                      style={StyleSheet.absoluteFill}
                    />
                    <Glass
                      tint="dark"
                      intensity={30}
                      style={styles.collectionLabel}
                    >
                      <Text
                        variant="title"
                        numberOfLines={1}
                        style={{
                          color: colors.cream,
                          fontSize: 19,
                          lineHeight: 24,
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text
                        variant="small"
                        numberOfLines={1}
                        style={{ color: colors.cream, opacity: 0.85 }}
                      >
                        {item.tagline}
                      </Text>
                    </Glass>
                  </Pressable>
                </View>
              )}
            />
          </View>
        ) : null}

        {bestSellers.data && bestSellers.data.length > 0 ? (
          <View style={{ marginTop: SECTION_GAP + 8 }}>
            <SectionHeader
              eyebrow="Loved by plant parents"
              title="Best sellers"
            />
            <FlatList
              horizontal
              data={bestSellers.data}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: SCREEN_PADDING,
                gap: CARD_GAP,
                paddingBottom: 12,
              }}
              renderItem={({ item, index }) => (
                <ProductCard product={item} width={CARD_W} index={index} />
              )}
            />
          </View>
        ) : null}

        <View
          style={{
            marginTop: SECTION_GAP + 8,
            paddingHorizontal: SCREEN_PADDING,
          }}
        >
          <WholesaleCard />
        </View>

        <View
          style={{
            alignItems: "center",
            marginTop: 40,
            paddingHorizontal: SCREEN_PADDING,
            gap: 6,
          }}
        >
          <Ionicons name="leaf" size={22} color={colors.sage} />
          <Text variant="small" style={{ textAlign: "center" }}>
            Nursery-grown, packed with care, delivered fresh.
          </Text>
        </View>
      </Animated.ScrollView>
      <AmbientLeaf />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  hero: {
    justifyContent: "flex-end",
    overflow: "hidden",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  heroText: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 36,
    flex: 1,
    justifyContent: "flex-end",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 24,
    paddingLeft: 18,
    paddingRight: 8,
    height: 56,
  },
  searchGo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: 14,
  },
  actionIcon: {
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.soft,
  },
  ring: {
    width: 72,
    height: 72,
    borderRadius: 36,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  ringInner: {
    width: "100%",
    height: "100%",
    borderRadius: 33,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: colors.cream,
    backgroundColor: colors.sand,
  },
  collection: {
    height: 320,
    borderRadius: radius.xl,
    overflow: "hidden",
    justifyContent: "flex-end",
    backgroundColor: colors.sand,
    padding: 10,
    ...shadow.soft,
  },
  collectionLabel: {
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tileTall: {
    flex: 1.1,
    minHeight: 250,
    borderRadius: radius.xl,
    padding: 18,
    overflow: "hidden",
    justifyContent: "flex-end",
    ...shadow.card,
  },
  tileSmall: {
    flex: 1,
    borderRadius: radius.xl,
    padding: 16,
    justifyContent: "flex-end",
    minHeight: 118,
    ...shadow.soft,
  },
  watermark: { position: "absolute", right: -40, top: -20, opacity: 0.08 },
  cta: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.cream,
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 36,
    marginTop: 14,
  },
});
