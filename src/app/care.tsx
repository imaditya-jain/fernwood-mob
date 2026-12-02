import { Ionicons } from "@expo/vector-icons";
import { StatusChip } from "@/components/ui/StatusChip";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { ProductCard } from "@/components/ProductCard";
import { Loading } from "@/components/QueryState";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { CareCalendar } from "@/features/care/CareCalendar";
import { reminderPermission } from "@/features/care/reminders";
import { useCarePlants, useIdentifyPlant, useMarkDone, useRemovePlant, useSavePlant, useUpdatePlant } from "@/features/care/useCare";
import { ApiError } from "@/lib/api";
import {
  AGO_OPTIONS,
  COMMON_FEED_DAYS,
  COMMON_WATER_DAYS,
  type CarePlant,
  type CarePreview,
  CUSTOM_MONTHS,
  DEFAULT_REMIND_MONTHS,
  dueState,
  dueText,
  FEED_AGO_OPTIONS,
  MAX_CARE_PLANTS,
  plantTasks,
  REMIND_PRESETS,
  remindUntilFrom,
  shortDate,
} from "@/lib/plant-care";
import { pickPhoto, shrinkPhoto } from "@/lib/pickPhoto";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, fonts, radius, shadow } from "@/theme/tokens";

const DAY_MS = 86_400_000;
const MESSAGES = ["Recognising your plant…", "Reading trusted care guides…", "Working out how often it needs water…", "Matching helpful products…"];

const friendly = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 429) return "You've reached today's limit. Please come back tomorrow.";
    if (error.status === 404) return "Plant care isn't available on the shop yet. Please try again soon.";
    return error.message;
  }
  return "Something went wrong. Check your connection and try again.";
};

const unique = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

function Chips<T extends string | number | null>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="small" style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${label}: ${option.label}`}
              onPress={() => onChange(option.value)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text variant="small" style={{ color: on ? colors.cream : colors.forest, fontFamily: fonts.bodySemibold }}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function AdviceRows({ advice }: { advice: NonNullable<CarePlant["advice"]> }) {
  const rows: [string, string][] = [
    ["Light", advice.light],
    ["Watering", advice.waterHow],
    ["Feeding", advice.feedHow],
    ["Humidity", advice.humidity],
    ["Winter", advice.winterNote],
    ["Repotting", advice.repot],
    ["Pets", advice.petSafety],
  ];
  return (
    <View style={{ gap: 10 }}>
      {rows.filter(([, text]) => text).map(([label, text]) => (
        <View key={label}>
          <Text variant="eyebrow">{label}</Text>
          <Text variant="body" style={{ fontSize: 15, lineHeight: 21 }}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

function Sources({ sources }: { sources: CarePlant["sources"] }) {
  if (sources.length === 0) return <Text variant="small">No source page was found for this plant, so the notes are general guidance.</Text>;
  return (
    <View style={{ gap: 4 }}>
      <Text variant="small">Sources</Text>
      {sources.map((source) => (
        <Pressable key={source.url} accessibilityRole="link" accessibilityLabel={`Open source: ${source.title}`} onPress={() => void Linking.openURL(source.url)} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text variant="small" style={{ color: colors.forest, textDecorationLine: "underline" }}>{source.title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Products({ products }: { products: CarePlant["products"] }) {
  if (products.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Text variant="title" style={{ fontSize: 18 }}>Helpful for this plant</Text>
      {products.map(({ product, reason }) => (
        <View key={product.id} style={{ gap: 6 }}>
          <ProductCard product={product} />
          <Text variant="small">{reason}</Text>
        </View>
      ))}
    </View>
  );
}

const CUSTOM = -1;

/** "Remind me for": 3 months, 6 months, 1 year or a custom number of months, with the resulting end date. */
function RemindPicker({ months, onChange }: { months: number; onChange: (months: number) => void }) {
  const [custom, setCustom] = useState(() => !REMIND_PRESETS.some((preset) => preset.months === months));
  const options = [...REMIND_PRESETS.map((preset) => ({ value: preset.months as number, label: preset.label })), { value: CUSTOM, label: "Custom" }];
  const step = (by: number) => onChange(Math.min(CUSTOM_MONTHS.max, Math.max(CUSTOM_MONTHS.min, months + by)));
  return (
    <View style={{ gap: 10 }}>
      <Chips
        label="Remind me for"
        options={options}
        value={custom ? CUSTOM : months}
        onChange={(value) => {
          setCustom(value === CUSTOM);
          if (value !== CUSTOM) onChange(value);
        }}
      />
      {custom ? (
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="One month less" disabled={months <= CUSTOM_MONTHS.min} onPress={() => step(-1)} style={[styles.stepBtn, months <= CUSTOM_MONTHS.min && { opacity: 0.35 }]}>
            <Ionicons name="remove" size={20} color={colors.cream} />
          </Pressable>
          <Text variant="body" accessibilityRole="adjustable" accessibilityValue={{ text: `${months} months` }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === "increment" ? 1 : -1)} style={{ flex: 1, textAlign: "center", fontFamily: fonts.bodySemibold }}>
            {months} {months === 1 ? "month" : "months"}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="One month more" disabled={months >= CUSTOM_MONTHS.max} onPress={() => step(1)} style={[styles.stepBtn, months >= CUSTOM_MONTHS.max && { opacity: 0.35 }]}>
            <Ionicons name="add" size={20} color={colors.cream} />
          </Pressable>
        </View>
      ) : null}
      <Text variant="small">Reminders until {shortDate(remindUntilFrom(new Date(), months))}</Text>
    </View>
  );
}

/** How long a saved plant's reminders run, with a way to change (or renew) the period. */
function ReminderPeriod({ plant, now }: { plant: CarePlant; now: Date }) {
  const update = useUpdatePlant();
  const [editing, setEditing] = useState(false);
  const [months, setMonths] = useState(DEFAULT_REMIND_MONTHS);
  const until = plant.remindUntil ? new Date(plant.remindUntil) : null;
  const ended = until !== null && until.getTime() < now.getTime();
  const name = plant.nickname || plant.commonName;

  if (editing) {
    return (
      <View style={[styles.task, { flexDirection: "column", alignItems: "stretch", gap: 12 }]}>
        <RemindPicker months={months} onChange={setMonths} />
        {update.isError ? <Text accessibilityRole="alert" variant="small" style={{ color: colors.danger }}>{friendly(update.error)}</Text> : null}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Cancel" variant="outline" onPress={() => { update.reset(); setEditing(false); }} /></View>
          <View style={{ flex: 1 }}>
            <Button
              label="Save"
              loading={update.isPending}
              onPress={() => update.mutate({ id: plant.id, remindUntil: remindUntilFrom(new Date(), months).toISOString() }, { onSuccess: () => setEditing(false) })}
            />
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Ionicons name={ended ? "notifications-off-outline" : "calendar-outline"} size={16} color={ended ? colors.danger : colors.muted} />
      <Text variant="small" style={{ flex: 1, color: ended ? colors.danger : colors.muted }}>
        {until ? `${ended ? "Reminders ended" : "Reminders until"} ${shortDate(until)}` : "Reminders keep going"}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${ended ? "Renew" : "Change"} reminders for ${name}`} onPress={() => setEditing(true)} style={styles.link}>
        <Text variant="small" style={{ color: colors.forest, fontFamily: fonts.bodySemibold }}>{ended ? "Renew" : "Change"}</Text>
      </Pressable>
    </View>
  );
}

function Task({ label, due, every, busy, onDone, doneLabel, now }: { label: string; due: string | null; every: number | null; busy: boolean; onDone: () => void; doneLabel: string; now: Date }) {
  const date = due ? new Date(due) : null;
  const state = dueState(date, now);
  // Overdue is the loud one (danger), today is the brand colour, anything later is quiet.
  const chipColor = state === "overdue" ? "danger" : state === "today" ? "accent" : "default";
  return (
    <View style={styles.task}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="eyebrow" style={{ color: colors.muted }}>{label}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <StatusChip label={dueText(date, now)} tone={chipColor} solid={state === "overdue" || state === "today"} />
          {every ? <Text variant="small">every {every} days</Text> : null}
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={doneLabel} disabled={busy} onPress={onDone} style={[styles.done, busy && { opacity: 0.5 }]}>
        <Ionicons name="checkmark" size={16} color={colors.cream} />
        <Text variant="small" style={{ color: colors.cream, fontFamily: fonts.bodySemibold }}>Done</Text>
      </Pressable>
    </View>
  );
}

function PlantCard({ plant, now }: { plant: CarePlant; now: Date }) {
  const mark = useMarkDone();
  const remove = useRemovePlant();
  const [open, setOpen] = useState(false);
  const [splash, setSplash] = useState(false);
  const name = plant.nickname || plant.commonName;

  const done = (action: "watered" | "fed") =>
    mark.mutate({ id: plant.id, action }, { onSuccess: () => { setSplash(true); setTimeout(() => setSplash(false), 1400); } });

  return (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={styles.leaf}>
          <Ionicons name="leaf" size={22} color={colors.forest} />
          {splash ? <Animated.View entering={ZoomIn.springify()} style={{ position: "absolute", right: -6, top: -6 }}><Ionicons name="water" size={22} color={colors.clay} /></Animated.View> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title" numberOfLines={1} style={{ fontSize: 19 }}>{name}</Text>
          <Text variant="small" numberOfLines={1}>{plant.nickname ? `${plant.commonName} · ` : ""}{plant.scientificName ?? "Houseplant"}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${name}`}
          hitSlop={10}
          onPress={() => Alert.alert(`Remove ${name}?`, "Its reminders will stop.", [{ text: "Keep it", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => remove.mutate(plant.id) }])}
          style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="trash-outline" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Task label="Water" due={plant.nextWater} every={plant.waterEveryDays} busy={mark.isPending} now={now} doneLabel={`Mark ${name} as watered`} onDone={() => done("watered")} />
        {plant.feedEveryDays ? <Task label="Feed" due={plant.nextFeed} every={plant.feedEveryDays} busy={mark.isPending} now={now} doneLabel={`Mark ${name} as fed`} onDone={() => done("fed")} /> : null}
        {plantTasks(plant).length > 0 ? <ReminderPeriod plant={plant} now={now} /> : null}
      </View>
      {mark.isError ? <Text accessibilityRole="alert" variant="small" style={{ color: colors.danger, marginTop: 8 }}>{friendly(mark.error)}</Text> : null}
      {plant.advice || plant.products.length > 0 ? (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((value) => !value)} style={styles.expand}>
            <Text variant="body" style={{ fontFamily: fonts.bodySemibold, color: colors.forest, fontSize: 15 }}>Care notes{plant.products.length > 0 ? " and what to buy" : ""}</Text>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.forest} />
          </Pressable>
          {open ? (
            <View style={{ gap: 16 }}>
              {plant.advice ? <AdviceRows advice={plant.advice} /> : null}
              <Sources sources={plant.sources} />
              <Products products={plant.products} />
            </View>
          ) : null}
        </>
      ) : null}
    </Animated.View>
  );
}

/** One interval as the care guides state it, with their own how-to line. */
function Frequency({ icon, label, every, how }: { icon: "water" | "nutrition"; label: string; every: number | null; how: string | null }) {
  return (
    <View style={styles.task}>
      <View style={styles.freqIcon}><Ionicons name={icon} size={18} color={icon === "water" ? colors.forest : colors.clay} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="eyebrow" style={{ color: colors.muted }}>{label}</Text>
        <Text variant="body" style={{ fontFamily: fonts.bodySemibold, fontSize: 16 }}>{every ? `Every ${every} ${every === 1 ? "day" : "days"}` : "The guides don't say how often"}</Text>
        {how ? <Text variant="small">{how}</Text> : null}
      </View>
    </View>
  );
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * When the first reminder comes: the interval minus the days since it was last done (every 4 days, watered 2 days
 * ago: in 2 days), then every interval after that. Overdue means today.
 */
function NextDue({ verb, every, ago }: { verb: string; every: number; ago: number | null }) {
  if (ago === null) return <Text variant="small" style={styles.nextDue}>First {verb} reminder today, then every {every} days.</Text>;
  const days = every - ago;
  const today = new Date();
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + Math.max(0, days));
  const when = days <= 0 ? (days < 0 ? "today (it's overdue)" : "today") : days === 1 ? "tomorrow" : `in ${days} days, ${DAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;
  return (
    <Text variant="small" accessibilityLiveRegion="polite" style={styles.nextDue}>
      Next {verb} {when}, then every {every} days.
    </Text>
  );
}

function Review({ preview, onDone, onCancel }: { preview: CarePreview; onDone: () => void; onCancel: () => void }) {
  const save = useSavePlant();
  const [nickname, setNickname] = useState("");
  const [water, setWater] = useState<number | null>(preview.schedule.waterEveryDays);
  const [feed, setFeed] = useState<number | null>(preview.schedule.feedEveryDays);
  const [wateredAgo, setWateredAgo] = useState(0);
  const [fedAgo, setFedAgo] = useState<number | null>(null);
  const [months, setMonths] = useState<number>(DEFAULT_REMIND_MONTHS);
  /** The intervals the care pages gave (only ever set when there are sources). */
  const found = { water: preview.schedule.waterEveryDays, feed: preview.schedule.feedEveryDays };
  const [adjusting, setAdjusting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sourced = preview.sources.length > 0;
  const ago = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();

  if (!preview.identified) {
    return (
      <View style={{ gap: 14, alignItems: "center" }}>
        <Text variant="title" style={{ textAlign: "center" }}>We couldn&apos;t tell which plant this is</Text>
        <Text variant="small" style={{ textAlign: "center" }}>{preview.summary}</Text>
        <Button label="Try again" onPress={onCancel} />
      </View>
    );
  }

  const submit = () => {
    setError(null);
    save.mutate(
      {
        commonName: preview.commonName,
        scientificName: preview.scientificName,
        nickname: nickname.trim(),
        advice: preview.advice,
        waterEveryDays: water,
        feedEveryDays: feed,
        lastWatered: ago(wateredAgo),
        lastFed: fedAgo === null ? null : ago(fedAgo),
        remindUntil: water || feed ? remindUntilFrom(new Date(), months).toISOString() : null,
        sources: preview.sources,
        productHandles: preview.products.map(({ product, reason }) => ({ handle: product.slug, reason })),
      },
      {
        onSuccess: async () => {
          // The system prompt appears now, when the person has just asked for reminders (never out of the blue).
          if ((water || feed) && !(await reminderPermission(true))) {
            Alert.alert("Reminders are off", "Allow notifications in your phone's settings to get a reminder when a plant needs water.", [
              { text: "Not now", style: "cancel" },
              { text: "Open settings", onPress: () => void Linking.openSettings() },
            ]);
          }
          onDone();
        },
        onError: (caught) => setError(friendly(caught)),
      },
    );
  };

  const waterOptions = [{ value: null as number | null, label: "No reminder" }, ...unique([...COMMON_WATER_DAYS, ...(water ? [water] : [])]).map((days) => ({ value: days as number | null, label: `${days} days` }))];
  const feedOptions = [{ value: null as number | null, label: "No reminder" }, ...unique([...COMMON_FEED_DAYS, ...(feed ? [feed] : [])]).map((days) => ({ value: days as number | null, label: `${days} days` }))];

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={{ gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Text variant="eyebrow">We think this is</Text>
        <Text variant="display" style={{ fontSize: 30, lineHeight: 34 }}>{preview.commonName}</Text>
        {preview.scientificName ? <Text variant="small" style={{ fontStyle: "italic" }}>{preview.scientificName}</Text> : null}
        {preview.summary ? <Text variant="body" style={{ fontSize: 15 }}>{preview.summary}</Text> : null}
      </View>
      <View style={[styles.card, { gap: 14 }]}>
        <View>
          <Text variant="title" style={{ fontSize: 19 }}>What the care guides say</Text>
          <Text variant="small" style={{ marginTop: 4 }}>
            {sourced ? `Found on ${preview.sources.length} care ${preview.sources.length === 1 ? "page" : "pages"} (listed below).` : "We couldn't find a trusted care page for this plant, so we haven't guessed how often."}
          </Text>
        </View>
        <Frequency icon="water" label="Watering" every={found.water} how={preview.advice?.waterHow ?? null} />
        <Frequency icon="nutrition" label="Feeding" every={found.feed} how={preview.advice?.feedHow ?? null} />
        {found.water || found.feed ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: adjusting }} onPress={() => setAdjusting((value) => !value)} style={[styles.link, { alignSelf: "flex-start", paddingHorizontal: 0 }]}>
            <Text variant="small" style={{ color: colors.forest, fontFamily: fonts.bodySemibold }}>{adjusting ? "Use what the guides say" : "My plant needs something different"}</Text>
          </Pressable>
        ) : null}
        {adjusting || !found.water ? <Chips label="Water every" options={waterOptions} value={water} onChange={setWater} /> : null}
        {adjusting || !found.feed ? <Chips label="Feed every" options={feedOptions} value={feed} onChange={setFeed} /> : null}
      </View>
      {water || feed ? (
        <View style={[styles.card, { gap: 16 }]}>
          <Text variant="title" style={{ fontSize: 19 }}>When did you last look after it?</Text>
          {water ? (
            <View style={{ gap: 8 }}>
              <Chips label="Last watered" options={AGO_OPTIONS.map((o) => ({ value: o.days, label: o.label }))} value={wateredAgo} onChange={setWateredAgo} />
              <NextDue verb="watering" every={water} ago={wateredAgo} />
            </View>
          ) : null}
          {feed ? (
            <View style={{ gap: 8 }}>
              <Chips label="Last fed" options={[{ value: null as number | null, label: "Not yet" }, ...FEED_AGO_OPTIONS.map((o) => ({ value: o.days as number | null, label: o.label }))]} value={fedAgo} onChange={setFedAgo} />
              <NextDue verb="feed" every={feed} ago={fedAgo} />
            </View>
          ) : null}
          <RemindPicker months={months} onChange={setMonths} />
        </View>
      ) : null}
      <View style={[styles.card, { gap: 6 }]}>
        <Text variant="small" style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>Give it a name (optional)</Text>
        <TextInput value={nickname} onChangeText={setNickname} maxLength={60} placeholder="Living room Monstera" placeholderTextColor={colors.muted} accessibilityLabel="Give it a name" style={styles.input} />
      </View>
      {preview.advice ? (
        <View style={styles.card}>
          <Text variant="title" style={{ fontSize: 19, marginBottom: 10 }}>How to look after it</Text>
          <AdviceRows advice={preview.advice} />
        </View>
      ) : null}
      <Sources sources={preview.sources} />
      <Products products={preview.products} />
      {error ? <Text accessibilityRole="alert" variant="small" style={{ color: colors.danger }}>{error}</Text> : null}
      <Button label="Save to my plants" loading={save.isPending} onPress={submit} />
      <Button label="Cancel" variant="outline" onPress={onCancel} />
    </Animated.View>
  );
}

function AddPlant({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const identify = useIdentifyPlant();
  const [photo, setPhoto] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!identify.isPending) return;
    const timer = setInterval(() => setStep((value) => (value + 1) % MESSAGES.length), 2600);
    return () => clearInterval(timer);
  }, [identify.isPending]);

  if (identify.data) return <Review preview={identify.data} onDone={onDone} onCancel={() => { identify.reset(); setPhoto(null); setName(""); }} />;

  const find = async () => {
    setError(null);
    try {
      const uri = photo ? await shrinkPhoto(photo) : null;
      identify.mutate({ photoUri: uri, name }, { onError: (caught) => setError(friendly(caught)) });
    } catch {
      setError("We couldn't read that photo. Try taking it again.");
    }
  };

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={{ gap: 16 }}>
      <Text variant="display" style={{ fontSize: 30, lineHeight: 34 }}>Which plant is it?</Text>
      <Text variant="small">Take a photo and we&apos;ll recognise it, read trusted care guides and set up your watering and feeding reminders.</Text>
      {photo ? (
        <View style={styles.preview}><Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" /></View>
      ) : (
        <View style={styles.drop}>
          <View style={styles.dropIcon}><Ionicons name="leaf" size={30} color={colors.cream} /></View>
          <Text variant="small" style={{ textAlign: "center" }}>A clear photo of the whole plant, in daylight</Text>
        </View>
      )}
      {identify.isPending ? (
        <Text accessibilityLiveRegion="polite" variant="body" style={{ textAlign: "center", color: colors.forest }}>{MESSAGES[step]}</Text>
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}><Button label="Take a photo" onPress={() => void pickPhoto("camera", "photograph your plant").then((uri) => uri && setPhoto(uri))} /></View>
            <View style={{ flex: 1 }}><Button label="Choose a photo" variant="outline" onPress={() => void pickPhoto("library", "choose a photo of your plant").then((uri) => uri && setPhoto(uri))} /></View>
          </View>
          <View style={{ gap: 6 }}>
            <Text variant="small" style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>Or type its name</Text>
            <TextInput value={name} onChangeText={setName} maxLength={80} placeholder="Monstera, snake plant, peace lily…" placeholderTextColor={colors.muted} accessibilityLabel="Plant name" style={styles.input} />
          </View>
          <Button label="Find its care plan" disabled={!photo && !name.trim()} onPress={() => void find()} />
          <Button label="Cancel" variant="outline" onPress={onCancel} />
        </>
      )}
      {error ? <Text variant="small" accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
    </Animated.View>
  );
}

export default function CareScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { status } = useAuth();
  const plants = useCarePlants();
  const pull = usePullRefresh(() => plants.refetch());
  const [adding, setAdding] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [now] = useState(() => new Date());

  useEffect(() => {
    void reminderPermission(false).then(setAllowed).catch(() => setAllowed(false));
  }, [plants.data?.length]);

  const items = plants.data ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <BackButton onDark />
        <Text variant="eyebrow" style={{ color: colors.sage }}>My plants</Text>
        <View style={{ width: 26 }} />
      </View>
      <KeyboardAwareScrollView refreshControl={pullRefreshControl(pull)} bottomOffset={96} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {status === "loading" || (status === "authenticated" && plants.isLoading) ? (
          <Loading />
        ) : status !== "authenticated" ? (
          <SignInPrompt icon="water-outline" title="Sign in to look after your plants" text="Add your plants and we'll remind you when they need water or food." />
        ) : plants.isError ? (
          <View style={[styles.card, { alignItems: "center", gap: 10 }]}>
            <Text variant="title" style={{ textAlign: "center" }}>{friendly(plants.error)}</Text>
            <Button label="Try again" variant="outline" onPress={() => void plants.refetch()} />
          </View>
        ) : adding ? (
          <AddPlant onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        ) : (
          <>
            <View style={{ gap: 4 }}>
              <Text variant="display" style={{ fontSize: 30, lineHeight: 34 }}>My plants</Text>
              <Text variant="small">Tap Done when you water or feed, and the next reminder moves on.</Text>
            </View>
            {!allowed && items.length > 0 ? (
              <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.sand }]}>
                <Ionicons name="notifications-off-outline" size={20} color={colors.forest} />
                <Text variant="small" style={{ flex: 1, color: colors.text }}>Reminders are off. Tap to allow notifications.</Text>
              </Pressable>
            ) : null}
            {items.length === 0 ? (
              <View style={[styles.card, { alignItems: "center", gap: 8, backgroundColor: colors.sageLight }]}>
                <Text variant="title" style={{ textAlign: "center" }}>Add your first plant</Text>
                <Text variant="small" style={{ textAlign: "center" }}>We&apos;ll recognise it, find out how it likes to be looked after and remind you when it needs water or food.</Text>
              </View>
            ) : (
              <>
                {items.some((plant) => plantTasks(plant).length > 0) ? <CareCalendar plants={items} now={now} /> : null}
                {items.map((plant) => <PlantCard key={plant.id} plant={plant} now={now} />)}
              </>
            )}
            {items.length < MAX_CARE_PLANTS ? <Button label="Add a plant" onPress={() => setAdding(true)} /> : null}
            <View style={[styles.card, { backgroundColor: colors.forestDeep, gap: 8 }]}>
              <Text variant="eyebrow" style={{ color: colors.sage }}>Rather not do it yourself?</Text>
              <Text variant="title" style={{ color: colors.cream, fontSize: 20 }}>Let a Fernwood gardener look after them</Text>
              <Text variant="small" style={{ color: colors.sageLight }}>Regular visits to water, feed and prune, on a plan that suits you.</Text>
              <Button label="See gardener plans" variant="light" onPress={() => router.push("/gardener")} />
            </View>
          </>
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.forestDeep, paddingHorizontal: 20, paddingBottom: 14 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, ...shadow.card },
  leaf: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" },
  task: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.cream, borderRadius: radius.md, padding: 12 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  done: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.forest },
  expand: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.pill, padding: 4 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  freqIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  nextDue: { color: colors.forest, fontFamily: fonts.bodyMedium, backgroundColor: colors.sageLight, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.text },
  preview: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.xl, overflow: "hidden", backgroundColor: colors.sand, ...shadow.card },
  drop: { alignItems: "center", gap: 12, borderRadius: radius.xl, borderWidth: 2, borderStyle: "dashed", borderColor: colors.sage, backgroundColor: "rgba(225,224,198,0.3)", paddingVertical: 40 },
  dropIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
});
