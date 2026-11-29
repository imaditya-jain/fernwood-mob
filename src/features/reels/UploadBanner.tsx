import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { useUpload } from "@/features/reels/UploadProvider";
import { useLayout } from "@/theme/responsive";
import { colors, fonts, radius } from "@/theme/tokens";

/**
 * The Instagram-style "Posting…" strip: it floats under the top of every screen with a thumbnail and a progress bar
 * while the file is sent, turns into "Your post is live" when done, or offers Try again if it failed.
 */
export function UploadBanner() {
  const upload = useUpload();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { railWidth } = useLayout();
  const bar = useAnimatedStyle(
    () => ({
      width: withTiming(`${Math.round(upload.progress * 100)}%`, {
        duration: 250,
      }),
    }),
    [upload.progress],
  );
  if (upload.phase === "idle") return null;

  const failed = upload.phase === "error";
  const done = upload.phase === "done";
  const title = failed
    ? "Couldn't post"
    : done
      ? "Posted"
      : upload.phase === "preparing"
        ? "Getting ready…"
        : upload.phase === "finishing"
          ? "Almost done…"
          : "Sharing to Pulse…";

  return (
    <Animated.View
      entering={FadeInUp.duration(260)}
      exiting={FadeOutUp.duration(220)}
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 56,
        left: 16 + railWidth,
        right: 16,
        zIndex: 60,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          failed ? `${title}. ${upload.message ?? ""}` : title
        }
        onPress={() =>
          done ? (upload.dismiss(), router.push("/reel/mine")) : undefined
        }
      >
        <Glass tint="dark" intensity={60} style={styles.card}>
          <View style={styles.thumb}>
            {upload.thumbnailUri ? (
              <Image
                source={{ uri: upload.thumbnailUri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <Ionicons name="videocam" size={20} color={colors.cream} />
            )}
            {done ? (
              <View style={styles.tick}>
                <Ionicons name="checkmark" size={20} color={colors.cream} />
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text
              variant="small"
              style={{
                color: colors.cream,
                fontFamily: fonts.bodySemibold,
                fontSize: 14,
              }}
            >
              {title}
            </Text>
            {failed || done ? (
              <Text
                variant="small"
                numberOfLines={2}
                style={{ color: colors.cream, opacity: 0.85 }}
              >
                {upload.message}
              </Text>
            ) : (
              <View style={styles.track}>
                <Animated.View style={[styles.fill, bar]} />
              </View>
            )}
          </View>
          {failed ? (
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Try again"
                onPress={upload.retry}
                style={styles.action}
              >
                <Text
                  variant="small"
                  style={{
                    color: colors.forestDeep,
                    fontFamily: fonts.bodySemibold,
                  }}
                >
                  Retry
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss"
                hitSlop={10}
                onPress={upload.dismiss}
              >
                <Ionicons name="close" size={20} color={colors.cream} />
              </Pressable>
            </View>
          ) : done ? (
            <Ionicons name="chevron-forward" size={18} color={colors.cream} />
          ) : (
            <Text
              variant="small"
              style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}
            >
              {upload.phase === "uploading"
                ? `${Math.round(upload.progress * 100)}%`
                : ""}
            </Text>
          )}
        </Glass>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.xl,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  tick: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(49,67,41,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(250,243,229,0.25)",
    overflow: "hidden",
  },
  fill: { height: 5, borderRadius: 3, backgroundColor: colors.sage },
  action: {
    backgroundColor: colors.cream,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: "center",
  },
});
