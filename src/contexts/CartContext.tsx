import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  calculateWeightPrice,
  CartItem,
  Coupon,
  getTomorrowDateString,
  Product,
} from '../types/store';
import { useStore } from './StoreContext';

interface AddToCartInput {
  product: Product;
  weight?: string;
  flavor?: string;
  eggPreference?: 'Eggless' | 'With Egg';
  cakeMessage?: string;
  deliveryDate?: string;
  quantity?: number;
}

interface CartContextValue {
  items: CartItem[];
  coupon: Coupon | null;
  subtotal: number;
  deliveryCharge: number;
  discountAmount: number;
  total: number;
  itemCount: number;
  addToCart: (input: AddToCartInput) => void;
  removeFromCart: (cartKey: string) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  updateWeight: (cartKey: string, weight: string) => void;
  applyCouponCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => void;
  clearCart: () => void;
}

const CART_STORAGE_KEY = 'lelo_ji_cake_cart_v1';
const COUPON_STORAGE_KEY = 'lelo_ji_cake_coupon_v1';

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useStore();

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [coupon, setCoupon] = useState<Coupon | null>(() => {
    try {
      const saved = localStorage.getItem(COUPON_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      if (coupon) {
        localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(coupon));
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [coupon]);

  const addToCart = ({
    product,
    weight,
    flavor,
    eggPreference = 'Eggless',
    cakeMessage = '',
    deliveryDate,
    quantity = 1,
  }: AddToCartInput) => {
    const selectedWeight = weight || product.available_weights?.[0] || '0.5 KG';
    const selectedFlavor = flavor || product.available_flavors?.[0] || 'Classic';
    const selectedDate = deliveryDate || getTomorrowDateString();
    const cartKey = `${product.id}__${selectedWeight}__${selectedFlavor}__${eggPreference}__${cakeMessage.trim()}`;

    setItems((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          product,
          weight: selectedWeight,
          flavor: selectedFlavor,
          eggPreference,
          cakeMessage: cakeMessage.trim(),
          deliveryDate: selectedDate,
          quantity,
        },
      ];
    });
  };

  const removeFromCart = (cartKey: string) => {
    setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
  };

  const updateQuantity = (cartKey: string, quantity: number) => {
    if (quantity < 1) {
      removeFromCart(cartKey);
      return;
    }
    setItems((prev) => prev.map((i) => (i.cartKey === cartKey ? { ...i, quantity } : i)));
  };

  const updateWeight = (cartKey: string, newWeight: string) => {
    setItems((prev) =>
      prev.map((i) => (i.cartKey === cartKey ? { ...i, weight: newWeight } : i))
    );
  };

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const effectiveBase = item.product.discount_price ?? item.product.base_price;
      const unitPrice = calculateWeightPrice(effectiveBase, item.weight);
      return sum + unitPrice * item.quantity;
    }, 0);
  }, [items]);

  const discountAmount = useMemo(() => {
    if (!coupon || subtotal < Number(coupon.min_order_amount)) return 0;
    if (coupon.discount_type === 'percentage') {
      const raw = Math.round((subtotal * Number(coupon.discount_value)) / 100);
      return coupon.max_discount ? Math.min(raw, Number(coupon.max_discount)) : raw;
    }
    return Math.min(subtotal, Number(coupon.discount_value));
  }, [coupon, subtotal]);

  const deliveryCharge = useMemo(() => {
    if (items.length === 0) return 0;
    return subtotal >= settings.free_delivery_threshold ? 0 : settings.delivery_charge;
  }, [items.length, subtotal, settings]);

  const total = Math.max(0, subtotal - discountAmount + deliveryCharge);
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const applyCouponCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return { ok: false, message: 'Enter a coupon code.' };

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.error || 'Invalid coupon code.' };
      }
      setCoupon(data as Coupon);
      return { ok: true, message: `Coupon ${data.code} applied!` };
    } catch {
      return { ok: false, message: 'Could not validate coupon right now.' };
    }
  };

  const removeCoupon = () => setCoupon(null);

  const clearCart = () => {
    setItems([]);
    setCoupon(null);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        coupon,
        subtotal,
        deliveryCharge,
        discountAmount,
        total,
        itemCount,
        addToCart,
        removeFromCart,
        updateQuantity,
        updateWeight,
        applyCouponCode,
        removeCoupon,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};
