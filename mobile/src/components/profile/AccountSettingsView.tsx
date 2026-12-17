import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowUpRight,
  Bell,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  Wallet as WalletIcon,
  X,
} from 'lucide-react-native';
import { authApi, productApi, walletApi, type ApiAxiosError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import { formatBDT } from '../../utils/format';
import { getSafeImageUrl } from '../../utils/safeUrl';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

function getInitials(name = ''): string {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AccountSettingsView: React.FC = () => {
  const { palette, isDark, toggleTheme } = useTheme();
  const { user, updateUser, applyAuthSession, refreshUser, logout } = useAuth();
  const { toast, confirm } = useFeedback();
  const {
    enabled: notificationsEnabled,
    permissionStatus,
    setEnabled: setNotificationsEnabled,
    requestPermissions,
    sendTestNotification,
  } = useMessageNotifications();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [shopName, setShopName] = useState(user?.sellerProfile?.shopName || '');
  const [shopDescription, setShopDescription] = useState(
    user?.sellerProfile?.shopDescription || ''
  );

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwErr, setPwErr] = useState('');

  // Seller live wallet payout widget
  const [walletAvailable, setWalletAvailable] = useState(
    user?.wallet?.availableBalance ?? 0
  );
  const [walletEscrow, setWalletEscrow] = useState(user?.wallet?.escrowBalance ?? 0);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawErr, setWithdrawErr] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const isSeller = user?.role === 'seller';

  useEffect(() => {
    if (!user || user.role !== 'seller') return;
    let active = true;
    walletApi
      .getBalance()
      .then(({ data }) => {
        if (!active) return;
        setWalletAvailable(data.data.wallet.availableBalance ?? 0);
        setWalletEscrow(data.data.wallet.escrowBalance ?? 0);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return null;

  const safeAvatar = getSafeImageUrl(user.avatar);

  const handleAvatarUpload = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      toast.error('Photo library permission is needed to update your avatar.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;

    const asset = res.assets[0];
    setAvatarUploading(true);
    try {
      const form = new FormData();
      form.append('image', {
        uri: asset.uri,
        name: asset.fileName || `avatar-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      } as unknown as Blob);

      const uploadRes = await productApi.uploadImage(form);
      const profileRes = await authApi.updateProfile({ avatar: uploadRes.data.data.url });
      updateUser(profileRes.data.data.user);
      toast.success('Profile photo updated.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not upload profile photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (name.trim().length < 2) {
      setProfileErr('Name must be at least 2 characters.');
      return;
    }
    if (isSeller && !shopName.trim()) {
      setProfileErr('Shop name is required for seller accounts.');
      return;
    }

    setProfileErr('');
    setSavingProfile(true);
    try {
      const { data } = await authApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(isSeller
          ? {
              shopName: shopName.trim(),
              shopDescription: shopDescription.trim(),
            }
          : {}),
      });
      updateUser(data.data.user);
      toast.success('Profile saved.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setProfileErr(apiErr.friendlyMessage || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      setPwErr('Enter your current password.');
      return;
    }
    if (newPassword.length < 8 || !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      setPwErr('New password must be 8+ characters with upper, lower, and a digit.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New passwords do not match.');
      return;
    }

    setPwErr('');
    setSavingPassword(true);
    try {
      const { data } = await authApi.changePassword(currentPassword, newPassword);
      if (data.token && data.data?.user) {
        await applyAuthSession(data.token, data.data.user);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated and session refreshed.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setPwErr(apiErr.friendlyMessage || 'Password update failed.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleWithdraw = async () => {
    const num = parseFloat(withdrawAmount);
    if (!withdrawAmount || Number.isNaN(num) || num <= 0) {
      setWithdrawErr('Enter a valid withdrawal amount.');
      return;
    }
    if (num > walletAvailable) {
      setWithdrawErr(`Cannot exceed ${formatBDT(walletAvailable)} available balance.`);
      return;
    }

    setWithdrawErr('');
    setWithdrawing(true);
    try {
      const rounded = parseFloat(num.toFixed(2));
      const { data } = await walletApi.withdraw(rounded);
      const updated = data.data?.wallet;
      if (updated) {
        setWalletAvailable(updated.availableBalance ?? updated.balance ?? 0);
        setWalletEscrow(updated.escrowBalance ?? walletEscrow);
      }
      await refreshUser().catch(() => {});
      setWithdrawOpen(false);
      setWithdrawAmount('');
      toast.success(`Withdrew ${formatBDT(rounded)} from seller wallet.`);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setWithdrawErr(apiErr.friendlyMessage || 'Withdrawal failed.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleSignOut = async () => {
    const ok = await confirm({
      title: 'Sign out',
      message: 'Sign out of your TrustTrade BD account on this device?',
      confirmLabel: 'Sign Out',
      danger: true,
    });
    if (ok) {
      await logout();
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.pageTitle, { color: palette.inkPrimary }]}>
          {isSeller ? 'Shop & Settings' : 'Account & Settings'}
        </Text>

        {/* Identity Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.identityRow}>
            <Pressable onPress={handleAvatarUpload} style={styles.avatarWrap}>
              {safeAvatar ? (
                <Image
                  source={{ uri: safeAvatar }}
                  style={[styles.avatarImg, { borderColor: palette.border }]}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.avatarFallback,
                    {
                      backgroundColor: palette.surfaceRaised,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.initials, { color: palette.inkPrimary }]}>
                    {getInitials(user.name)}
                  </Text>
                </View>
              )}
              <View
                style={[
                  styles.camBadge,
                  { backgroundColor: palette.brand, borderColor: palette.surface },
                ]}
              >
                {avatarUploading ? (
                  <ActivityIndicator size={10} color={palette.white} />
                ) : (
                  <Camera size={11} color={palette.white} />
                )}
              </View>
            </Pressable>

            <View style={styles.identityText}>
              <Text style={[styles.userName, { color: palette.inkPrimary }]}>
                {user.name}
              </Text>
              <Text style={[styles.userEmail, { color: palette.inkSecondary }]}>
                {user.email}
              </Text>
              <View style={styles.badgeRow}>
                <Badge
                  label={user.role.toUpperCase()}
                  textColor={isSeller ? palette.seal : palette.brandLight}
                  bgColor={isSeller ? palette.sealSoft : palette.brandSoft}
                  borderColor={isSeller ? palette.seal : palette.brand}
                  mono
                />
                {user.sellerProfile?.isVerified ? (
                  <View style={styles.verifiedTag}>
                    <ShieldCheck size={14} color={palette.seal} />
                    <Text style={[styles.verifiedText, { color: palette.brandLight }]}>
                      Verified Merchant
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        {/* Seller Payout Wallet Card */}
        {isSeller && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <WalletIcon size={17} color={palette.seal} />
              <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
                Seller Earnings Wallet
              </Text>
            </View>

            <View style={styles.walletGrid}>
              <View>
                <Text style={[styles.walletLabel, { color: palette.inkTertiary }]}>
                  AVAILABLE TO WITHDRAW
                </Text>
                <Text style={[styles.walletVal, { color: palette.inkPrimary }]}>
                  {formatBDT(walletAvailable)}
                </Text>
              </View>
              <View style={styles.walletRight}>
                <Text style={[styles.walletLabel, { color: palette.inkTertiary }]}>
                  IN ESCROW
                </Text>
                <Text style={[styles.walletVal, { color: palette.seal }]}>
                  {formatBDT(walletEscrow)}
                </Text>
              </View>
            </View>

            <Button
              title="Withdraw Earnings"
              variant="secondary"
              disabled={walletAvailable <= 0}
              onPress={() => {
                setWithdrawAmount('');
                setWithdrawErr('');
                setWithdrawOpen(true);
              }}
              leftIcon={<ArrowUpRight size={15} color={palette.inkPrimary} />}
            />
          </View>
        )}

        {/* Profile Information Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.cardHeader}>
            <UserIcon size={17} color={palette.brandLight} />
            <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
              Profile Details
            </Text>
          </View>

          {profileErr ? (
            <Text style={[styles.errorText, { color: palette.statusHoldText }]}>
              {profileErr}
            </Text>
          ) : null}

          <Input label="Full Name" value={name} onChangeText={setName} />
          <Input
            label="Phone Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="01XXXXXXXXX"
          />
          <Input
            label="Default Address"
            value={address}
            onChangeText={setAddress}
            placeholder="House, Road, Area, City"
          />

          {isSeller && (
            <>
              <Input
                label="Shop Name"
                value={shopName}
                onChangeText={setShopName}
                placeholder="Your store name"
              />
              <Input
                label="Shop Description"
                value={shopDescription}
                onChangeText={setShopDescription}
                multiline
                numberOfLines={3}
                style={styles.multiline}
                placeholder="Tell buyers what your shop specializes in..."
              />
            </>
          )}

          <Button
            title="Save Profile"
            loading={savingProfile}
            onPress={handleSaveProfile}
            leftIcon={<CheckCircle2 size={15} color={palette.white} />}
          />
        </View>

        {/* Password Rotation Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.cardHeader}>
            <Lock size={17} color={palette.seal} />
            <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
              Security & Password
            </Text>
          </View>

          {pwErr ? (
            <Text style={[styles.errorText, { color: palette.statusHoldText }]}>{pwErr}</Text>
          ) : null}

          <Input
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            rightAdornment={
              <Pressable onPress={() => setShowPasswords((p) => !p)} hitSlop={8}>
                {showPasswords ? (
                  <EyeOff size={17} color={palette.inkTertiary} />
                ) : (
                  <Eye size={17} color={palette.inkTertiary} />
                )}
              </Pressable>
            }
          />
          <Input
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            placeholder="Min 8 chars, upper, lower & digit"
          />
          <Input
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
          />

          <Button
            title="Update Password"
            variant="secondary"
            loading={savingPassword}
            onPress={handleChangePassword}
          />
        </View>

        {/* Message Notifications */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.notifyHeader}>
            <View style={styles.cardHeader}>
              <Bell size={17} color={palette.brandLight} />
              <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
                Message Notifications
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(nextVal) => {
                setNotificationsEnabled(nextVal);
                if (nextVal && permissionStatus !== 'granted') {
                  void requestPermissions();
                }
              }}
              trackColor={{ false: palette.border, true: palette.brand }}
              thumbColor={palette.white}
            />
          </View>

          <Text style={[styles.notifySub, { color: palette.inkSecondary }]}>
            {permissionStatus === 'granted'
              ? 'Device alerts enabled for new buyer and seller order messages.'
              : permissionStatus === 'denied'
                ? 'OS notification permission is blocked. In-app banners are still active.'
                : 'Enable alerts to get notified when buyers or sellers reply in Order Chat.'}
          </Text>

          <Button
            title={
              permissionStatus === 'granted'
                ? 'Send Test Notification'
                : 'Allow Message Notifications'
            }
            size="sm"
            variant="secondary"
            onPress={() => void sendTestNotification()}
          />
        </View>

        {/* Appearance & Sign Out */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <Button
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            variant="secondary"
            onPress={toggleTheme}
            leftIcon={
              isDark ? (
                <Sun size={16} color={palette.seal} />
              ) : (
                <Moon size={16} color={palette.inkSecondary} />
              )
            }
          />
          <Button
            title="Sign Out"
            variant="danger"
            onPress={handleSignOut}
            leftIcon={<LogOut size={16} color={palette.white} />}
          />
        </View>
      </ScrollView>

      {/* Seller Withdrawal Modal */}
      {isSeller && (
        <Modal
          visible={withdrawOpen}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!withdrawing) setWithdrawOpen(false);
          }}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: palette.inkPrimary }]}>
                  Withdraw Earnings
                </Text>
                <Pressable
                  onPress={() => {
                    if (!withdrawing) setWithdrawOpen(false);
                  }}
                  hitSlop={8}
                >
                  <X size={18} color={palette.inkTertiary} />
                </Pressable>
              </View>
              <Text style={[styles.modalSub, { color: palette.inkSecondary }]}>
                Available balance: {formatBDT(walletAvailable)}
              </Text>

              <View
                style={[
                  styles.amountBox,
                  {
                    backgroundColor: palette.surfaceSunken,
                    borderColor: withdrawErr ? palette.statusHoldText : palette.border,
                  },
                ]}
              >
                <Text style={[styles.currency, { color: palette.inkTertiary }]}>৳</Text>
                <TextInput
                  value={withdrawAmount}
                  onChangeText={(t) => {
                    setWithdrawAmount(t);
                    if (withdrawErr) setWithdrawErr('');
                  }}
                  placeholder={String(Math.floor(walletAvailable))}
                  placeholderTextColor={palette.inkTertiary}
                  keyboardType="decimal-pad"
                  style={[styles.amountInput, { color: palette.inkPrimary }]}
                />
              </View>

              {withdrawErr ? (
                <Text style={[styles.errorText, { color: palette.statusHoldText }]}>
                  {withdrawErr}
                </Text>
              ) : null}

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  disabled={withdrawing}
                  onPress={() => setWithdrawOpen(false)}
                  style={styles.flexBtn}
                />
                <Button
                  title="Withdraw"
                  loading={withdrawing}
                  onPress={handleWithdraw}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  pageTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 10,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarImg: {
    width: 60,
    height: 60,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  avatarFallback: {
    width: 60,
    height: 60,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  camBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  userName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  userEmail: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
  },
  walletGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginVertical: 4,
  },
  walletRight: {
    alignItems: 'flex-end',
  },
  walletLabel: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  walletVal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  multiline: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  modalSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  currency: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
  notifyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifySub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
});
