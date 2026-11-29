import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { colors } from "@/theme/tokens";

/** What a screen shows if something unexpected goes wrong inside it: a calm page and a way to retry, not a crash. */
export function ScreenError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12, backgroundColor: colors.cream }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="leaf-outline" size={32} color={colors.forest} />
      </View>
      <Text variant="title" style={{ textAlign: "center" }}>
        Something went wrong
      </Text>
      <Text variant="small" style={{ textAlign: "center", maxWidth: 280 }}>
        This screen hit a problem. Nothing you have done is lost. Please try again.
      </Text>
      <View style={{ marginTop: 8 }}>
        <Button label="Try again" onPress={onRetry} />
      </View>
    </View>
  );
}
