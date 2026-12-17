import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, AlertTriangle, Info, X, ShieldAlert } from 'lucide-react-native';
import { useTheme } from './ThemeContext';
import { FONTS, RADII } from '../theme/tokens';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

interface ToastOptions {
  type?: ToastType;
  title?: string;
  duration?: number;
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  title?: string;
  duration: number;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface PromptOptions {
  title?: string;
  message?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  required?: boolean;
  multiline?: boolean;
}

interface ConfirmDialogState extends Required<ConfirmOptions> {
  resolve: (value: boolean) => void;
}

interface PromptDialogState extends Required<PromptOptions> {
  resolve: (value: string | null) => void;
}

interface ToastFunction {
  (message: string, opts?: ToastOptions): number | null;
  success: (message: string, opts?: Omit<ToastOptions, 'type'>) => number | null;
  error: (message: string, opts?: Omit<ToastOptions, 'type'>) => number | null;
  warning: (message: string, opts?: Omit<ToastOptions, 'type'>) => number | null;
  info: (message: string, opts?: Omit<ToastOptions, 'type'>) => number | null;
}

interface FeedbackContextValue {
  toast: ToastFunction;
  confirm: (input: string | ConfirmOptions) => Promise<boolean>;
  prompt: (input: string | PromptOptions) => Promise<string | null>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

let toastSeq = 0;

interface ToastCardProps {
  item: ToastItem;
  onDismiss: (id: number) => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ item, onDismiss }) => {
  const { palette } = useTheme();

  useEffect(() => {
    if (item.duration <= 0) return;
    const timer = setTimeout(() => onDismiss(item.id), item.duration);
    return () => clearTimeout(timer);
  }, [item.id, item.duration, onDismiss]);

  const accent = (() => {
    switch (item.type) {
      case 'success':
        return { border: palette.brand, icon: palette.brandLight, Icon: CheckCircle2 };
      case 'error':
        return { border: palette.statusHold, icon: palette.statusHoldText, Icon: ShieldAlert };
      case 'warning':
        return { border: palette.seal, icon: palette.seal, Icon: AlertTriangle };
      case 'info':
      default:
        return { border: palette.statusShipped, icon: palette.statusShipped, Icon: Info };
    }
  })();

  const { border, icon, Icon } = accent;

  return (
    <View
      style={[
        styles.toastCard,
        {
          backgroundColor: palette.surfaceRaised,
          borderColor: palette.border,
          borderLeftColor: border,
        },
      ]}
    >
      <Icon size={18} color={icon} style={styles.toastIcon} />
      <View style={styles.toastBody}>
        {item.title ? (
          <Text style={[styles.toastTitle, { color: palette.inkPrimary }]}>{item.title}</Text>
        ) : null}
        <Text style={[styles.toastMessage, { color: palette.inkSecondary }]}>{item.message}</Text>
      </View>
      <Pressable onPress={() => onDismiss(item.id)} hitSlop={8}>
        <X size={16} color={palette.inkTertiary} />
      </Pressable>
    </View>
  );
};

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [promptState, setPromptState] = useState<PromptDialogState | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const [promptError, setPromptError] = useState('');

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, opts: ToastOptions = {}): number | null => {
      const clean = message?.trim();
      if (!clean) return null;
      const id = ++toastSeq;
      const duration = opts.duration ?? 3800;
      const item: ToastItem = {
        id,
        message: clean,
        type: opts.type ?? 'info',
        title: opts.title,
        duration,
      };
      setToasts((prev) => [...prev.slice(-2), item]);
      return id;
    },
    []
  );

  const toast = useMemo<ToastFunction>(() => {
    return Object.assign(
      (msg: string, opts?: ToastOptions) => pushToast(msg, opts),
      {
        success: (msg: string, opts?: Omit<ToastOptions, 'type'>) =>
          pushToast(msg, { ...opts, type: 'success' }),
        error: (msg: string, opts?: Omit<ToastOptions, 'type'>) =>
          pushToast(msg, { ...opts, type: 'error' }),
        warning: (msg: string, opts?: Omit<ToastOptions, 'type'>) =>
          pushToast(msg, { ...opts, type: 'warning' }),
        info: (msg: string, opts?: Omit<ToastOptions, 'type'>) =>
          pushToast(msg, { ...opts, type: 'info' }),
      }
    );
  }, [pushToast]);

  const confirm = useCallback((input: string | ConfirmOptions): Promise<boolean> => {
    const normalized =
      typeof input === 'string'
        ? {
            title: 'Confirm action',
            message: input,
            confirmLabel: 'Confirm',
            cancelLabel: 'Cancel',
            danger: false,
          }
        : {
            title: input.title || 'Confirm action',
            message: input.message,
            confirmLabel: input.confirmLabel || (input.danger ? 'Delete' : 'Confirm'),
            cancelLabel: input.cancelLabel || 'Cancel',
            danger: Boolean(input.danger),
          };
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...normalized, resolve });
    });
  }, []);

  const prompt = useCallback((input: string | PromptOptions): Promise<string | null> => {
    const normalized =
      typeof input === 'string'
        ? {
            title: 'Enter details',
            message: '',
            label: input,
            placeholder: '',
            defaultValue: '',
            confirmLabel: 'Save',
            cancelLabel: 'Cancel',
            required: true,
            multiline: false,
          }
        : {
            title: input.title || 'Enter details',
            message: input.message || '',
            label: input.label || 'Details',
            placeholder: input.placeholder || '',
            defaultValue: input.defaultValue || '',
            confirmLabel: input.confirmLabel || 'Save',
            cancelLabel: input.cancelLabel || 'Cancel',
            required: input.required !== false,
            multiline: Boolean(input.multiline),
          };
    setPromptValue(normalized.defaultValue);
    setPromptError('');
    return new Promise<string | null>((resolve) => {
      setPromptState({ ...normalized, resolve });
    });
  }, []);

  const handleConfirmClose = (result: boolean) => {
    if (!confirmState) return;
    const { resolve } = confirmState;
    setConfirmState(null);
    resolve(result);
  };

  const handlePromptCancel = () => {
    if (!promptState) return;
    const { resolve } = promptState;
    setPromptState(null);
    setPromptError('');
    resolve(null);
  };

  const handlePromptSubmit = () => {
    if (!promptState) return;
    const trimmed = promptValue.trim();
    if (promptState.required && !trimmed) {
      setPromptError(`${promptState.label} is required.`);
      return;
    }
    const { resolve } = promptState;
    setPromptState(null);
    setPromptError('');
    resolve(trimmed);
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm, prompt }}>
      {children}

      {/* Floating Toast Stack */}
      {toasts.length > 0 && (
        <View
          pointerEvents="box-none"
          style={[styles.toastStack, { top: Math.max(insets.top + 8, 16) }]}
        >
          {toasts.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismissToast} />
          ))}
        </View>
      )}

      {/* Confirm Dialog */}
      <Modal
        visible={Boolean(confirmState)}
        transparent
        animationType="fade"
        onRequestClose={() => handleConfirmClose(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: palette.inkPrimary }]}>
              {confirmState?.title}
            </Text>
            <Text style={[styles.modalMessage, { color: palette.inkSecondary }]}>
              {confirmState?.message}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => handleConfirmClose(false)}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: palette.surfaceRaised,
                    borderColor: palette.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.modalBtnText, { color: palette.inkSecondary }]}>
                  {confirmState?.cancelLabel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleConfirmClose(true)}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: confirmState?.danger ? palette.statusHold : palette.brand,
                  },
                ]}
              >
                <Text style={[styles.modalBtnText, { color: palette.white }]}>
                  {confirmState?.confirmLabel}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Prompt Dialog */}
      <Modal
        visible={Boolean(promptState)}
        transparent
        animationType="fade"
        onRequestClose={handlePromptCancel}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: palette.inkPrimary }]}>
              {promptState?.title}
            </Text>
            {promptState?.message ? (
              <Text style={[styles.modalMessage, { color: palette.inkSecondary }]}>
                {promptState.message}
              </Text>
            ) : null}
            <Text style={[styles.promptLabel, { color: palette.inkSecondary }]}>
              {promptState?.label}
            </Text>
            <TextInput
              value={promptValue}
              onChangeText={(txt) => {
                setPromptValue(txt);
                if (promptError) setPromptError('');
              }}
              placeholder={promptState?.placeholder}
              placeholderTextColor={palette.inkTertiary}
              multiline={promptState?.multiline}
              numberOfLines={promptState?.multiline ? 4 : 1}
              style={[
                styles.promptInput,
                {
                  color: palette.inkPrimary,
                  backgroundColor: palette.surfaceSunken,
                  borderColor: promptError ? palette.statusHoldText : palette.border,
                  minHeight: promptState?.multiline ? 92 : 44,
                  textAlignVertical: promptState?.multiline ? 'top' : 'center',
                },
              ]}
            />
            {promptError ? (
              <Text style={[styles.promptError, { color: palette.statusHoldText }]}>
                {promptError}
              </Text>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                onPress={handlePromptCancel}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: palette.surfaceRaised,
                    borderColor: palette.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.modalBtnText, { color: palette.inkSecondary }]}>
                  {promptState?.cancelLabel}
                </Text>
              </Pressable>
              <Pressable
                onPress={handlePromptSubmit}
                style={[styles.modalBtn, { backgroundColor: palette.brand }]}
              >
                <Text style={[styles.modalBtnText, { color: palette.white }]}>
                  {promptState?.confirmLabel}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </FeedbackContext.Provider>
  );
};

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  toastStack: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    gap: 8,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
  toastIcon: {
    marginTop: 2,
    marginRight: 10,
  },
  toastBody: {
    flex: 1,
    marginRight: 8,
  },
  toastTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    marginBottom: 2,
  },
  toastMessage: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
    marginBottom: 8,
  },
  modalMessage: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  promptLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginBottom: 6,
  },
  promptInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 14,
    marginBottom: 8,
  },
  promptError: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.md,
    minWidth: 88,
    alignItems: 'center',
  },
  modalBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
});
