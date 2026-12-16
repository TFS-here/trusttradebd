import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ImagePlus, MessageSquare, Send, X } from 'lucide-react';
import { chatApi } from '../../api/chatApi';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';

const POLL_INTERVAL = 4000;
const SAFETY_BANNER_TEXT =
  "Phone numbers and payment app mentions aren't allowed here, for your protection";

const isSafetyWarningError = (err) => {
  const msg = err?.response?.data?.message || err?.message || '';
  return (
    err?.response?.status === 400 &&
    /off-platform|safety|contact|payment|bkash|nagad|rocket|upay|phone/i.test(msg)
  );
};

const OrderChat = ({
  orderId,
  open: controlledOpen,
  onOpenChange,
  showFloatingButton = true,
}) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [safetyWarning, setSafetyWarning] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [imageFile, setImageFile] = useState(null);

  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = useCallback(
    (val) => {
      const next = typeof val === 'function' ? val(isOpen) : val;
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, internalOpen, onOpenChange]
  );

  const scrollRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastReadCountRef = useRef(0);
  const lastSeenCountRef = useRef(0);
  const initializedRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const forceScrollRef = useRef(false);
  const wasOpenRef = useRef(false);
  const prevRenderedCountRef = useRef(0);

  const imagePreviewUrl = useMemo(() => {
    if (!imageFile) return null;
    return URL.createObjectURL(imageFile);
  }, [imageFile]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, setIsOpen]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    try {
      const { data } = await chatApi.getMessages(orderId);
      const msgs = data.data || [];

      if (!initializedRef.current) {
        initializedRef.current = true;
        lastSeenCountRef.current = msgs.length;
        lastReadCountRef.current = msgs.length;
        setMessages(msgs);
        return;
      }

      if (!isOpen && msgs.length > lastSeenCountRef.current) {
        setUnread(msgs.length - lastReadCountRef.current);

        const latestMsg = msgs[msgs.length - 1];
        const senderId = latestMsg?.sender?._id || latestMsg?.sender;
        const isFromOtherUser = !user?._id || senderId !== user._id;

        if (isFromOtherUser && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('New message in TrustTrade BD', {
            body: latestMsg.text || 'Sent an image',
            icon: '/favicon.ico',
          });
        }
      }

      lastSeenCountRef.current = msgs.length;
      if (isOpen) {
        lastReadCountRef.current = msgs.length;
      }
      setMessages((prev) => {
        const sameLength = prev.length === msgs.length;
        const sameTail = prev[prev.length - 1]?._id === msgs[msgs.length - 1]?._id;
        return sameLength && sameTail ? prev : msgs;
      });
    } catch {
      // Silent fail on background poll
    }
  }, [orderId, isOpen, user?._id]);

  useEffect(() => {
    initializedRef.current = false;
  }, [orderId]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    const hasNewMessages = messages.length > prevRenderedCountRef.current;
    prevRenderedCountRef.current = messages.length;

    if (!isOpen || !scrollRef.current) return;

    if (justOpened || forceScrollRef.current || (hasNewMessages && isNearBottomRef.current)) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      forceScrollRef.current = false;
      isNearBottomRef.current = true;
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setUnread(0);
      lastReadCountRef.current = messages.length;
      lastSeenCountRef.current = messages.length;
    }
  }, [isOpen, messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if ((!text.trim() && !imageFile) || sending) return;

    setSending(true);
    setError('');
    setSafetyWarning(false);

    try {
      let attachmentUrl = '';

      if (imageFile) {
        const formData = new FormData();
        formData.append('image', imageFile);

        const token = localStorage.getItem('tt_token');
        const uploadRes = await fetch(`${import.meta.env.VITE_API_URL || '/api'}/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (uploadData.status !== 'success') {
          throw new Error('Image upload failed');
        }
        attachmentUrl = uploadData.data.url;
      }

      await chatApi.sendMessage({
        orderId,
        text: text.trim() || (attachmentUrl ? 'Image' : ''),
        attachmentUrl,
      });

      setText('');
      setImageFile(null);
      forceScrollRef.current = true;
      await fetchMessages();
    } catch (err) {
      if (isSafetyWarningError(err)) {
        setSafetyWarning(true);
        forceScrollRef.current = true;
      } else {
        setError(err.response?.data?.message || err.message || 'Failed to send message');
      }
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateStr) =>
    new Date(dateStr).toLocaleTimeString('en-BD', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return 'Today';
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-BD', { day: '2-digit', month: 'short' });
  };

  const groupedMessages = messages.reduce((acc, msg) => {
    const dateKey = new Date(msg.createdAt).toDateString();
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(msg);
    return acc;
  }, {});

  return (
    <>
      {showFloatingButton && !isOpen && (
        <div className="fixed bottom-5 right-5 z-40">
          <Button
            variant="secondary"
            onClick={() => setIsOpen(true)}
            className="bg-surface-light dark:bg-surface-raised shadow-overlay-light dark:shadow-overlay"
            aria-label={unread > 0 ? `Open order chat (${unread} unread)` : 'Open order chat'}
          >
            <MessageSquare aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
            <span>Messages</span>
            {unread > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-sm bg-brand-light-500 dark:bg-brand-500 text-ink-primary">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Button>
        </div>
      )}

      {/* Level 2 right-side drawer */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Order chat">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed right-0 top-0 h-full w-full max-w-[384px] flex flex-col bg-surface-light dark:bg-surface-raised border-l border-border-light dark:border-border rounded-l-lg shadow-overlay-light dark:shadow-overlay"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border-hairline-light dark:border-border-hairline">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
                    Order messages
                  </h2>
                  <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-0.5">
                    #{orderId?.slice(-8).toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close order messages"
                  className="p-1.5 -mr-1 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface transition-colors duration-150"
                >
                  <X aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </button>
              </div>

              {/* Thread */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-canvas-light/40 dark:bg-surface"
              >
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6">
                    <MessageSquare
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="w-6 h-6 text-ink-tertiary-light dark:text-ink-tertiary mb-2.5"
                    />
                    <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary">
                      No messages yet
                    </p>
                    <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
                      Keep all order communication inside this thread for escrow protection.
                    </p>
                  </div>
                ) : (
                  Object.entries(groupedMessages).map(([dateKey, msgs]) => (
                    <div key={dateKey} className="space-y-2">
                      <div className="flex items-center gap-3 my-3">
                        <div className="flex-1 h-px bg-border-hairline-light dark:bg-border-hairline" />
                        <span className="text-[12px] font-medium text-ink-tertiary-light dark:text-ink-tertiary">
                          {formatDate(msgs[0].createdAt)}
                        </span>
                        <div className="flex-1 h-px bg-border-hairline-light dark:bg-border-hairline" />
                      </div>

                      {msgs.map((msg) => {
                        const isMe = msg.sender === user?._id || msg.sender?._id === user?._id;
                        return (
                          <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[80%] px-3.5 py-2.5 rounded-md text-[14px]/[1.5] ${
                                isMe
                                  ? 'bg-brand-700 text-ink-primary'
                                  : 'bg-surface-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary'
                              }`}
                            >
                              {msg.attachmentUrl && (
                                <a href={msg.attachmentUrl} target="_blank" rel="noopener noreferrer">
                                  <img
                                    src={msg.attachmentUrl}
                                    alt="Attachment"
                                    className="w-48 h-auto rounded-sm mb-2 object-cover border border-border-hairline-light dark:border-border-hairline"
                                  />
                                </a>
                              )}
                              <p className="break-words whitespace-pre-wrap">{msg.text}</p>
                              <p
                                className={`font-mono tabular-nums text-[11px] mt-1 ${
                                  isMe
                                    ? 'text-ink-primary/75'
                                    : 'text-ink-tertiary-light dark:text-ink-tertiary'
                                }`}
                              >
                                {formatTime(msg.createdAt)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}

                {/* Inline safety warning banner inside the thread itself */}
                {safetyWarning && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2.5 border border-status-hold-light dark:border-status-hold rounded-md bg-surface-light dark:bg-surface-raised px-3.5 py-2.5 text-[13px]/[1.5] text-ink-primary-light dark:text-ink-primary"
                  >
                    <AlertTriangle
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="w-4 h-4 text-status-hold-light dark:text-[#D17B84] shrink-0 mt-0.5"
                    />
                    <span>{SAFETY_BANNER_TEXT}</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mt-3 border border-status-hold-light dark:border-status-hold rounded-md bg-surface-light dark:bg-surface-raised px-3.5 py-2.5 text-[13px] text-status-hold-light dark:text-[#D17B84]"
                  >
                    {error}
                  </div>
                )}
              </div>

              {/* Image attachment preview */}
              {imageFile && imagePreviewUrl && (
                <div className="px-4 py-2.5 border-t border-border-hairline-light dark:border-border-hairline flex items-center gap-3 bg-surface-light dark:bg-surface-raised">
                  <img
                    src={imagePreviewUrl}
                    alt="Attachment preview"
                    className="w-11 h-11 object-cover rounded-sm border border-border-light dark:border-border shrink-0"
                  />
                  <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate flex-1">
                    {imageFile.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => setImageFile(null)}
                    aria-label="Remove attachment"
                    className="p-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-status-hold-light dark:hover:text-[#D17B84]"
                  >
                    <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="px-4 py-3 border-t border-border-hairline-light dark:border-border-hairline flex items-center gap-2 bg-surface-light dark:bg-surface-raised"
              >
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={(e) => {
                    if (e.target.files[0]) setImageFile(e.target.files[0]);
                  }}
                  className="hidden"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending}
                  aria-label="Attach image"
                  className="px-2.5 shrink-0"
                >
                  <ImagePlus aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </Button>

                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (error) setError('');
                    if (safetyWarning) setSafetyWarning(false);
                  }}
                  placeholder="Write a message"
                  aria-label="Message"
                  maxLength={1000}
                  className="flex-1 rounded-sm px-3 py-2 text-[14px] bg-canvas-light dark:bg-surface border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={sending}
                  disabled={(!text.trim() && !imageFile) || sending}
                  aria-label="Send message"
                  className="px-3 shrink-0"
                >
                  {!sending && <Send aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />}
                </Button>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OrderChat;
