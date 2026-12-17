import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Mail } from 'lucide-react-native';
import { authApi, type ApiAxiosError } from '@/api';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';

export default function ForgotPasswordScreen() {
  const { palette } = useTheme();
  const { toast } = useFeedback();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSend = async () => {
    const clean = email.trim();
    if (!/\S+@\S+\.\S+/.test(clean)) {
      setErrorMsg('Enter a valid account email.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const { data } = await authApi.forgotPassword(clean);
      toast.success(data.message || 'Reset code sent if email exists.');
      router.push({ pathname: '/(auth)/reset-password', params: { email: clean } });
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Could not send reset code.');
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
        <Text style={[styles.title, { color: palette.inkPrimary }]}>Reset password</Text>
        <Text style={[styles.sub, { color: palette.inkSecondary }]}>
          Enter your email and we will send a 6-digit password reset code.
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

        <Button
          title="Send Reset Code"
          size="lg"
          loading={submitting}
          onPress={handleSend}
          leftIcon={<Mail size={16} color={palette.white} />}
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
});
