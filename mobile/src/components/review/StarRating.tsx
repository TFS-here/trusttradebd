import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

interface StarRatingProps {
  value: number;
  size?: number;
  readonly?: boolean;
  onChange?: (rating: number) => void;
}

export const StarRating: React.FC<StarRatingProps> = ({
  value,
  size = 16,
  readonly = true,
  onChange,
}) => {
  const { palette } = useTheme();
  const stars = [1, 2, 3, 4, 5];

  return (
    <View style={styles.row}>
      {stars.map((star) => {
        const filled = star <= Math.round(value);
        return (
          <Pressable
            key={star}
            disabled={readonly}
            onPress={() => onChange?.(star)}
            hitSlop={4}
          >
            <Star
              size={size}
              color={filled ? palette.seal : palette.border}
              fill={filled ? palette.seal : 'transparent'}
            />
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
});
