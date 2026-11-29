import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";

/** Saves a post or reel to the member's Vault (and takes it out again), applied at once and undone on failure. */
export function useSaveReel(reelId: string, initial: boolean) {
  const { status } = useAuth();
  const router = useRouter();
  const client = useQueryClient();
  const [saved, setSaved] = useState(initial);

  const toggle = () => {
    if (status !== "authenticated") {
      router.push("/auth/login");
      return;
    }
    const next = !saved;
    setSaved(next);
    apiRequest<{ saved: boolean }>(`/api/reels/${reelId}/save`, { method: next ? "POST" : "DELETE" })
      .then(() => client.invalidateQueries({ queryKey: ["reels-saved"] }))
      .catch((error: unknown) => {
        setSaved(!next);
        Alert.alert("Couldn't do that", error instanceof ApiError ? error.message : "Please try again.");
      });
  };
  return { saved, toggle };
}
