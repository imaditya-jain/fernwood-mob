import { Switch } from "react-native";

import { colors } from "@/theme/tokens";

/**
 * An on/off switch in the brand colours. It is the system switch on purpose: HeroUI's Switch animates theme colours
 * it reads at run time, which failed on real devices ("Invalid color value") whenever that theme was not ready.
 */
export function ToggleSwitch({ value, onValueChange, label }: { value: boolean; onValueChange: (value: boolean) => void; label: string }) {
  return <Switch accessibilityLabel={label} value={value} onValueChange={onValueChange} trackColor={{ true: colors.forest, false: colors.border }} thumbColor={colors.cream} ios_backgroundColor={colors.border} />;
}
