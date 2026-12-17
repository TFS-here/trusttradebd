import React from 'react';
import { Tabs } from 'expo-router';
import {
  Boxes,
  ClipboardList,
  LayoutDashboard,
  MessageSquareText,
  Store,
} from 'lucide-react-native';
import { useMessageNotifications } from '@/context/MessageNotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS } from '@/theme/tokens';

export default function SellerTabsLayout() {
  const { palette } = useTheme();
  const { totalUnread } = useMessageNotifications();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.seal,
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
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Products',
          tabBarIcon: ({ color, size }) => <Boxes size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} />,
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
        name="reviews"
        options={{
          title: 'Reviews',
          tabBarIcon: ({ color, size }) => <MessageSquareText size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, size }) => <Store size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
