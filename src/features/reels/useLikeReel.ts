import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";

/** Like / unlike applied at once and undone if the server refuses. Visitors without an account are sent to sign in. */
export function useLikeReel(reelId: string, initialLiked: boolean, initialLikes: number) {
  const { status } = useAuth();
  const router = useRouter();
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const toggle = () => {
    if (status !== "authenticated") {
      router.push("/auth/login");
      return;
    }
    const next = !liked;
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    apiRequest<{ liked: boolean; likes: number }>(`/api/reels/${reelId}/like`, { method: next ? "POST" : "DELETE" })
      .then((result) => {
        setLiked(result.liked);
        setLikes(result.likes);
      })
      .catch((error: unknown) => {
        setLiked(!next);
        setLikes((n) => Math.max(0, n + (next ? -1 : 1)));
        Alert.alert("Couldn't do that", error instanceof ApiError ? error.message : "Please try again.");
      });
  };
  return { liked, likes, toggle };
}
