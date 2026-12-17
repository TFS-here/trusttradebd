import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HelpCircle, X } from 'lucide-react-native';
import { qaApi, type ApiAxiosError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { Question } from '../../types/models';
import { formatShortDate } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface QASectionProps {
  productId: string;
  sellerId?: string;
}

export const QASection: React.FC<QASectionProps> = ({ productId, sellerId }) => {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();
  const isSeller = Boolean(user && sellerId && user._id === sellerId);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showAsk, setShowAsk] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await qaApi.getForProduct(productId, { page, limit: 8 });
        if (!active) return;
        setQuestions(data.data.questions || []);
        setTotal(data.data.pagination?.total || 0);
        setTotalPages(data.data.pagination?.pages || 1);
      } catch {
        // Fail quietly on initial Q&A load.
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId, page]);

  const handleAsk = async () => {
    const clean = questionText.trim();
    if (clean.length < 5) {
      toast.error('Question must be at least 5 characters.');
      return;
    }

    setAsking(true);
    try {
      const { data } = await qaApi.ask(productId, clean);
      setQuestions((prev) => [data.data.question, ...prev]);
      setTotal((prev) => prev + 1);
      setQuestionText('');
      setShowAsk(false);
      toast.success('Question posted');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not post question.');
    } finally {
      setAsking(false);
    }
  };

  const handleDelete = async (questionId: string) => {
    try {
      await qaApi.delete(questionId);
      setQuestions((prev) => prev.filter((q) => q._id !== questionId));
      setTotal((prev) => Math.max(0, prev - 1));
      toast.info('Question deleted');
    } catch {
      toast.error('Could not delete question');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: palette.inkPrimary }]}>
          Questions & Answers {total > 0 ? `(${total})` : ''}
        </Text>
        {user && !isSeller && (
          <Button
            title={showAsk ? 'Cancel' : 'Ask Question'}
            size="sm"
            variant={showAsk ? 'secondary' : 'primary'}
            onPress={() => setShowAsk((prev) => !prev)}
          />
        )}
      </View>

      {!user && (
        <Pressable onPress={() => router.push('/(auth)/login')}>
          <Text style={[styles.signInNote, { color: palette.inkSecondary }]}>
            <Text style={{ color: palette.brandLight, fontFamily: FONTS.sansSemiBold }}>
              Sign in
            </Text>{' '}
            to ask a question about this product.
          </Text>
        </Pressable>
      )}

      {showAsk && (
        <View
          style={[
            styles.askCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <TextInput
            value={questionText}
            onChangeText={(txt) => setQuestionText(txt.slice(0, 500))}
            placeholder="Ask about specs, warranty, condition, or delivery..."
            placeholderTextColor={palette.inkTertiary}
            multiline
            style={[
              styles.askInput,
              {
                backgroundColor: palette.surfaceSunken,
                borderColor: palette.border,
                color: palette.inkPrimary,
              },
            ]}
          />
          <View style={styles.askFooter}>
            <Text style={[styles.charLeft, { color: palette.inkTertiary }]}>
              {500 - questionText.length} left
            </Text>
            <Button
              title="Post Question"
              size="sm"
              loading={asking}
              disabled={questionText.trim().length < 5}
              onPress={handleAsk}
            />
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={palette.brandLight} />
        </View>
      ) : questions.length === 0 ? (
        <View style={[styles.emptyBox, { borderColor: palette.borderHairline }]}>
          <Text style={[styles.emptyText, { color: palette.inkSecondary }]}>
            No questions asked yet.
          </Text>
        </View>
      ) : (
        <View style={[styles.listWrap, { borderColor: palette.borderHairline }]}>
          {questions.map((q) => {
            const askerId = typeof q.askedBy === 'object' ? q.askedBy?._id : q.askedBy;
            const askerLabel =
              (typeof q.askedBy === 'object' ? q.askedBy?.name : undefined) ||
              q.askerName ||
              'Buyer';
            const canDelete = Boolean(user && (user._id === askerId || isSeller));

            return (
              <View
                key={q._id}
                style={[styles.qRow, { borderBottomColor: palette.borderHairline }]}
              >
                <View style={styles.qHeader}>
                  <View style={styles.qMeta}>
                    <HelpCircle size={15} color={palette.inkSecondary} />
                    <Text style={[styles.askerName, { color: palette.inkPrimary }]}>
                      {askerLabel}
                    </Text>
                    <Text style={[styles.qDate, { color: palette.inkTertiary }]}>
                      {formatShortDate(q.createdAt)}
                    </Text>
                  </View>

                  {canDelete && (
                    <Pressable onPress={() => handleDelete(q._id)} hitSlop={8}>
                      <X size={15} color={palette.inkTertiary} />
                    </Pressable>
                  )}
                </View>

                <Text style={[styles.qText, { color: palette.inkPrimary }]}>{q.question}</Text>

                {q.answer?.text ? (
                  <View
                    style={[
                      styles.answerBox,
                      {
                        borderLeftColor: palette.brand,
                        backgroundColor: palette.surfaceRaised,
                      },
                    ]}
                  >
                    <View style={styles.answerHeader}>
                      <Badge
                        label="Seller answer"
                        textColor={palette.brandLight}
                        bgColor={palette.brandSoft}
                        borderColor={palette.brand}
                      />
                      {q.answer.answeredAt ? (
                        <Text style={[styles.qDate, { color: palette.inkTertiary }]}>
                          {formatShortDate(q.answer.answeredAt)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.answerText, { color: palette.inkSecondary }]}>
                      {q.answer.text}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.awaitingText, { color: palette.inkTertiary }]}>
                    Awaiting seller reply
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      {totalPages > 1 && (
        <View style={styles.paginationRow}>
          <Button
            title="Prev"
            size="sm"
            variant="ghost"
            disabled={page <= 1}
            onPress={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
          />
          <Text style={[styles.qDate, { color: palette.inkSecondary }]}>
            Page {page} of {totalPages}
          </Text>
          <Button
            title="Next"
            size="sm"
            variant="ghost"
            disabled={page >= totalPages}
            onPress={() => {
              setLoading(true);
              setPage((p) => Math.min(totalPages, p + 1));
            }}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 18,
  },
  signInNote: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  askCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 10,
  },
  askInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
    minHeight: 80,
    fontFamily: FONTS.sans,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  askFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charLeft: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  loaderBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  listWrap: {
    borderTopWidth: 1,
  },
  qRow: {
    borderBottomWidth: 1,
    paddingVertical: 14,
    gap: 8,
  },
  qHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  qMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  askerName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
  },
  qDate: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  qText: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  answerBox: {
    borderLeftWidth: 2,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 5,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  answerText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  awaitingText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
});
