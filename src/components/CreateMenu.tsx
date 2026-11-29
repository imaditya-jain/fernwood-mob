import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { COMMUNITY } from "@/lib/community-names";
import { colors, radius } from "@/theme/tokens";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const OPTIONS: { icon: IconName; label: string; note: string; href: Href }[] = [
  { icon: "image-outline", label: `Share a ${COMMUNITY.post.one}`, note: "A photo that stays on your profile", href: { pathname: "/reel/new", params: { mode: "photo" } } },
  { icon: "videocam-outline", label: `Share a ${COMMUNITY.reel.one}`, note: "A video up to 30 seconds, gone after 24 hours", href: { pathname: "/reel/new", params: { mode: "video" } } },
  { icon: "flash-outline", label: `Share a ${COMMUNITY.story.one}`, note: "A photo or video that disappears after 24 hours", href: { pathname: "/reel/new", params: { format: "story" } } },
];

/** The "+" around the profile picture opens this, to share a Frame, a Flick or a Drop. */
export function CreateMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: "rgba(26,44,22,0.45)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable
          accessible={false}
          style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: insets.bottom + 16, paddingTop: 10 }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 10 }} />
          <Text variant="title" style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
            Create
          </Text>
          {OPTIONS.map((option) => (
            <Pressable
              key={option.label}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              onPress={() => {
                onClose();
                router.push(option.href);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, minHeight: 64 }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={option.icon} size={22} color={colors.forest} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="body" style={{ fontWeight: "600" }}>
                  {option.label}
                </Text>
                <Text variant="small">{option.note}</Text>
              </View>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
