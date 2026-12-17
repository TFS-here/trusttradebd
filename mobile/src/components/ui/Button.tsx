import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  style?: ViewStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  style,
  ...rest
}) => {
  const { palette } = useTheme();
  const isDisabled = disabled || loading;

  const getColors = () => {
    switch (variant) {
      case 'secondary':
        return {
          bg: palette.surfaceRaised,
          border: palette.border,
          text: palette.inkPrimary,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: palette.borderHairline,
          text: palette.inkSecondary,
        };
      case 'danger':
        return {
          bg: palette.statusHold,
          border: palette.statusHold,
          text: palette.white,
        };
      case 'primary':
      default:
        return {
          bg: palette.brand,
          border: palette.brand,
          text: palette.white,
        };
    }
  };

  const colors = getColors();
  const padY = size === 'sm' ? 8 : size === 'lg' ? 14 : 11;
  const padX = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;
  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 15 : 14;

  return (
    <Pressable
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          paddingVertical: padY,
          paddingHorizontal: padX,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.text} />
      ) : (
        <>
          {leftIcon}
          <Text style={[styles.label, { color: colors.text, fontSize }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  label: {
    fontFamily: FONTS.sansSemiBold,
    letterSpacing: -0.1,
  },
});
