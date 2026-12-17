import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import { Badge } from './Badge';

interface PlaceholderCardProps {
  badge: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  footer?: React.ReactNode;
}

export const PlaceholderCard: React.FC<PlaceholderCardProps> = ({
  badge,
  title,
  description,
  icon,
  footer,
}) => {
  const { palette } = useTheme();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: palette.canvas }]}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderHairline,
          },
        ]}
      >
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: palette.brandSoft, borderColor: palette.border },
          ]}
        >
          {icon}
        </View>
        <Badge
          label={badge}
          textColor={palette.seal}
          bgColor={palette.sealSoft}
          borderColor={palette.border}
          mono
          style={styles.badge}
        />
        <Text style={[styles.title, { color: palette.inkPrimary }]}>{title}</Text>
        <Text style={[styles.description, { color: palette.inkSecondary }]}>
          {description}
        </Text>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  badge: {
    marginBottom: 10,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 20,
    marginBottom: 8,
  },
  description: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    width: '100%',
    marginTop: 20,
  },
});
