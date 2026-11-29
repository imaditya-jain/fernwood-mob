import { Chip } from "heroui-native";
import { View } from "react-native";

import { Text } from "@/components/Text";
import { useHeroReady } from "@/components/ui/useHeroReady";
import { colors, fonts, radius } from "@/theme/tokens";

export type ChipTone = "accent" | "default" | "success" | "warning" | "danger";

const PLAIN: Record<ChipTone, { soft: { bg: string; fg: string }; solid: { bg: string; fg: string } }> = {
  accent: { soft: { bg: "rgba(49,67,41,0.12)", fg: colors.forest }, solid: { bg: colors.forest, fg: colors.cream } },
  default: { soft: { bg: colors.sageLight, fg: colors.forest }, solid: { bg: colors.sageLight, fg: colors.forest } },
  success: { soft: { bg: "rgba(82,101,64,0.18)", fg: colors.moss }, solid: { bg: colors.moss, fg: colors.cream } },
  warning: { soft: { bg: "rgba(191,98,61,0.18)", fg: colors.clayDeep }, solid: { bg: colors.clay, fg: colors.cream } },
  danger: { soft: { bg: "rgba(179,38,30,0.14)", fg: colors.danger }, solid: { bg: colors.danger, fg: colors.cream } },
};

/** A small status pill: HeroUI's Chip when its theme is available, an equivalent plain pill otherwise. */
export function StatusChip({ label, tone = "default", solid = false }: { label: string; tone?: ChipTone; solid?: boolean }) {
  const ready = useHeroReady();
  if (ready) {
    return (
      <Chip size="sm" variant={solid ? "primary" : "soft"} color={tone}>
        <Chip.Label className="font-body-semibold">{label}</Chip.Label>
      </Chip>
    );
  }
  const { bg, fg } = PLAIN[tone][solid ? "solid" : "soft"];
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text variant="small" style={{ color: fg, fontFamily: fonts.bodySemibold, fontSize: 12, lineHeight: 16 }}>
        {label}
      </Text>
    </View>
  );
}
