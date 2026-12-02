import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { type CareEvent, careEvents, type CarePlant, dayKey } from "@/lib/plant-care";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** How far ahead the calendar can be paged (the longest reminder period is two years). */
const MAX_MONTHS_AHEAD = 24;

const TASK_COLOR = { water: colors.forest, feed: colors.clay } as const;
const TASK_LABEL = { water: "Water", feed: "Feed" } as const;

function describe(events: CareEvent[]): string {
  if (events.length === 0) return "nothing due";
  return events.map((event) => `${TASK_LABEL[event.task].toLowerCase()} ${event.name}`).join(", ");
}

/**
 * Month view of every watering and feeding until each plant's reminder period ends. Dots mark the days (green = water,
 * clay = feed); tapping a day lists what is due. Dates follow the same rules as the phone reminders.
 */
export function CareCalendar({ plants, now }: { plants: CarePlant[]; now: Date }) {
  const [offset, setOffset] = useState(0);
  const today = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()), [now]);
  const [selected, setSelected] = useState(() => dayKey(today));

  const first = useMemo(() => new Date(today.getFullYear(), today.getMonth() + offset, 1), [today, offset]);
  const last = useMemo(() => new Date(first.getFullYear(), first.getMonth() + 1, 0), [first]);
  const events = useMemo(() => careEvents(plants, now, first, last), [plants, now, first, last]);

  const cells: (Date | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: last.getDate() }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey = dayKey(today);
  const selectedEvents = events.get(selected) ?? [];
  const selectedDate = new Date(`${selected}T00:00:00`);
  const inMonth = selectedDate.getMonth() === first.getMonth() && selectedDate.getFullYear() === first.getFullYear();
  const page = (step: number) => {
    const next = offset + step;
    setOffset(next);
    // Keep a day of the shown month selected: today on the current month, otherwise its first day.
    setSelected(next === 0 ? todayKey : dayKey(new Date(today.getFullYear(), today.getMonth() + next, 1)));
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={offset === 0} onPress={() => page(-1)} hitSlop={6} style={[styles.nav, offset === 0 && { opacity: 0.3 }]}>
          <Ionicons name="chevron-back" size={20} color={colors.forest} />
        </Pressable>
        <Text variant="title" accessibilityRole="header" style={{ fontSize: 18 }}>{MONTHS[first.getMonth()]} {first.getFullYear()}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={offset >= MAX_MONTHS_AHEAD} onPress={() => page(1)} hitSlop={6} style={[styles.nav, offset >= MAX_MONTHS_AHEAD && { opacity: 0.3 }]}>
          <Ionicons name="chevron-forward" size={20} color={colors.forest} />
        </Pressable>
      </View>
      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((day, i) => (
          <Text key={i} variant="small" style={styles.weekday}>{day}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((date, i) => {
          if (!date) return <View key={`e${i}`} style={styles.cell} />;
          const key = dayKey(date);
          const dayEvents = events.get(key) ?? [];
          const past = date.getTime() < today.getTime();
          const on = key === selected;
          const tasks = [...new Set(dayEvents.map((event) => event.task))];
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${WEEKDAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${key === todayKey ? ", today" : ""}: ${describe(dayEvents)}`}
              onPress={() => setSelected(key)}
              style={styles.cell}
            >
              <View style={[styles.day, key === todayKey && styles.today, on && styles.dayOn]}>
                <Text variant="small" style={{ color: on ? colors.cream : past ? colors.muted : colors.text, fontFamily: key === todayKey || on ? fonts.bodySemibold : fonts.body }}>
                  {date.getDate()}
                </Text>
              </View>
              <View style={styles.dots}>
                {tasks.map((task) => <View key={task} style={[styles.dot, { backgroundColor: TASK_COLOR[task] }]} />)}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={[styles.dot, { backgroundColor: TASK_COLOR.water }]} /><Text variant="small">Water</Text></View>
        <View style={styles.legendItem}><View style={[styles.dot, { backgroundColor: TASK_COLOR.feed }]} /><Text variant="small">Feed</Text></View>
      </View>
      {inMonth ? (
        <View accessibilityLiveRegion="polite" style={styles.list}>
          <Text variant="eyebrow" style={{ color: colors.muted }}>
            {selected === todayKey ? "Today" : `${WEEKDAY_NAMES[selectedDate.getDay()]} ${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()]}`}
          </Text>
          {selectedEvents.length === 0 ? (
            <Text variant="small">Nothing to do. Enjoy your plants.</Text>
          ) : (
            selectedEvents.map((event) => (
              <View key={`${event.plantId}-${event.task}`} style={styles.event}>
                <Ionicons name={event.task === "water" ? "water" : "nutrition"} size={16} color={TASK_COLOR[event.task]} />
                <Text variant="body" style={{ fontSize: 15, flex: 1 }} numberOfLines={1}>{TASK_LABEL[event.task]} {event.name}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8, ...shadow.card },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  nav: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  row: { flexDirection: "row" },
  weekday: { width: `${100 / 7}%`, textAlign: "center", color: colors.muted, fontFamily: fonts.bodyMedium },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 3 },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  today: { borderWidth: 1.5, borderColor: colors.forest },
  dayOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  legend: { flexDirection: "row", gap: 16, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  list: { gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12, marginTop: 4 },
  event: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.cream, borderRadius: radius.md, paddingHorizontal: 12, minHeight: 44 },
});
