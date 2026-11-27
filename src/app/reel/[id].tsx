import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, Loading } from "@/components/QueryState";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ReelItem } from "@/features/reels/ReelItem";
import { readReels } from "@/features/reels/useReels";
import type { Reel } from "@/lib/reels";
import { colors } from "@/theme/tokens";

/** One post or reel opened from a profile grid. */
export default function ReelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { status } = useAuth();
  const [height, setHeight] = useState(0);
  const [muted, setMuted] = useState(false);
  const query = useQuery({
    queryKey: ["reel", id, status === "authenticated"],
    queryFn: () => readReels<{ reel: Reel }>(status === "authenticated", `/api/reels/${id}`).then((r) => r.reel),
    enabled: status !== "loading" && Boolean(id),
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.forestDeep }} onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <View style={{ flex: 1, backgroundColor: colors.cream, justifyContent: "center" }}>
          <ErrorState onRetry={() => void query.refetch()} />
          <Text variant="small" style={{ textAlign: "center" }}>
            It may have disappeared or been removed.
          </Text>
        </View>
      ) : height > 0 ? (
        <ReelItem reel={query.data} height={height} active muted={muted} onToggleMute={() => setMuted((m) => !m)} bottomInset={insets.bottom} topInset={insets.top + 44} onDeleted={() => router.back()} />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => router.back()}
        style={{ position: "absolute", top: insets.top + 8, left: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(26,44,22,0.55)", alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name="chevron-back" size={24} color={colors.cream} />
      </Pressable>
    </View>
  );
}
