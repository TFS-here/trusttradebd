import React, { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';

interface OtpInputProps {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  length = 6,
  error,
}) => {
  const { palette } = useTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={() => inputRef.current?.focus()} style={styles.boxRow}>
        {digits.map((digit, index) => {
          const isFocused = index === Math.min(value.length, length - 1);
          return (
            <View
              key={index}
              style={[
                styles.cell,
                {
                  backgroundColor: palette.surfaceSunken,
                  borderColor: error
                    ? palette.statusHoldText
                    : digit
                      ? palette.brand
                      : isFocused
                        ? palette.seal
                        : palette.border,
                },
              ]}
            >
              <Text style={[styles.cellText, { color: palette.inkPrimary }]}>{digit}</Text>
            </View>
          );
        })}
      </Pressable>

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(txt) => onChange(txt.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        maxLength={length}
        caretHidden
        style={styles.hiddenInput}
      />

      {error ? (
        <Text style={[styles.errorText, { color: palette.statusHoldText }]}>{error}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 6,
  },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  cell: {
    flex: 1,
    height: 50,
    borderWidth: 1.5,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 20,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    marginTop: 8,
  },
});
