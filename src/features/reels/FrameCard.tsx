import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { PopIcon } from "@/components/PopIcon";
import { Text } from "@/components/Text";
import { ShopRow } from "@/features/reels/ShopSheet";
import { useLikeReel } from "@/features/reels/useLikeReel";
import { useSaveReel } from "@/features/reels/useSaveReel";
import { COMMUNITY } from "@/lib/community-names";
import { REEL_TOPIC_LABELS, type Reel } from "@/lib/reels";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

/** One photo post (Frame) in the feed: the picture, like / comment / save, the caption and the plants it features. */
export function FrameCard({ reel }: { reel: Reel }) {
  const router = useRouter();
  const like = useLikeReel(reel.id, reel.liked, reel.likes);
  const save = useSaveReel(reel.id, reel.saved);
  const open = () => router.push({ pathname: "/reel/[id]", params: { id: reel.id } });
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14 }}>
        <View style={styles.avatar}>
          <Text variant="title" style={{ fontSize: 18 }}>
            {reel.author.charAt(0)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Pressable accessibilityRole="link" accessibilityLabel={`View ${reel.author}'s profile`} onPress={() => router.push({ pathname: "/reel/author/[key]", params: { key: reel.authorKey } })}>
            <Text variant="body" numberOfLines={1} style={{ fontFamily: fonts.bodySemibold, color: colors.forest }}>
              {reel.author}
            </Text>
          </Pressable>
          <Text variant="small">{REEL_TOPIC_LABELS[reel.topic]}</Text>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${COMMUNITY.post.one} by ${reel.author}${reel.caption ? `: ${reel.caption}` : ""}`} onPress={open}>
        <Image source={{ uri: reel.mediaUrl }} style={{ width: "100%", aspectRatio: Math.min(1.25, Math.max(0.6, reel.aspectRatio)), backgroundColor: colors.sand }} contentFit="cover" />
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingTop: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={like.liked ? "Unlike" : "Like"} accessibilityState={{ selected: like.liked }} onPress={like.toggle} style={styles.action}>
          <PopIcon name={like.liked ? "heart" : "heart-outline"} size={24} color={like.liked ? colors.clay : colors.forest} active={like.liked} />
          <Text variant="small" style={{ color: colors.forest }}>
            {like.likes}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Comments (${reel.comments})`} onPress={open} style={styles.action}>
          <Ionicons name="chatbubble-outline" size={22} color={colors.forest} />
          <Text variant="small" style={{ color: colors.forest }}>
            {reel.comments}
          </Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={save.saved ? `Remove from your ${COMMUNITY.saved}` : `Save to your ${COMMUNITY.saved}`} accessibilityState={{ selected: save.saved }} onPress={save.toggle} style={styles.action}>
          <PopIcon name={save.saved ? "bookmark" : "bookmark-outline"} size={24} color={save.saved ? colors.clay : colors.forest} active={save.saved} />
        </Pressable>
      </View>
      {reel.caption ? (
        <Text variant="body" style={{ paddingHorizontal: 14, paddingTop: 2, fontSize: 15, lineHeight: 21 }}>
          {reel.caption}
        </Text>
      ) : null}
      {reel.products.length > 0 ? (
        <View style={{ padding: 14, gap: 8 }}>
          <Text variant="eyebrow">Shop this</Text>
          {reel.products.map((product) => (
            <ShopRow key={product.handle} product={product} />
          ))}
        </View>
      ) : (
        <View style={{ height: 14 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.xl, overflow: "hidden", ...shadow.card },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" },
  action: { minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8 },
});
