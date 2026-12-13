import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, ChefHat, Clock, Instagram, Palette, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { SEO } from '../components/SEO';

const GALLERY_PHOTOS = [
  { src: '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg', alt: 'Belgian Chocolate Truffle Cake' },
  { src: '/src/assets/images/cake_red_velvet_1796890471547.jpg', alt: 'Crimson Red Velvet Cake' },
  { src: '/src/assets/images/cake_birthday_pastel_1796890469638.jpg', alt: 'Blush Berry Birthday Cake' },
  { src: '/src/assets/images/cake_black_forest_1796890471547.jpg', alt: 'Midnight Black Forest Cake' },
  { src: '/src/assets/images/cake_wedding_floral_1796890471094.jpg', alt: 'Ivory Pearl Wedding Cake' },
  { src: '/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg', alt: 'Assorted Luxury Cupcakes' },
];

export const HomePage: React.FC = () => {
  const { categories, products, banners, reviews, settings } = useStore();
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const bestSellers = products
    .filter((p) => p.is_best_seller)
    .sort((a, b) => b.popularity_score - a.popularity_score)
    .slice(0, 8);

  const whyChooseUs = [
    {
      icon: ChefHat,
      title: 'Freshly Baked Cakes',
      desc: 'Prepared fresh to order in small batches so every layer arrives moist and aromatic.',
    },
    {
      icon: Award,
      title: 'Premium Ingredients',
      desc: 'Belgian couverture chocolate, farm dairy cream, and zero artificial shortcuts.',
    },
    {
      icon: Palette,
      title: 'Custom Cake Designs',
      desc: 'Bespoke tiers, edible photo prints, and personalized messages crafted to your theme.',
    },
    {
      icon: Clock,
      title: 'On-Time Delivery',
      desc: 'Temperature-safe scheduled delivery slots so your celebration begins on time.',
    },
    {
      icon: ShoppingBag,
      title: 'Easy Online Ordering',
      desc: 'Instant weight selection, eggless options, and transparent order tracking.',
    },
  ];

  return (
    <>
      <SEO
        title="LELO JI CAKE — Har Celebration Mein Mithaas!"
        description="Discover delicious, freshly baked cakes made with love. Celebrate birthdays, anniversaries and special moments with LELO JI CAKE."
      />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#FFF9F2] via-[#F8C8D8]/30 to-[#FFF9F2] py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 text-center lg:text-left">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#B88D3E]">
              {settings.tagline}
            </p>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#4A2925] leading-[1.1] [text-wrap:balance]">
              Make Every Celebration Sweeter!
            </h1>

            <p className="text-base sm:text-lg text-[#4A2925]/80 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Discover delicious, freshly baked cakes made with love. Celebrate birthdays, anniversaries and special moments with LELO JI CAKE.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
              <Link
                to="/shop"
                className="px-7 py-3.5 rounded-full bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                Shop Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/categories"
                className="px-7 py-3.5 rounded-full bg-white border border-[#D6AD60] text-[#4A2925] font-bold text-sm hover:bg-[#F8C8D8]/35 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Our Cakes
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden shadow-xl border-4 border-white bg-[#F8C8D8]/25 h-full min-h-[280px] aspect-[16/10] lg:aspect-auto">
              <img
                src="/src/assets/images/hero_chocolate_truffle_1796890470672.jpg"
                alt="Luxury dark Belgian chocolate truffle cake with gold leaf at LELO JI CAKE"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories (All 10) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
              Curated Collections
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
              Featured Categories
            </h2>
          </div>
          <Link
            to="/categories"
            className="text-sm font-bold text-[#4A2925] hover:text-[#B88D3E] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Explore All Categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group bg-white rounded-3xl p-3 border border-[#4A2925]/10 hover:border-[#D6AD60] hover:-translate-y-0.5 hover:shadow-md transition-all text-center"
            >
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#F8C8D8]/20 mb-3">
                <img
                  src={cat.image_url}
                  alt={cat.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <h3 className="font-serif text-sm sm:text-base font-bold text-[#4A2925] group-hover:text-[#B88D3E]">
                {cat.name}
              </h3>
            </Link>
          ))}
        </div>
      </section>

      {/* Best Selling Cakes */}
      <section className="bg-[#F8C8D8]/20 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
                Signature Patisserie
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
                Best Selling Cakes
              </h2>
            </div>
            <Link
              to="/shop?bestseller=true"
              className="text-sm font-bold text-[#4A2925] hover:text-[#B88D3E] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              View All Bestsellers <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestSellers.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Special Offers */}
      {banners.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {banners.map((banner) => (
              <div
                key={banner.id}
                className="relative rounded-3xl overflow-hidden bg-[#4A2925] text-[#FFF9F2] min-h-[260px] flex items-center"
              >
                {banner.image_url && (
                  <img
                    src={banner.image_url}
                    alt={banner.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-40"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#4A2925]/90 via-[#4A2925]/70 to-transparent" />
                <div className="relative z-10 p-8 sm:p-10 space-y-3 max-w-lg">
                  {banner.badge_text && (
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#D6AD60]">
                      {banner.badge_text}
                    </p>
                  )}
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold">{banner.title}</h3>
                  <p className="text-sm text-[#FFF9F2]/85">{banner.subtitle}</p>
                  <Link
                    to={banner.cta_link || '/shop'}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F8C8D8] text-[#4A2925] text-xs font-bold hover:bg-white transition-colors mt-2 whitespace-nowrap shrink-0"
                  >
                    {banner.cta_text || 'Shop Now'} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Why Choose Us */}
      <section className="bg-white py-16 border-y border-[#4A2925]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
              The LELO JI CAKE Promise
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
              Why Choose Us?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {whyChooseUs.map((item) => (
              <div
                key={item.title}
                className="rounded-3xl bg-[#FFF9F2] p-6 border border-[#4A2925]/10 text-center space-y-3"
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F8C8D8]/70 flex items-center justify-center text-[#4A2925]">
                  <item.icon className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-lg font-bold text-[#4A2925]">{item.title}</h3>
                <p className="text-xs text-[#4A2925]/75 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Testimonials (Strictly real verified reviews, no fake reviews) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Verified Customer Feedback
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            Customer Testimonials
          </h2>
        </div>

        {reviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3"
              >
                <div className="flex items-center gap-1">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-[#D6AD60] text-[#D6AD60]" />
                  ))}
                </div>
                <p className="text-sm text-[#4A2925]/85 italic">"{rev.comment}"</p>
                <div className="pt-2 border-t border-[#4A2925]/10 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#4A2925]">{rev.customer_name}</span>
                  {rev.product_slug && (
                    <Link
                      to={`/product/${rev.product_slug}`}
                      className="text-[#B88D3E] hover:underline"
                    >
                      {rev.product_name}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 text-center max-w-xl mx-auto space-y-3">
            <p className="text-sm text-[#4A2925]/80">
              We publish only genuine, verified reviews submitted by real LELO JI CAKE customers. Taste a celebration cake and share your honest review on its product page.
            </p>
            <Link
              to="/shop"
              className="inline-block px-6 py-2.5 rounded-full bg-[#F8C8D8] text-[#4A2925] text-xs font-bold"
            >
              Browse Cakes
            </Link>
          </div>
        )}
      </section>

      {/* Instagram Gallery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
              Fresh From Our Patisserie
            </p>
            <h2 className="font-serif text-3xl font-bold text-[#4A2925] mt-1">
              Celebration Gallery
            </h2>
          </div>
          {settings.instagram_handle && (
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#4A2925]">
              <Instagram className="w-4 h-4 text-[#B88D3E]" />
              @{settings.instagram_handle.replace('@', '')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {GALLERY_PHOTOS.map((photo, idx) => (
            <Link
              key={idx}
              to="/shop"
              className="aspect-square rounded-2xl overflow-hidden group border border-[#4A2925]/10 bg-[#F8C8D8]/20"
            >
              <img
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </Link>
          ))}
        </div>
      </section>

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </>
  );
};
