import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  rightAdornment?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  rightAdornment,
  containerStyle,
  style,
  ...rest
}) => {
  const { palette } = useTheme();

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: palette.inkSecondary }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: palette.surfaceSunken,
            borderColor: error ? palette.statusHoldText : palette.border,
          },
        ]}
      >
        <TextInput
          placeholderTextColor={palette.inkTertiary}
          style={[styles.input, { color: palette.inkPrimary }, style]}
          {...rest}
        />
        {rightAdornment ? <View style={styles.rightAdornment}>{rightAdornment}</View> : null}
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: palette.statusHoldText }]}>{error}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  label: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 14,
    paddingVertical: 10,
  },
  rightAdornment: {
    marginLeft: 8,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    marginTop: 5,
  },
});
