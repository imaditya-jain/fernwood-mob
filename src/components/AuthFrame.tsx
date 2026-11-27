import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton } from "@/components/BackButton";
import { Text } from "@/components/Text";
import { useLayout } from "@/theme/responsive";
import { colors } from "@/theme/tokens";

/** Shared look for the sign-in screens: forest header band, cream sheet with the form. */
export function AuthFrame({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { twoPane, width } = useLayout();
  if (twoPane) {
    return (
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.cream }}>
        <LinearGradient colors={[colors.forestDeep, colors.forest, colors.moss]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: width * 0.42, paddingTop: insets.top + 16, paddingHorizontal: 40, paddingBottom: insets.bottom + 40, justifyContent: "space-between", overflow: "hidden" }}>
          <Ionicons name="leaf" size={420} color={colors.cream} style={{ position: "absolute", right: -120, bottom: -80, opacity: 0.07 }} />
          <BackButton onDark />
          <View>
            <Text variant="eyebrow" style={{ color: colors.sage }}>{eyebrow}</Text>
            <Text variant="display" style={{ color: colors.cream, marginTop: 8, fontSize: 48, lineHeight: 52 }}>{title}</Text>
            {intro ? <Text variant="body" style={{ color: colors.cream, opacity: 0.8, marginTop: 12, maxWidth: 380 }}>{intro}</Text> : null}
          </View>
        </LinearGradient>
        <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 40 }} showsVerticalScrollIndicator={false}>
          <View style={{ width: "100%", maxWidth: 480, gap: 16 }}>{children}</View>
        </KeyboardAwareScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.forestDeep }}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient colors={[colors.forestDeep, colors.forest, colors.moss]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 12, paddingHorizontal: 24, paddingBottom: 48, overflow: "hidden" }}>
          <Ionicons name="leaf" size={220} color={colors.cream} style={{ position: "absolute", right: -50, top: 10, opacity: 0.07 }} />
          <BackButton onDark />
          <Text variant="eyebrow" style={{ color: colors.sage, marginTop: 20 }}>
            {eyebrow}
          </Text>
          <Text variant="display" style={{ color: colors.cream, marginTop: 6 }}>
            {title}
          </Text>
          {intro ? (
            <Text variant="body" style={{ color: colors.cream, opacity: 0.8, marginTop: 8 }}>
              {intro}
            </Text>
          ) : null}
        </LinearGradient>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.cream,
            borderTopLeftRadius: 36,
            borderTopRightRadius: 36,
            marginTop: -28,
            padding: 24,
            paddingTop: 30,
            paddingBottom: insets.bottom + 24,
            gap: 16,
          }}
        >
          {children}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}
