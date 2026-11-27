import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { FlatList, Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from "react-native";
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
import { ProductCard } from "@/components/ProductCard";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { useReelsFeed } from "@/features/reels/useReels";
import { timeOfDayGreeting } from "@/features/intro/greeting";
import { useBestSellers, useCollections } from "@/lib/shopify/hooks";
import { AVATAR_BAND, CARD_GAP, SCREEN_PADDING, SECTION_GAP } from "@/theme/layout";
import { colors, fonts, radius, shadow } from "@/theme/tokens";
import { useTabBarSpace } from "@/theme/useTabBarSpace";

const HERO = "https://fernwood-ruby.vercel.app/images/hero-plants.jpg";
const HERO_HEIGHT = 520;
const CARD_W = 210;

const ACTIONS = [
  { href: "/plant-finder", icon: "sparkles-outline", label: "Plant finder" },
  { href: "/doctor", icon: "medkit-outline", label: "Plant doctor" },
  { href: "/gifts", icon: "gift-outline", label: "Gifts" },
  { href: "/gardener", icon: "leaf-outline", label: "Gardener" },
  { href: "/wholesale", icon: "storefront-outline", label: "Wholesale" },
] as const;

function SectionHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text variant="eyebrow">{eyebrow}</Text> : null}
        <Text variant="title" style={{ fontSize: 26, lineHeight: 32, marginTop: eyebrow ? 4 : 0 }}>
          {title}
        </Text>
      </View>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text variant="small" style={{ color: colors.forest, fontFamily: fonts.bodySemibold }}>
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
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const collections = useCollections();
  const bestSellers = useBestSellers();
  const reels = useReelsFeed(null);
  const tabSpace = useTabBarSpace();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const refreshing = collections.isRefetching || bestSellers.isRefetching;
  const refresh = () => {
    void collections.refetch();
    void bestSellers.refetch();
    void reels.refetch();
  };

  // The picture drifts slower than the page and stretches when pulled down: a quiet sense of depth.
  const heroImage = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.value, [-200, 0, HERO_HEIGHT], [-100, 0, HERO_HEIGHT * 0.35], Extrapolation.CLAMP) },
      { scale: interpolate(scrollY.value, [-200, 0], [1.35, 1], Extrapolation.CLAMP) },
    ],
  }));
  const heroText = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, HERO_HEIGHT * 0.55], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, HERO_HEIGHT], [0, -40], Extrapolation.CLAMP) }],
  }));

  const stories = (reels.data?.pages.flatMap((page) => page.reels) ?? []).slice(0, 12);
  const first = user?.firstName;

  return (
    <Animated.ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: tabSpace }}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.forest} />}
    >
      <View style={styles.hero}>
        <Animated.View style={[StyleSheet.absoluteFill, heroImage]}>
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} contentFit="cover" transition={400} />
        </Animated.View>
        <LinearGradient colors={["rgba(26,44,22,0.45)", "rgba(26,44,22,0.1)", "rgba(26,44,22,0.88)"]} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.heroText, { paddingTop: insets.top + AVATAR_BAND + 16 }, heroText]}>
          <Animated.View entering={FadeInDown.duration(700).springify().damping(20)}>
            <Text variant="eyebrow" style={{ color: colors.sage }}>
              {first ? `${timeOfDayGreeting()}, ${first}` : "Nursery-grown · delivered with care"}
            </Text>
            <Text variant="display" style={{ color: colors.cream, marginTop: 10, fontSize: 46, lineHeight: 50 }}>
              Let&apos;s go{"\n"}green.
            </Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(180).duration(600).springify().damping(20)}>
            <Pressable
              accessibilityRole="search"
              accessibilityLabel="Search plants, pots and tools"
              onPress={() => router.navigate({ pathname: "/shop", params: { focus: String(Date.now()) } })}
            >
              <Glass tint="light" intensity={60} style={styles.search}>
                <Ionicons name="search" size={20} color={colors.muted} />
                <Text variant="body" style={{ color: colors.muted, flex: 1 }}>
                  Search plants, pots, tools
                </Text>
                <View style={styles.searchGo}>
                  <Ionicons name="arrow-forward" size={16} color={colors.cream} />
                </View>
              </Glass>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </View>

      <Animated.View entering={FadeInDown.delay(120).duration(500)}>
        <FlatList
          horizontal
          data={ACTIONS}
          keyExtractor={(item) => item.href}
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: SECTION_GAP }}
          contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: 12 }}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={item.label} onPress={() => router.push(item.href)} style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.95 }] }]}>
              <View style={styles.actionIcon}>
                <Ionicons name={item.icon} size={22} color={colors.forest} />
              </View>
              <Text variant="small" style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>
                {item.label}
              </Text>
            </Pressable>
          )}
        />
      </Animated.View>

      {stories.length > 0 ? (
        <Animated.View entering={FadeInDown.delay(160).duration(500)} style={{ marginTop: SECTION_GAP + 8 }}>
          <SectionHeader eyebrow="Community" title="Fresh from gardens" action={{ label: "Watch", onPress: () => router.navigate("/reels") }} />
          <FlatList
            horizontal
            data={stories}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: 14 }}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.format} by ${item.author}`} onPress={() => router.push({ pathname: "/reel/[id]", params: { id: item.id } })} style={{ alignItems: "center", width: 76 }}>
                <LinearGradient colors={[colors.clay, "#e0a84f", colors.moss]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
                  <View style={styles.ringInner}>
                    {item.kind === "image" ? (
                      <Image source={{ uri: item.mediaUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" recyclingKey={item.id} />
                    ) : (
                      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.forest }}>
                        <Ionicons name="play" size={24} color={colors.cream} />
                      </View>
                    )}
                  </View>
                </LinearGradient>
                <Text variant="small" numberOfLines={1} style={{ marginTop: 6, color: colors.text }}>
                  {item.author.split(" ")[0]}
                </Text>
              </Pressable>
            )}
          />
        </Animated.View>
      ) : null}

      {collections.data && collections.data.length > 0 ? (
        <View style={{ marginTop: SECTION_GAP + 8 }}>
          <SectionHeader eyebrow="Browse" title="Shop by collection" action={{ label: "All plants", onPress: () => router.navigate("/shop") }} />
          <FlatList
            horizontal
            data={collections.data}
            keyExtractor={(item) => item.slug}
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_W + CARD_GAP}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: CARD_GAP }}
            renderItem={({ item, index }) => (
              <Animated.View entering={FadeInDown.delay(index * 70).duration(500)}>
                <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => router.navigate("/shop")} style={({ pressed }) => [styles.collection, { width: CARD_W }, pressed && { transform: [{ scale: 0.98 }] }]}>
                  <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
                  <LinearGradient colors={["transparent", "rgba(26,44,22,0.78)"]} locations={[0.4, 1]} style={StyleSheet.absoluteFill} />
                  <Glass tint="dark" intensity={30} style={styles.collectionLabel}>
                    <Text variant="title" numberOfLines={1} style={{ color: colors.cream, fontSize: 19, lineHeight: 24 }}>
                      {item.name}
                    </Text>
                    <Text variant="small" numberOfLines={1} style={{ color: colors.cream, opacity: 0.85 }}>
                      {item.tagline}
                    </Text>
                  </Glass>
                </Pressable>
              </Animated.View>
            )}
          />
        </View>
      ) : null}

      {bestSellers.data && bestSellers.data.length > 0 ? (
        <View style={{ marginTop: SECTION_GAP + 8 }}>
          <SectionHeader eyebrow="Loved by plant parents" title="Best sellers" />
          <FlatList
            horizontal
            data={bestSellers.data}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: CARD_GAP, paddingBottom: 12 }}
            renderItem={({ item, index }) => <ProductCard product={item} width={CARD_W} index={index} />}
          />
        </View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(100).duration(500)} style={{ marginTop: SECTION_GAP + 8, paddingHorizontal: SCREEN_PADDING }}>
        <SectionHeader eyebrow="More from Fernwood" title="Care, gifts and trade" />
        <View style={{ flexDirection: "row", gap: CARD_GAP }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Plant Finder" onPress={() => router.push("/plant-finder")} style={({ pressed }) => [styles.tileTall, pressed && { transform: [{ scale: 0.98 }] }]}>
            <LinearGradient colors={[colors.forestDeep, colors.forest, colors.moss]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <Ionicons name="leaf" size={170} color={colors.cream} style={styles.watermark} />
            <Text variant="eyebrow" style={{ color: colors.sage }}>
              Plant finder
            </Text>
            <Text variant="title" style={{ color: colors.cream, marginTop: 6 }}>
              Swipe your way to your plant
            </Text>
            <View style={styles.cta}>
              <Text variant="small" style={{ color: colors.forestDeep, fontFamily: fonts.bodySemibold }}>
                Start
              </Text>
              <Ionicons name="arrow-forward" size={14} color={colors.forestDeep} />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: CARD_GAP }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Gifts and bouquets" onPress={() => router.push("/gifts")} style={({ pressed }) => [styles.tileSmall, { backgroundColor: "#f4e1d6" }, pressed && { transform: [{ scale: 0.97 }] }]}>
              <Ionicons name="flower-outline" size={26} color={colors.clayDeep} />
              <Text variant="title" style={{ fontSize: 17, lineHeight: 22, marginTop: 10 }}>
                Gifts & bouquets
              </Text>
              <Text variant="small">Nagpur delivery</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Gardener visits" onPress={() => router.push("/gardener")} style={({ pressed }) => [styles.tileSmall, { backgroundColor: colors.sageLight }, pressed && { transform: [{ scale: 0.97 }] }]}>
              <Ionicons name="leaf-outline" size={26} color={colors.forest} />
              <Text variant="title" style={{ fontSize: 17, lineHeight: 22, marginTop: 10 }}>
                Gardener visits
              </Text>
              <Text variant="small">Plans from weekly</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>

      <View style={{ alignItems: "center", marginTop: 40, paddingHorizontal: SCREEN_PADDING, gap: 6 }}>
        <Ionicons name="leaf" size={22} color={colors.sage} />
        <Text variant="small" style={{ textAlign: "center" }}>
          Nursery-grown, packed with care, delivered fresh.
        </Text>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  hero: { height: HERO_HEIGHT, justifyContent: "flex-end", overflow: "hidden", borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  heroText: { paddingHorizontal: SCREEN_PADDING, paddingBottom: 28, flex: 1, justifyContent: "space-between" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 24, paddingLeft: 18, paddingRight: 8, height: 56 },
  searchGo: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  sectionHeader: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: SCREEN_PADDING, marginBottom: 14 },
  action: { alignItems: "center", gap: 8, width: 78 },
  actionIcon: { width: 62, height: 62, borderRadius: 22, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.soft },
  ring: { width: 72, height: 72, borderRadius: 36, padding: 3, alignItems: "center", justifyContent: "center" },
  ringInner: { width: "100%", height: "100%", borderRadius: 33, overflow: "hidden", borderWidth: 2, borderColor: colors.cream, backgroundColor: colors.sand },
  collection: { height: 300, borderRadius: radius.xl, overflow: "hidden", justifyContent: "flex-end", backgroundColor: colors.sand, padding: 10, ...shadow.soft },
  collectionLabel: { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10 },
  tileTall: { flex: 1.1, minHeight: 250, borderRadius: radius.xl, padding: 18, overflow: "hidden", justifyContent: "flex-end", ...shadow.card },
  tileSmall: { flex: 1, borderRadius: radius.xl, padding: 16, justifyContent: "flex-end", minHeight: 118, ...shadow.soft },
  watermark: { position: "absolute", right: -40, top: -20, opacity: 0.08 },
  cta: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.cream, borderRadius: 999, paddingHorizontal: 14, minHeight: 36, marginTop: 14 },
});
