import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { Lock, X } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import { getSafeExternalUrl } from '@/utils/safeUrl';

export default function SSLCommerzWebViewScreen() {
  const { palette } = useTheme();
  const { refreshUser } = useAuth();
  const { clearCart } = useCart();
  const { toast, confirm } = useFeedback();
  const router = useRouter();

  const params = useLocalSearchParams<{
    gatewayUrl?: string;
    mode?: string;
    orderId?: string;
  }>();

  const safeGatewayUrl = getSafeExternalUrl(
    typeof params.gatewayUrl === 'string' ? params.gatewayUrl : ''
  );
  const mode = params.mode === 'order' ? 'order' : 'wallet';

  const [loadingPage, setLoadingPage] = useState(true);
  const handledRedirectRef = useRef(false);

  const finalizeOutcome = async (outcome: 'success' | 'failed' | 'cancelled') => {
    if (handledRedirectRef.current) return;
    handledRedirectRef.current = true;

    try {
      await refreshUser();
    } catch {
      // Wallet refresh best-effort on return.
    }

    if (mode === 'order') {
      if (outcome === 'success') {
        clearCart();
        toast.success('Payment verified! Funds locked in TrustTrade escrow.');
      } else if (outcome === 'cancelled') {
        toast.warning('Gateway payment cancelled.');
      } else {
        toast.error('Payment failed before completion.');
      }
      router.replace('/(buyer)/orders');
      return;
    }

    if (outcome === 'success') {
      toast.success('Wallet deposit completed and credited!');
    } else if (outcome === 'cancelled') {
      toast.warning('Wallet deposit cancelled.');
    } else {
      toast.error('Wallet deposit was not completed.');
    }
    router.replace('/(buyer)/wallet');
  };

  const inspectUrlForCallback = (url: string): boolean => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      const paymentParam = parsed.searchParams.get('payment');
      if (paymentParam === 'success') {
        void finalizeOutcome('success');
        return true;
      }
      if (paymentParam === 'cancelled') {
        void finalizeOutcome('cancelled');
        return true;
      }
      if (paymentParam === 'failed') {
        void finalizeOutcome('failed');
        return true;
      }
    } catch {
      // Ignore unparseable intermediate URLs inside payment gateway.
    }
    return false;
  };

  const handleClose = async () => {
    const ok = await confirm({
      title: 'Cancel payment session?',
      message: 'Leave SSLCommerz and return without waiting for gateway confirmation?',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
      danger: true,
    });
    if (ok) {
      if (mode === 'order') {
        router.replace('/(buyer)/orders');
      } else {
        router.replace('/(buyer)/wallet');
      }
    }
  };

  if (!safeGatewayUrl) {
    return (
      <SafeAreaView style={[styles.centerWrap, { backgroundColor: palette.canvas }]}>
        <Text style={[styles.errTitle, { color: palette.inkPrimary }]}>
          Invalid Payment URL
        </Text>
        <Text style={[styles.errSub, { color: palette.inkSecondary }]}>
          Could not open the SSLCommerz checkout session safely.
        </Text>
        <Button title="Return" variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
        ]}
      >
        <View style={styles.titleRow}>
          <Lock size={15} color={palette.brandLight} />
          <View>
            <Text style={[styles.headerTitle, { color: palette.inkPrimary }]}>
              SSLCommerz Secure Checkout
            </Text>
            <Text style={[styles.headerSub, { color: palette.inkTertiary }]}>
              {mode === 'order' ? 'Order Escrow Payment' : 'Wallet Top-up'}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleClose}
          style={[
            styles.closeBtn,
            { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
          ]}
        >
          <X size={18} color={palette.inkPrimary} />
        </Pressable>
      </View>

      {loadingPage && (
        <View style={[styles.loadingStrip, { backgroundColor: palette.surfaceRaised }]}>
          <ActivityIndicator size="small" color={palette.brandLight} />
          <Text style={[styles.loadingText, { color: palette.inkSecondary }]}>
            Loading secure payment gateway...
          </Text>
        </View>
      )}

      <WebView
        source={{ uri: safeGatewayUrl }}
        originWhitelist={['https://*', 'http://*', 'about:blank', 'about:srcdoc']}
        onLoadStart={() => setLoadingPage(true)}
        onLoadEnd={() => setLoadingPage(false)}
        onNavigationStateChange={(navState: WebViewNavigation): void => {
          inspectUrlForCallback(navState.url);
        }}
        onShouldStartLoadWithRequest={(request: WebViewNavigation): boolean => {
          const intercepted = inspectUrlForCallback(request.url);
          if (intercepted) return false;
          const trimmed = request.url.trim();
          if (trimmed === 'about:blank' || trimmed === 'about:srcdoc') {
            return true;
          }
          const safe = getSafeExternalUrl(request.url);
          return Boolean(safe);
        }}
        javaScriptEnabled
        domStorageEnabled
        javaScriptCanOpenWindowsAutomatically
        setSupportMultipleWindows={false}
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        mixedContentMode="compatibility"
        startInLoadingState
        style={styles.webview}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  errTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  errSub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
  },
  headerSub: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  loadingText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  webview: {
    flex: 1,
  },
});
