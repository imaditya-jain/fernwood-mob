import { Ionicons } from "@expo/vector-icons";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ReelItem } from "@/features/reels/ReelItem";
import { useReelsFeed } from "@/features/reels/useReels";
import { ApiError } from "@/lib/api";
import { useLayout } from "@/theme/responsive";
import { useTabBarSpace } from "@/theme/useTabBarSpace";
import { AVATAR_BAND, SCREEN_PADDING } from "@/theme/layout";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors } from "@/theme/tokens";

type Viewable = { item: unknown; isViewable: boolean };

/** A calm full-page message (empty, offline, not ready) in the app's normal header rhythm. */
function Message({ icon, title, text, action }: { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; text: string; action?: { label: string; onPress: () => void } }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + AVATAR_BAND + 12, paddingHorizontal: SCREEN_PADDING }}>
      <Text variant="eyebrow">Fernwood</Text>
      <Text variant="display" style={{ marginTop: 4 }}>
        Reels
      </Text>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingBottom: 60 }}>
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
    </View>
  );
}

export default function ReelsScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { isTablet, contentWidth } = useLayout();
  const router = useRouter();
  const focused = useIsFocused();
  const { status } = useAuth();
  const [height, setHeight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const feed = useReelsFeed(null);
  const pull = usePullRefresh(() => feed.refetch());
  const reels = feed.data?.pages.flatMap((page) => page.reels) ?? [];

  const onViewable = useCallback(({ viewableItems }: { viewableItems: Viewable[] }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first && typeof first.item === "object" && first.item && "id" in first.item) setActiveId(String(first.item.id));
  }, []);
  const toggleMute = useCallback(() => setMuted((value) => !value), []);

  // A server that doesn't have reels yet (not deployed, or storage not set up) is "coming soon", not an error.
  const notReady = feed.error instanceof ApiError && (feed.error.code === "reels_not_configured" || feed.error.status === 404);
  const current = activeId ?? reels[0]?.id ?? null;

  if (notReady) {
    return <Message icon="play-circle-outline" title="Reels are almost here" text="We're getting the garden community ready. Check back soon." />;
  }
  if (feed.isError) {
    return <Message icon="cloud-offline-outline" title="We couldn't load reels" text="Check your connection and try again." action={{ label: "Try again", onPress: () => void feed.refetch() }} />;
  }
  if (status === "loading" || feed.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.forestDeep, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.cream} />
      </View>
    );
  }
  if (reels.length === 0) {
    return (
      <Message
        icon="leaf-outline"
        title="No reels yet"
        text="Be the first to share your garden, balcony or landscaping project."
        action={{ label: "Create a reel", onPress: () => router.push({ pathname: "/reel/new", params: { mode: "video" } }) }}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.forestDeep }} onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
      {height > 0 ? (
        <FlatList refreshControl={pullRefreshControl(pull)}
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
          renderItem={({ item }) => (
            <ReelItem reel={item} height={height} active={focused && item.id === current} muted={muted} onToggleMute={toggleMute} bottomInset={isTablet ? 28 : tabSpace - 28} topInset={insets.top} />
          )}
        />
      ) : null}
    </View>
  );
}
