import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { PopIcon } from "@/components/PopIcon";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { FollowButton } from "@/features/reels/FollowButton";
import { CommentsSheet } from "@/features/reels/CommentsSheet";
import { ShopSheet } from "@/features/reels/ShopSheet";
import { useSaveReel } from "@/features/reels/useSaveReel";
import { FORMAT_LABEL } from "@/lib/community-names";
import { ApiError, apiRequest } from "@/lib/api";
import { type FollowStatus, type Reel, REEL_TOPIC_LABELS, REPORT_REASONS, timeLeft } from "@/lib/reels";
import { colors, radius } from "@/theme/tokens";

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

function RailButton({ icon, label, count, onPress, color = colors.cream, active }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; count?: number; onPress: () => void; color?: string; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ alignItems: "center", gap: 2 }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(26,44,22,0.45)", alignItems: "center", justifyContent: "center" }}>
        {active === undefined ? <Ionicons name={icon} size={26} color={color} /> : <PopIcon name={icon} size={26} color={color} active={active} />}
      </View>
      {count !== undefined ? (
        <Text variant="small" style={{ color: colors.cream, fontWeight: "600" }}>
          {compact(count)}
        </Text>
      ) : null}
    </Pressable>
  );
}

function VideoLayer({ url, active, muted }: { url: string; active: boolean; muted: boolean }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? "Pause video" : "Play video"}
      onPress={() => (player.playing ? player.pause() : player.play())}
      style={{ flex: 1 }}
    >
      <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} surfaceType="textureView" />
      {!isPlaying && active ? (
        <View pointerEvents="none" style={{ ...absolute, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="play" size={64} color="rgba(250,243,229,0.85)" />
        </View>
      ) : null}
    </Pressable>
  );
}

const absolute = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

export function ReelItem({ reel, height, active, muted, onToggleMute, bottomInset, topInset, onDeleted }: { reel: Reel; height: number; active: boolean; muted: boolean; onToggleMute: () => void; bottomInset: number; topInset: number; onDeleted?: () => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const { status: auth } = useAuth();
  const [follow, setFollow] = useState<FollowStatus>(reel.followStatus);
  // Tall media (9:16, 7:11) fills the screen; squarer media is shown whole.
  const tall = reel.aspectRatio <= 0.7;
  const [liked, setLiked] = useState(reel.liked);
  const [likes, setLikes] = useState(reel.likes);
  const [comments, setComments] = useState(reel.comments);
  const [showComments, setShowComments] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const save = useSaveReel(reel.id, reel.saved);

  const toggleLike = () => {
    if (auth !== "authenticated") {
      router.push("/auth/login");
      return;
    }
    const next = !liked;
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    apiRequest<{ liked: boolean; likes: number }>(`/api/reels/${reel.id}/like`, { method: next ? "POST" : "DELETE" })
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

  const report = () =>
    Alert.alert("Report this reel", "Why are you reporting it?", [
      ...REPORT_REASONS.map((reason) => ({
        text: reason.label,
        onPress: () => {
          apiRequest<void>(`/api/reels/${reel.id}/report`, { method: "POST", json: { reason: reason.id } })
            .then(() => Alert.alert("Thank you", "We'll take a look."))
            .catch((error: unknown) => Alert.alert("Couldn't report", error instanceof ApiError ? error.message : "Please try again."));
        },
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);

  const remove = () =>
    Alert.alert("Delete this reel?", "It will be removed for everyone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          apiRequest<void>(`/api/reels/${reel.id}`, { method: "DELETE" })
            .then(() =>
              Promise.all([
                client.invalidateQueries({ queryKey: ["reels"] }),
                client.invalidateQueries({ queryKey: ["reels-mine"] }),
                client.invalidateQueries({ queryKey: ["reel-author"] }),
                client.invalidateQueries({ queryKey: ["reel"] }),
              ]),
            )
            .then(() => onDeleted?.())
            .catch((error: unknown) => Alert.alert("Couldn't delete", error instanceof ApiError ? error.message : "Please try again."));
        },
      },
    ]);

  return (
    <View style={{ height, backgroundColor: colors.forestDeep }}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        {/* A wide or square picture keeps its own shape on a soft blurred copy of itself, like Instagram. */}
        {!tall && reel.kind === "image" ? <Image source={{ uri: reel.mediaUrl }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} /> : null}
        <View style={tall ? { flex: 1 } : { width: "100%", aspectRatio: reel.aspectRatio }}>
          {reel.kind === "video" ? (
            <VideoLayer url={reel.mediaUrl} active={active} muted={muted} />
          ) : (
            <Image source={{ uri: reel.mediaUrl }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={reel.caption || `Photo by ${reel.author}`} />
          )}
        </View>
      </View>

      <LinearGradient pointerEvents="none" colors={["transparent", "rgba(26,44,22,0.82)"]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 260 }} />

      <View pointerEvents="box-none" style={{ position: "absolute", left: 16, right: 80, bottom: bottomInset + 20, gap: 8 }}>
        <View style={{ alignSelf: "flex-start", backgroundColor: "rgba(250,243,229,0.2)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text variant="small" style={{ color: colors.cream }}>
            {REEL_TOPIC_LABELS[reel.topic]}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable accessibilityRole="link" accessibilityLabel={`View ${reel.author}'s profile`} onPress={() => router.push({ pathname: "/reel/author/[key]", params: { key: reel.authorKey } })}>
            <Text variant="body" style={{ color: colors.cream, fontWeight: "700" }}>
              {reel.author}
            </Text>
          </Pressable>
          {!reel.mine && reel.authorKey ? <FollowButton compact authorKey={reel.authorKey} status={follow} onChange={setFollow} /> : null}
        </View>
        {reel.expiresAt ? (
          <Text variant="small" style={{ color: colors.cream, opacity: 0.85 }}>
            {timeLeft(reel.expiresAt)}
          </Text>
        ) : null}
        {reel.caption ? (
          <Text variant="body" numberOfLines={3} style={{ color: colors.cream }}>
            {reel.caption}
          </Text>
        ) : null}
      </View>

      <View style={{ position: "absolute", right: 12, bottom: bottomInset + 20, gap: 16 }}>
        <RailButton icon={liked ? "heart" : "heart-outline"} color={liked ? colors.clay : colors.cream} label={liked ? "Unlike" : "Like"} count={likes} onPress={toggleLike} active={liked} />
        <RailButton icon="chatbubble-outline" label="Comments" count={comments} onPress={() => setShowComments(true)} />
        <RailButton icon={save.saved ? "bookmark" : "bookmark-outline"} color={save.saved ? colors.clay : colors.cream} label={save.saved ? "Remove from your Vault" : "Save to your Vault"} onPress={save.toggle} active={save.saved} />
        {reel.kind === "video" ? <RailButton icon={muted ? "volume-mute" : "volume-high"} label={muted ? "Turn sound on" : "Turn sound off"} onPress={onToggleMute} /> : null}
        {reel.mine ? <RailButton icon="create-outline" label="Edit" onPress={() => router.push({ pathname: "/reel/edit", params: { id: reel.id } })} /> : null}
        <RailButton icon={reel.mine ? "trash-outline" : "flag-outline"} label={reel.mine ? `Delete ${FORMAT_LABEL[reel.format]}` : `Report ${FORMAT_LABEL[reel.format]}`} onPress={reel.mine ? remove : report} />
      </View>

      <ShopSheet products={reel.products} visible={showShop} onClose={() => setShowShop(false)} />
      <CommentsSheet reelId={reel.id} visible={showComments} onClose={() => setShowComments(false)} onCountChange={(delta) => setComments((n) => Math.max(0, n + delta))} />
      {reel.products.length > 0 ? <ShopCornerButton top={topInset + 8} count={reel.products.length} onPress={() => setShowShop(true)} /> : null}
    </View>
  );
}

/** Small corner button: it keeps the picture clear, and the products are one tap away. */
function ShopCornerButton({ count, top, onPress }: { count: number; top: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Shop this, ${count} ${count === 1 ? "product" : "products"}`}
      onPress={onPress}
      style={{ position: "absolute", top, right: 12, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name="bag-handle-outline" size={24} color={colors.forest} />
      <View style={{ position: "absolute", top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.clay, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
        <Text variant="small" style={{ color: colors.cream, fontSize: 11, lineHeight: 14, fontWeight: "700" }}>
          {count}
        </Text>
      </View>
    </Pressable>
  );
}
