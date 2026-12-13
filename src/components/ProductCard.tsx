import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { calculateWeightPrice, formatINR, Product } from '../types/store';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onQuickView }) => {
  const weights = product.available_weights?.length
    ? product.available_weights
    : ['0.5 KG', '1 KG', '1.5 KG', '2 KG'];

  const [selectedWeight, setSelectedWeight] = useState(weights[0]);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const navigate = useNavigate();

  const originalPrice = calculateWeightPrice(product.base_price, selectedWeight);
  const currentPrice = calculateWeightPrice(
    product.discount_price ?? product.base_price,
    selectedWeight
  );
  const discountPct =
    product.discount_price && product.discount_price < product.base_price
      ? Math.round(((product.base_price - product.discount_price) / product.base_price) * 100)
      : 0;

  const handleAddToCart = () => {
    addToCart({ product, weight: selectedWeight, quantity: 1 });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1400);
  };

  const handleBuyNow = () => {
    addToCart({ product, weight: selectedWeight, quantity: 1 });
    navigate('/checkout');
  };

  const wishlisted = isWishlisted(product.id);

  return (
    <article className="group bg-white rounded-3xl border border-[#4A2925]/10 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F8C8D8]/25">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.images?.[0]}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </Link>

        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={() => toggleWishlist(product.id)}
            className={`p-2 rounded-full backdrop-blur-md transition-colors ${
              wishlisted
                ? 'bg-[#F8C8D8] text-[#4A2925]'
                : 'bg-white/90 text-[#4A2925] hover:bg-[#F8C8D8]'
            }`}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-[#4A2925]' : ''}`} />
          </button>
          {onQuickView && (
            <button
              type="button"
              aria-label="Quick view"
              onClick={() => onQuickView(product)}
              className="p-2 rounded-full bg-white/90 text-[#4A2925] hover:bg-[#F8C8D8] backdrop-blur-md transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#4A2925]/65 mb-1">
            <span className="font-medium truncate">
              {product.category_name || 'Signature Cake'}
              {product.is_best_seller ? ' · Bestseller' : ''}
            </span>
            {product.review_count > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#4A2925] tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#D6AD60] text-[#D6AD60]" />
                {Number(product.rating_avg).toFixed(1)} ({product.review_count})
              </span>
            )}
          </div>

          <Link to={`/product/${product.slug}`}>
            <h3 className="font-serif text-lg font-bold text-[#4A2925] group-hover:text-[#B88D3E] transition-colors line-clamp-1">
              {product.name}
            </h3>
          </Link>

          <p className="text-xs text-[#4A2925]/70 line-clamp-2 mt-1">{product.short_description}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {weights.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setSelectedWeight(w)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                selectedWeight === w
                  ? 'bg-[#F8C8D8] border-[#4A2925] text-[#4A2925]'
                  : 'bg-[#FFF9F2] border-[#4A2925]/15 text-[#4A2925]/75 hover:border-[#D6AD60]'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="pt-2 border-t border-[#4A2925]/10 space-y-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-bold text-[#4A2925]">{formatINR(currentPrice)}</span>
            {currentPrice < originalPrice && (
              <>
                <span className="text-sm line-through text-[#4A2925]/45">
                  {formatINR(originalPrice)}
                </span>
                <span className="text-xs font-semibold text-[#B88D3E]">({discountPct}% off)</span>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAddToCart}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#4A2925] text-[#4A2925] text-xs font-bold whitespace-nowrap shrink-0 hover:bg-[#F8C8D8]/40 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              {addedFeedback ? 'Added!' : 'Add to Cart'}
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              className="px-3 py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold whitespace-nowrap shrink-0 hover:bg-[#6B423D] transition-colors"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
