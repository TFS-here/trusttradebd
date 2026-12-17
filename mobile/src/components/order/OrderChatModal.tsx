import React, { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { AlertTriangle, ImagePlus, Send, X } from 'lucide-react-native';
import { chatApi, productApi, type ApiAxiosError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { ChatMessage } from '../../types/models';
import { getSafeImageUrl } from '../../utils/safeUrl';

interface OrderChatModalProps {
  visible: boolean;
  orderId: string;
  counterpartyName: string;
  onClose: () => void;
}

const POLL_MS = 4000;

function isSafetyViolation(err: ApiAxiosError): boolean {
  const msg = err.friendlyMessage || err.response?.data?.message || '';
  return (
    err.response?.status === 400 &&
    /off-platform|safety|contact|payment|bkash|nagad|rocket|upay|phone/i.test(msg)
  );
}

export const OrderChatModal: React.FC<OrderChatModalProps> = ({
  visible,
  orderId,
  counterpartyName,
  onClose,
}) => {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const { setActiveChatOrder, syncOrderMessages } = useMessageNotifications();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageMeta, setPickedImageMeta] = useState<{
    name: string;
    type: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [safetyBanner, setSafetyBanner] = useState(false);
  const listRef = useRef<ComponentRef<typeof FlatList<ChatMessage>>>(null);

  const loadMessages = useCallback(async () => {
    if (!orderId) return;
    try {
      const { data } = await chatApi.getMessages(orderId);
      const msgs = Array.isArray(data.data) ? data.data : [];
      setMessages(msgs);
      syncOrderMessages(orderId, msgs, true);
    } catch {
      // Poll continues silently.
    } finally {
      setLoading(false);
    }
  }, [orderId, syncOrderMessages]);

  useEffect(() => {
    if (!visible) return;
    setActiveChatOrder(orderId);
    let active = true;

    const poll = async () => {
      try {
        const { data } = await chatApi.getMessages(orderId);
        if (active) {
          const msgs = Array.isArray(data.data) ? data.data : [];
          setMessages(msgs);
          syncOrderMessages(orderId, msgs, true);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    };

    void poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
      setActiveChatOrder(null);
    };
  }, [orderId, setActiveChatOrder, syncOrderMessages, visible]);

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      toast.error('Gallery permission is required to attach photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPickedImageUri(asset.uri);
      setPickedImageMeta({
        name: asset.fileName || `chat-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const handleSend = async () => {
    if ((!text.trim() && !pickedImageUri) || sending) return;

    setSending(true);
    setSafetyBanner(false);
    try {
      let attachmentUrl = '';
      if (pickedImageUri && pickedImageMeta) {
        const form = new FormData();
        form.append('image', {
          uri: pickedImageUri,
          name: pickedImageMeta.name,
          type: pickedImageMeta.type,
        } as unknown as Blob);
        const up = await productApi.uploadImage(form);
        attachmentUrl = up.data.data.url;
      }

      await chatApi.sendMessage({
        orderId,
        text: text.trim() || (attachmentUrl ? 'Image' : ''),
        attachmentUrl: attachmentUrl || undefined,
      });

      setText('');
      setPickedImageUri(null);
      setPickedImageMeta(null);
      await loadMessages();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      if (isSafetyViolation(apiErr)) {
        setSafetyBanner(true);
      } else {
        toast.error(apiErr.friendlyMessage || 'Could not send message.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        edges={['top', 'left', 'right', 'bottom']}
        style={[styles.screen, { backgroundColor: palette.canvas }]}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: palette.surface,
                borderBottomColor: palette.borderHairline,
              },
            ]}
          >
            <View>
              <Text style={[styles.headerTitle, { color: palette.inkPrimary }]}>
                {counterpartyName}
              </Text>
              <Text style={[styles.headerSub, { color: palette.inkTertiary }]}>
                Order #{orderId.slice(-8).toUpperCase()} • Protected Chat
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                {
                  backgroundColor: palette.surfaceRaised,
                  borderColor: palette.borderHairline,
                },
              ]}
            >
              <X size={18} color={palette.inkPrimary} />
            </Pressable>
          </View>

          {/* Off-platform warning */}
          {safetyBanner && (
            <View
              style={[
                styles.safetyBanner,
                {
                  backgroundColor: palette.statusHoldSoft,
                  borderBottomColor: palette.statusHold,
                },
              ]}
            >
              <AlertTriangle size={16} color={palette.statusHoldText} />
              <Text style={[styles.safetyText, { color: palette.statusHoldText }]}>
                Phone numbers, emails, and off-platform payment mentions are blocked for
                your escrow protection.
              </Text>
            </View>
          )}

          {/* Message List */}
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={palette.brandLight} />
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item._id}
              contentContainerStyle={styles.msgList}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: palette.inkSecondary }]}>
                    No messages yet. Start a conversation about this order.
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const senderId =
                  typeof item.sender === 'string' ? item.sender : item.sender?._id;
                const isMine = Boolean(user && senderId === user._id);
                const safeAttachment = getSafeImageUrl(item.attachmentUrl);

                return (
                  <View
                    style={[
                      styles.bubbleWrap,
                      isMine ? styles.bubbleRight : styles.bubbleLeft,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        {
                          backgroundColor: isMine ? palette.brand : palette.surface,
                          borderColor: isMine ? palette.brand : palette.border,
                        },
                      ]}
                    >
                      {safeAttachment ? (
                        <Image
                          source={{ uri: safeAttachment }}
                          style={styles.attachmentImg}
                          contentFit="cover"
                        />
                      ) : null}
                      {item.text ? (
                        <Text
                          style={[
                            styles.bubbleText,
                            { color: isMine ? palette.white : palette.inkPrimary },
                          ]}
                        >
                          {item.text}
                        </Text>
                      ) : null}
                      <Text
                        style={[
                          styles.timeText,
                          {
                            color: isMine
                              ? 'rgba(255,255,255,0.72)'
                              : palette.inkTertiary,
                          },
                        ]}
                      >
                        {new Date(item.createdAt).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />
          )}

          {/* Selected Attachment Preview */}
          {pickedImageUri ? (
            <View
              style={[
                styles.previewBar,
                { backgroundColor: palette.surfaceRaised, borderTopColor: palette.border },
              ]}
            >
              <Image source={{ uri: pickedImageUri }} style={styles.previewThumb} />
              <Text style={[styles.previewLabel, { color: palette.inkSecondary }]}>
                Photo attached
              </Text>
              <Pressable
                onPress={() => {
                  setPickedImageUri(null);
                  setPickedImageMeta(null);
                }}
              >
                <X size={16} color={palette.inkTertiary} />
              </Pressable>
            </View>
          ) : null}

          {/* Input Bar */}
          <View
            style={[
              styles.composer,
              {
                backgroundColor: palette.surface,
                borderTopColor: palette.borderHairline,
              },
            ]}
          >
            <Pressable onPress={handlePickImage} style={styles.attachBtn}>
              <ImagePlus size={20} color={palette.inkSecondary} />
            </Pressable>

            <TextInput
              value={text}
              onChangeText={(txt) => setText(txt.slice(0, 1000))}
              placeholder="Write a message..."
              placeholderTextColor={palette.inkTertiary}
              multiline
              style={[
                styles.input,
                {
                  backgroundColor: palette.surfaceSunken,
                  borderColor: palette.border,
                  color: palette.inkPrimary,
                },
              ]}
            />

            <Pressable
              disabled={sending || (!text.trim() && !pickedImageUri)}
              onPress={handleSend}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    !text.trim() && !pickedImageUri
                      ? palette.surfaceRaised
                      : palette.brand,
                },
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color={palette.white} />
              ) : (
                <Send size={17} color={palette.white} />
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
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
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  safetyText: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgList: {
    padding: 14,
    gap: 10,
    flexGrow: 1,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  bubbleWrap: {
    flexDirection: 'row',
  },
  bubbleRight: {
    justifyContent: 'flex-end',
  },
  bubbleLeft: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  attachmentImg: {
    width: 190,
    height: 150,
    borderRadius: RADII.md,
  },
  bubbleText: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 19,
  },
  timeText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    alignSelf: 'flex-end',
  },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  previewThumb: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
  },
  previewLabel: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  attachBtn: {
    width: 40,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxHeight: 100,
    fontFamily: FONTS.sans,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
