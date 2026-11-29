import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ShopRow } from "@/features/reels/ShopSheet";
import { apiRequest } from "@/lib/api";
import { COMMUNITY } from "@/lib/community-names";
import type { StoryGroup } from "@/lib/reels";
import { colors } from "@/theme/tokens";

/** Photos stay this long. Videos play to their end. */
const PHOTO_MS = 5000;
/** Holding a side for this long pauses the Drop instead of moving on. */
const HOLD_MS = 250;

const startIndex = (group: StoryGroup, watched: ReadonlySet<string>) => {
  const unseen = group.items.findIndex((item) => !item.viewed && !watched.has(item.id));
  return unseen < 0 ? 0 : unseen;
};

function StoryVideo({ url, paused, onProgress, onEnd }: { url: string; paused: boolean; onProgress: (value: number) => void; onEnd: () => void }) {
  const player = useVideoPlayer(url, (p) => {
    p.muted = false;
    p.timeUpdateEventInterval = 0.1;
    p.play();
  });
  useEffect(() => {
    const time = player.addListener("timeUpdate", ({ currentTime }) => {
      if (player.duration > 0) onProgress(currentTime / player.duration);
    });
    const end = player.addListener("playToEnd", onEnd);
    return () => {
      time.remove();
      end.remove();
    };
  }, [player, onProgress, onEnd]);
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" />;
}

/**
 * Full-screen Drops: one author's stories one after another, then the next author. Tap the right side for the next,
 * the left for the previous, hold to pause, tap the cross to close. Tagged plants stay on screen so
 * every Drop can sell.
 */
export function StoryViewer({ groups, start, watched, onClose, onViewed }: { groups: StoryGroup[]; start: number; watched: ReadonlySet<string>; onClose: () => void; onViewed: (reelId: string) => void }) {
  const insets = useSafeAreaInsets();
  const { status } = useAuth();
  const [g, setG] = useState(start);
  const [i, setI] = useState(() => startIndex(groups[start] as StoryGroup, watched));
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [shopping, setShopping] = useState(false);
  const group = groups[g] as StoryGroup;
  const item = group.items[i];
  const paused = held || shopping;

  const next = useCallback(() => {
    setProgress(0);
    if (i < group.items.length - 1) setI(i + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setI(startIndex(groups[g + 1] as StoryGroup, watched));
    } else onClose();
  }, [g, i, group.items.length, groups, onClose, watched]);

  const previous = useCallback(() => {
    setProgress(0);
    if (i > 0) setI(i - 1);
    else if (g > 0) {
      setG(g - 1);
      setI(0);
    }
  }, [g, i]);

  const itemId = item?.id;
  useEffect(() => {
    if (!itemId) return;
    onViewed(itemId);
    if (status === "authenticated") void apiRequest<void>(`/api/reels/${itemId}/view`, { method: "POST" }).catch(() => undefined);
  }, [itemId, status, onViewed]);

  // Photos advance on a timer; it stops while the person holds the screen or uses the products.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  }, [next]);
  useEffect(() => {
    if (!item || item.kind !== "image" || paused) return;
    const timer = setInterval(() => {
      setProgress((value) => Math.min(1, value + 50 / PHOTO_MS));
    }, 50);
    return () => clearInterval(timer);
  }, [item, paused]);
  useEffect(() => {
    if (progress >= 1 && item?.kind === "image") nextRef.current();
  }, [progress, item]);

  if (!item) return null;
  // A tap goes to the next / previous Drop (`onPress`); a hold pauses it and, once released, does nothing else
  // (`onLongPress` takes the press over, so letting go never also counts as a tap).
  const hold = { onPressIn: () => setHeld(true), onPressOut: () => setHeld(false), onLongPress: () => undefined, delayLongPress: HOLD_MS };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000" }} accessibilityViewIsModal accessibilityLabel={`${group.mine ? "Your" : `${group.author}'s`} ${COMMUNITY.story.many}`}>
        {item.kind === "video" ? (
          <StoryVideo key={item.id} url={item.mediaUrl} paused={paused} onProgress={setProgress} onEnd={next} />
        ) : (
          <Image key={item.id} source={{ uri: item.mediaUrl }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={item.caption || `${COMMUNITY.story.one} by ${group.author}`} />
        )}
        <LinearGradient pointerEvents="none" colors={["rgba(0,0,0,0.55)", "transparent"]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 140 }} />
        <LinearGradient pointerEvents="none" colors={["transparent", "rgba(0,0,0,0.8)"]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 320 }} />

        <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${COMMUNITY.story.one}`} {...hold} onPress={previous} style={{ position: "absolute", top: insets.top + 90, bottom: 240, left: 0, width: "33%" }} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Next ${COMMUNITY.story.one}`} {...hold} onPress={next} style={{ position: "absolute", top: insets.top + 90, bottom: 240, right: 0, width: "67%" }} />

        <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 8, left: 12, right: 12 }}>
          <View style={{ flexDirection: "row", gap: 4 }} accessibilityRole="progressbar" accessibilityLabel={`${COMMUNITY.story.one} ${i + 1} of ${group.items.length}`}>
            {group.items.map((entry, index) => (
              <View key={entry.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", overflow: "hidden" }}>
                <View style={{ height: 3, backgroundColor: "#fff", width: `${(index < i ? 1 : index === i ? progress : 0) * 100}%` }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
            <Text variant="body" style={{ color: colors.cream, fontWeight: "700" }}>
              {group.mine ? "You" : group.author}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="close" size={24} color={colors.cream} />
            </Pressable>
          </View>
        </View>

        <View
          style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 12, gap: 10 }}
          onTouchStart={() => setShopping(true)}
          onTouchEnd={() => setShopping(false)}
          onTouchCancel={() => setShopping(false)}
        >
          {item.caption ? (
            <Text variant="body" numberOfLines={3} style={{ color: colors.cream }}>
              {item.caption}
            </Text>
          ) : null}
          {item.products.slice(0, 2).map((product) => (
            <ShopRow key={product.handle} product={product} dark onNavigate={onClose} />
          ))}
        </View>
      </View>
    </Modal>
  );
}
