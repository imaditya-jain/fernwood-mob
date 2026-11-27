import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { REEL_ASPECT, REEL_LIMITS, REEL_TOPIC_LABELS, REEL_TOPICS, type ReelTopic } from "@/lib/reels";
import { useProducts } from "@/lib/shopify/hooks";
import { colors, fonts, radius } from "@/theme/tokens";

type Picked =
  | { kind: "image"; uri: string; contentType: "image/jpeg"; sizeBytes: number; aspectRatio: number }
  | { kind: "video"; uri: string; contentType: "video/mp4" | "video/quicktime"; sizeBytes: number; durationMs: number; aspectRatio: number };

type Created = { id: string; upload: { uploadUrl: string; headers: Record<string, string> } };

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const sizeOf = async (uri: string) => (await (await fetch(uri)).blob()).size;

/** Shrinks a picture until it fits the limit, trying smaller sizes and lower quality in turn. */
async function fitImage(uri: string, aspectRatio: number): Promise<Picked> {
  for (const [width, compress] of [[1440, 0.82], [1280, 0.7], [1080, 0.6], [900, 0.5]] as const) {
    const result = await manipulateAsync(uri, [{ resize: { width } }], { compress, format: SaveFormat.JPEG });
    const sizeBytes = await sizeOf(result.uri);
    if (sizeBytes <= REEL_LIMITS.imageBytes) return { kind: "image", uri: result.uri, contentType: "image/jpeg", sizeBytes, aspectRatio };
  }
  throw new Error(`That picture is still bigger than ${megabytes(REEL_LIMITS.imageBytes)} after shrinking. Please choose another.`);
}

async function describe(asset: ImagePicker.ImagePickerAsset): Promise<Picked> {
  const measured = asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 0;
  if (measured < REEL_ASPECT.min * 0.98 || measured > REEL_ASPECT.max * 1.02) {
    throw new Error("Please choose a picture or video between 4:9 (tall) and 16:9 (wide). 1:1, 4:5, 7:11, 9:16 and 16:9 all work.");
  }
  // Rounding noise on an exact 16:9 or 4:9 must not matter.
  const aspectRatio = Math.min(REEL_ASPECT.max, Math.max(REEL_ASPECT.min, measured));
  if (asset.type === "video") {
    const durationMs = Math.round(asset.duration ?? 0);
    if (durationMs <= 0) throw new Error("We couldn't read the length of that video.");
    if (durationMs > REEL_LIMITS.videoMaxMs) throw new Error("Videos can be up to 30 seconds. Please choose a shorter one.");
    const sizeBytes = asset.fileSize ?? (await sizeOf(asset.uri));
    if (sizeBytes > REEL_LIMITS.videoBytes) {
      throw new Error(`That video is ${megabytes(sizeBytes)}. Videos can be up to ${megabytes(REEL_LIMITS.videoBytes)}: try a shorter or lower-quality clip.`);
    }
    const quicktime = asset.mimeType === "video/quicktime" || /\.mov$/i.test(asset.uri);
    return { kind: "video", uri: asset.uri, contentType: quicktime ? "video/quicktime" : "video/mp4", sizeBytes, durationMs, aspectRatio };
  }
  return fitImage(asset.uri, aspectRatio);
}

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={{ width: "100%", height: "100%" }} contentFit="cover" nativeControls={false} surfaceType="textureView" />;
}

function ProductPicker({ selected, onChange, visible, onClose }: { selected: string[]; onChange: (handles: string[]) => void; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { data } = useProducts();
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const list = (data ?? []).filter((product) => !term || product.name.toLowerCase().includes(term));
  const toggle = (handle: string) => {
    if (selected.includes(handle)) onChange(selected.filter((h) => h !== handle));
    else if (selected.length < REEL_LIMITS.productLinks) onChange([...selected, handle]);
    else Alert.alert("That's the limit", `You can link up to ${REEL_LIMITS.productLinks} products.`);
  };
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 }}>
          <Text variant="title">Link products ({selected.length}/{REEL_LIMITS.productLinks})</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Done" hitSlop={12} onPress={onClose}>
            <Text variant="body" style={{ color: colors.forest, fontWeight: "600" }}>
              Done
            </Text>
          </Pressable>
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search the shop"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search the shop"
          style={{ marginHorizontal: 20, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.body, color: colors.text, borderWidth: 1, borderColor: colors.border }}
        />
        <ScrollView contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
          {list.map((product) => {
            const on = selected.includes(product.slug);
            return (
              <Pressable
                key={product.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={product.name}
                onPress={() => toggle(product.slug)}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: on ? colors.forest : "transparent" }}
              >
                <Image source={{ uri: product.image }} style={{ width: 56, height: 56, borderRadius: radius.sm }} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text variant="body" numberOfLines={1} style={{ fontWeight: "600" }}>
                    {product.name}
                  </Text>
                  <Text variant="small">{formatPrice(product.price)}</Text>
                </View>
                <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? colors.forest : colors.muted} />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

export default function NewReelScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: "photo" | "video" }>();
  const client = useQueryClient();
  const { status } = useAuth();
  const { data: catalogue } = useProducts();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [caption, setCaption] = useState("");
  const [topic, setTopic] = useState<ReelTopic | null>(null);
  const [handles, setHandles] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [showProducts, setShowProducts] = useState(false);
  const [busy, setBusy] = useState<"idle" | "preparing" | "uploading">("idle");
  const [error, setError] = useState<string | null>(null);

  if (status === "anonymous") {
    return <SignInPrompt icon="videocam-outline" title="Sign in to post" text="Create an account or sign in to share your garden." />;
  }

  const choose = async () => {
    setError(null);
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: mode === "photo" ? ["images"] : mode === "video" ? ["videos"] : ["images", "videos"], quality: 1, allowsEditing: false });
      const asset = result.canceled ? undefined : result.assets[0];
      if (asset) setPicked(await describe(asset));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn't open that file.");
    } finally {
      setPicking(false);
    }
  };

  const submit = async () => {
    if (!picked || !topic) return;
    setError(null);
    setBusy("uploading");
    let created: Created | null = null;
    try {
      created = await apiRequest<Created>("/api/reels", {
        method: "POST",
        json: {
          kind: picked.kind,
          contentType: picked.contentType,
          sizeBytes: picked.sizeBytes,
          aspectRatio: picked.aspectRatio,
          ...(picked.kind === "video" ? { durationMs: picked.durationMs } : {}),
          caption: caption.trim(),
          topic,
          productHandles: handles,
        },
      });
      const blob = await (await fetch(picked.uri)).blob();
      const sent = await fetch(created.upload.uploadUrl, { method: "PUT", headers: created.upload.headers, body: blob });
      if (!sent.ok) throw new Error("The upload didn't go through. Please try again.");
      await apiRequest(`/api/reels/${created.id}/complete`, { method: "POST" });
      void client.invalidateQueries({ queryKey: ["reels-mine"] });
      Alert.alert("Sent for review", "We'll publish your reel as soon as we've had a look. You can follow its status in My reels.", [
        { text: "OK", onPress: () => router.replace("/reel/mine") },
      ]);
    } catch (caught) {
      const detail = caught instanceof ApiError && caught.fields?.length ? caught.fields.map((f) => `${f.path}: ${f.message}`).join("\n") : null;
      const message =
        caught instanceof ApiError && (caught.status === 404 || caught.code === "reels_not_configured")
          ? "Reels aren't switched on for this server yet. Please try again later."
          : detail
            ? `Some details were not accepted:\n${detail}`
            : caught instanceof ApiError || caught instanceof Error
              ? caught.message
              : "Something went wrong. Please try again.";
      setError(message);
      Alert.alert("Couldn't post your reel", message);
    } finally {
      setBusy("idle");
    }
  };

  const ready = picked !== null && topic !== null && busy === "idle";
  const linked = handles.flatMap((handle) => catalogue?.find((product) => product.slug === handle)?.name ?? []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()} style={{ padding: 8 }}>
          <Ionicons name="chevron-back" size={26} color={colors.forest} />
        </Pressable>
        <Text variant="title">{mode === "photo" ? "New photo post" : "New reel"}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={picked ? "Choose a different photo or video" : "Choose a photo or video"}
          onPress={() => void choose()}
          disabled={picking}
          style={{ width: "100%", aspectRatio: picked ? picked.aspectRatio : 1.25, maxHeight: 460, alignSelf: "center", borderRadius: radius.xl, overflow: "hidden", backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" }}
        >
          {picked?.kind === "image" ? (
            <Image source={{ uri: picked.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          ) : picked?.kind === "video" ? (
            <VideoPreview uri={picked.uri} />
          ) : (
            <View style={{ alignItems: "center", gap: 8, padding: 24 }}>
              <Ionicons name="images-outline" size={36} color={colors.forest} />
              <Text variant="body" style={{ fontWeight: "600" }}>
                {picking ? "Opening…" : mode === "photo" ? "Choose a photo" : mode === "video" ? "Choose a video" : "Choose a photo or video"}
              </Text>
              <Text variant="small" style={{ textAlign: "center" }}>
                Photos and videos up to 20 MB. Videos up to 30 seconds.
              </Text>
            </View>
          )}
        </Pressable>
        {picked ? (
          <Text variant="small">
            {picked.kind === "video" ? `Video · ${Math.round(picked.durationMs / 1000)} s · ` : "Photo · "}
            {megabytes(picked.sizeBytes)}
          </Text>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
            What is it about?
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {REEL_TOPICS.map((id) => {
              const on = topic === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setTopic(id)}
                  style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, justifyContent: "center", backgroundColor: on ? colors.forest : colors.card, borderWidth: 1, borderColor: on ? colors.forest : colors.border }}
                >
                  <Text variant="small" style={{ color: on ? colors.cream : colors.text, fontWeight: "600" }}>
                    {REEL_TOPIC_LABELS[id]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
            Caption
          </Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            multiline
            maxLength={REEL_LIMITS.captionChars}
            placeholder="Tell people about your plants"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Caption"
            style={{ minHeight: 96, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 14, fontFamily: fonts.body, fontSize: 16, color: colors.text, textAlignVertical: "top" }}
          />
          <Text variant="small" style={{ textAlign: "right" }}>
            {caption.length}/{REEL_LIMITS.captionChars}
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
            Link products from our shop (optional)
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Link products"
            onPress={() => setShowProducts(true)}
            style={{ minHeight: 52, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 }}
          >
            <Ionicons name="bag-handle-outline" size={22} color={colors.forest} />
            <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>
              {linked.length > 0 ? linked.join(", ") : "Choose up to 4 products"}
            </Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
          <Text variant="small">Viewers will see a small shop button on your reel.</Text>
        </View>

        {error ? (
          <Text variant="small" accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        <Button label={busy === "uploading" ? "Uploading…" : "Share for review"} loading={busy !== "idle"} disabled={!ready} onPress={() => void submit()} />
        <Text variant="small" style={{ textAlign: "center" }}>
          Reels are checked by our team before they appear. Please only share your own gardening, home planting and landscaping.
        </Text>
      </ScrollView>
      <ProductPicker selected={handles} onChange={setHandles} visible={showProducts} onClose={() => setShowProducts(false)} />
    </View>
  );
}
