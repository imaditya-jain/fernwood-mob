import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { colors } from "@/theme/tokens";

const KINDS = [
  { name: "leaf" as const, color: colors.sage },
  { name: "leaf" as const, color: colors.moss },
  { name: "leaf-outline" as const, color: colors.sage },
  { name: "flower" as const, color: "#e3a58c" },
  { name: "flower-outline" as const, color: "#d98f78" },
];

/** At most this many at once, so the screen stays calm. */
const MAX_AT_ONCE = 3;

type Point = { x: number; y: number };
type Spec = {
  id: number;
  kind: (typeof KINDS)[number];
  size: number;
  from: Point;
  ctrl: Point;
  to: Point;
  spin: number;
  flip: number;
  ms: number;
  peak: number;
};

const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

/** A random point just outside one of the four edges (so it drifts in) or, now and then, somewhere inside (so it blooms in place). */
function randomPoint(w: number, h: number, inside: boolean): Point {
  if (inside) return { x: between(0.08, 0.92) * w, y: between(0.1, 0.9) * h };
  const edge = Math.floor(between(0, 4));
  if (edge === 0) return { x: between(0, w), y: -40 };
  if (edge === 1) return { x: w + 40, y: between(0, h) };
  if (edge === 2) return { x: between(0, w), y: h + 40 };
  return { x: -40, y: between(0, h) };
}

/** Any start, any finish, a random bend in between: no two drifts follow the same path. */
function makeSpec(id: number, w: number, h: number): Spec {
  const from = randomPoint(w, h, Math.random() < 0.15);
  let to = randomPoint(w, h, Math.random() < 0.15);
  // Make sure it actually travels across the screen rather than starting and ending next to each other.
  while (Math.hypot(to.x - from.x, to.y - from.y) < Math.min(w, h) * 0.6)
    to = randomPoint(w, h, false);
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const bend = between(-0.45, 0.45) * Math.max(w, h);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ctrl = { x: mid.x + (-dy / len) * bend, y: mid.y + (dx / len) * bend };
  return {
    id,
    kind: KINDS[Math.floor(between(0, KINDS.length))] ?? KINDS[0],
    size: Math.round(between(16, 32)),
    from,
    ctrl,
    to,
    spin: between(-420, 420),
    flip: between(20, 70),
    ms: between(9000, 17000),
    peak: between(0.45, 0.8),
  };
}

function Particle({
  spec,
  onDone,
}: {
  spec: Spec;
  onDone: (id: number) => void;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(
      1,
      { duration: spec.ms, easing: Easing.inOut(Easing.sin) },
      (finished) => {
        if (finished) runOnJS(onDone)(spec.id);
      },
    );
  }, [spec, t, onDone]);
  const style = useAnimatedStyle(() => {
    const u = t.value;
    const a = (1 - u) * (1 - u);
    const b = 2 * (1 - u) * u;
    const c = u * u;
    return {
      opacity: spec.peak * Math.min(u / 0.12, 1, (1 - u) / 0.15),
      transform: [
        { translateX: a * spec.from.x + b * spec.ctrl.x + c * spec.to.x },
        { translateY: a * spec.from.y + b * spec.ctrl.y + c * spec.to.y },
        { rotate: `${u * spec.spin}deg` },
        { rotateX: `${Math.sin(u * Math.PI * 4) * spec.flip}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.particle, style]}>
      <Ionicons
        name={spec.kind.name}
        size={spec.size}
        color={spec.kind.color}
      />
    </Animated.View>
  );
}

/**
 * A few leaves and petals (a random number, 1 to 3 at a time) drifting across the screen on random curved paths from
 * any edge to any other, then fading. Pure decoration: it never takes touches (pointerEvents none), stays faint, and
 * is switched off completely when the phone's reduce-motion setting is on.
 */
export function AmbientLeaf() {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [items, setItems] = useState<Spec[]>([]);
  const nextId = useRef(0);
  const live = useRef(0);

  const remove = useCallback((id: number) => {
    live.current = Math.max(0, live.current - 1);
    setItems((all) => all.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      const room = MAX_AT_ONCE - live.current;
      const count = Math.min(room, Math.ceil(between(0, 2.4)));
      if (count > 0) {
        const fresh = Array.from({ length: count }, () =>
          makeSpec(nextId.current++, width, height),
        );
        live.current += fresh.length;
        setItems((all) => [...all, ...fresh]);
      }
      timer = setTimeout(spawn, between(2500, 8000));
    };
    timer = setTimeout(spawn, 1500);
    return () => clearTimeout(timer);
  }, [reduced, width, height]);

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((spec) => (
        <Particle key={spec.id} spec={spec} onDone={remove} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: { position: "absolute", left: 0, top: 0 },
});
