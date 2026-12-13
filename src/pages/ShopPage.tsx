import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { SEO } from '../components/SEO';

export const ShopPage: React.FC = () => {
  const { products, categories, loading } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [maxPrice, setMaxPrice] = useState<number>(4000);
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'newest'>('popular');
  const [onlyBestSeller, setOnlyBestSeller] = useState(searchParams.get('bestseller') === 'true');
  const [onlyNewArrival, setOnlyNewArrival] = useState(false);

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'all');
    setSearchTerm(searchParams.get('search') || '');
    setOnlyBestSeller(searchParams.get('bestseller') === 'true');
  }, [searchParams]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
        const effectivePrice = Number(p.discount_price ?? p.base_price);
        if (effectivePrice > maxPrice) return false;
        if (onlyBestSeller && !p.is_best_seller) return false;
        if (onlyNewArrival && !p.is_new_arrival) return false;
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const match =
            p.name.toLowerCase().includes(q) ||
            p.short_description.toLowerCase().includes(q) ||
            (p.category_name || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const priceA = Number(a.discount_price ?? a.base_price);
        const priceB = Number(b.discount_price ?? b.base_price);
        if (sortBy === 'price_asc') return priceA - priceB;
        if (sortBy === 'price_desc') return priceB - priceA;
        if (sortBy === 'newest') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        return b.popularity_score - a.popularity_score;
      });
  }, [products, selectedCategory, maxPrice, sortBy, onlyBestSeller, onlyNewArrival, searchTerm]);

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next);
  };

  return (
    <>
      <SEO
        title="Shop All Cakes"
        description="Browse freshly baked birthday, chocolate, red velvet, black forest, wedding, and designer cakes at LELO JI CAKE."
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Freshly Baked Menu
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            Shop All Cakes
          </h1>
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#4A2925]/10 mb-8 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#4A2925]">
            <SlidersHorizontal className="w-4 h-4 text-[#B88D3E]" />
            Filter &amp; Sort
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search cakes..."
              className="rounded-xl border border-[#4A2925]/15 px-4 py-2.5 text-sm bg-[#FFF9F2] focus:outline-none focus:ring-2 focus:ring-[#D6AD60]"
            />

            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="rounded-xl border border-[#4A2925]/15 px-4 py-2.5 text-sm bg-[#FFF9F2] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-[#4A2925]/15 px-4 py-2.5 text-sm bg-[#FFF9F2] focus:outline-none"
            >
              <option value="popular">Sort by Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">New Arrivals First</option>
            </select>

            <div>
              <label className="flex justify-between text-xs font-semibold text-[#4A2925]/80 mb-1 tabular-nums">
                <span>Max Base Price</span>
                <span>₹{maxPrice}</span>
              </label>
              <input
                type="range"
                min={300}
                max={4000}
                step={100}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#4A2925]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={onlyBestSeller}
                onChange={(e) => setOnlyBestSeller(e.target.checked)}
                className="accent-[#4A2925]"
              />
              Best Selling Only
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={onlyNewArrival}
                onChange={(e) => setOnlyNewArrival(e.target.checked)}
                className="accent-[#4A2925]"
              />
              New Arrivals Only
            </label>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-[#4A2925]/70">Loading cakes...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-[#4A2925]/10">
            <p className="font-serif text-xl font-bold text-[#4A2925]">No matching cakes found</p>
            <p className="text-sm text-[#4A2925]/70 mt-1">
              Try adjusting your category, search term, or price range filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} onQuickView={setQuickViewProduct} />
            ))}
          </div>
        )}
      </div>

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </>
  );
};
