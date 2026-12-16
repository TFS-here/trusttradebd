import Badge from '../ui/Badge';

/**
 * Stock availability badge using Vault & Ledger 4px-dot anatomy.
 */
const StockBadge = ({ stock, showCount = false, className = '' }) => {
  if (stock === 0) {
    return (
      <Badge variant="hold" className={className}>
        Out of stock
      </Badge>
    );
  }

  if (stock > 0 && stock <= 5) {
    return (
      <Badge variant="hold" className={className}>
        {`${stock} left`}
      </Badge>
    );
  }

  return (
    <Badge variant="released" className={className}>
      {showCount ? `${stock} in stock` : 'In stock'}
    </Badge>
  );
};

export default StockBadge;
