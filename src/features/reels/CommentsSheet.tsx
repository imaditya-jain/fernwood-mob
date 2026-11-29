import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Modal, Pressable, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { readReels } from "@/features/reels/useReels";
import { ApiError, apiRequest } from "@/lib/api";
import { REEL_LIMITS, REPORT_REASONS, type ReelComment } from "@/lib/reels";
import { colors, fonts, radius } from "@/theme/tokens";

type Page = { comments: ReelComment[]; nextCursor: string | null };

export function CommentsSheet({
  reelId,
  visible,
  onClose,
  onCountChange,
}: {
  reelId: string;
  visible: boolean;
  onClose: () => void;
  onCountChange: (delta: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const router = useRouter();
  const { status, user } = useAuth();
  const signedIn = status === "authenticated";
  const [text, setText] = useState("");
  const key = ["reel-comments", reelId, signedIn];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => readReels<Page>(signedIn, `/api/reels/${reelId}/comments${pageParam ? `?cursor=${pageParam}` : ""}`),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: visible,
  });
  const comments = list.data?.pages.flatMap((page) => page.comments) ?? [];

  const fail = (error: unknown) =>
    Alert.alert("Couldn't do that", error instanceof ApiError ? error.message : "Please try again.");

  const send = useMutation({
    mutationFn: () => apiRequest<{ comment: ReelComment }>(`/api/reels/${reelId}/comments`, { method: "POST", json: { text: text.trim() } }),
    onSuccess: () => {
      setText("");
      onCountChange(1);
      void client.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: (commentId: string) => apiRequest<void>(`/api/reels/${reelId}/comments/${commentId}`, { method: "DELETE" }),
    onSuccess: () => {
      onCountChange(-1);
      void client.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });

  const report = (commentId: string) =>
    Alert.alert("Report this comment", "Why are you reporting it?", [
      ...REPORT_REASONS.map((reason) => ({
        text: reason.label,
        onPress: () => {
          apiRequest<void>(`/api/reels/${reelId}/report`, { method: "POST", json: { reason: reason.id, commentId } })
            .then(() => Alert.alert("Thank you", "We'll take a look."))
            .catch(fail);
        },
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close comments" style={{ flex: 1, backgroundColor: "rgba(26,44,22,0.45)" }} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding">
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, height: 460, paddingBottom: insets.bottom + 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 }}>
            <Text variant="title">Comments</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close comments" hitSlop={12} onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.forest} />
            </Pressable>
          </View>
          {list.isPending ? (
            <Loading />
          ) : list.isError ? (
            <Text variant="small" style={{ textAlign: "center", marginTop: 40 }}>
              Couldn&apos;t load comments.
            </Text>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingBottom: 12 }}
              keyboardShouldPersistTaps="handled"
              onEndReached={() => list.hasNextPage && void list.fetchNextPage()}
              ListEmptyComponent={
                <Text variant="small" style={{ textAlign: "center", marginTop: 32 }}>
                  No comments yet. Be the first.
                </Text>
              }
              renderItem={({ item }) => (
                <View>
                  <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
                    {item.author}
                  </Text>
                  <Text variant="body">{item.text}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.mine ? "Delete your comment" : "Report this comment"}
                    hitSlop={8}
                    onPress={() => (item.mine ? remove.mutate(item.id) : report(item.id))}
                  >
                    <Text variant="small" style={{ marginTop: 2 }}>
                      {item.mine ? "Delete" : "Report"}
                    </Text>
                  </Pressable>
                </View>
              )}
            />
          )}
          {signedIn && user && !user.emailVerified ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text variant="small" accessibilityRole="alert" style={{ color: colors.text }}>
                Confirm your email address to comment. We sent you a link when you signed up; you can send it again from your Account.
              </Text>
            </View>
          ) : signedIn ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Add a comment"
              placeholderTextColor={colors.muted}
              maxLength={REEL_LIMITS.commentChars}
              accessibilityLabel="Add a comment"
              style={{ flex: 1, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.cream, paddingHorizontal: 16, fontFamily: fonts.body, color: colors.text }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Post comment"
              disabled={text.trim().length === 0 || send.isPending}
              onPress={() => send.mutate()}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", opacity: text.trim().length === 0 || send.isPending ? 0.5 : 1 }}
            >
              <Ionicons name="arrow-up" size={22} color={colors.cream} />
            </Pressable>
          </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                router.push("/auth/login");
              }}
              style={{ paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}
            >
              <Text variant="body" style={{ color: colors.forest, fontWeight: "600" }}>
                Sign in to comment
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
