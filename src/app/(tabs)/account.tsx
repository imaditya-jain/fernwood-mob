import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { CreateMenu } from "@/components/CreateMenu";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Loading } from "@/components/QueryState";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { useUnreadCount } from "@/features/notifications/useUnreadCount";
import { ApiError, apiRequest } from "@/lib/api";
import { useTabBarSpace } from "@/theme/useTabBarSpace";
import { AVATAR_BAND } from "@/theme/layout";
import { colors, radius, shadow } from "@/theme/tokens";

const SITE = process.env.EXPO_PUBLIC_API_URL ?? "";
/** Reading pages stay on the website, so they are always the same as the site and never go out of date. */
const HELP = [
  { label: "Our story", path: "/about" },
  { label: "Plant care guide", path: "/care-guide" },
  { label: "Shipping & delivery", path: "/shipping-delivery" },
  { label: "Plant guarantee", path: "/plant-guarantee" },
  { label: "FAQ", path: "/faq" },
  { label: "Journal", path: "/blog" },
] as const;

type Row = { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void };

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { status, user, logout, logoutEverywhere } = useAuth();
  const unread = useUnreadCount();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const tabSpace = useTabBarSpace();
  const client = useQueryClient();
  const privacy = useQuery({
    queryKey: ["reel-privacy"],
    queryFn: () => apiRequest<{ key: string; isPrivate: boolean }>("/api/reels/privacy"),
    enabled: status === "authenticated",
  });
  const requests = useQuery({
    queryKey: ["follow-requests"],
    queryFn: () => apiRequest<{ requests: unknown[] }>("/api/follows/requests").then((r) => r.requests.length),
    enabled: status === "authenticated" && privacy.data?.isPrivate === true,
  });
  const setPrivate = async (isPrivate: boolean) => {
    try {
      await apiRequest("/api/reels/privacy", { method: "PUT", json: { isPrivate } });
      await client.invalidateQueries({ queryKey: ["reel-privacy"] });
    } catch (error) {
      Alert.alert("Couldn't change that", error instanceof ApiError ? error.message : "Please try again.");
    }
  };

  const header = (
    <View style={{ paddingHorizontal: 20 }}>
      <Text variant="eyebrow">Fernwood</Text>
      <Text variant="display" style={{ marginTop: 4 }}>
        Account
      </Text>
    </View>
  );

  if (status === "loading") return <View style={[styles.screen, { paddingTop: insets.top + 12 + AVATAR_BAND }]}>{header}<Loading /></View>;
  if (status === "anonymous" || !user) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 12 + AVATAR_BAND }]}>
        {header}
        <SignInPrompt icon="person-outline" title="Welcome to Fernwood" text="Sign in to follow orders, save plants and check out faster." />
      </View>
    );
  }

  const resendVerification = async () => {
    setBusy(true);
    try {
      await apiRequest("/api/auth/verify-email/request", { method: "POST", json: {} });
      setNotice("We sent a new confirmation link. It opens in your browser.");
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Couldn't send the email. Try again later.");
    } finally {
      setBusy(false);
    }
  };

  const rows: Row[] = [
    ...(privacy.data
      ? [{ icon: "person-circle-outline" as const, label: "Your profile", onPress: () => router.push({ pathname: "/reel/author/[key]", params: { key: privacy.data.key } }) }]
      : []),
    ...(privacy.data?.isPrivate
      ? [{ icon: "person-add-outline" as const, label: (requests.data ?? 0) > 0 ? `Follow requests (${requests.data})` : "Follow requests", onPress: () => router.push("/reel/requests") }]
      : []),
    { icon: "receipt-outline", label: "Your orders", onPress: () => router.push("/orders") },
    { icon: "heart-outline", label: "Your wishlist", onPress: () => router.push("/wishlist") },
    { icon: "bag-outline", label: "Your cart", onPress: () => router.navigate("/cart") },
    { icon: "notifications-outline", label: unread > 0 ? `Order updates (${unread} new)` : "Order updates", onPress: () => router.push("/notifications") },
    { icon: "medkit-outline", label: "Plant Doctor", onPress: () => router.push("/doctor") },
    { icon: "gift-outline", label: "Gifts & bouquets", onPress: () => router.push("/gifts") },
    { icon: "leaf-outline", label: "Gardener services", onPress: () => router.push("/gardener") },
    { icon: "briefcase-outline", label: "Wholesale", onPress: () => router.push("/wholesale") },
    { icon: "chatbubble-ellipses-outline", label: "Contact us", onPress: () => router.push("/contact") },
    ...HELP.map((page) => ({ icon: "book-outline" as const, label: page.label, onPress: () => void WebBrowser.openBrowserAsync(`${SITE}${page.path}`) })),
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 + AVATAR_BAND }]}>
      {header}
      <CreateMenu visible={creating} onClose={() => setCreating(false)} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: tabSpace }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={[colors.forestDeep, colors.forest, colors.moss]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.profile}>
          <Pressable accessibilityRole="button" accessibilityLabel="Create a post or reel" onPress={() => setCreating(true)}>
            <View style={styles.avatar}>
              <Text variant="title" style={{ color: colors.forest }}>
                {`${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()}
              </Text>
            </View>
            <View
              style={{ position: "absolute", right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.clay, borderWidth: 2, borderColor: colors.forest, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="add" size={16} color={colors.cream} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text variant="title" style={{ color: colors.cream }}>
              {user.firstName} {user.lastName}
            </Text>
            <Text variant="small" numberOfLines={1} style={{ color: colors.cream, opacity: 0.75 }}>
              {user.email}
            </Text>
          </View>
          <View style={[styles.chip, !user.emailVerified && { backgroundColor: "rgba(191,98,61,0.3)" }]}>
            <Text variant="small" style={{ color: colors.cream, fontSize: 11 }}>
              {user.emailVerified ? "Verified" : "Not verified"}
            </Text>
          </View>
        </LinearGradient>

        {!user.emailVerified ? (
          <View style={styles.notice}>
            <Text variant="body" style={{ color: colors.forest }}>
              Confirm your email to see your order history. We sent you a link.
            </Text>
            {notice ? <Text variant="small" accessibilityRole="alert" style={{ marginTop: 6 }}>{notice}</Text> : null}
            <View style={{ marginTop: 12, alignSelf: "flex-start" }}>
              <Button label="Send the link again" variant="outline" loading={busy} onPress={() => void resendVerification()} />
            </View>
          </View>
        ) : null}

        {privacy.data ? (
          <View style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }]}>
            <Ionicons name="lock-closed-outline" size={22} color={colors.forest} />
            <View style={{ flex: 1 }}>
              <Text variant="body" style={{ fontWeight: "600" }}>
                Private account
              </Text>
              <Text variant="small">
                {privacy.data.isPrivate ? "Only people you accept can see your posts and reels." : "Anyone can see your posts and reels."}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Private account"
              value={privacy.data.isPrivate}
              onValueChange={(value) => void setPrivate(value)}
              trackColor={{ true: colors.forest, false: colors.border }}
            />
          </View>
        ) : null}

        <View style={styles.card}>
          {rows.map((row, index) => (
            <Pressable
              key={row.label}
              accessibilityRole="button"
              onPress={row.onPress}
              style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
            >
              <View style={styles.tile}>
                <Ionicons name={row.icon} size={19} color={colors.forest} />
              </View>
              <Text variant="body" style={{ flex: 1 }}>
                {row.label}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>

        <Button label="Sign out" variant="outline" onPress={() => void logout()} />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert("Sign out of all devices?", "You will need to sign in again everywhere.", [
              { text: "Cancel", style: "cancel" },
              { text: "Sign out everywhere", style: "destructive", onPress: () => void logoutEverywhere() },
            ])
          }
          style={{ alignItems: "center", padding: 8 }}
        >
          <Text variant="small" style={{ color: colors.forest, textDecorationLine: "underline" }}>
            Sign out of all devices
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  profile: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: radius.xl, padding: 20, ...shadow.card },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center" },
  chip: { borderRadius: radius.pill, backgroundColor: "rgba(155,171,138,0.3)", paddingHorizontal: 10, paddingVertical: 4 },
  notice: { backgroundColor: colors.sageLight, borderRadius: radius.lg, padding: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden", ...shadow.soft },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  tile: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.sageLight, alignItems: "center", justifyContent: "center" },
});
