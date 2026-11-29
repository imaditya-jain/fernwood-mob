import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { File, UploadType } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { COMMUNITY } from "@/lib/community-names";
import { PHOTO_ASPECT, REEL_ASPECT, REEL_LIMITS, REEL_TOPIC_LABELS, REEL_TOPICS, type ReelFormat, type ReelTopic } from "@/lib/reels";
import { useUpload } from "@/features/reels/UploadProvider";
import { ProductPicker } from "@/features/reels/ProductPicker";
import { useProducts } from "@/lib/shopify/hooks";
import { colors, fonts, radius } from "@/theme/tokens";

type Picked =
  | { kind: "image"; uri: string; contentType: "image/jpeg"; sizeBytes: number; aspectRatio: number }
  | { kind: "video"; uri: string; contentType: "video/mp4" | "video/quicktime"; sizeBytes: number; durationMs: number; aspectRatio: number };

type Created = { id: string; upload: { uploadUrl: string; headers: Record<string, string> } };

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Size of a local file, read natively (fetch(uri).blob() can come back empty on Android). */
const sizeOf = (uri: string) => new File(uri).size;

/** Shrinks a picture until it fits the limit, trying smaller sizes and lower quality in turn. */
async function fitImage(uri: string, aspectRatio: number): Promise<Picked> {
  for (const [width, compress] of [[1440, 0.82], [1280, 0.7], [1080, 0.6], [900, 0.5]] as const) {
    const result = await manipulateAsync(uri, [{ resize: { width } }], { compress, format: SaveFormat.JPEG });
    const sizeBytes = sizeOf(result.uri);
    if (sizeBytes <= 0) throw new Error("We couldn't read that picture. Please choose it again.");
    if (sizeBytes <= REEL_LIMITS.imageBytes) return { kind: "image", uri: result.uri, contentType: "image/jpeg", sizeBytes, aspectRatio };
  }
  throw new Error(`That picture is still bigger than ${megabytes(REEL_LIMITS.imageBytes)} after shrinking. Please choose another.`);
}

async function describe(asset: ImagePicker.ImagePickerAsset): Promise<Picked> {
  const measured = asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 1;
  // Videos fill a vertical player, so they keep the 4:9 to 16:9 range. Photos can be any shape.
  if (asset.type === "video" && (measured < REEL_ASPECT.min * 0.98 || measured > REEL_ASPECT.max * 1.02)) {
    throw new Error("Please choose a video between 4:9 (tall) and 16:9 (wide). 1:1, 4:5, 7:11, 9:16 and 16:9 all work.");
  }
  const aspectRatio =
    asset.type === "video"
      ? Math.min(REEL_ASPECT.max, Math.max(REEL_ASPECT.min, measured))
      : Math.min(PHOTO_ASPECT.max, Math.max(PHOTO_ASPECT.min, measured));
  if (asset.type === "video") {
    const durationMs = Math.round(asset.duration ?? 0);
    if (durationMs <= 0) throw new Error("We couldn't read the length of that video.");
    if (durationMs > REEL_LIMITS.videoMaxMs) throw new Error("Videos can be up to 30 seconds. Please choose a shorter one.");
    const sizeBytes = asset.fileSize && asset.fileSize > 0 ? asset.fileSize : sizeOf(asset.uri);
    if (sizeBytes <= 0) throw new Error("We couldn't read that video. Please choose it again.");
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

export default function NewReelScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { mode, format: presetFormat } = useLocalSearchParams<{ mode?: "photo" | "video"; format?: "story" }>();
  const { start } = useUpload();
  const { status } = useAuth();
  const { data: catalogue } = useProducts();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [caption, setCaption] = useState("");
  const [topic, setTopic] = useState<ReelTopic | null>(null);
  /** `null` = the default for the file: a photo is a Frame, a video a Flick. A Drop can be either. */
  const [chosenFormat, setChosenFormat] = useState<ReelFormat | null>(presetFormat === "story" ? "story" : null);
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

  const submit = () => {
    if (!picked || !topic) return;
    const format: ReelFormat = chosenFormat === "story" ? "story" : picked.kind === "video" ? "reel" : "post";
    const started = start({
      kind: picked.kind,
      format,
      uri: picked.uri,
      contentType: picked.contentType,
      sizeBytes: picked.sizeBytes,
      aspectRatio: picked.aspectRatio,
      ...(picked.kind === "video" ? { durationMs: picked.durationMs } : {}),
      caption: caption.trim(),
      topic,
      productHandles: handles,
    });
    if (!started) {
      setError("Your other post is still uploading. Please wait for it to finish.");
      return;
    }
    // Back to the feed at once; the progress strip keeps running on every screen.
    router.navigate("/reels");
  };

  const ready = picked !== null && topic !== null && busy === "idle";
  const linked = handles.flatMap((handle) => catalogue?.find((product) => product.slug === handle)?.name ?? []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <Page maxWidth={680}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()} style={{ padding: 8 }}>
          <Ionicons name="chevron-back" size={26} color={colors.forest} />
        </Pressable>
        <Text variant="title">{presetFormat === "story" ? `New ${COMMUNITY.story.one}` : mode === "photo" ? `New ${COMMUNITY.post.one}` : mode === "video" ? `New ${COMMUNITY.reel.one}` : "Share to Pulse"}</Text>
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

        {picked ? (
          <View style={{ gap: 8 }}>
            <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
              Where should it go?
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[
                { id: null, label: picked.kind === "video" ? `${COMMUNITY.reel.one} · 24 hours` : `${COMMUNITY.post.one} · stays up` },
                { id: "story" as const, label: `${COMMUNITY.story.one} · 24 hours` },
              ].map((option) => {
                const on = (chosenFormat === "story") === (option.id === "story");
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setChosenFormat(option.id)}
                    style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, justifyContent: "center", backgroundColor: on ? colors.forest : colors.card, borderWidth: 1, borderColor: on ? colors.forest : colors.border }}
                  >
                    <Text variant="small" style={{ color: on ? colors.cream : colors.text, fontWeight: "600" }}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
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
          <Text variant="small">Viewers can add these straight to their cart or wishlist.</Text>
        </View>

        {error ? (
          <Text variant="small" accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        <Button label="Share" loading={false} disabled={!ready} onPress={submit} />
        <Text variant="small" style={{ textAlign: "center" }}>
          Your post goes live straight away. Please only share your own gardening, home planting and landscaping; posts that people report are hidden automatically.
        </Text>
      </ScrollView>
      <ProductPicker selected={handles} onChange={setHandles} visible={showProducts} onClose={() => setShowProducts(false)} />
      </Page>
    </View>
  );
}
