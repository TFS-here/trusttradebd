import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { FONTS, RADII } from '../../theme/tokens';

interface BadgeProps {
  label: string;
  textColor: string;
  bgColor: string;
  borderColor?: string;
  mono?: boolean;
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  textColor,
  bgColor,
  borderColor,
  mono = false,
  style,
}) => {
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bgColor,
          borderColor: borderColor || bgColor,
        },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          {
            color: textColor,
            fontFamily: mono ? FONTS.monoMedium : FONTS.sansMedium,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    lineHeight: 15,
  },
});
