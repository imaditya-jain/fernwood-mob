import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { colors, fonts } from "@/theme/tokens";

type Props = TextInputProps & { label: string; error?: string | undefined; hint?: string };

export function TextField({ label, error, hint, style, secureTextEntry, ...rest }: Props) {
  // A password field gets an eye button: people mistype on a phone and cannot see what they typed.
  const [shown, setShown] = useState(false);
  const focus = useSharedValue(0);
  const ring = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.value, [0, 1], ["rgba(49,67,41,0.0)", colors.forest]),
    backgroundColor: interpolateColor(focus.value, [0, 1], ["rgba(49,67,41,0.06)", colors.card]),
  }));
  return (
    <View style={{ gap: 6 }}>
      <Text variant="small" style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>
        {label}
      </Text>
      <Animated.View style={[styles.field, ring, error ? { borderColor: colors.danger } : null]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...rest}
          secureTextEntry={secureTextEntry ? !shown : false}
          onFocus={(event) => {
            focus.value = withTiming(1, { duration: 180 });
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            focus.value = withTiming(0, { duration: 180 });
            rest.onBlur?.(event);
          }}
          style={[styles.input, secureTextEntry ? { paddingRight: 52 } : null, style]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? "Hide password" : "Show password"}
            hitSlop={8}
            onPress={() => setShown((value) => !value)}
            style={styles.eye}
          >
            <Ionicons name={shown ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </Animated.View>
      {error ? (
        <Text variant="small" accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small">{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  eye: { position: "absolute", right: 0, top: 0, bottom: 0, width: 52, alignItems: "center", justifyContent: "center" },
  field: { borderRadius: 18, borderWidth: 1.5 },
  input: {
    minHeight: 54,
    paddingHorizontal: 18,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
  },
});
