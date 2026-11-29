import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Alert, FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ErrorState, Loading } from "@/components/QueryState";
import { SignInPrompt } from "@/components/SignInPrompt";
import { BackButton } from "@/components/BackButton";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";
import { type Reel, REEL_TOPIC_LABELS, type ReelStatus, timeLeft } from "@/lib/reels";
import { colors, radius } from "@/theme/tokens";

const STATUS: Record<ReelStatus, { label: string; note: string; tint: string }> = {
  uploading: { label: "Uploading", note: "Still being sent.", tint: colors.sageLight },
  pending: { label: "On hold", note: "People reported it, so it is hidden while we check.", tint: colors.sand },
  approved: { label: "Live", note: "Everyone can see it.", tint: colors.sageLight },
  rejected: { label: "Not published", note: "It didn't fit our guidelines.", tint: colors.sand },
  removed: { label: "Removed", note: "This reel was taken down.", tint: colors.sand },
};

export default function MyReelsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const client = useQueryClient();
  const { status } = useAuth();
  const query = useQuery({
    queryKey: ["reels-mine"],
    queryFn: () => apiRequest<{ reels: Reel[] }>("/api/reels/mine").then((r) => r.reels),
    enabled: status === "authenticated",
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/reels/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["reels-mine"] });
      void client.invalidateQueries({ queryKey: ["reels"] });
      void client.invalidateQueries({ queryKey: ["reel-author"] });
    },
    onError: (error) => Alert.alert("Couldn't delete", error instanceof ApiError ? error.message : "Please try again."),
  });

  const confirmDelete = (id: string) =>
    Alert.alert("Delete this reel?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(id) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <Page maxWidth={720}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8 }}>
        <BackButton />
        <Text variant="title">My posts</Text>
      </View>
      {status === "anonymous" ? (
        <SignInPrompt icon="videocam-outline" title="Your posts live here" text="Sign in to see what you've shared to Pulse." />
      ) : query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }}>
          <Text variant="title">Nothing shared yet</Text>
          <Button label="Share to Pulse" onPress={() => router.replace("/reel/new")} />
        </View>
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: insets.bottom + 32 }}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.forest} />}
          renderItem={({ item }) => (
            <View style={{ flexDirection: "row", gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, alignItems: "center" }}>
              <View style={{ width: 72, height: 96, borderRadius: radius.sm, overflow: "hidden", backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" }}>
                {item.kind === "image" ? (
                  <Image source={{ uri: item.mediaUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                ) : (
                  <Ionicons name="videocam" size={28} color={colors.forest} />
                )}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ alignSelf: "flex-start", backgroundColor: STATUS[item.status].tint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Text variant="small" style={{ color: colors.forestDeep, fontWeight: "600" }}>
                    {STATUS[item.status].label}
                  </Text>
                </View>
                <Text variant="body" numberOfLines={2}>
                  {item.caption || REEL_TOPIC_LABELS[item.topic]}
                </Text>
                <Text variant="small">
                  {item.status === "approved" ? `${item.likes} likes · ${item.comments} comments${item.expiresAt ? ` · ${timeLeft(item.expiresAt)}` : ""}` : STATUS[item.status].note}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Edit" hitSlop={10} onPress={() => router.push({ pathname: "/reel/edit", params: { id: item.id } })} style={{ padding: 8 }}>
                <Ionicons name="create-outline" size={22} color={colors.forest} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Delete reel" hitSlop={10} onPress={() => confirmDelete(item.id)} style={{ padding: 8 }}>
                <Ionicons name="trash-outline" size={22} color={colors.muted} />
              </Pressable>
            </View>
          )}
        />
      )}
      </Page>
    </View>
  );
}
