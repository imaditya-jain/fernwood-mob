import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, Loading } from "@/components/QueryState";
import { BackButton } from "@/components/BackButton";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { FollowButton } from "@/features/reels/FollowButton";
import { readReels } from "@/features/reels/useReels";
import { COMMUNITY } from "@/lib/community-names";
import { type AuthorProfile, type FollowStatus, type Reel, timeLeft } from "@/lib/reels";
import { useLayout } from "@/theme/responsive";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, radius } from "@/theme/tokens";

type Page = { profile: AuthorProfile; reels: Reel[]; nextCursor: string | null };

const GAP = 3;

/** One count under its label. Both stay on a single line: a long label shrinks a little instead of wrapping. */
function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ alignItems: "center", flex: 1, minWidth: 0 }}>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 19, lineHeight: 24 }}>{value}</Text>
      <Text variant="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 12, lineHeight: 16 }}>{label}</Text>
    </View>
  );
}

/** An author's profile in the Instagram layout: counts, follow button and a grid of their posts and live reels. */
export default function AuthorScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(() => query.refetch());
  const layout = useLayout();
  // Phones: 3 across like Instagram; tablets: more, in a centered column.
  const COLUMNS = layout.sizeClass === "compact" ? 3 : layout.sizeClass === "medium" ? 4 : 5;
  const width = Math.min(layout.width, 960);
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  const [override, setOverride] = useState<FollowStatus | null>(null);
  const size = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);

  const query = useInfiniteQuery({
    queryKey: ["reel-author", key, signedIn],
    queryFn: ({ pageParam }) => readReels<Page>(signedIn, `/api/reels/authors/${key}${pageParam ? `?cursor=${pageParam}` : ""}`),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status !== "loading" && Boolean(key),
  });
  // Coming back to a profile (for example after posting) always shows the latest posts and counts.
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const profile = query.data?.pages[0]?.profile;
  const reels = query.data?.pages.flatMap((page) => page.reels) ?? [];
  const followStatus = override ?? profile?.followStatus ?? "none";
  // Like Instagram: one tab for photo posts (they stay until deleted) and one for reels (only while their 24 hours last).
  const [tab, setTab] = useState<"posts" | "reels">("posts");
  const shown = useMemo(() => reels.filter((item) => (tab === "posts" ? item.kind === "image" : item.kind === "video")), [reels, tab]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8 }}>
        <BackButton />
        <Text variant="title" numberOfLines={1} style={{ flex: 1 }}>
          {profile?.name ?? "Profile"}
        </Text>
      </View>
      {query.isPending ? (
        <Loading />
      ) : query.isError || !profile ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <FlatList refreshControl={pullRefreshControl(pull)}
          key={COLUMNS}
          style={{ alignSelf: "center", width }}
          data={shown}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ gap: GAP, paddingBottom: insets.bottom + 32 }}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
          initialNumToRender={12}
          windowSize={7}
          removeClippedSubviews
          ListHeaderComponent={
            <View style={{ paddingTop: 8, gap: 16 }}>
              <View style={{ paddingHorizontal: 20, gap: 16 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.sageLight }}>
                    <Text variant="title" style={{ color: colors.cream, fontSize: 24 }}>
                      {profile.name.split(" ").map((part) => part.charAt(0)).join("").slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, flexDirection: "row" }}>
                    <Stat value={profile.posts} label={COMMUNITY.post.many} />
                    <Stat value={profile.reels} label={COMMUNITY.reel.many} />
                    <Stat value={profile.followers} label="Followers" />
                    <Stat value={profile.following} label="Following" />
                  </View>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <FollowButton onDark={false} authorKey={profile.key} status={followStatus} onChange={setOverride} />
                  {profile.isPrivate ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Ionicons name="lock-closed" size={16} color={colors.muted} />
                      <Text variant="small">Private account</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border }}>
                {(
                  [
                    { id: "posts", icon: "grid-outline", label: `${COMMUNITY.post.many} ${profile.posts}` },
                    { id: "reels", icon: "play-circle-outline", label: `${COMMUNITY.reel.many} ${profile.reels}` },
                  ] as const
                ).map((option) => {
                  const on = tab === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={option.label}
                      onPress={() => setTab(option.id)}
                      style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: on ? colors.forest : "transparent" }}
                    >
                      <Ionicons name={option.icon} size={24} color={on ? colors.forest : colors.muted} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: "center", gap: 8 }}>
              <Text variant="title" style={{ textAlign: "center" }}>
                {!profile.canView ? "This account is private" : tab === "posts" ? "No posts yet" : "No reels right now"}
              </Text>
              <Text variant="small" style={{ textAlign: "center" }}>
                {!profile.canView ? "Follow this account to see its posts and reels once they accept." : tab === "posts" ? "Photo posts stay here until they are deleted." : "Reels last 24 hours, then they disappear."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.format}${item.caption ? `: ${item.caption}` : ""}`}
              onPress={() => router.push({ pathname: "/reel/[id]", params: { id: item.id } })}
              style={{ width: size, height: size * 1.25, backgroundColor: colors.sageLight, borderRadius: radius.sm / 4, overflow: "hidden", alignItems: "center", justifyContent: "center" }}
            >
              {item.kind === "image" ? (
                <Image source={{ uri: item.mediaUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" recyclingKey={item.id} />
              ) : (
                <View style={{ alignItems: "center", gap: 6 }}>
                  <Ionicons name="play-circle" size={40} color={colors.forest} />
                  {item.expiresAt ? (
                    <Text variant="small" style={{ color: colors.forest, fontSize: 11 }}>
                      {timeLeft(item.expiresAt)?.replace("Disappears in ", "") ?? ""} left
                    </Text>
                  ) : null}
                </View>
              )}
              {item.format === "reel" ? (
                <View style={{ position: "absolute", top: 6, right: 6 }}>
                  <Ionicons name="videocam" size={16} color={item.kind === "image" ? colors.cream : colors.forest} />
                </View>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
