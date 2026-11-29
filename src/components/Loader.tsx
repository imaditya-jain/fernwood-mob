import LottieView from "lottie-react-native";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { colors } from "@/theme/tokens";

/** Where the sprout is paused when the phone's reduce-motion setting is on (all leaves open). */
const STILL_PROGRESS = 0.5;

/**
 * Fernwood's loader: a small sprout that grows, sways and starts again. It replaces the system spinner everywhere.
 * With reduce-motion on, it shows the grown sprout without moving.
 */
export function Loader({ size = 120, label }: { size?: number; label?: string }) {
  const reduced = useReducedMotion();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label ?? "Loading"} accessibilityLiveRegion="polite" style={{ alignItems: "center", justifyContent: "center" }}>
      <LottieView
        source={require("../../assets/lottie/sprout.json")}
        autoPlay={!reduced}
        loop={!reduced}
        {...(reduced ? { progress: STILL_PROGRESS } : {})}
        style={{ width: size, height: size }}
      />
      {label ? (
        <Text variant="small" style={{ color: colors.forest, marginTop: -8 }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}
