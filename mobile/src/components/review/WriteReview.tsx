import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { reviewApi, type ApiAxiosError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { Review } from '../../types/models';
import { Button } from '../ui/Button';
import { StarRating } from './StarRating';

interface WriteReviewProps {
  productId?: string;
  orderId?: string;
  onSubmitted?: (review: Review) => void;
}

export const WriteReview: React.FC<WriteReviewProps> = ({ productId, orderId, onSubmitted }) => {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();

  const [eligibleOrderId, setEligibleOrderId] = useState<string | null>(orderId || null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user || user.role !== 'buyer') return;

    let active = true;
    if (orderId) {
      reviewApi
        .checkEligibility(orderId)
        .then(({ data }) => {
          if (!active) return;
          setEligibleOrderId(data.data.eligible ? orderId : null);
        })
        .catch(() => {
          if (active) setEligibleOrderId(null);
        })
        .finally(() => {
          if (active) setChecked(true);
        });
    } else if (productId) {
      reviewApi
        .canReview(productId)
        .then(({ data }) => {
          if (!active) return;
          setEligibleOrderId(data.data.canReview ? data.data.orderId || null : null);
        })
        .catch(() => {
          if (active) setEligibleOrderId(null);
        })
        .finally(() => {
          if (active) setChecked(true);
        });
    }

    return () => {
      active = false;
    };
  }, [orderId, productId, user]);

  if (!user) {
    return (
      <Pressable onPress={() => router.push('/(auth)/login')}>
        <Text style={[styles.signInNote, { color: palette.inkSecondary }]}>
          <Text style={{ color: palette.brandLight, fontFamily: FONTS.sansSemiBold }}>
            Sign in
          </Text>{' '}
          to write a verified purchase review.
        </Text>
      </Pressable>
    );
  }

  if (user.role !== 'buyer' || !checked) return null;

  if (submitted) {
    return (
      <View
        style={[
          styles.doneBox,
          { backgroundColor: palette.brandSoft, borderColor: palette.brand },
        ]}
      >
        <CheckCircle2 size={18} color={palette.brandLight} />
        <Text style={[styles.doneText, { color: palette.brandLight }]}>
          Your verified purchase review is published.
        </Text>
      </View>
    );
  }

  if (!eligibleOrderId) return null;

  const handleSubmit = async () => {
    if (rating === 0) {
      setErrorMsg('Select a star rating first.');
      return;
    }
    if (comment.trim().length < 10) {
      setErrorMsg('Review must be at least 10 characters.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const { data } = await reviewApi.create({
        orderId: eligibleOrderId,
        rating,
        comment: comment.trim(),
      });
      setSubmitted(true);
      setOpen(false);
      toast.success('Review published');
      onSubmitted?.(data.data.review);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Could not publish review.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <Button
        title="Write a Verified Review"
        variant="secondary"
        size="sm"
        onPress={() => setOpen(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.formCard,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.formTitle, { color: palette.inkPrimary }]}>
        Rate your delivered order
      </Text>
      <StarRating value={rating} readonly={false} size={26} onChange={setRating} />

      <TextInput
        value={comment}
        onChangeText={(txt) => setComment(txt.slice(0, 1000))}
        placeholder="Share product quality, packaging, and accuracy..."
        placeholderTextColor={palette.inkTertiary}
        multiline
        style={[
          styles.textArea,
          {
            backgroundColor: palette.surfaceSunken,
            borderColor: palette.border,
            color: palette.inkPrimary,
          },
        ]}
      />

      {errorMsg ? (
        <Text style={[styles.errorText, { color: palette.statusHoldText }]}>
          {errorMsg}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button title="Cancel" variant="ghost" size="sm" onPress={() => setOpen(false)} />
        <Button
          title="Publish Review"
          size="sm"
          loading={submitting}
          onPress={handleSubmit}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  signInNote: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  doneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  doneText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  formCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 12,
  },
  formTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    minHeight: 88,
    fontFamily: FONTS.sans,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
});
