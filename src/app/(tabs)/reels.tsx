import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { Fragment, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { FrameCard } from "@/features/reels/FrameCard";
import { PromoCard } from "@/features/reels/PromoCard";
import { ReelItem } from "@/features/reels/ReelItem";
import { StoryTray } from "@/features/reels/StoryTray";
import { StoryViewer } from "@/features/reels/StoryViewer";
import { useReelsFeed, useSaved, useStories } from "@/features/reels/useReels";
import { ApiError } from "@/lib/api";
import { COMMUNITY, FORMAT_LABEL } from "@/lib/community-names";
import type { Reel } from "@/lib/reels";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { AVATAR_BAND, SCREEN_PADDING } from "@/theme/layout";
import { useLayout } from "@/theme/responsive";
import { colors, fonts, radius } from "@/theme/tokens";
import { useTabBarSpace } from "@/theme/useTabBarSpace";

const TABS = [
  { id: "frames", label: COMMUNITY.post.many },
  { id: "flicks", label: COMMUNITY.reel.many },
  { id: "vault", label: COMMUNITY.saved },
] as const;
type Tab = (typeof TABS)[number]["id"];
/** A promo card follows every eighth post, alternating between the two services that bring repeat customers. */
const PROMO_EVERY = 8;

type Viewable = { item: unknown; isViewable: boolean };

function Message({ icon, title, text, action }: { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; text: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={30} color={colors.forest} />
      </View>
      <Text variant="title" style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text variant="small" style={{ textAlign: "center", maxWidth: 280 }}>
        {text}
      </Text>
      {action ? (
        <View style={{ marginTop: 8 }}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const notReady = (error: unknown) => error instanceof ApiError && (error.code === "reels_not_configured" || error.status === 404);

function Frames() {
  const feed = useReelsFeed(null, "post");
  const pull = usePullRefresh(() => feed.refetch());
  const tabSpace = useTabBarSpace();
  // Frames are photos. A server that does not know the `format` filter yet answers with everything, so videos are skipped here too.
  const items = (feed.data?.pages.flatMap((page) => page.reels) ?? []).filter((reel) => reel.kind === "image" && reel.format !== "story");
  if (notReady(feed.error)) return <Message icon="images-outline" title={`${COMMUNITY.section} is almost here`} text="We're getting the garden community ready. Check back soon." />;
  if (feed.isError) return <Message icon="cloud-offline-outline" title={`We couldn't load ${COMMUNITY.post.many}`} text="Check your connection and try again." action={{ label: "Try again", onPress: () => void feed.refetch() }} />;
  if (feed.isPending) return <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />;
  if (items.length === 0) return <Message icon="leaf-outline" title={`No ${COMMUNITY.post.many} yet`} text="Be the first to share your garden, balcony or landscaping project." />;
  return (
    <FlatList
      refreshControl={pullRefreshControl(pull)}
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: SCREEN_PADDING, gap: 16, paddingBottom: tabSpace + 24 }}
      showsVerticalScrollIndicator={false}
      onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()}
      onEndReachedThreshold={1.2}
      renderItem={({ item, index }) => (
        <Fragment>
          <FrameCard reel={item} />
          {(index + 1) % PROMO_EVERY === 0 ? <View style={{ marginTop: 16 }}><PromoCard kind={Math.floor(index / PROMO_EVERY) % 2 === 0 ? "gardener" : "wholesale"} /></View> : null}
        </Fragment>
      )}
    />
  );
}

function Flicks({ active }: { active: boolean }) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { isTablet, contentWidth } = useLayout();
  const focused = useIsFocused() && active;
  const [height, setHeight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const feed = useReelsFeed(null, "reel");
  const pull = usePullRefresh(() => feed.refetch());
  const reels = (feed.data?.pages.flatMap((page) => page.reels) ?? []).filter((reel) => reel.kind === "video" && reel.format !== "story");
  const onViewable = useCallback(({ viewableItems }: { viewableItems: Viewable[] }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first && typeof first.item === "object" && first.item && "id" in first.item) setActiveId(String(first.item.id));
  }, []);
  const current = activeId ?? reels[0]?.id ?? null;

  if (notReady(feed.error)) return <Message icon="play-circle-outline" title={`${COMMUNITY.section} is almost here`} text="We're getting the garden community ready. Check back soon." />;
  if (feed.isError) return <Message icon="cloud-offline-outline" title={`We couldn't load ${COMMUNITY.reel.many}`} text="Check your connection and try again." action={{ label: "Try again", onPress: () => void feed.refetch() }} />;
  if (feed.isPending) return <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />;
  if (reels.length === 0) return <Message icon="videocam-outline" title={`No ${COMMUNITY.reel.many} right now`} text={`${COMMUNITY.reel.many} last 24 hours, so check back soon.`} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.forestDeep }} onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
      {height > 0 ? (
        <FlatList
          refreshControl={pullRefreshControl(pull)}
          style={isTablet ? { width: Math.min(contentWidth, Math.round(height * 0.62)), alignSelf: "center" } : undefined}
          data={reels}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          windowSize={3}
          maxToRenderPerBatch={2}
          initialNumToRender={1}
          viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
          onViewableItemsChanged={onViewable}
          onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()}
          onEndReachedThreshold={1.5}
          renderItem={({ item }) => <ReelItem reel={item} height={height} active={focused && item.id === current} muted={muted} onToggleMute={() => setMuted((value) => !value)} bottomInset={isTablet ? 28 : tabSpace - 28} topInset={insets.top} />}
        />
      ) : null}
    </View>
  );
}

function Vault() {
  const router = useRouter();
  const { status } = useAuth();
  const saved = useSaved();
  const tabSpace = useTabBarSpace();
  const items: Reel[] = saved.data?.pages.flatMap((page) => page.reels) ?? [];
  if (status !== "authenticated") return <Message icon="bookmark-outline" title={`Your ${COMMUNITY.saved}`} text="Save the posts you love and the plants in them wait here until you are ready to buy." action={{ label: "Sign in", onPress: () => router.push("/auth/login") }} />;
  if (saved.isPending) return <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />;
  if (notReady(saved.error)) return <Message icon="bookmark-outline" title={`${COMMUNITY.saved} is almost here`} text="We're getting it ready. Check back soon." />;
  if (saved.isError) return <Message icon="cloud-offline-outline" title={`We couldn't load your ${COMMUNITY.saved}`} text="Check your connection and try again." action={{ label: "Try again", onPress: () => void saved.refetch() }} />;
  if (items.length === 0) return <Message icon="bookmark-outline" title="Nothing saved yet" text="Tap the bookmark on any post to keep it here." />;
  return (
    <FlatList
      data={items}
      numColumns={2}
      keyExtractor={(item) => item.id}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={{ padding: SCREEN_PADDING, gap: 12, paddingBottom: tabSpace + 24 }}
      showsVerticalScrollIndicator={false}
      onEndReached={() => saved.hasNextPage && !saved.isFetchingNextPage && void saved.fetchNextPage()}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${FORMAT_LABEL[item.format]} by ${item.author}${item.caption ? `: ${item.caption}` : ""}`}
          onPress={() => router.push({ pathname: "/reel/[id]", params: { id: item.id } })}
          style={{ flex: 1, aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.sand }}
        >
          <Image source={{ uri: item.mediaUrl }} style={{ flex: 1 }} contentFit="cover" />
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: "rgba(26,44,22,0.6)" }}>
            <Text variant="small" numberOfLines={1} style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>
              {item.author}
            </Text>
            <Text variant="small" style={{ color: colors.sageLight }}>
              {FORMAT_LABEL[item.format]}
              {item.products.length > 0 ? ` · ${item.products.length} to shop` : ""}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

/** Pulse: Drops on top, then Frames, Flicks and the member's Vault. Commerce is always one tap away. */
export default function PulseScreen() {
  const insets = useSafeAreaInsets();
  const { status } = useAuth();
  const stories = useStories();
  const { tab: requested } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === requested) ? (requested as Tab) : "frames");
  // Arriving from "Your Vault" in the account list while Pulse is already mounted.
  useEffect(() => {
    if (TABS.some((t) => t.id === requested)) setTab(requested as Tab);
  }, [requested]);
  const [open, setOpen] = useState<number | null>(null);
  const [watched, setWatched] = useState<ReadonlySet<string>>(new Set());
  const markViewed = useCallback((id: string) => setWatched((current) => (current.has(id) ? current : new Set(current).add(id))), []);
  const groups = stories.data ?? [];
  const storiesOff = notReady(stories.error);

  if (status === "loading") return <View style={{ flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.forest} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + AVATAR_BAND + 4 }}>
      <View style={{ paddingHorizontal: SCREEN_PADDING, gap: 14, paddingBottom: 12 }}>
        <View>
          <Text variant="eyebrow">Community</Text>
          <Text variant="display" style={{ marginTop: 2 }}>
            {COMMUNITY.section}
          </Text>
        </View>
        {storiesOff ? null : stories.isPending ? <View style={{ height: 96 }} /> : <StoryTray groups={groups} watched={watched} onOpen={setOpen} />}
        <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: radius.pill, backgroundColor: "rgba(155,171,138,0.3)" }}>
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setTab(t.id)}
                style={{ flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.forest : "transparent" }}
              >
                <Text variant="small" style={{ color: on ? colors.cream : colors.forest, fontFamily: fonts.bodySemibold }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ flex: 1 }}>
        {tab === "frames" ? <Frames /> : null}
        {tab === "flicks" ? <Flicks active /> : null}
        {tab === "vault" ? <Vault /> : null}
      </View>
      {open !== null && groups.length > 0 ? <StoryViewer groups={groups} start={open} watched={watched} onClose={() => setOpen(null)} onViewed={markViewed} /> : null}
    </View>
  );
}
