import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { COMMUNITY } from "@/lib/community-names";
import type { StoryGroup } from "@/lib/reels";
import { colors } from "@/theme/tokens";

/** The row of rings at the top of Pulse. A coloured ring means something unwatched; grey means all seen. */
export function StoryTray({ groups, watched, onOpen, compact = false }: { groups: StoryGroup[]; watched: ReadonlySet<string>; onOpen: (index: number) => void; compact?: boolean }) {
  // The compact tray (inside the feed) takes no space at all when there is nothing to show.
  if (groups.length === 0 && compact) return null;
  if (groups.length === 0) {
    return (
      <View style={{ backgroundColor: "rgba(155,171,138,0.25)", borderRadius: 16, padding: 14 }}>
        <Text variant="small" style={{ color: colors.text }}>
          No {COMMUNITY.story.many} right now. They appear here for 24 hours when someone shares one.
        </Text>
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: compact ? 12 : 14, paddingRight: 8 }} accessibilityLabel={COMMUNITY.story.many}>
      {groups.map((group, index) => {
        const allViewed = group.items.every((item) => item.viewed || watched.has(item.id));
        const first = group.items[0];
        return (
          <Pressable
            key={group.authorKey}
            accessibilityRole="button"
            accessibilityLabel={`${group.mine ? "Your" : `${group.author}'s`} ${COMMUNITY.story.many}${allViewed ? ", watched" : ", new"}`}
            onPress={() => onOpen(index)}
            style={{ width: compact ? 62 : 72, alignItems: "center", gap: compact ? 4 : 6 }}
          >
            {allViewed ? (
              <View style={[styles.ring, compact && styles.ringCompact, { backgroundColor: colors.border }]}>
                <Avatar uri={first?.kind === "image" ? first.mediaUrl : null} letter={group.author.charAt(0)} compact={compact} />
              </View>
            ) : (
              <LinearGradient colors={[colors.clay, colors.sage, colors.forest]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={[styles.ring, compact && styles.ringCompact]}>
                <Avatar uri={first?.kind === "image" ? first.mediaUrl : null} letter={group.author.charAt(0)} compact={compact} />
              </LinearGradient>
            )}
            <Text variant="small" numberOfLines={1} style={{ color: colors.text, textAlign: "center", width: compact ? 62 : 72, fontSize: compact ? 11 : 13 }}>
              {group.mine ? "You" : group.author}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * The picture inside a ring, with the author's initial underneath it as a fallback while (or if) the picture does not
 * load. Plain views on purpose: this sits in a row people see first, so its layout must never depend on styling that
 * might not be ready.
 */
function Avatar({ uri, letter, compact }: { uri: string | null; letter: string; compact: boolean }) {
  const size = compact ? 50 : 62;
  return (
    <View style={{ width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, borderWidth: 2, borderColor: colors.cream, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.sageLight }}>
      <Text variant="title" style={{ fontSize: compact ? 18 : 22, color: colors.forest }}>
        {letter}
      </Text>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: 68, height: 68, borderRadius: 34, padding: 3, alignItems: "center", justifyContent: "center" },
  ringCompact: { width: 56, height: 56, borderRadius: 28, padding: 2.5 },
  avatar: { width: "100%", height: "100%", borderRadius: 31, borderWidth: 2, borderColor: colors.cream, backgroundColor: colors.card, overflow: "hidden", alignItems: "center", justifyContent: "center" },
});
