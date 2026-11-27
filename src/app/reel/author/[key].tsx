import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, Loading } from "@/components/QueryState";
import { BackButton } from "@/components/BackButton";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { FollowButton } from "@/features/reels/FollowButton";
import { readReels } from "@/features/reels/useReels";
import type { AuthorProfile, FollowStatus, Reel } from "@/lib/reels";
import { useLayout } from "@/theme/responsive";
import { colors, radius } from "@/theme/tokens";

type Page = { profile: AuthorProfile; reels: Reel[]; nextCursor: string | null };

const GAP = 3;

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text variant="title">{value}</Text>
      <Text variant="small">{label}</Text>
    </View>
  );
}

/** An author's profile in the Instagram layout: counts, follow button and a grid of their posts and live reels. */
export default function AuthorScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
        <FlatList
          key={COLUMNS}
          style={{ alignSelf: "center", width }}
          data={reels}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ gap: GAP, paddingBottom: insets.bottom + 32 }}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
          initialNumToRender={12}
          windowSize={7}
          removeClippedSubviews
          ListHeaderComponent={
            <View style={{ padding: 20, gap: 16 }}>
              <View style={{ flexDirection: "row" }}>
                <Stat value={profile.items} label="Posts" />
                <Stat value={profile.followers} label="Followers" />
                <Stat value={profile.following} label="Following" />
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
          }
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: "center", gap: 8 }}>
              <Text variant="title" style={{ textAlign: "center" }}>
                {profile.canView ? "Nothing here yet" : "This account is private"}
              </Text>
              <Text variant="small" style={{ textAlign: "center" }}>
                {profile.canView ? "Posts stay up; reels last 24 hours." : "Follow this account to see its posts and reels once they accept."}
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
                <Ionicons name="play-circle" size={36} color={colors.forest} />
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
