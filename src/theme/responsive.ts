import { useWindowDimensions } from "react-native";

/**
 * Window size classes (Material 3 / Apple size classes): compact < 600 dp wide, medium 600-839, expanded >= 840.
 * A tablet is a device whose SHORTER side is at least 600 dp, so rotating one never turns it into a "phone layout".
 */
export type SizeClass = "compact" | "medium" | "expanded";

export const RAIL_WIDTH = 88;
export const RAIL_MARGIN = 12;
export const RAIL_ITEM_HEIGHT = 74;
export const RAIL_PADDING = 12;

export type Layout = {
  width: number;
  height: number;
  isTablet: boolean;
  isLandscape: boolean;
  sizeClass: SizeClass;
  /** Width left for content: the navigation rail takes its share on tablets. */
  railWidth: number;
  contentWidth: number;
  /** True when there is room to show two panes side by side (product, cart, sign-in). */
  twoPane: boolean;
  /** Number of equal columns for a card grid, given the narrowest comfortable card width. */
  /** `hasRail` is false on pushed screens, which cover the whole window (the rail only belongs to the tab screens). */
  columns: (minCard?: number, gap?: number, sidePadding?: number, hasRail?: boolean) => number;
};

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  const isTablet = Math.min(width, height) >= 600;
  const railWidth = isTablet ? RAIL_WIDTH + RAIL_MARGIN * 2 : 0;
  const contentWidth = width - railWidth;
  const sizeClass: SizeClass = width < 600 ? "compact" : width < 840 ? "medium" : "expanded";
  return {
    width,
    height,
    isTablet,
    isLandscape: width > height,
    sizeClass,
    railWidth,
    contentWidth,
    twoPane: isTablet && contentWidth >= 640,
    columns: (minCard = 170, gap = 14, sidePadding = 20, hasRail = true) =>
      Math.max(2, Math.floor(((hasRail ? contentWidth : width) - sidePadding * 2 + gap) / (minCard + gap))),
  };
}
