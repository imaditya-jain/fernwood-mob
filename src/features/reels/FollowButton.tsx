import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable } from "react-native";

import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";
import type { FollowStatus } from "@/lib/reels";
import { colors, radius } from "@/theme/tokens";

/** Follow, Requested (private account, waiting) or Following. Guests are sent to sign in. */
export function FollowButton({ authorKey, status, onChange, compact, onDark = true }: { authorKey: string; status: FollowStatus; onChange: (next: FollowStatus) => void; compact?: boolean; onDark?: boolean }) {
  const router = useRouter();
  const client = useQueryClient();
  const { status: auth } = useAuth();
  const [busy, setBusy] = useState(false);
  if (status === "self") return null;

  const label = status === "following" ? "Following" : status === "requested" ? "Requested" : "Follow";
  const filled = status === "none";
  const press = async () => {
    if (auth !== "authenticated") {
      router.push("/auth/login");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest<{ status: FollowStatus }>(`/api/follows/${authorKey}`, { method: status === "none" ? "POST" : "DELETE" });
      onChange(result.status);
      void client.invalidateQueries({ queryKey: ["reels"] });
    } catch (error) {
      Alert.alert("Couldn't do that", error instanceof ApiError ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${compact ? "this author" : ""}`.trim()}
      disabled={busy}
      onPress={() => void press()}
      style={{ minHeight: compact ? 32 : 44, paddingHorizontal: compact ? 12 : 22, borderRadius: radius.pill, justifyContent: "center", backgroundColor: filled ? (onDark ? colors.cream : colors.forest) : "transparent", borderWidth: 1, borderColor: filled ? (onDark ? colors.cream : colors.forest) : onDark ? colors.sage : colors.border, opacity: busy ? 0.6 : 1 }}
    >
      <Text variant="small" style={{ color: filled ? (onDark ? colors.forestDeep : colors.cream) : onDark ? colors.cream : colors.forest, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}
