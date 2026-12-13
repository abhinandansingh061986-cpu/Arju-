import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, X } from 'lucide-react';
import { calculateWeightPrice, formatINR, Product } from '../types/store';
import { useCart } from '../contexts/CartContext';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({ product, onClose }) => {
  const { addToCart } = useCart();
  const [weight, setWeight] = useState('0.5 KG');
  const [eggPreference, setEggPreference] = useState<'Eggless' | 'With Egg'>('Eggless');

  useEffect(() => {
    if (product) {
      setWeight(product.available_weights?.[0] || '0.5 KG');
      setEggPreference(product.eggless_available ? 'Eggless' : 'With Egg');
    }
  }, [product]);

  if (!product) return null;

  const price = calculateWeightPrice(product.discount_price ?? product.base_price, weight);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FFF9F2] rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[#4A2925]/15 grid grid-cols-1 md:grid-cols-2 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white text-[#4A2925] shadow"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-[#F8C8D8]/25">
          <img
            src={product.images?.[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-64 md:h-full object-cover"
          />
        </div>

        <div className="p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#B88D3E]">
              {product.category_name || 'Artisan Cake'}
            </p>
            <h3 className="font-serif text-2xl font-bold text-[#4A2925] mt-1">{product.name}</h3>
            <p className="text-sm text-[#4A2925]/75 mt-2">{product.short_description}</p>
            <p className="text-2xl font-bold text-[#4A2925] mt-4 tabular-nums">
              {formatINR(price)}
            </p>

            <div className="mt-4">
              <p className="text-xs font-bold text-[#4A2925]/75 mb-1.5">Weight</p>
              <div className="flex flex-wrap gap-2">
                {(product.available_weights || ['0.5 KG', '1 KG']).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeight(w)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      weight === w
                        ? 'bg-[#F8C8D8] border-[#4A2925]'
                        : 'bg-white border-[#4A2925]/15'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-bold text-[#4A2925]/75 mb-1.5">Dietary Option</p>
              <div className="flex gap-2">
                {(['Eggless', 'With Egg'] as const).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setEggPreference(pref)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      eggPreference === pref
                        ? 'bg-[#4A2925] text-[#FFF9F2] border-[#4A2925]'
                        : 'bg-white border-[#4A2925]/15'
                    }`}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                addToCart({ product, weight, eggPreference, quantity: 1 });
                onClose();
              }}
              className="w-full py-3 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#6B423D]"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </button>
            <Link
              to={`/product/${product.slug}`}
              onClick={onClose}
              className="block text-center text-xs font-semibold text-[#B88D3E] hover:underline py-1"
            >
              View Full Details &amp; Cake Message &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
