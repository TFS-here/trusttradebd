import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react-native';
import { authApi, type ApiAxiosError } from '@/api';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OtpInput } from '@/components/ui/OtpInput';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';

export default function ResetPasswordScreen() {
  const { palette } = useTheme();
  const { toast } = useFeedback();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();

  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleReset = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || otp.length < 6) {
      setErrorMsg('Enter your email and the 6-digit reset code.');
      return;
    }
    if (newPassword.length < 8 || !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      setErrorMsg('Password must be 8+ characters with uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await authApi.resetPassword({
        email: cleanEmail,
        otp,
        newPassword,
      });
      toast.success('Password updated. You can now sign in.');
      router.replace('/(auth)/login');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Invalid or expired reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll keyboardAvoiding contentStyle={styles.scroll}>
      <Pressable
        onPress={() => router.back()}
        style={[
          styles.backBtn,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <ArrowLeft size={18} color={palette.inkSecondary} />
      </Pressable>

      <View style={styles.header}>
        <LogoIcon size="md" />
        <Text style={[styles.title, { color: palette.inkPrimary }]}>Choose new password</Text>
        <Text style={[styles.sub, { color: palette.inkSecondary }]}>
          Enter the 6-digit code from your email and choose a strong password.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        {errorMsg ? (
          <View
            style={[
              styles.errBox,
              { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
            ]}
          >
            <Text style={[styles.errText, { color: palette.statusHoldText }]}>{errorMsg}</Text>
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
        />

        <Text style={[styles.otpTitle, { color: palette.inkSecondary }]}>6-Digit Reset Code</Text>
        <OtpInput value={otp} onChange={setOtp} />

        <View style={styles.spacer} />

        <Input
          label="New Password"
          placeholder="Min 8 chars, upper, lower & number"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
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

        <Input
          label="Confirm Password"
          placeholder="Re-enter password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
        />

        <Button
          title="Reset Password"
          size="lg"
          loading={submitting}
          onPress={handleReset}
          leftIcon={<KeyRound size={16} color={palette.white} />}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  header: {
    gap: 8,
    marginBottom: 20,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    marginTop: 4,
  },
  sub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
  },
  errBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginBottom: 14,
  },
  errText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  otpTitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginBottom: 4,
  },
  spacer: {
    height: 12,
  },
});
