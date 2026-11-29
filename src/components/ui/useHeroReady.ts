import { useThemeColor } from "heroui-native";

/**
 * True when HeroUI's theme is actually available to this screen (its colours resolve to real colour values). HeroUI
 * parts read those colours while they animate; if they are missing (for example a stale Metro cache that has not
 * picked up the stylesheet yet) they log errors and lose their layout. Callers use this to fall back to plain
 * components in that case, so the app stays correct either way.
 */
export function useHeroReady(): boolean {
  const background = useThemeColor("background");
  return typeof background === "string" && /^(#|rgb|hsl)/i.test(background.trim());
}
