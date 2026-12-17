import React from 'react';
import { Tabs } from 'expo-router';
import { Package, ShoppingBag, User, Wallet } from 'lucide-react-native';
import { useCart } from '@/context/CartContext';
import { useMessageNotifications } from '@/context/MessageNotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS } from '@/theme/tokens';

export default function BuyerTabsLayout() {
  const { palette } = useTheme();
  const { totalItems } = useCart();
  const { totalUnread } = useMessageNotifications();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.brandLight,
        tabBarInactiveTintColor: palette.inkTertiary,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.borderHairline,
          borderTopWidth: 1,
          height: 62,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.sansMedium,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Browse',
          tabBarIcon: ({ color, size }) => <ShoppingBag size={size} color={color} />,
          tabBarBadge: totalItems > 0 ? totalItems : undefined,
          tabBarBadgeStyle: {
            backgroundColor: palette.seal,
            color: '#0D110F',
            fontFamily: FONTS.monoSemiBold,
            fontSize: 10,
          },
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, size }) => <Package size={size} color={color} />,
          tabBarBadge: totalUnread > 0 ? totalUnread : undefined,
          tabBarBadgeStyle: {
            backgroundColor: palette.brandLight,
            color: palette.white,
            fontFamily: FONTS.monoSemiBold,
            fontSize: 10,
          },
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color, size }) => <Wallet size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
