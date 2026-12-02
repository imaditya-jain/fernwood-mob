import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Button } from "@/components/Button";
import { SwipeGuide } from "@/components/SwipeGuide";
import { Text } from "@/components/Text";
import { formatPrice } from "@/lib/format";
import { adaptDeck, type Answers, type FinderPlant } from "@/lib/plant-finder";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

/** Drag past this (or flick faster than FLICK px/s) to decide. */
const THRESHOLD = 110;
const FLICK = 800;
const EXIT = 520;
/** How many cards are mounted: the top one, the one behind it, and one more so its photo is decoded before it shows. */
const MOUNTED = 3;

type CardHandle = { fling: (like: boolean) => void };

type CardProps = {
  plant: FinderPlant;
  /** 0 = on top (draggable), 1 = right behind it, 2 = waiting (invisible). */
  depth: number;
  /** How far the top card has travelled towards a decision, 0..1; the card behind grows with it. */
  progress: SharedValue<number>;
  onDecide: (like: boolean) => void;
  onTouch: () => void;
  guide: boolean;
  ref?: Ref<CardHandle>;
};

function CardFace({ plant }: { plant: FinderPlant }) {
  return (
    <>
      <Image source={{ uri: plant.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={plant.id} />
      <View style={styles.caption}>
        <Text variant="title" style={{ color: colors.cream }}>{plant.name}</Text>
        <Text variant="small" style={{ color: colors.cream, opacity: 0.85 }}>{[plant.light, plant.size].filter(Boolean).join(" · ")}</Text>
        <Text variant="body" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>{formatPrice(plant.price)}</Text>
      </View>
    </>
  );
}

/**
 * One card. Each card owns its own position, so when the top card leaves nothing has to be reset: it simply unmounts,
 * and the card behind (same key, photo already decoded) becomes the top card where it already is. That is what removes
 * the flash between cards.
 */
function DeckCard({ plant, depth, progress, onDecide, onTouch, guide, ref }: CardProps) {
  const top = depth === 0;
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const leaving = useSharedValue(false);
  /** Which side of the threshold the drag is on (-1, 0, 1), so the haptic tick fires once per crossing. */
  const zone = useSharedValue(0);

  const tick = useCallback(() => void Haptics.selectionAsync(), []);

  const leave = useCallback(
    (like: boolean, velocity: number) => {
      "worklet";
      if (leaving.value) return;
      leaving.value = true;
      const target = like ? EXIT : -EXIT;
      // Keep the speed of the finger: a fast flick leaves quickly, a slow drag glides out.
      const speed = Math.max(Math.abs(velocity), 1600);
      const duration = reduceMotion ? 0 : Math.min(260, Math.max(120, (Math.abs(target - x.value) / speed) * 1000));
      x.value = withTiming(target, { duration }, (finished) => {
        if (finished) runOnJS(onDecide)(like);
      });
    },
    [leaving, x, reduceMotion, onDecide],
  );

  useImperativeHandle(ref, () => ({ fling: (like: boolean) => leave(like, 0) }), [leave]);

  // Tell the deck how far this card is from deciding, so the next card can grow into place.
  useAnimatedReaction(
    () => x.value,
    (value) => {
      if (top) progress.value = Math.min(1, Math.abs(value) / THRESHOLD);
    },
    [top],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(top)
        // Horizontal drags move the card; vertical ones still scroll the page.
        .activeOffsetX([-10, 10])
        .failOffsetY([-16, 16])
        .onBegin(() => runOnJS(onTouch)())
        .onUpdate((event) => {
          if (leaving.value) return;
          x.value = event.translationX;
          y.value = event.translationY * 0.2;
          const next = event.translationX > THRESHOLD ? 1 : event.translationX < -THRESHOLD ? -1 : 0;
          if (next !== zone.value) {
            if (next !== 0) runOnJS(tick)();
            zone.value = next;
          }
        })
        .onEnd((event) => {
          if (leaving.value) return;
          const like = event.translationX > THRESHOLD || (event.velocityX > FLICK && event.translationX > 0);
          const pass = event.translationX < -THRESHOLD || (event.velocityX < -FLICK && event.translationX < 0);
          if (like || pass) {
            y.value = withTiming(y.value + event.velocityY * 0.05, { duration: 200 });
            leave(like, event.velocityX);
          } else {
            x.value = withSpring(0, { damping: 18, stiffness: 220 });
            y.value = withSpring(0, { damping: 18, stiffness: 220 });
            zone.value = 0;
          }
        }),
    [top, onTouch, tick, leave, leaving, x, y, zone],
  );

  const style = useAnimatedStyle(() => {
    if (depth === 0) {
      return {
        opacity: 1,
        transform: [
          { translateX: x.value },
          { translateY: y.value },
          { rotate: `${interpolate(x.value, [-EXIT, 0, EXIT], [-14, 0, 14])}deg` },
          { scale: 1 },
        ],
      };
    }
    if (depth === 1) {
      return {
        opacity: 1,
        transform: [
          { translateX: 0 },
          { translateY: interpolate(progress.value, [0, 1], [12, 0]) },
          { rotate: "0deg" },
          { scale: interpolate(progress.value, [0, 1], [0.94, 1]) },
        ],
      };
    }
    return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 12 }, { rotate: "0deg" }, { scale: 0.94 }] };
  }, [depth]);

  const likeStamp = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [20, THRESHOLD], [0, 1], "clamp") }));
  const passStamp = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-THRESHOLD, -20], [1, 0], "clamp") }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.card, style]}
        pointerEvents={top ? "auto" : "none"}
        importantForAccessibility={top ? "auto" : "no-hide-descendants"}
        accessibilityElementsHidden={!top}
      >
        <CardFace plant={plant} />
        {top ? (
          <>
            <Animated.View style={[styles.stamp, styles.likeStamp, likeStamp]}>
              <Text variant="title" style={{ color: colors.cream }}>LIKE</Text>
            </Animated.View>
            <Animated.View style={[styles.stamp, styles.passStamp, passStamp]}>
              <Text variant="title" style={{ color: colors.cream }}>PASS</Text>
            </Animated.View>
            {guide ? <SwipeGuide /> : null}
          </>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

type Props<T extends FinderPlant> = {
  /** The first cards. The ones not yet shown are chosen again after every swipe, from `pool`, to follow the person's taste. */
  plants: T[];
  pool: T[];
  answers: Answers;
  onDone: (liked: string[], passed: string[]) => void;
};

/** Tinder-style deck: drag a card right to like, left to pass, or use the buttons. Drag past 110 px (or flick) to decide. */
export function SwipeDeck<T extends FinderPlant>({ plants: initial, pool, answers, onDone }: Props<T>) {
  const [plants, setPlants] = useState<T[]>(initial);
  const [verdicts, setVerdicts] = useState<("like" | "pass")[]>([]);
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState<string[]>([]);
  const [passed, setPassed] = useState<string[]>([]);
  /** The animated "how to swipe" demonstration, shown on the first card until the first touch. */
  const [guided, setGuided] = useState(true);
  const progress = useSharedValue(0);
  const topCard = useRef<CardHandle>(null);
  /** The card a decision was already taken for, so a double tap or a button during a throw never decides twice. */
  const decidedId = useRef<string | null>(null);

  const current = plants[index];

  // The new top card starts at rest; the one behind it starts small again.
  useLayoutEffect(() => {
    progress.value = 0;
  }, [current?.id, progress]);

  // Ask for the photos of the cards that come next, so they are ready before they slide into view.
  useEffect(() => {
    const upcoming = plants.slice(index + 1, index + 1 + MOUNTED).map((plant) => plant.image);
    if (upcoming.length > 0) void Image.prefetch(upcoming).catch(() => undefined);
  }, [plants, index]);

  const decide = useCallback(
    (like: boolean) => {
      if (!current || decidedId.current === current.id) return;
      decidedId.current = current.id;
      setGuided(false);
      void Haptics.impactAsync(like ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
      const nextLiked = like ? [...liked, current.id] : liked;
      const nextPassed = like ? passed : [...passed, current.id];
      const nextVerdicts = [...verdicts, like ? ("like" as const) : ("pass" as const)];
      setLiked(nextLiked);
      setPassed(nextPassed);
      setVerdicts(nextVerdicts);
      // What is on screen and the next card stay; the cards after them follow what the person has liked and passed.
      const adapted = adaptDeck(pool, answers, plants, nextVerdicts, initial.length);
      setPlants(adapted);
      if (index + 1 >= adapted.length) onDone(nextLiked, nextPassed);
      else setIndex(index + 1);
    },
    [current, index, liked, passed, verdicts, plants, pool, answers, initial.length, onDone],
  );

  const touched = useCallback(() => setGuided(false), []);

  if (!current) return null;

  const visible = plants.slice(index, index + MOUNTED);
  return (
    <View accessibilityLabel={`Plant ${index + 1} of ${plants.length}: ${current.name}`} style={{ gap: 18 }}>
      <Text variant="small" accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>
        {index + 1} of {plants.length} · swipe right to like, left to pass
      </Text>
      <View style={styles.stack}>
        {/* Drawn back to front, so the top card is last (on top). Keys are plant ids: a card keeps its photo as it moves up. */}
        {visible
          .map((plant, depth) => (
            <DeckCard
              key={plant.id}
              ref={depth === 0 ? topCard : undefined}
              plant={plant}
              depth={depth}
              progress={progress}
              onDecide={decide}
              onTouch={touched}
              guide={depth === 0 && guided && index === 0}
            />
          ))
          .reverse()}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Pass" variant="outline" onPress={() => topCard.current?.fling(false)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Like" onPress={() => topCard.current?.fling(true)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { height: 440 },
  card: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.sand,
    ...shadow.card,
  },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 18,
    gap: 2,
    backgroundColor: "rgba(26,44,22,0.72)",
  },
  stamp: {
    position: "absolute",
    top: 28,
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  likeStamp: {
    left: 20,
    borderColor: colors.cream,
    backgroundColor: "rgba(49,67,41,0.7)",
    transform: [{ rotate: "-12deg" }],
  },
  passStamp: {
    right: 20,
    borderColor: colors.cream,
    backgroundColor: "rgba(191,98,61,0.8)",
    transform: [{ rotate: "12deg" }],
  },
});
