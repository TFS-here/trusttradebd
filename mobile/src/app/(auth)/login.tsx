import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { ArrowLeft, Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react-native';
import { API_BASE_URL, type ApiAxiosError } from '@/api/apiClient';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';

export default function LoginScreen() {
  const { palette, isDark, toggleTheme } = useTheme();
  const { login } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Enter both email and password.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const user = await login(cleanEmail, password);
      toast.success(`Welcome back, ${user.name}`);
      if (user.role === 'seller') {
        router.replace('/(seller)');
      } else {
        router.replace('/(buyer)');
      }
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      const msg = apiErr.friendlyMessage || apiErr.message || 'Sign in failed.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll keyboardAvoiding contentStyle={styles.scroll}>
      {/* Top Bar */}
      <View style={styles.topRow}>
        <Pressable
          onPress={() => router.replace('/(buyer)')}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <ArrowLeft size={18} color={palette.inkSecondary} />
        </Pressable>

        <Pressable
          onPress={toggleTheme}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          {isDark ? (
            <Sun size={18} color={palette.seal} />
          ) : (
            <Moon size={18} color={palette.inkSecondary} />
          )}
        </Pressable>
      </View>

      {/* Brand Header */}
      <View style={styles.brandBlock}>
        <View style={styles.logoRow}>
          <LogoIcon size="lg" />
          <View>
            <Text style={[styles.brandName, { color: palette.inkPrimary }]}>
              TrustTrade <Text style={{ color: palette.seal }}>BD</Text>
            </Text>
            <Text style={[styles.brandSub, { color: palette.inkTertiary }]}>
              Escrow-Protected Marketplace
            </Text>
          </View>
        </View>
        <Badge
          label="Buyer & Seller Mobile Access"
          textColor={palette.brandLight}
          bgColor={palette.brandSoft}
          borderColor={palette.brand}
        />
      </View>

      {/* Sign In Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderHairline,
          },
        ]}
      >
        <Text style={[styles.title, { color: palette.inkPrimary }]}>Sign in</Text>
        <Text style={[styles.subtitle, { color: palette.inkSecondary }]}>
          Access your escrow wallet, verified orders, or seller shop.
        </Text>

        {errorMsg ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: palette.statusHoldSoft,
                borderColor: palette.statusHold,
              },
            ]}
          >
            <Text style={[styles.errorBannerText, { color: palette.statusHoldText }]}>
              {errorMsg}
            </Text>
          </View>
        ) : null}

        <Input
          label="Email Address"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
        />

        <Input
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          textContentType="password"
          rightAdornment={
            <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
              {showPassword ? (
                <EyeOff size={18} color={palette.inkTertiary} />
              ) : (
                <Eye size={18} color={palette.inkTertiary} />
              )}
            </Pressable>
          }
        />

        <Button
          title="Sign in to TrustTrade BD"
          size="lg"
          loading={submitting}
          onPress={handleLogin}
          leftIcon={<Lock size={16} color={palette.white} />}
          style={styles.submitBtn}
        />

        <Pressable
          onPress={() => router.push('/(auth)/forgot-password')}
          style={styles.forgotLinkWrap}
        >
          <Text style={[styles.footerLink, { color: palette.inkSecondary }]}>
            Forgot password?
          </Text>
        </Pressable>

        <View style={styles.footerLinks}>
          <Text style={[styles.footerText, { color: palette.inkSecondary }]}>
            New to TrustTrade BD?{' '}
          </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text style={[styles.footerLink, { color: palette.brandLight }]}>
                Create account
              </Text>
            </Pressable>
          </Link>
        </View>
      </View>

      {/* Connection info in dev mode */}
      <View
        style={[
          styles.envNote,
          { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
        ]}
      >
        <Text style={[styles.envLabel, { color: palette.inkTertiary }]}>API ENDPOINT</Text>
        <Text style={[styles.envValue, { color: palette.inkSecondary }]} numberOfLines={1}>
          {API_BASE_URL}
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBlock: {
    marginBottom: 24,
    gap: 12,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandName: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    letterSpacing: -0.4,
  },
  brandSub: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 20,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginBottom: 14,
  },
  errorBannerText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  submitBtn: {
    marginTop: 4,
  },
  forgotLinkWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
  },
  footerText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  footerLink: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  envNote: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    gap: 4,
  },
  envLabel: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  envValue: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
});
