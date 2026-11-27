import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Alert, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ErrorState, Loading } from "@/components/QueryState";
import { BackButton } from "@/components/BackButton";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { ApiError, apiRequest } from "@/lib/api";
import type { FollowRequest } from "@/lib/reels";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, radius } from "@/theme/tokens";

/** People waiting for this private account to let them follow. Only the account owner ever sees these. */
export default function FollowRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(() => query.refetch());
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["follow-requests"],
    queryFn: () => apiRequest<{ requests: FollowRequest[] }>("/api/follows/requests").then((r) => r.requests),
  });
  const answer = useMutation({
    mutationFn: ({ key, approve }: { key: string; approve: boolean }) =>
      apiRequest<void>(`/api/follows/requests/${key}`, { method: approve ? "POST" : "DELETE" }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["follow-requests"] }),
    onError: (error) => Alert.alert("Couldn't do that", error instanceof ApiError ? error.message : "Please try again."),
  });
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <Page maxWidth={640}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8 }}>
        <BackButton />
        <Text variant="title">Follow requests</Text>
      </View>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
          <Text variant="title">No requests</Text>
          <Text variant="small" style={{ textAlign: "center", marginTop: 6 }}>
            When someone asks to follow your private account, they appear here.
          </Text>
        </View>
      ) : (
        <FlatList refreshControl={pullRefreshControl(pull)}
          data={query.data}
          keyExtractor={(item) => item.key}
          contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: insets.bottom + 32 }}
          renderItem={({ item }) => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12 }}>
              <Text variant="body" style={{ flex: 1, fontWeight: "600" }} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={{ width: 110 }}>
                <Button label="Accept" disabled={answer.isPending} onPress={() => answer.mutate({ key: item.key, approve: true })} />
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Decline ${item.name}`} hitSlop={10} disabled={answer.isPending} onPress={() => answer.mutate({ key: item.key, approve: false })}>
                <Ionicons name="close-circle-outline" size={28} color={colors.muted} />
              </Pressable>
            </View>
          )}
        />
      )}
      </Page>
    </View>
  );
}
