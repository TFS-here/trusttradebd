import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, CornerDownRight, HelpCircle } from 'lucide-react-native';
import { qaApi, reviewApi, type ApiAxiosError } from '@/api';
import { StarRating } from '@/components/review/StarRating';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Question, Review } from '@/types/models';
import { formatShortDate } from '@/utils/format';

type InboxTab = 'qa' | 'reviews';

export default function SellerReviewsQAScreen() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { toast } = useFeedback();

  const [tab, setTab] = useState<InboxTab>('qa');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [qaDrafts, setQaDrafts] = useState<Record<string, string>>({});
  const [qaPostingId, setQaPostingId] = useState<string | null>(null);

  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyPosting, setReplyPosting] = useState(false);

  const refreshData = useCallback(
    async (isRefresh = false) => {
      if (!user) return;
      if (isRefresh) setRefreshing(true);

      try {
        const [qaRes, revRes] = await Promise.all([
          qaApi.getPendingForSeller(),
          reviewApi.getForSeller(user._id, { page: 1, limit: 30 }),
        ]);
        setQuestions(qaRes.data.data.questions || []);
        setReviews(revRes.data.data.reviews || []);
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        toast.error(apiErr.friendlyMessage || 'Could not load inbox.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast, user]
  );

  useEffect(() => {
    if (!user) return;
    let active = true;

    (async () => {
      try {
        const [qaRes, revRes] = await Promise.all([
          qaApi.getPendingForSeller(),
          reviewApi.getForSeller(user._id, { page: 1, limit: 30 }),
        ]);
        if (!active) return;
        setQuestions(qaRes.data.data.questions || []);
        setReviews(revRes.data.data.reviews || []);
      } catch {
        // Resilient initial mount.
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  const handleAnswerQuestion = async (qId: string) => {
    const answerText = (qaDrafts[qId] || '').trim();
    if (answerText.length < 2) {
      toast.error('Write a helpful answer first.');
      return;
    }

    setQaPostingId(qId);
    try {
      await qaApi.answer(qId, answerText);
      setQuestions((prev) => prev.filter((q) => q._id !== qId));
      setQaDrafts((prev) => {
        const next = { ...prev };
        delete next[qId];
        return next;
      });
      toast.success('Answer published.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not post answer.');
    } finally {
      setQaPostingId(null);
    }
  };

  const handleSubmitReply = async (reviewId: string) => {
    const comment = replyDraft.trim();
    if (!comment) {
      toast.error('Reply cannot be empty.');
      return;
    }

    setReplyPosting(true);
    try {
      const { data } = await reviewApi.reply(reviewId, comment);
      setReviews((prev) =>
        prev.map((r) =>
          r._id === reviewId ? { ...r, sellerReply: data.data.review.sellerReply } : r
        )
      );
      setReplyOpenId(null);
      setReplyDraft('');
      toast.success('Reply saved.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not save reply.');
    } finally {
      setReplyPosting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
        ]}
      >
        <Text style={[styles.title, { color: palette.inkPrimary }]}>
          Reviews & Q&A Inbox
        </Text>

        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
          ]}
        >
          <Pressable
            onPress={() => setTab('qa')}
            style={[
              styles.segmentBtn,
              tab === 'qa' ? { backgroundColor: palette.brand } : undefined,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: tab === 'qa' ? palette.white : palette.inkSecondary },
              ]}
            >
              Pending Q&A ({questions.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab('reviews')}
            style={[
              styles.segmentBtn,
              tab === 'reviews' ? { backgroundColor: palette.brand } : undefined,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: tab === 'reviews' ? palette.white : palette.inkSecondary },
              ]}
            >
              Reviews ({reviews.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={palette.brandLight} />
        </View>
      ) : tab === 'qa' ? (
        <FlatList
          data={questions}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refreshData(true)}
              tintColor={palette.brandLight}
            />
          }
          renderItem={({ item }) => {
            const productTitle =
              typeof item.product === 'object' ? item.product?.title : 'Product';
            const askerName =
              (typeof item.askedBy === 'object' ? item.askedBy?.name : undefined) ||
              item.askerName ||
              'Buyer';

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.qTag}>
                    <HelpCircle size={14} color={palette.seal} />
                    <Text
                      numberOfLines={1}
                      style={[styles.productMeta, { color: palette.seal }]}
                    >
                      {productTitle}
                    </Text>
                  </View>
                  <Text style={[styles.dateText, { color: palette.inkTertiary }]}>
                    {formatShortDate(item.createdAt)}
                  </Text>
                </View>

                <Text style={[styles.askerLabel, { color: palette.inkTertiary }]}>
                  Asked by {askerName}
                </Text>
                <Text style={[styles.qBody, { color: palette.inkPrimary }]}>
                  {item.question}
                </Text>

                <TextInput
                  value={qaDrafts[item._id] || ''}
                  onChangeText={(txt) =>
                    setQaDrafts((prev) => ({ ...prev, [item._id]: txt.slice(0, 1000) }))
                  }
                  placeholder="Write your official shop answer..."
                  placeholderTextColor={palette.inkTertiary}
                  multiline
                  style={[
                    styles.inputArea,
                    {
                      backgroundColor: palette.surfaceSunken,
                      borderColor: palette.border,
                      color: palette.inkPrimary,
                    },
                  ]}
                />

                <Button
                  title="Publish Answer"
                  size="sm"
                  loading={qaPostingId === item._id}
                  onPress={() => void handleAnswerQuestion(item._id)}
                />
              </View>
            );
          }}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <CheckCircle2 size={26} color={palette.brandLight} />
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                All buyer questions answered
              </Text>
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                New pre-purchase questions from product pages will appear here.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refreshData(true)}
              tintColor={palette.brandLight}
            />
          }
          renderItem={({ item }) => {
            const productTitle =
              typeof item.product === 'object' ? item.product?.title : undefined;
            const isReplying = replyOpenId === item._id;

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View>
                    <Text style={[styles.reviewerName, { color: palette.inkPrimary }]}>
                      {item.reviewer?.name || 'Verified Buyer'}
                    </Text>
                    <Text style={[styles.dateText, { color: palette.inkTertiary }]}>
                      {formatShortDate(item.createdAt)}
                    </Text>
                  </View>
                  <StarRating value={item.rating} size={14} />
                </View>

                <Text style={[styles.qBody, { color: palette.inkSecondary }]}>
                  {item.comment}
                </Text>

                {productTitle ? (
                  <Text style={[styles.productFoot, { color: palette.inkTertiary }]}>
                    Product: {productTitle}
                  </Text>
                ) : null}

                {item.sellerReply?.comment && !isReplying ? (
                  <View
                    style={[
                      styles.replyBox,
                      {
                        borderLeftColor: palette.brand,
                        backgroundColor: palette.surfaceRaised,
                      },
                    ]}
                  >
                    <Badge
                      label="Your reply"
                      textColor={palette.brandLight}
                      bgColor={palette.brandSoft}
                      borderColor={palette.brand}
                    />
                    <Text style={[styles.replyText, { color: palette.inkSecondary }]}>
                      {item.sellerReply.comment}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setReplyOpenId(item._id);
                        setReplyDraft(item.sellerReply?.comment || '');
                      }}
                    >
                      <Text style={[styles.editLink, { color: palette.brandLight }]}>
                        Edit reply
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {!item.sellerReply?.comment && !isReplying && (
                  <Pressable
                    onPress={() => {
                      setReplyOpenId(item._id);
                      setReplyDraft('');
                    }}
                    style={styles.replyTrigger}
                  >
                    <CornerDownRight size={14} color={palette.brandLight} />
                    <Text style={[styles.editLink, { color: palette.brandLight }]}>
                      Reply to review
                    </Text>
                  </Pressable>
                )}

                {isReplying && (
                  <View style={styles.replyEditor}>
                    <TextInput
                      value={replyDraft}
                      onChangeText={(txt) => setReplyDraft(txt.slice(0, 500))}
                      placeholder="Write a helpful response..."
                      placeholderTextColor={palette.inkTertiary}
                      multiline
                      style={[
                        styles.inputArea,
                        {
                          backgroundColor: palette.surfaceSunken,
                          borderColor: palette.border,
                          color: palette.inkPrimary,
                        },
                      ]}
                    />
                    <View style={styles.replyBtnRow}>
                      <Button
                        title="Cancel"
                        size="sm"
                        variant="ghost"
                        onPress={() => setReplyOpenId(null)}
                      />
                      <Button
                        title="Post Reply"
                        size="sm"
                        loading={replyPosting}
                        onPress={() => void handleSubmitReply(item._id)}
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                No customer reviews yet
              </Text>
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                Verified buyer reviews on your completed orders appear here.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 20,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  qTag: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  productMeta: {
    flex: 1,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  dateText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  askerLabel: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  reviewerName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
  },
  qBody: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  productFoot: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  inputArea: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
    minHeight: 74,
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  replyBox: {
    borderLeftWidth: 2,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 5,
  },
  replyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  replyTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  editLink: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  replyEditor: {
    gap: 8,
  },
  replyBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  emptySub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
  },
});
