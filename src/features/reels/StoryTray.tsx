import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { COMMUNITY } from "@/lib/community-names";
import type { StoryGroup } from "@/lib/reels";
import { colors } from "@/theme/tokens";

/** The row of rings at the top of Pulse. A coloured ring means something unwatched; grey means all seen. */
export function StoryTray({ groups, watched, onOpen }: { groups: StoryGroup[]; watched: ReadonlySet<string>; onOpen: (index: number) => void }) {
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
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 8 }} accessibilityLabel={COMMUNITY.story.many}>
      {groups.map((group, index) => {
        const allViewed = group.items.every((item) => item.viewed || watched.has(item.id));
        const first = group.items[0];
        return (
          <Pressable
            key={group.authorKey}
            accessibilityRole="button"
            accessibilityLabel={`${group.mine ? "Your" : `${group.author}'s`} ${COMMUNITY.story.many}${allViewed ? ", watched" : ", new"}`}
            onPress={() => onOpen(index)}
            style={{ width: 72, alignItems: "center", gap: 6 }}
          >
            {allViewed ? (
              <View style={[styles.ring, { backgroundColor: colors.border }]}>
                <Avatar uri={first?.kind === "image" ? first.mediaUrl : null} letter={group.author.charAt(0)} />
              </View>
            ) : (
              <LinearGradient colors={[colors.clay, colors.sage, colors.forest]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
                <Avatar uri={first?.kind === "image" ? first.mediaUrl : null} letter={group.author.charAt(0)} />
              </LinearGradient>
            )}
            <Text variant="small" numberOfLines={1} style={{ color: colors.text, textAlign: "center", width: 72 }}>
              {group.mine ? "You" : group.author}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Avatar({ uri, letter }: { uri: string | null; letter: string }) {
  return (
    <View style={styles.avatar}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text variant="title">{letter}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: 68, height: 68, borderRadius: 34, padding: 3, alignItems: "center", justifyContent: "center" },
  avatar: { width: "100%", height: "100%", borderRadius: 31, borderWidth: 2, borderColor: colors.cream, backgroundColor: colors.card, overflow: "hidden", alignItems: "center", justifyContent: "center" },
});
