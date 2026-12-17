import React from 'react';
import { useRouter } from 'expo-router';
import { User as UserIcon } from 'lucide-react-native';
import { AccountSettingsView } from '@/components/profile/AccountSettingsView';
import { Button } from '@/components/ui/Button';
import { PlaceholderCard } from '@/components/ui/PlaceholderCard';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function BuyerProfileScreen() {
  const { palette, isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  if (!user) {
    return (
      <PlaceholderCard
        badge="GUEST"
        title="Account & Settings"
        description="Sign in or register as a Buyer or Seller to manage profile details, delivery addresses, and security settings."
        icon={<UserIcon size={24} color={palette.brandLight} />}
        footer={
          <>
            <Button
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              variant="secondary"
              onPress={toggleTheme}
              style={{ marginBottom: 10 }}
            />
            <Button title="Sign In" onPress={() => router.push('/(auth)/login')} />
          </>
        }
      />
    );
  }

  return <AccountSettingsView />;
}
