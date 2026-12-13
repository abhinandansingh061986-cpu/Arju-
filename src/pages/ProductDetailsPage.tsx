import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { calculateWeightPrice, formatINR, getTomorrowDateString } from '../types/store';
import { useStore } from '../contexts/StoreContext';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';
import { useAuth } from '../contexts/AuthContext';
import { SEO } from '../components/SEO';

export const ProductDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, reviews, loading } = useStore();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { user, token } = useAuth();

  const product = products.find((p) => p.slug === slug) || null;
  const productReviews = reviews.filter((r) => r.product_id === product?.id);

  const [activeImage, setActiveImage] = useState(0);
  const [weight, setWeight] = useState('0.5 KG');
  const [flavor, setFlavor] = useState('');
  const [eggPreference, setEggPreference] = useState<'Eggless' | 'With Egg'>('Eggless');
  const [quantity, setQuantity] = useState(1);
  const [cakeMessage, setCakeMessage] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(getTomorrowDateString());
  const [addedToast, setAddedToast] = useState(false);

  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revFeedback, setRevFeedback] = useState('');

  useEffect(() => {
    if (product) {
      setActiveImage(0);
      setWeight(product.available_weights?.[0] || '0.5 KG');
      setFlavor(product.available_flavors?.[0] || 'Classic');
      setEggPreference(product.eggless_available ? 'Eggless' : 'With Egg');
    }
  }, [product?.id]);

  if (loading) {
    return <div className="py-24 text-center text-[#4A2925]">Loading cake details...</div>;
  }

  if (!product) {
    return (
      <div className="py-24 text-center space-y-3">
        <h1 className="font-serif text-3xl font-bold text-[#4A2925]">Cake Not Found</h1>
        <Link to="/shop" className="text-sm font-bold text-[#B88D3E] underline">
          Return to Shop
        </Link>
      </div>
    );
  }

  const unitOriginalPrice = calculateWeightPrice(product.base_price, weight);
  const unitPrice = calculateWeightPrice(product.discount_price ?? product.base_price, weight);
  const totalPrice = unitPrice * quantity;
  const images = product.images?.length ? product.images : [''];

  const handleAdd = () => {
    addToCart({
      product,
      weight,
      flavor,
      eggPreference,
      cakeMessage,
      deliveryDate,
      quantity,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart({
      product,
      weight,
      flavor,
      eggPreference,
      cakeMessage,
      deliveryDate,
      quantity,
    });
    navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !revComment.trim()) return;
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        product_id: product.id,
        rating: revRating,
        comment: revComment.trim(),
      }),
    });
    if (res.ok) {
      setRevComment('');
      setRevFeedback('Thank you! Your review has been submitted for approval.');
    } else {
      setRevFeedback('Could not submit review. Please try again.');
    }
  };

  const structuredData = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.name,
    image: images,
    description: product.description,
    brand: { '@type': 'Brand', name: 'LELO JI CAKE' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: unitPrice,
      availability: 'https://schema.org/InStock',
    },
  };

  return (
    <>
      <SEO title={product.name} description={product.short_description} structuredData={structuredData} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          {/* Gallery */}
          <div className="space-y-4 lg:sticky lg:top-24">
            <div className="aspect-square rounded-3xl overflow-hidden bg-[#F8C8D8]/20 border border-[#4A2925]/10">
              <img
                src={images[activeImage]}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-3">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={`w-20 h-20 rounded-2xl overflow-hidden border-2 bg-[#F8C8D8]/20 ${
                      activeImage === i ? 'border-[#4A2925]' : 'border-transparent'
                    }`}
                  >
                    <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase Module */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
                  {product.category_name || 'Artisan Cake'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A2925]"
                >
                  <Heart
                    className={`w-4 h-4 ${isWishlisted(product.id) ? 'fill-[#4A2925]' : ''}`}
                  />
                  {isWishlisted(product.id) ? 'Saved' : 'Wishlist'}
                </button>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
                {product.name}
              </h1>

              {product.review_count > 0 && (
                <div className="flex items-center gap-1.5 mt-2 text-sm font-semibold tabular-nums">
                  <Star className="w-4 h-4 fill-[#D6AD60] text-[#D6AD60]" />
                  <span>{Number(product.rating_avg).toFixed(1)}</span>
                  <span className="text-[#4A2925]/60">({product.review_count} verified reviews)</span>
                </div>
              )}

              <p className="text-sm text-[#4A2925]/80 leading-relaxed mt-3">{product.description}</p>
            </div>

            <div className="flex items-baseline gap-3 py-3 border-y border-[#4A2925]/10 tabular-nums">
              <span className="text-3xl font-bold text-[#4A2925]">{formatINR(totalPrice)}</span>
              {unitPrice < unitOriginalPrice && (
                <span className="text-lg line-through text-[#4A2925]/45">
                  {formatINR(unitOriginalPrice * quantity)}
                </span>
              )}
              <span className="text-xs text-[#B88D3E] font-semibold">
                ({weight} &times; {quantity})
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A2925]/70 mb-2">
                Select Weight
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(product.available_weights || ['0.5 KG', '1 KG', '1.5 KG', '2 KG']).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeight(w)}
                    className={`py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition-colors ${
                      weight === w
                        ? 'bg-[#F8C8D8] border-[#4A2925] text-[#4A2925]'
                        : 'bg-[#FFF9F2] border-[#4A2925]/15 text-[#4A2925]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A2925]/70 mb-2">
                  Flavour
                </label>
                <select
                  value={flavor}
                  onChange={(e) => setFlavor(e.target.value)}
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm font-medium"
                >
                  {(product.available_flavors || ['Signature Classic']).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A2925]/70 mb-2">
                  Eggless / With Egg
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {product.eggless_available && (
                    <button
                      type="button"
                      onClick={() => setEggPreference('Eggless')}
                      className={`py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 ${
                        eggPreference === 'Eggless'
                          ? 'bg-[#4A2925] text-[#FFF9F2] border-[#4A2925]'
                          : 'bg-[#FFF9F2] border-[#4A2925]/15'
                      }`}
                    >
                      Eggless
                    </button>
                  )}
                  {product.with_egg_available && (
                    <button
                      type="button"
                      onClick={() => setEggPreference('With Egg')}
                      className={`py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 ${
                        eggPreference === 'With Egg'
                          ? 'bg-[#4A2925] text-[#FFF9F2] border-[#4A2925]'
                          : 'bg-[#FFF9F2] border-[#4A2925]/15'
                      }`}
                    >
                      With Egg
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A2925]/70 mb-2">
                  Custom Message on Cake
                </label>
                <input
                  type="text"
                  maxLength={45}
                  value={cakeMessage}
                  onChange={(e) => setCakeMessage(e.target.value)}
                  placeholder="e.g. Happy Birthday Aarav!"
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A2925]/70 mb-2">
                  Delivery Date
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#B88D3E] absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] pl-9 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-[#4A2925]"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 font-bold text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-3 text-[#4A2925]"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 min-w-[140px] py-3.5 px-5 rounded-xl border border-[#4A2925] text-[#4A2925] font-bold text-sm hover:bg-[#F8C8D8]/40 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                className="flex-1 min-w-[140px] py-3.5 px-5 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D] whitespace-nowrap shrink-0"
              >
                Buy Now
              </button>
            </div>

            {addedToast && (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-4 py-2.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4" />
                Added to your cart!
              </div>
            )}
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#4A2925]">Customer Reviews</h2>
            {productReviews.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-[#4A2925]/10 text-sm text-[#4A2925]/70">
                No verified reviews yet for this cake.
              </div>
            ) : (
              productReviews.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl p-5 border border-[#4A2925]/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{r.customer_name}</span>
                    <div className="flex gap-0.5">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#D6AD60] text-[#D6AD60]" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[#4A2925]/80">{r.comment}</p>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 h-fit">
            <h3 className="font-serif text-xl font-bold text-[#4A2925] mb-3">Write a Review</h3>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold block mb-1">Rating</label>
                  <select
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Star{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share your tasting experience..."
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
                >
                  Submit Review
                </button>
                {revFeedback && <p className="text-xs font-semibold text-[#B88D3E]">{revFeedback}</p>}
              </form>
            ) : (
              <p className="text-sm text-[#4A2925]/70">
                Please{' '}
                <Link to="/login" className="font-bold text-[#B88D3E] underline">
                  login
                </Link>{' '}
                to submit a verified review.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
