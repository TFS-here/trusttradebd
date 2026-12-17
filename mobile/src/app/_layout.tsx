import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  NotoSansBengali_400Regular,
  NotoSansBengali_600SemiBold,
} from '@expo-google-fonts/noto-sans-bengali';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { FeedbackProvider } from '@/context/FeedbackContext';
import { MessageNotificationProvider } from '@/context/MessageNotificationContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { palette, isDark } = useTheme();
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (fontsReady && !loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady, loading]);

  useEffect(() => {
    if (!fontsReady || loading) return;

    const firstSegment = segments[0];

    if (user?.role === 'seller') {
      if (
        firstSegment === '(auth)' ||
        firstSegment === '(buyer)' ||
        firstSegment === 'cart' ||
        firstSegment === 'checkout' ||
        firstSegment === 'sslcommerz-webview'
      ) {
        router.replace('/(seller)');
      }
      return;
    }

    if (user?.role === 'buyer') {
      if (firstSegment === '(auth)' || firstSegment === '(seller)') {
        router.replace('/(buyer)');
      }
      return;
    }

    if (!user && firstSegment === '(seller)') {
      router.replace('/(auth)/login');
    }
  }, [fontsReady, loading, router, segments, user]);

  if (!fontsReady || loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.canvas,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={palette.brandLight} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.canvas },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(buyer)" />
        <Stack.Screen name="(seller)" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="cart" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="sslcommerz-webview" />
        <Stack.Screen name="order/[id]" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    NotoSansBengali_400Regular,
    NotoSansBengali_600SemiBold,
  });

  const fontsReady = fontsLoaded || Boolean(fontError);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FeedbackProvider>
          <AuthProvider>
            <CartProvider>
              <MessageNotificationProvider>
                <RootNavigator fontsReady={fontsReady} />
              </MessageNotificationProvider>
            </CartProvider>
          </AuthProvider>
        </FeedbackProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
