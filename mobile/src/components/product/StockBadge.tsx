import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Badge } from '../ui/Badge';

interface StockBadgeProps {
  stock: number;
  showCount?: boolean;
}

export const StockBadge: React.FC<StockBadgeProps> = ({ stock, showCount = false }) => {
  const { palette } = useTheme();

  if (stock <= 0) {
    return (
      <Badge
        label="Out of stock"
        textColor={palette.statusHoldText}
        bgColor={palette.statusHoldSoft}
        borderColor={palette.statusHold}
      />
    );
  }

  if (stock <= 5) {
    return (
      <Badge
        label={showCount ? `Only ${stock} left` : 'Low stock'}
        textColor={palette.seal}
        bgColor={palette.sealSoft}
        borderColor={palette.seal}
      />
    );
  }

  return (
    <Badge
      label={showCount ? `In stock (${stock})` : 'In stock'}
      textColor={palette.brandLight}
      bgColor={palette.brandSoft}
      borderColor={palette.brand}
    />
  );
};
