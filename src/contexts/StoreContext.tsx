import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Banner, Category, Product, Review, StoreSettings } from '../types/store';

const DEFAULT_SETTINGS: StoreSettings = {
  store_name: 'LELO JI CAKE',
  tagline: 'Har Celebration Mein Mithaas!',
  announcement_text:
    'Free delivery on orders above ₹999 · Freshly baked daily · Code MITHAAS10 for 10% off',
  whatsapp_number: '',
  support_phone: '',
  support_email: '',
  store_address: '',
  upi_id: '',
  instagram_handle: '',
  free_delivery_threshold: 999,
  delivery_charge: 79,
  payment_gateway_enabled: false,
  gateway_configured: false,
  razorpay_key_id: '',
};

interface StoreContextValue {
  categories: Category[];
  products: Product[];
  banners: Banner[];
  reviews: Review[];
  settings: StoreSettings;
  loading: boolean;
  refreshStore: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue>({
  categories: [],
  products: [],
  banners: [],
  reviews: [],
  settings: DEFAULT_SETTINGS,
  loading: true,
  refreshStore: async () => {},
});

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
        setProducts(data.products || []);
        setBanners(data.banners || []);
        setReviews(data.reviews || []);
        if (data.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
        }
      }
    } catch (err) {
      console.error('Failed to load storefront data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  return (
    <StoreContext.Provider
      value={{ categories, products, banners, reviews, settings, loading, refreshStore }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => useContext(StoreContext);
