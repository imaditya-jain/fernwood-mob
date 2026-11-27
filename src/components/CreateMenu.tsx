import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { colors, radius } from "@/theme/tokens";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const OPTIONS: { icon: IconName; label: string; note: string; href: Href }[] = [
  { icon: "image-outline", label: "Post a photo", note: "Share a picture of your plants or garden", href: { pathname: "/reel/new", params: { mode: "photo" } } },
  { icon: "videocam-outline", label: "Create a reel", note: "A video up to 30 seconds", href: { pathname: "/reel/new", params: { mode: "video" } } },
  { icon: "albums-outline", label: "My posts and reels", note: "See their status and manage them", href: "/reel/mine" },
];

/** The "+" around the profile picture opens this, like creating a post or story on Instagram. */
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
