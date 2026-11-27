import { Ionicons } from "@expo/vector-icons";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ErrorState, Loading } from "@/components/QueryState";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ReelItem } from "@/features/reels/ReelItem";
import { useReelsFeed } from "@/features/reels/useReels";
import { ApiError } from "@/lib/api";
import { REEL_TOPIC_LABELS, REEL_TOPICS, type ReelTopic } from "@/lib/reels";
import { colors, radius } from "@/theme/tokens";

type Viewable = { item: unknown; isViewable: boolean };

export default function ReelsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focused = useIsFocused();
  const { status } = useAuth();
  const [topic, setTopic] = useState<ReelTopic | null>(null);
  const [height, setHeight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const feed = useReelsFeed(topic);
  const reels = feed.data?.pages.flatMap((page) => page.reels) ?? [];

  const onViewable = useCallback(({ viewableItems }: { viewableItems: Viewable[] }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first && typeof first.item === "object" && first.item && "id" in first.item) setActiveId(String(first.item.id));
  }, []);
  const toggleMute = useCallback(() => setMuted((value) => !value), []);

  const off = feed.error instanceof ApiError && feed.error.code === "reels_not_configured";
  const current = activeId ?? reels[0]?.id ?? null;

  const body = () => {
    if (status === "loading") return <Loading />;
    if (status === "anonymous") {
      return <SignInPrompt icon="play-circle-outline" title="Watch and share garden reels" text="Sign in to watch real gardens from our community, like, comment and post your own." />;
    }
    if (off) {
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }}>
          <Text variant="title">Reels are almost here</Text>
          <Text variant="small" style={{ textAlign: "center" }}>
            We&apos;re getting the garden community ready. Check back soon.
          </Text>
        </View>
      );
    }
    if (feed.isPending) return <Loading />;
    if (feed.isError) return <ErrorState onRetry={() => void feed.refetch()} />;
    if (reels.length === 0) {
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }}>
          <Text variant="title">No reels here yet</Text>
          <Text variant="small" style={{ textAlign: "center" }}>
            Be the first to share your garden, balcony or landscaping project.
          </Text>
          <Button label="Create a reel" onPress={() => router.push("/reel/new")} />
        </View>
      );
    }
    return (
      <View style={{ flex: 1 }} onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
        {height > 0 ? (
          <FlatList
            data={reels}
            keyExtractor={(item) => item.id}
            pagingEnabled
            snapToInterval={height}
            decelerationRate="fast"
            showsVerticalScrollIndicator={false}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            windowSize={3}
            maxToRenderPerBatch={2}
            initialNumToRender={1}
            removeClippedSubviews
            viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
            onViewableItemsChanged={onViewable}
            onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()}
            onEndReachedThreshold={1.5}
            renderItem={({ item }) => (
              <ReelItem reel={item} height={height} active={focused && item.id === current} muted={muted} onToggleMute={toggleMute} bottomInset={0} topInset={insets.top} />
            )}
          />
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.forestDeep }}>
      {status === "authenticated" && !off ? (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 10, paddingTop: insets.top + 8 }} pointerEvents="box-none">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 16, paddingRight: 76, gap: 8, alignItems: "center", height: 48 }}>
            {([null, ...REEL_TOPICS] as (ReelTopic | null)[]).map((id) => {
              const on = topic === id;
              return (
                <Pressable
                  key={id ?? "all"}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setTopic(id)}
                  style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: "center", backgroundColor: on ? colors.cream : "rgba(26,44,22,0.5)" }}
                >
                  <Text variant="small" style={{ color: on ? colors.forestDeep : colors.cream, fontWeight: "600" }}>
                    {id ? REEL_TOPIC_LABELS[id] : "All"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
      {status !== "authenticated" || off || reels.length === 0 ? (
        <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 12 }}>
          <View style={{ paddingHorizontal: 20 }}>
            <Text variant="eyebrow">Fernwood</Text>
            <Text variant="display" style={{ marginTop: 4 }}>
              Reels
            </Text>
          </View>
          {body()}
        </View>
      ) : (
        body()
      )}
      {status === "authenticated" && !off && reels.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a reel"
          onPress={() => router.push("/reel/new")}
          style={{ position: "absolute", left: 16, top: insets.top + 64, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.clay, alignItems: "center", justifyContent: "center", zIndex: 10 }}
        >
          <Ionicons name="add" size={26} color={colors.cream} />
        </Pressable>
      ) : null}
    </View>
  );
}
