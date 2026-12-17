import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShoppingBag,
  Store,
} from 'lucide-react-native';
import type { ApiAxiosError } from '@/api';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OtpInput } from '@/components/ui/OtpInput';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';

type RoleChoice = 'buyer' | 'seller';

export default function RegisterScreen() {
  const { palette } = useTheme();
  const { register, verifyEmail, resendOtp } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<RoleChoice | ''>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopDescription, setShopDescription] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const validateForm = (): boolean => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Name must be at least 2 characters.';
    if (!/\S+@\S+\.\S+/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 8) {
      next.password = 'Password needs at least 8 characters.';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      next.password = 'Include uppercase, lowercase, and at least one number.';
    }
    if (password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (role === 'seller' && !shopName.trim()) {
      next.shopName = 'Shop name is required for seller accounts.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleRegister = async () => {
    if (!role) return;
    if (!validateForm()) return;

    setApiError('');
    setSubmitting(true);
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim() || undefined,
        ...(role === 'seller'
          ? {
              shopName: shopName.trim(),
              shopDescription: shopDescription.trim() || undefined,
            }
          : {}),
      });
      setPendingEmail(res.data.email || email.trim());
      setResendCooldown(60);
      setStep(3);
      toast.info('6-digit verification code sent to your email.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setApiError(apiErr.friendlyMessage || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      setOtpError('Enter the full 6-digit verification code.');
      return;
    }

    setOtpError('');
    setVerifying(true);
    try {
      const user = await verifyEmail(pendingEmail, otp);
      toast.success('Email verified. Account active.');
      if (user.role === 'seller') {
        router.replace('/(seller)');
      } else {
        router.replace('/(buyer)');
      }
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setOtpError(apiErr.friendlyMessage || 'Invalid or expired code.');
      setOtp('');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !pendingEmail) return;
    try {
      await resendOtp(pendingEmail);
      setResendCooldown(60);
      setOtpError('');
      toast.success('A new verification code was sent.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not resend OTP.');
    }
  };

  return (
    <ScreenContainer scroll keyboardAvoiding contentStyle={styles.scroll}>
      {/* Top Row */}
      <View style={styles.topRow}>
        <Pressable
          onPress={() => {
            if (step === 2) setStep(1);
            else if (step === 3) setStep(2);
            else router.back();
          }}
          style={[
            styles.backBtn,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <ArrowLeft size={18} color={palette.inkSecondary} />
        </Pressable>

        <Badge
          label={`STEP ${step} OF 3`}
          textColor={palette.seal}
          bgColor={palette.sealSoft}
          borderColor={palette.border}
          mono
        />
      </View>

      <View style={styles.brandHeader}>
        <LogoIcon size="md" />
        <Text style={[styles.heading, { color: palette.inkPrimary }]}>
          {step === 1
            ? 'Choose your role'
            : step === 2
              ? role === 'seller'
                ? 'Set up your Seller Shop'
                : 'Create Buyer Account'
              : 'Verify your email'}
        </Text>
        <Text style={[styles.subHeading, { color: palette.inkSecondary }]}>
          {step === 1
            ? 'Buy with escrow protection or list products as a verified merchant.'
            : step === 2
              ? 'Your credentials work across both the TrustTrade BD app and website.'
              : `Enter the 6-digit code sent to ${pendingEmail}`}
        </Text>
      </View>

      {/* Step 1: Role Selection */}
      {step === 1 && (
        <View style={styles.stepGroup}>
          <Pressable
            onPress={() => setRole('buyer')}
            style={[
              styles.roleCard,
              {
                backgroundColor:
                  role === 'buyer' ? palette.surfaceRaised : palette.surface,
                borderColor:
                  role === 'buyer' ? palette.brand : palette.borderHairline,
              },
            ]}
          >
            <View
              style={[
                styles.roleIcon,
                { backgroundColor: palette.brandSoft, borderColor: palette.brand },
              ]}
            >
              <ShoppingBag size={20} color={palette.brandLight} />
            </View>
            <View style={styles.roleBody}>
              <Text style={[styles.roleTitle, { color: palette.inkPrimary }]}>
                Buyer Account
              </Text>
              <Text style={[styles.roleDesc, { color: palette.inkSecondary }]}>
                Shop safely with escrow-locked payments, courier tracking, and 24-hour
                unboxing dispute protection.
              </Text>
            </View>
            {role === 'buyer' && <CheckCircle2 size={20} color={palette.brandLight} />}
          </Pressable>

          <Pressable
            onPress={() => setRole('seller')}
            style={[
              styles.roleCard,
              {
                backgroundColor:
                  role === 'seller' ? palette.surfaceRaised : palette.surface,
                borderColor:
                  role === 'seller' ? palette.seal : palette.borderHairline,
              },
            ]}
          >
            <View
              style={[
                styles.roleIcon,
                { backgroundColor: palette.sealSoft, borderColor: palette.seal },
              ]}
            >
              <Store size={20} color={palette.seal} />
            </View>
            <View style={styles.roleBody}>
              <Text style={[styles.roleTitle, { color: palette.inkPrimary }]}>
                Seller Account
              </Text>
              <Text style={[styles.roleDesc, { color: palette.inkSecondary }]}>
                List products, manage inventory, ship escrow-secured orders, and withdraw
                cleared earnings.
              </Text>
            </View>
            {role === 'seller' && <CheckCircle2 size={20} color={palette.seal} />}
          </Pressable>

          <Button
            title="Continue"
            size="lg"
            disabled={!role}
            onPress={() => setStep(2)}
            style={styles.continueBtn}
          />
        </View>
      )}

      {/* Step 2: Account Form */}
      {step === 2 && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          {apiError ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
              ]}
            >
              <Text style={[styles.errorText, { color: palette.statusHoldText }]}>
                {apiError}
              </Text>
            </View>
          ) : null}

          <Input
            label="Full Name"
            placeholder="e.g. Tanvir Ahmed"
            value={name}
            onChangeText={setName}
            error={errors.name}
          />

          <Input
            label="Email Address"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            error={errors.email}
          />

          <Input
            label="Phone Number (optional)"
            placeholder="01XXXXXXXXX"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          {role === 'seller' && (
            <>
              <Input
                label="Shop Name"
                placeholder="e.g. Dhaka Gadget Vault"
                value={shopName}
                onChangeText={setShopName}
                error={errors.shopName}
              />
              <Input
                label="Shop Description (optional)"
                placeholder="What do you sell?"
                value={shopDescription}
                onChangeText={setShopDescription}
                multiline
                numberOfLines={3}
                style={styles.multilineInput}
              />
            </>
          )}

          <Input
            label="Password"
            placeholder="Min 8 chars, upper, lower & number"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            error={errors.password}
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
            error={errors.confirmPassword}
          />

          <Button
            title="Create Account & Send OTP"
            size="lg"
            loading={submitting}
            onPress={handleRegister}
          />
        </View>
      )}

      {/* Step 3: OTP Verification */}
      {step === 3 && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.otpHeader}>
            <Mail size={20} color={palette.brandLight} />
            <Text style={[styles.otpLabel, { color: palette.inkSecondary }]}>
              6-Digit Email Verification Code
            </Text>
          </View>

          <OtpInput value={otp} onChange={setOtp} error={otpError} />

          <Button
            title="Verify & Sign In"
            size="lg"
            loading={verifying}
            onPress={handleVerifyOtp}
            style={styles.verifyBtn}
          />

          <Pressable
            onPress={handleResend}
            disabled={resendCooldown > 0}
            style={styles.resendWrap}
          >
            <Text
              style={[
                styles.resendText,
                {
                  color:
                    resendCooldown > 0 ? palette.inkTertiary : palette.brandLight,
                },
              ]}
            >
              {resendCooldown > 0
                ? `Resend code in ${resendCooldown}s`
                : 'Resend verification code'}
            </Text>
          </Pressable>
        </View>
      )}

      <View style={styles.loginFooter}>
        <Text style={[styles.loginPrompt, { color: palette.inkSecondary }]}>
          Already have an account?{' '}
        </Text>
        <Pressable onPress={() => router.replace('/(auth)/login')}>
          <Text style={[styles.loginLink, { color: palette.brandLight }]}>Sign in</Text>
        </Pressable>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandHeader: {
    gap: 8,
    marginBottom: 20,
  },
  heading: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    letterSpacing: -0.3,
    marginTop: 4,
  },
  subHeading: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  stepGroup: {
    gap: 12,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
  },
  roleIcon: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  roleBody: {
    flex: 1,
    gap: 4,
  },
  roleTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  roleDesc: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  continueBtn: {
    marginTop: 8,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  multilineInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  otpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  otpLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  verifyBtn: {
    marginTop: 18,
  },
  resendWrap: {
    alignItems: 'center',
    marginTop: 16,
  },
  resendText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  loginFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  loginPrompt: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  loginLink: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
