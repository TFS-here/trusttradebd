import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { chatApi, orderApi } from '../api';
import { useAuth } from './AuthContext';
import { useFeedback } from './FeedbackContext';
import type { ChatMessage, Order } from '../types/models';

export const ORDER_MESSAGES_CHANNEL_ID = 'order-messages';
const PREF_STORAGE_KEY = 'tt_msg_notifications';
const GLOBAL_POLL_INTERVAL_MS = 20000;
const FOCUSED_ORDER_POLL_MS = 8000;
const ACTIVE_ORDER_STATES = new Set(['LOCKED', 'SHIPPED', 'DELIVERED', 'ON_HOLD']);

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'web';

interface MessageNotificationContextValue {
  enabled: boolean;
  permissionStatus: NotificationPermissionState;
  unreadByOrder: Record<string, number>;
  totalUnread: number;
  setEnabled: (next: boolean) => void;
  requestPermissions: () => Promise<NotificationPermissionState>;
  sendTestNotification: () => Promise<void>;
  setActiveChatOrder: (orderId: string | null) => void;
  setFocusedOrder: (orderId: string | null) => void;
  syncOrderMessages: (orderId: string, messages: ChatMessage[], isChatOpen: boolean) => void;
  markOrderRead: (orderId: string) => void;
}

const MessageNotificationContext = createContext<MessageNotificationContextValue | null>(
  null
);

function getSenderId(msg: ChatMessage | undefined): string {
  if (!msg) return '';
  return typeof msg.sender === 'string' ? msg.sender : msg.sender?._id || '';
}

function getOrderCounterpartyName(order: Order, userRole: string): string {
  if (userRole === 'seller') {
    return typeof order.buyer === 'object' ? order.buyer?.name || 'Buyer' : 'Buyer';
  }
  return typeof order.seller === 'object'
    ? order.seller.sellerProfile?.shopName || order.seller.name || 'Seller'
    : 'Seller';
}

async function ensureNotificationPermissionsAsync(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'web';

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ORDER_MESSAGES_CHANNEL_ID, {
        name: 'Order Messages',
        importance: 7 as Notifications.AndroidImportance,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#1F7A5C',
        sound: 'default',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status: NotificationPermissionState = existing.granted
      ? 'granted'
      : existing.status === 'denied'
        ? 'denied'
        : 'undetermined';

    if (!existing.granted && existing.canAskAgain !== false) {
      const asked = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowSound: true,
          allowBadge: false,
        },
      });
      status = asked.granted
        ? 'granted'
        : asked.status === 'denied'
          ? 'denied'
          : 'undetermined';
    }

    return status;
  } catch {
    return 'denied';
  }
}

export const MessageNotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();

  const [enabled, setEnabledState] = useState(true);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermissionState>(
    Platform.OS === 'web' ? 'web' : 'undetermined'
  );
  const [unreadByOrder, setUnreadByOrder] = useState<Record<string, number>>({});
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const initialAppState = (AppState.currentState || 'active') as AppStateStatus;
  const [appState, setAppState] = useState<AppStateStatus>(initialAppState);

  const activeChatOrderRef = useRef<string | null>(null);
  const seenCountsRef = useRef<Record<string, number>>({});
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const orderNamesRef = useRef<Record<string, string>>({});
  const appStateRef = useRef<AppStateStatus>(initialAppState);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    AsyncStorage.setItem(PREF_STORAGE_KEY, next ? 'true' : 'false').catch(() => {});
  }, []);

  const requestPermissions = useCallback(async (): Promise<NotificationPermissionState> => {
    const status = await ensureNotificationPermissionsAsync();
    setPermissionStatus(status);
    return status;
  }, []);

  const presentMessageAlert = useCallback(
    async (orderId: string, counterpartyName: string, message: ChatMessage) => {
      if (!enabled) return;
      if (message._id && notifiedIdsRef.current.has(message._id)) return;
      if (message._id) {
        notifiedIdsRef.current.add(message._id);
      }

      const shortOrder = `#${orderId.slice(-8).toUpperCase()}`;
      const title = `${counterpartyName} • Order ${shortOrder}`;
      const body = message.text?.trim() || 'Sent an image attachment';

      if (Platform.OS !== 'web' && permissionStatus === 'granted') {
        try {
          await Notifications.scheduleNotificationAsync({
            content: {
              title,
              body,
              sound: true,
              data: { orderId },
            },
            trigger:
              Platform.OS === 'android'
                ? { channelId: ORDER_MESSAGES_CHANNEL_ID }
                : null,
          });
          return;
        } catch {
          // Fall back to in-app toast if native notification scheduling fails.
        }
      }

      toast.info(body, { title });
    },
    [enabled, permissionStatus, toast]
  );

  const sendTestNotification = useCallback(async () => {
    const status = await requestPermissions();
    if (Platform.OS === 'web' || status !== 'granted') {
      toast.info('In-app message alerts are active (OS notifications require native permission).', {
        title: 'TrustTrade BD Chat Alert',
      });
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'TrustTrade BD Messages',
        body: 'Message notifications are enabled for buyer & seller order chats.',
        sound: true,
      },
      trigger:
        Platform.OS === 'android' ? { channelId: ORDER_MESSAGES_CHANNEL_ID } : null,
    });
  }, [requestPermissions, toast]);

  const markOrderRead = useCallback((orderId: string) => {
    if (!orderId) return;
    setUnreadByOrder((prev) => {
      if (!prev[orderId]) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  }, []);

  const setActiveChatOrder = useCallback(
    (orderId: string | null) => {
      activeChatOrderRef.current = orderId;
      if (orderId) {
        markOrderRead(orderId);
      }
    },
    [markOrderRead]
  );

  const setFocusedOrder = useCallback((orderId: string | null) => {
    setFocusedOrderId(orderId);
  }, []);

  const syncOrderMessages = useCallback(
    (orderId: string, messages: ChatMessage[], isChatOpen: boolean) => {
      if (!orderId) return;
      const count = messages.length;
      const prevSeen = seenCountsRef.current[orderId];

      if (prevSeen === undefined) {
        seenCountsRef.current[orderId] = count;
        if (isChatOpen) markOrderRead(orderId);
        return;
      }

      if (count > prevSeen) {
        const delta = count - prevSeen;
        seenCountsRef.current[orderId] = count;

        const latest = messages[messages.length - 1];
        const senderId = getSenderId(latest);
        const isFromOtherUser = Boolean(user?._id && senderId && senderId !== user._id);

        if (!isChatOpen && activeChatOrderRef.current !== orderId && isFromOtherUser) {
          setUnreadByOrder((prev) => ({
            ...prev,
            [orderId]: (prev[orderId] || 0) + delta,
          }));

          const label =
            orderNamesRef.current[orderId] ||
            (user?.role === 'seller' ? 'Buyer' : 'Seller');
          void presentMessageAlert(orderId, label, latest);
        } else if (isChatOpen) {
          markOrderRead(orderId);
        }
      } else {
        seenCountsRef.current[orderId] = count;
        if (isChatOpen) markOrderRead(orderId);
      }
    },
    [markOrderRead, presentMessageAlert, user]
  );

  // Hydrate preference & request OS notification permission on native startup
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(PREF_STORAGE_KEY)
      .then((val) => {
        if (active && (val === 'false' || val === 'true')) {
          setEnabledState(val === 'true');
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user || Platform.OS === 'web') return;
    let active = true;

    ensureNotificationPermissionsAsync().then((nextStatus) => {
      if (active) setPermissionStatus(nextStatus);
    });

    return () => {
      active = false;
    };
  }, [user]);

  // Listen for foreground/background app state transitions
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
      setAppState(nextState);
    });
    return () => sub.remove();
  }, []);

  // Reset message caches cleanly on sign-out/user switch
  useEffect(() => {
    seenCountsRef.current = {};
    notifiedIdsRef.current = new Set();
    orderNamesRef.current = {};
    activeChatOrderRef.current = null;
  }, [user?._id]);

  // Handle notification tap -> navigate directly to that order
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const orderId = response.notification.request.content.data?.orderId;
      if (typeof orderId === 'string' && orderId.trim()) {
        markOrderRead(orderId);
        router.push({ pathname: '/order/[id]', params: { id: orderId } });
      }
    });
    return () => sub.remove();
  }, [markOrderRead, router]);

  // Focused Order gentle background chat poll (when viewing OrderDetail with chat closed)
  useEffect(() => {
    if (!user || !enabled || !focusedOrderId || appState !== 'active') return;
    let active = true;

    const pollFocused = async () => {
      if (appStateRef.current !== 'active') return;
      if (activeChatOrderRef.current === focusedOrderId) return;
      try {
        const { data } = await chatApi.getMessages(focusedOrderId);
        if (!active) return;
        const msgs = Array.isArray(data.data) ? data.data : [];
        syncOrderMessages(focusedOrderId, msgs, false);
      } catch {
        // Silent fail while polling in background.
      }
    };

    void pollFocused();
    const timer = setInterval(pollFocused, FOCUSED_ORDER_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [appState, enabled, focusedOrderId, syncOrderMessages, user]);

  // Global low-frequency foreground poller across active orders
  useEffect(() => {
    if (!user || !enabled || appState !== 'active') return;
    let active = true;

    const pollRecentActiveOrders = async () => {
      if (appStateRef.current !== 'active') return;
      try {
        const { data } = await orderApi.getAll({ page: 1, limit: 8 });
        if (!active) return;

        const orders = data.data.orders || [];
        const targets = orders
          .filter((o) => ACTIVE_ORDER_STATES.has(o.escrowStatus))
          .slice(0, 3);

        const chatTasks = targets
          .filter((order) => {
            orderNamesRef.current[order._id] = getOrderCounterpartyName(order, user.role);
            return order._id !== activeChatOrderRef.current && order._id !== focusedOrderId;
          })
          .map(async (order) => {
            const chatRes = await chatApi.getMessages(order._id);
            if (!active) return;
            const msgs = Array.isArray(chatRes.data.data) ? chatRes.data.data : [];
            syncOrderMessages(order._id, msgs, false);
          });

        await Promise.allSettled(chatTasks);
      } catch {
        // Ignore transient network failures in background poller.
      }
    };

    // Defer initial background polling so startup catalog/dashboard requests finish first
    const initTimer = setTimeout(() => {
      if (active) void pollRecentActiveOrders();
    }, 3500);
    const timer = setInterval(pollRecentActiveOrders, GLOBAL_POLL_INTERVAL_MS);
    return () => {
      active = false;
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [appState, enabled, focusedOrderId, syncOrderMessages, user]);

  const totalUnread = useMemo(
    () =>
      user
        ? Object.values(unreadByOrder).reduce((sum, count) => sum + count, 0)
        : 0,
    [unreadByOrder, user]
  );

  const value = useMemo<MessageNotificationContextValue>(
    () => ({
      enabled,
      permissionStatus,
      unreadByOrder: user ? unreadByOrder : {},
      totalUnread,
      setEnabled,
      requestPermissions,
      sendTestNotification,
      setActiveChatOrder,
      setFocusedOrder,
      syncOrderMessages,
      markOrderRead,
    }),
    [
      enabled,
      markOrderRead,
      permissionStatus,
      requestPermissions,
      sendTestNotification,
      setActiveChatOrder,
      setEnabled,
      setFocusedOrder,
      syncOrderMessages,
      totalUnread,
      unreadByOrder,
      user,
    ]
  );

  return (
    <MessageNotificationContext.Provider value={value}>
      {children}
    </MessageNotificationContext.Provider>
  );
};

export function useMessageNotifications(): MessageNotificationContextValue {
  const ctx = useContext(MessageNotificationContext);
  if (!ctx) {
    throw new Error(
      'useMessageNotifications must be used inside <MessageNotificationProvider>'
    );
  }
  return ctx;
}
