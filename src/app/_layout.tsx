import {
  Fraunces_400Regular,
  Fraunces_500Medium,
} from "@expo-google-fonts/fraunces";
import {
  WorkSans_400Regular,
  WorkSans_500Medium,
  WorkSans_600SemiBold,
} from "@expo-google-fonts/work-sans";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { type ErrorBoundaryProps, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useWindowDimensions } from "react-native";
import { HeroUINativeProvider } from "heroui-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import "@/global.css";
import { Uniwind } from "uniwind";

import { ScreenError } from "@/components/ScreenError";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { JungleIntro } from "@/features/intro/JungleIntro";
import { prefetchStorefront } from "@/lib/shopify/prefetch";
import { PushRegistration } from "@/features/push/PushRegistration";
import { CareReminderSync } from "@/features/care/CareReminderSync";
import { FlyLeafHost, lastTouch } from "@/features/cart/FlyLeaf";
import { UploadBanner } from "@/features/reels/UploadBanner";
import { UploadProvider } from "@/features/reels/UploadProvider";
import { CartProvider } from "@/features/cart/CartProvider";
import { WishlistProvider } from "@/features/wishlist/WishlistProvider";
import { colors } from "@/theme/tokens";

void SplashScreen.preventAutoHideAsync();
// The launch screen melts into the welcome (same forest green) instead of cutting to it.
SplashScreen.setOptions({ duration: 350, fade: true });

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// Fernwood is a light-only app: never follow the phone into dark mode (HeroUI would switch to its own palette).
Uniwind.setTheme("light");

/** Expo Router shows this instead of a crash when a screen throws. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <ScreenError onRetry={() => void retry()} />;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_400Regular,
    Fraunces_500Medium,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
  });

  // Phones stay upright; tablets rotate freely and get their own wide layouts.
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isTablet = Math.min(windowWidth, windowHeight) >= 600;
  useEffect(() => {
    void (isTablet ? ScreenOrientation.unlockAsync() : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP));
  }, [isTablet]);

  const [introDone, setIntroDone] = useState(false);
  const [introReady, setIntroReady] = useState(false);

  useEffect(() => {
    // The launch screen stays up until the welcome itself is on screen, so the home page is never seen first.
    if (introReady) {
      void SplashScreen.hideAsync();
      return undefined;
    }
    // Safety net: never leave the launch screen up if the welcome could not start.
    const timer = setTimeout(() => void SplashScreen.hideAsync(), 6000);
    return () => clearTimeout(timer);
  }, [introReady]);

  // The welcome plays while the shop loads, so the home screen is ready the moment the doors open.
  useEffect(() => {
    void prefetchStorefront(queryClient);
  }, []);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.cream }}>
      <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false }, toast: false }}>
      <KeyboardProvider>
      <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <WishlistProvider>
      <CartProvider>
      <UploadProvider>
      <PushRegistration />
      <CareReminderSync />
      <StatusBar style="dark" />
      <View
        style={{ flex: 1 }}
        onTouchStartCapture={(event) => {
          lastTouch.x = event.nativeEvent.pageX;
          lastTouch.y = event.nativeEvent.pageY;
        }}
        accessibilityElementsHidden={!introDone}
        importantForAccessibility={introDone ? "auto" : "no-hide-descendants"}
      >
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.cream },
          animation: "ios_from_right",
          animationDuration: 280,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[handle]" />
        <Stack.Screen name="plant-finder" />
        <Stack.Screen name="doctor" />
        <Stack.Screen name="care" />
        <Stack.Screen name="gardener" />
        <Stack.Screen name="gifts" />
        <Stack.Screen name="wholesale" />
        <Stack.Screen name="contact" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="wishlist" />
        <Stack.Screen name="reel/new" />
        <Stack.Screen name="reel/mine" />
        <Stack.Screen name="reel/edit" />
        <Stack.Screen name="reel/requests" />
        <Stack.Screen name="reel/[id]" />
        <Stack.Screen name="reel/author/[key]" />
        <Stack.Screen name="orders/index" />
        <Stack.Screen name="orders/[id]" />
        <Stack.Screen name="auth/login" options={{ presentation: "modal" }} />
        <Stack.Screen name="auth/verify" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="auth/forgot-password" />
      </Stack>
      <FlyLeafHost />
      <UploadBanner />
      </View>
      </UploadProvider>
      </CartProvider>
      </WishlistProvider>
      </AuthProvider>
      {introDone ? null : <JungleIntro onReady={() => setIntroReady(true)} onDone={() => setIntroDone(true)} />}
      </QueryClientProvider>
      </KeyboardProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
