import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CornerDownRight, Star, X } from 'lucide-react-native';
import { reviewApi, type ApiAxiosError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { Review } from '../../types/models';
import { formatShortDate } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { StarRating } from './StarRating';

interface ReviewSectionProps {
  productId: string;
  avgRating?: number;
  reviewCount?: number;
  sellerId?: string;
  refreshSignal?: number;
}

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'highest', label: 'Highest' },
  { value: 'lowest', label: 'Lowest' },
  { value: 'oldest', label: 'Oldest' },
] as const;

export const ReviewSection: React.FC<ReviewSectionProps> = ({
  productId,
  avgRating = 0,
  reviewCount = 0,
  sellerId,
  refreshSignal = 0,
}) => {
  const { palette } = useTheme();
  const { user } = useAuth();
  const isSeller = Boolean(user && sellerId && user._id === sellerId);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [breakdown, setBreakdown] = useState<Record<number, number>>({
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sort, setSort] = useState('newest');
  const [starFilter, setStarFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await reviewApi.getForProduct(productId, {
          page,
          limit: 6,
          sort,
          stars: starFilter || undefined,
        });
        if (!active) return;
        setReviews(data.data.reviews || []);
        if (data.data.ratingBreakdown) setBreakdown(data.data.ratingBreakdown);
        setTotalPages(data.data.pagination?.pages || 1);
      } catch {
        // Keep UI resilient if reviews endpoint fails transiently.
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId, page, sort, starFilter, refreshSignal]);

  const handleReplySubmit = async (reviewId: string) => {
    if (!replyText.trim()) return;
    setReplySubmitting(true);
    try {
      const { data } = await reviewApi.reply(reviewId, replyText.trim());
      setReviews((prev) =>
        prev.map((r) =>
          r._id === reviewId ? { ...r, sellerReply: data.data.review.sellerReply } : r
        )
      );
      setReplyOpenId(null);
      setReplyText('');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      console.warn(apiErr.friendlyMessage);
    } finally {
      setReplySubmitting(false);
    }
  };

  if (reviewCount === 0 && reviews.length === 0 && !loading) {
    return (
      <View style={[styles.emptyBox, { borderColor: palette.borderHairline }]}>
        <Text style={[styles.emptyText, { color: palette.inkSecondary }]}>
          No verified purchase reviews yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Summary & Breakdown */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <View style={styles.scoreCol}>
          <Text style={[styles.scoreNum, { color: palette.inkPrimary }]}>
            {avgRating.toFixed(1)}
          </Text>
          <StarRating value={avgRating} size={15} />
          <Text style={[styles.scoreCount, { color: palette.inkTertiary }]}>
            {reviewCount} review{reviewCount === 1 ? '' : 's'}
          </Text>
        </View>

        <View style={styles.barsCol}>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = breakdown[star] || 0;
            const pct = reviewCount > 0 ? Math.min(100, (count / reviewCount) * 100) : 0;
            const active = !starFilter || starFilter === String(star);

            return (
              <Pressable
                key={star}
                onPress={() => {
                  setLoading(true);
                  setStarFilter((prev) => (prev === String(star) ? '' : String(star)));
                  setPage(1);
                }}
                style={[styles.barRow, { opacity: active ? 1 : 0.4 }]}
              >
                <Text style={[styles.barStar, { color: palette.inkSecondary }]}>{star}</Text>
                <Star size={11} color={palette.seal} fill={palette.seal} />
                <View style={[styles.barTrack, { backgroundColor: palette.borderHairline }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: palette.seal },
                    ]}
                  />
                </View>
                <Text style={[styles.barCount, { color: palette.inkTertiary }]}>{count}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Filter & Sort Row */}
      <View style={styles.controlsRow}>
        {starFilter ? (
          <Pressable
            onPress={() => {
              setLoading(true);
              setStarFilter('');
              setPage(1);
            }}
            style={[
              styles.activeStarPill,
              { backgroundColor: palette.sealSoft, borderColor: palette.seal },
            ]}
          >
            <Text style={[styles.activeStarText, { color: palette.seal }]}>
              {starFilter} star only
            </Text>
            <X size={13} color={palette.seal} />
          </Pressable>
        ) : (
          <View />
        )}

        <View style={styles.sortChips}>
          {SORT_OPTIONS.map((opt) => {
            const selected = sort === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  setLoading(true);
                  setSort(opt.value);
                  setPage(1);
                }}
                style={[
                  styles.sortChip,
                  {
                    backgroundColor: selected ? palette.brandSoft : palette.surface,
                    borderColor: selected ? palette.brand : palette.borderHairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    { color: selected ? palette.brandLight : palette.inkSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Reviews List */}
      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={palette.brandLight} />
        </View>
      ) : reviews.length === 0 ? (
        <View style={[styles.emptyBox, { borderColor: palette.borderHairline }]}>
          <Text style={[styles.emptyText, { color: palette.inkSecondary }]}>
            No reviews match this star filter.
          </Text>
        </View>
      ) : (
        <View style={[styles.listWrap, { borderColor: palette.borderHairline }]}>
          {reviews.map((review) => (
            <View
              key={review._id}
              style={[styles.reviewRow, { borderBottomColor: palette.borderHairline }]}
            >
              <View style={styles.reviewTop}>
                <View>
                  <Text style={[styles.reviewerName, { color: palette.inkPrimary }]}>
                    {review.reviewer?.name || 'Verified buyer'}
                  </Text>
                  <Text style={[styles.reviewDate, { color: palette.inkTertiary }]}>
                    {formatShortDate(review.createdAt)}
                  </Text>
                </View>
                <StarRating value={review.rating} size={13} />
              </View>

              <Text style={[styles.reviewComment, { color: palette.inkSecondary }]}>
                {review.comment}
              </Text>

              {review.sellerReply?.comment ? (
                <View
                  style={[
                    styles.replyBox,
                    { borderLeftColor: palette.brand, backgroundColor: palette.surfaceRaised },
                  ]}
                >
                  <View style={styles.replyBadgeRow}>
                    <Badge
                      label="Seller"
                      textColor={palette.brandLight}
                      bgColor={palette.brandSoft}
                      borderColor={palette.brand}
                    />
                    <Text style={[styles.reviewDate, { color: palette.inkTertiary }]}>
                      {formatShortDate(review.sellerReply.repliedAt)}
                    </Text>
                  </View>
                  <Text style={[styles.replyText, { color: palette.inkSecondary }]}>
                    {review.sellerReply.comment}
                  </Text>
                </View>
              ) : null}

              {isSeller && !review.sellerReply?.comment && replyOpenId !== review._id && (
                <Pressable
                  onPress={() => {
                    setReplyOpenId(review._id);
                    setReplyText('');
                  }}
                  style={styles.replyTrigger}
                >
                  <CornerDownRight size={14} color={palette.brandLight} />
                  <Text style={[styles.replyTriggerText, { color: palette.brandLight }]}>
                    Reply
                  </Text>
                </Pressable>
              )}

              {replyOpenId === review._id && (
                <View style={styles.replyForm}>
                  <TextInput
                    value={replyText}
                    onChangeText={(txt) => setReplyText(txt.slice(0, 500))}
                    placeholder="Write a helpful seller reply..."
                    placeholderTextColor={palette.inkTertiary}
                    multiline
                    style={[
                      styles.replyInput,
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
                      loading={replySubmitting}
                      onPress={() => handleReplySubmit(review._id)}
                    />
                  </View>
                </View>
              )}
            </View>
          ))}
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
          <Text style={[styles.pageText, { color: palette.inkSecondary }]}>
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
    gap: 14,
  },
  summaryCard: {
    flexDirection: 'row',
    gap: 16,
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    alignItems: 'center',
  },
  scoreCol: {
    alignItems: 'center',
    gap: 4,
    paddingRight: 10,
  },
  scoreNum: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 32,
  },
  scoreCount: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  barsCol: {
    flex: 1,
    gap: 5,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barStar: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    width: 10,
  },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: RADII.sm,
  },
  barCount: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    width: 20,
    textAlign: 'right',
  },
  controlsRow: {
    gap: 10,
  },
  activeStarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  activeStarText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 12,
  },
  sortChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  sortChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  loaderBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 22,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  listWrap: {
    borderTopWidth: 1,
  },
  reviewRow: {
    borderBottomWidth: 1,
    paddingVertical: 14,
    gap: 8,
  },
  reviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reviewerName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  reviewDate: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  reviewComment: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  replyBox: {
    borderLeftWidth: 2,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 5,
  },
  replyBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  replyText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  replyTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  replyTriggerText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  replyForm: {
    gap: 8,
  },
  replyInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
    minHeight: 72,
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  replyBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  pageText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
});
