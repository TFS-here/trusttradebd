import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Product, ProductSellerSummary } from '../types/models';

const CART_STORAGE_KEY = 'tt_cart';

export interface CartItem {
  _id: string;
  title: string;
  price: number;
  image: string;
  stock: number;
  seller: ProductSellerSummary | string;
  sellerId: string;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  totalAmount: number;
  sellerInfo: ProductSellerSummary | string | null;
  sellerId: string | null;
  hydrated: boolean;
  addItem: (product: Product, quantity?: number) => { replaced: boolean };
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CART_STORAGE_KEY)
      .then((stored) => {
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      })
      .catch(() => {
        // Start with an empty cart on corrupted local cache.
      })
      .finally(() => {
        setHydrated(true);
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items)).catch(() => {});
  }, [items, hydrated]);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const totalAmount = useMemo(
    () =>
      parseFloat(
        items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
      ),
    [items]
  );

  const sellerInfo = items[0]?.seller ?? null;
  const sellerId = items[0]?.sellerId ?? null;

  const addItem = useCallback((product: Product, quantity = 1) => {
    const incomingSellerId =
      typeof product.seller === 'string' ? product.seller : product.seller?._id || '';
    let replaced = false;

    setItems((prev) => {
      let base = prev;
      if (base.length > 0 && base[0].sellerId !== incomingSellerId) {
        replaced = true;
        base = [];
      }

      const existing = base.find((i) => i._id === product._id);
      if (existing) {
        return base.map((i) =>
          i._id === product._id
            ? { ...i, quantity: Math.min(i.quantity + quantity, product.stock) }
            : i
        );
      }

      return [
        ...base,
        {
          _id: product._id,
          title: product.title,
          price: product.price,
          image: product.images?.[0] || '',
          stock: product.stock,
          seller: product.seller,
          sellerId: incomingSellerId,
          quantity: Math.min(quantity, product.stock),
        },
      ];
    });

    return { replaced };
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i._id !== productId));
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity < 1) {
        removeItem(productId);
        return;
      }
      setItems((prev) =>
        prev.map((i) =>
          i._id === productId ? { ...i, quantity: Math.min(quantity, i.stock) } : i
        )
      );
    },
    [removeItem]
  );

  const clearCart = useCallback(() => setItems([]), []);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        totalAmount,
        sellerInfo,
        sellerId,
        hydrated,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
