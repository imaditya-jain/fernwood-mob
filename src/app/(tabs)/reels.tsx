import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Loader } from "@/components/Loader";
import { Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { FrameCard } from "@/features/reels/FrameCard";
import { PromoCard } from "@/features/reels/PromoCard";
import { ReelItem } from "@/features/reels/ReelItem";
import { StoryTray } from "@/features/reels/StoryTray";
import { StoryViewer } from "@/features/reels/StoryViewer";
import { useReelsFeed, useSaved, useStories } from "@/features/reels/useReels";
import { markWatched, WATCH_DWELL_MS } from "@/features/reels/useWatched";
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

function Message({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  text: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        padding: 24,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: colors.sageLight,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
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

const notReady = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === "reels_not_configured" || error.status === 404);

/** A quietly pulsing placeholder block (no colour parsing, no styling dependencies). */
function Block({ style }: { style: object }) {
  const pulse = useSharedValue(0.55);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      style={[{ backgroundColor: colors.sageLight }, style, animated]}
    />
  );
}

/** Shapes of the first cards, pulsing while the feed loads (so the page does not jump when it arrives). */
function FrameSkeletons() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading ${COMMUNITY.post.many}`}
      style={{ gap: 16 }}
    >
      {[0, 1].map((n) => (
        <View key={n} style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Block style={{ width: 40, height: 40, borderRadius: 20 }} />
            <View style={{ gap: 6 }}>
              <Block style={{ width: 110, height: 12, borderRadius: 6 }} />
              <Block style={{ width: 80, height: 12, borderRadius: 6 }} />
            </View>
          </View>
          <Block style={{ width: "100%", height: 280, borderRadius: 24 }} />
          <Block style={{ width: "70%", height: 12, borderRadius: 6 }} />
        </View>
      ))}
    </View>
  );
}

function Frames({ header }: { header: React.ReactElement | null }) {
  const feed = useReelsFeed(null, "post");
  const pull = usePullRefresh(() => feed.refetch());
  const tabSpace = useTabBarSpace();
  const signedIn = useAuth().status === "authenticated";
  // A Frame counts as watched once most of it has been on screen for a moment; watched ones move behind the new ones.
  const watchConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: WATCH_DWELL_MS,
  });
  const onWatched = useRef(
    ({ viewableItems }: { viewableItems: Viewable[] }) => {
      for (const entry of viewableItems)
        if (
          entry.isViewable &&
          typeof entry.item === "object" &&
          entry.item &&
          "id" in entry.item
        )
          markWatched(String(entry.item.id));
    },
  );
  // Frames are photos. A server that does not know the `format` filter yet answers with everything, so videos are skipped here too.
  const items = (feed.data?.pages.flatMap((page) => page.reels) ?? []).filter(
    (reel) => reel.kind === "image" && reel.format !== "story",
  );
  const empty = notReady(feed.error) ? (
    <Message
      icon="images-outline"
      title={`${COMMUNITY.section} is almost here`}
      text="We're getting the garden community ready. Check back soon."
    />
  ) : feed.isError ? (
    <Message
      icon="cloud-offline-outline"
      title={`We couldn't load ${COMMUNITY.post.many}`}
      text="Check your connection and try again."
      action={{ label: "Try again", onPress: () => void feed.refetch() }}
    />
  ) : feed.isPending ? (
    <FrameSkeletons />
  ) : (
    <Message
      icon="leaf-outline"
      title={`No ${COMMUNITY.post.many} yet`}
      text="Be the first to share your garden, balcony or landscaping project."
    />
  );
  return (
    <FlatList
      refreshControl={pullRefreshControl(pull)}
      data={items}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={<View style={{ minHeight: 320 }}>{empty}</View>}
      contentContainerStyle={{
        paddingHorizontal: SCREEN_PADDING,
        gap: 16,
        paddingBottom: tabSpace + 24,
      }}
      showsVerticalScrollIndicator={false}
      onEndReached={() =>
        feed.hasNextPage &&
        !feed.isFetchingNextPage &&
        void feed.fetchNextPage()
      }
      onEndReachedThreshold={1.2}
      {...(signedIn
        ? {
            viewabilityConfig: watchConfig.current,
            onViewableItemsChanged: onWatched.current,
          }
        : {})}
      renderItem={({ item, index }) => (
        <Fragment>
          <Animated.View
            entering={FadeInDown.delay(Math.min(index, 4) * 70).duration(420)}
          >
            <FrameCard reel={item} />
          </Animated.View>
          {(index + 1) % PROMO_EVERY === 0 ? (
            <View style={{ marginTop: 16 }}>
              <PromoCard
                kind={
                  Math.floor(index / PROMO_EVERY) % 2 === 0
                    ? "gardener"
                    : "wholesale"
                }
              />
            </View>
          ) : null}
        </Fragment>
      )}
    />
  );
}

/** Full-screen vertical videos. The pager owns the whole screen; the only chrome is the floating switcher drawn over it. */
function Flicks({ active }: { active: boolean }) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { isTablet, contentWidth } = useLayout();
  const focused = useIsFocused() && active;
  const [measured, setMeasured] = useState(0);
  // The pager fills the whole screen. Until the container reports its size, the window height stands in for it,
  // so the first video never waits on a measurement.
  const windowHeight = useWindowDimensions().height;
  const height = measured > 0 ? measured : Math.round(windowHeight);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const feed = useReelsFeed(null, "reel");
  const pull = usePullRefresh(() => feed.refetch());
  const reels = (feed.data?.pages.flatMap((page) => page.reels) ?? []).filter(
    (reel) => reel.kind === "video" && reel.format !== "story",
  );
  const onViewable = useCallback(
    ({ viewableItems }: { viewableItems: Viewable[] }) => {
      const first = viewableItems.find((item) => item.isViewable);
      if (
        first &&
        typeof first.item === "object" &&
        first.item &&
        "id" in first.item
      )
        setActiveId(String(first.item.id));
    },
    [],
  );
  const current = activeId ?? reels[0]?.id ?? null;
  const signedIn = useAuth().status === "authenticated";
  // A Flick counts as watched once it has been the one playing for a moment; it is not served again.
  useEffect(() => {
    if (!focused || !current || !signedIn) return;
    const timer = setTimeout(() => markWatched(current), WATCH_DWELL_MS);
    return () => clearTimeout(timer);
  }, [focused, current, signedIn]);

  const insetTop = insets.top + AVATAR_BAND + 52;
  const light = (node: React.ReactElement) => (
    <View
      style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insetTop }}
    >
      {node}
    </View>
  );
  if (notReady(feed.error))
    return light(
      <Message
        icon="play-circle-outline"
        title={`${COMMUNITY.section} is almost here`}
        text="We're getting the garden community ready. Check back soon."
      />,
    );
  if (feed.isError)
    return light(
      <Message
        icon="cloud-offline-outline"
        title={`We couldn't load ${COMMUNITY.reel.many}`}
        text="Check your connection and try again."
        action={{ label: "Try again", onPress: () => void feed.refetch() }}
      />,
    );
  if (feed.isPending) return light(<Loading />);
  if (reels.length === 0)
    return light(
      <Message
        icon="videocam-outline"
        title="You're all caught up"
        text={`You've watched every ${COMMUNITY.reel.one}. New ones land here all day, and they last 24 hours.`}
      />,
    );
  return (
    <View
      style={{ flex: 1, backgroundColor: colors.forestDeep }}
      onLayout={(event) =>
        setMeasured(Math.round(event.nativeEvent.layout.height))
      }
    >
      {height > 0 ? (
        <FlatList
          refreshControl={pullRefreshControl(pull)}
          style={
            isTablet
              ? {
                  width: Math.min(contentWidth, Math.round(height * 0.62)),
                  alignSelf: "center",
                }
              : undefined
          }
          data={reels}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({
            length: height,
            offset: height * index,
            index,
          })}
          windowSize={3}
          maxToRenderPerBatch={2}
          initialNumToRender={1}
          viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
          onViewableItemsChanged={onViewable}
          onEndReached={() =>
            feed.hasNextPage &&
            !feed.isFetchingNextPage &&
            void feed.fetchNextPage()
          }
          onEndReachedThreshold={1.5}
          renderItem={({ item }) => (
            <ReelItem
              reel={item}
              height={height}
              active={focused && item.id === current}
              muted={muted}
              onToggleMute={() => setMuted((value) => !value)}
              bottomInset={isTablet ? 28 : tabSpace - 28}
              topInset={insets.top}
            />
          )}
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
  if (status !== "authenticated")
    return (
      <Message
        icon="bookmark-outline"
        title={`Your ${COMMUNITY.saved}`}
        text="Save the posts you love and the plants in them wait here until you are ready to buy."
        action={{ label: "Sign in", onPress: () => router.push("/auth/login") }}
      />
    );
  if (saved.isPending) return <Loading />;
  if (notReady(saved.error))
    return (
      <Message
        icon="bookmark-outline"
        title={`${COMMUNITY.saved} is almost here`}
        text="We're getting it ready. Check back soon."
      />
    );
  if (saved.isError)
    return (
      <Message
        icon="cloud-offline-outline"
        title={`We couldn't load your ${COMMUNITY.saved}`}
        text="Check your connection and try again."
        action={{ label: "Try again", onPress: () => void saved.refetch() }}
      />
    );
  if (items.length === 0)
    return (
      <Message
        icon="bookmark-outline"
        title="Nothing saved yet"
        text="Tap the bookmark on any post to keep it here."
      />
    );
  return (
    <FlatList
      data={items}
      numColumns={2}
      keyExtractor={(item) => item.id}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={{
        padding: SCREEN_PADDING,
        gap: 12,
        paddingBottom: tabSpace + 24,
      }}
      showsVerticalScrollIndicator={false}
      onEndReached={() =>
        saved.hasNextPage &&
        !saved.isFetchingNextPage &&
        void saved.fetchNextPage()
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${FORMAT_LABEL[item.format]} by ${item.author}${item.caption ? `: ${item.caption}` : ""}`}
          onPress={() =>
            router.push({ pathname: "/reel/[id]", params: { id: item.id } })
          }
          style={{
            flex: 1,
            aspectRatio: 3 / 4,
            borderRadius: radius.lg,
            overflow: "hidden",
            backgroundColor: colors.sand,
          }}
        >
          <Image
            source={{ uri: item.mediaUrl }}
            style={{ flex: 1 }}
            contentFit="cover"
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              padding: 10,
              backgroundColor: "rgba(26,44,22,0.6)",
            }}
          >
            <Text
              variant="small"
              numberOfLines={1}
              style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}
            >
              {item.author}
            </Text>
            <Text variant="small" style={{ color: colors.sageLight }}>
              {FORMAT_LABEL[item.format]}
              {item.products.length > 0
                ? ` · ${item.products.length} to shop`
                : ""}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

/**
 * The three sections as one compact pill with a spring-animated sliding indicator. Plain views and Reanimated, so the
 * switcher always lays out correctly. `dark` is for the floating copy drawn over full-screen Flicks.
 */
function PulseTabs({
  tab,
  onChange,
  dark = false,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  dark?: boolean;
}) {
  const [slots, setSlots] = useState<
    Partial<Record<Tab, { x: number; width: number }>>
  >({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const ready = useSharedValue(0);
  const slot = slots[tab];
  useEffect(() => {
    if (!slot) return;
    const config = { damping: 22, stiffness: 260, mass: 0.8 };
    if (ready.value === 0) {
      x.value = slot.x;
      width.value = slot.width;
      ready.value = 1;
    } else {
      x.value = withSpring(slot.x, config);
      width.value = withSpring(slot.width, config);
    }
  }, [slot, x, width, ready]);
  const indicator = useAnimatedStyle(() => ({
    width: width.value,
    opacity: ready.value,
    transform: [{ translateX: x.value }],
  }));
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        padding: 3,
        borderRadius: radius.pill,
        backgroundColor: dark ? "rgba(26,44,22,0.55)" : "rgba(155,171,138,0.3)",
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: 3,
            bottom: 3,
            left: 0,
            borderRadius: radius.pill,
            backgroundColor: dark ? colors.cream : colors.forest,
          },
          indicator,
        ]}
      />
      {TABS.map((t) => {
        const on = tab === t.id;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            onLayout={(event) => {
              const { x: left, width: w } = event.nativeEvent.layout;
              setSlots((current) =>
                current[t.id]?.x === left && current[t.id]?.width === w
                  ? current
                  : { ...current, [t.id]: { x: left, width: w } },
              );
            }}
            onPress={() => onChange(t.id)}
            style={{
              minHeight: 34,
              paddingHorizontal: 14,
              borderRadius: radius.pill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              variant="small"
              style={{
                color: on
                  ? dark
                    ? colors.forest
                    : colors.cream
                  : dark
                    ? colors.cream
                    : colors.forest,
                fontFamily: fonts.bodySemibold,
              }}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Pulse. Frames and the Vault share one compact header (title and switcher on a single row; the Drops tray scrolls away
 * with the feed). Flicks are full-screen: nothing but the video, with the switcher floating over it.
 */
export default function PulseScreen() {
  const insets = useSafeAreaInsets();
  const { status } = useAuth();
  const stories = useStories();
  const { tab: requested } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(
    TABS.some((t) => t.id === requested) ? (requested as Tab) : "frames",
  );
  // Arriving from "Your Vault" in the account list while Pulse is already mounted.
  useEffect(() => {
    if (TABS.some((t) => t.id === requested)) setTab(requested as Tab);
  }, [requested]);
  const [open, setOpen] = useState<number | null>(null);
  const [watched, setWatched] = useState<ReadonlySet<string>>(new Set());
  const markViewed = useCallback(
    (id: string) =>
      setWatched((current) =>
        current.has(id) ? current : new Set(current).add(id),
      ),
    [],
  );
  // Like Instagram: Drops you have watched slide to the far end of the tray once you close the viewer (never while it
  // is open, because the viewer steps through the tray by position).
  const [settled, setSettled] = useState<ReadonlySet<string>>(new Set());
  const groups = useMemo(() => {
    const raw = stories.data ?? [];
    const done = (group: (typeof raw)[number]) =>
      group.items.every((item) => item.viewed || settled.has(item.id));
    const rank = (group: (typeof raw)[number]) =>
      group.mine ? 0 : done(group) ? 2 : 1;
    return [...raw].sort((a, b) => rank(a) - rank(b));
  }, [stories.data, settled]);
  const closeViewer = useCallback(() => {
    setOpen(null);
    setSettled(watched);
    void stories.refetch();
  }, [watched, stories]);
  const storiesOff = notReady(stories.error);

  if (status === "loading")
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.cream,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader size={140} />
      </View>
    );

  const tray = storiesOff ? null : stories.isPending ? (
    <View style={{ height: 78 }} />
  ) : (
    <View style={{ marginBottom: 12 }}>
      <StoryTray compact groups={groups} watched={watched} onOpen={setOpen} />
    </View>
  );
  const viewer =
    open !== null && groups.length > 0 ? (
      <StoryViewer
        groups={groups}
        start={open}
        watched={watched}
        onClose={closeViewer}
        onViewed={markViewed}
      />
    ) : null;

  if (tab === "flicks") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.forestDeep }}>
        <Flicks active />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: insets.top + AVATAR_BAND + 6,
            left: 0,
            right: 0,
            alignItems: "center",
          }}
        >
          <PulseTabs dark tab={tab} onChange={setTab} />
        </View>
        {viewer}
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.cream,
        paddingTop: insets.top + AVATAR_BAND,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: SCREEN_PADDING,
          paddingBottom: 10,
        }}
      >
        <Text variant="display" style={{ fontSize: 30, lineHeight: 34 }}>
          {COMMUNITY.section}
        </Text>
        <PulseTabs tab={tab} onChange={setTab} />
      </View>
      <View style={{ flex: 1 }}>
        {tab === "frames" ? (
          <Frames
            header={
              tray ? (
                <View
                  style={{
                    marginHorizontal: -SCREEN_PADDING,
                    paddingLeft: SCREEN_PADDING,
                  }}
                >
                  {tray}
                </View>
              ) : null
            }
          />
        ) : (
          <Vault />
        )}
      </View>
      {viewer}
    </View>
  );
}
