import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Frosting strength, 1 to 100. */
  intensity?: number;
  tint?: "light" | "dark";
};

/**
 * Frosted glass: a blurred, translucent surface with a bright hairline edge, the "liquid glass" look.
 * iOS blurs what is behind it for real. On Android it is a translucent frosted surface (true blur there needs
 * a dedicated blur target around the whole screen; the translucent tint keeps text readable either way).
 * Text on glass should be dark on light glass and light on dark glass, never in between.
 */
export function Glass({ children, style, intensity = 55, tint = "light" }: Props) {
  return (
    <BlurView
      intensity={intensity}
      tint={tint}
      style={[styles.base, tint === "light" ? styles.light : styles.dark, style]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  base: { overflow: "hidden", borderWidth: StyleSheet.hairlineWidth },
  light: { backgroundColor: "rgba(253,250,244,0.72)", borderColor: "rgba(255,255,255,0.75)" },
  dark: { backgroundColor: "rgba(26,44,22,0.55)", borderColor: "rgba(255,255,255,0.18)" },
});
