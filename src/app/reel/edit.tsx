import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { ErrorState, Loading } from "@/components/QueryState";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { ProductPicker } from "@/features/reels/ProductPicker";
import { ApiError, apiRequest } from "@/lib/api";
import { type Reel, REEL_LIMITS, REEL_TOPIC_LABELS, REEL_TOPICS, type ReelTopic } from "@/lib/reels";
import { useProducts } from "@/lib/shopify/hooks";
import { SCREEN_PADDING } from "@/theme/layout";
import { pullRefreshControl, usePullRefresh } from "@/lib/usePullRefresh";
import { colors, fonts, radius } from "@/theme/tokens";

/** Change the caption, topic or linked products of your own post or reel. The picture or video stays as posted. */
export default function EditReelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(() => query.refetch());
  const client = useQueryClient();
  const { data: catalogue } = useProducts();
  const query = useQuery({
    queryKey: ["reel-edit", id],
    queryFn: () => apiRequest<{ reel: Reel }>(`/api/reels/${id}`).then((r) => r.reel),
    enabled: Boolean(id),
  });
  const [caption, setCaption] = useState("");
  const [topic, setTopic] = useState<ReelTopic | null>(null);
  const [handles, setHandles] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (query.data && !ready) {
      setCaption(query.data.caption);
      setTopic(query.data.topic);
      setHandles(query.data.products.map((p) => p.handle));
      setReady(true);
    }
  }, [query.data, ready]);

  const save = useMutation({
    mutationFn: () => apiRequest<{ reel: Reel }>(`/api/reels/${id}`, { method: "PATCH", json: { caption: caption.trim(), topic, productHandles: handles } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["reels"] });
      void client.invalidateQueries({ queryKey: ["reels-mine"] });
      void client.invalidateQueries({ queryKey: ["reel"] });
      void client.invalidateQueries({ queryKey: ["reel-author"] });
      router.back();
    },
    onError: (error) => {
      const detail = error instanceof ApiError && error.fields?.length ? error.fields.map((f) => `${f.path}: ${f.message}`).join("\n") : null;
      Alert.alert("Couldn't save", detail ?? (error instanceof ApiError ? error.message : "Please try again."));
    },
  });

  const linked = handles.flatMap((handle) => catalogue?.find((product) => product.slug === handle)?.name ?? []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top + 8 }}>
      <Page maxWidth={680}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingBottom: 8 }}>
        <BackButton />
        <Text variant="title">Edit {query.data?.format === "reel" ? "reel" : "post"}</Text>
      </View>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: SCREEN_PADDING, gap: 20, paddingBottom: insets.bottom + 40 }} refreshControl={pullRefreshControl(pull)} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
              What is it about?
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {REEL_TOPICS.map((option) => {
                const on = topic === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setTopic(option)}
                    style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, justifyContent: "center", backgroundColor: on ? colors.forest : "rgba(49,67,41,0.07)" }}
                  >
                    <Text variant="small" style={{ color: on ? colors.cream : colors.forest, fontWeight: "600" }}>
                      {REEL_TOPIC_LABELS[option]}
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
              style={{ minHeight: 110, borderRadius: 18, backgroundColor: "rgba(49,67,41,0.06)", padding: 16, fontFamily: fonts.body, fontSize: 16, color: colors.text, textAlignVertical: "top" }}
            />
            <Text variant="small" style={{ textAlign: "right" }}>
              {caption.length}/{REEL_LIMITS.captionChars}
            </Text>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="small" style={{ fontWeight: "600", color: colors.forest }}>
              Linked products
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Link products"
              onPress={() => setPicking(true)}
              style={{ minHeight: 54, borderRadius: 18, backgroundColor: "rgba(49,67,41,0.06)", flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 }}
            >
              <Ionicons name="bag-handle-outline" size={22} color={colors.forest} />
              <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>
                {linked.length > 0 ? linked.join(", ") : "Choose up to 4 products"}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          </View>

          <Button label="Save changes" loading={save.isPending} disabled={!topic} onPress={() => save.mutate()} />
        </ScrollView>
      )}
      <ProductPicker selected={handles} onChange={setHandles} visible={picking} onClose={() => setPicking(false)} />
      </Page>
    </View>
  );
}
