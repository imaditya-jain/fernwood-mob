import { View } from "react-native";

import { Button } from "@/components/Button";
import { Loader } from "@/components/Loader";
import { Text } from "@/components/Text";

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: 32, alignItems: "center" }}>
      <Loader {...(label ? { label } : {})} />
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ padding: 32, alignItems: "center", gap: 12 }}>
      <Text variant="title">We couldn&apos;t load this</Text>
      <Text variant="small" style={{ textAlign: "center" }}>
        Check your connection and try again.
      </Text>
      <Button label="Try again" variant="outline" onPress={onRetry} />
    </View>
  );
}
