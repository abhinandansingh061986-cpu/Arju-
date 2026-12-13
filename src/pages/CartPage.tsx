import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { calculateWeightPrice, formatINR } from '../types/store';
import { useCart } from '../contexts/CartContext';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

export const CartPage: React.FC = () => {
  const {
    items,
    coupon,
    subtotal,
    deliveryCharge,
    discountAmount,
    total,
    removeFromCart,
    updateQuantity,
    updateWeight,
    applyCouponCode,
    removeCoupon,
  } = useCart();
  const { settings } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyCouponCode(couponInput);
    setCouponMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput('');
  };

  return (
    <>
      <SEO title="Shopping Cart" description="Review your cake cart and apply coupon codes." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mb-8">
          Your Celebration Cart
        </h1>

        {items.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-[#4A2925]/10 text-center space-y-4">
            <p className="font-serif text-2xl font-bold text-[#4A2925]">Your cart is empty</p>
            <p className="text-sm text-[#4A2925]/70">
              Add freshly baked cakes to start your celebration.
            </p>
            <Link
              to="/shop"
              className="inline-block px-7 py-3 rounded-full bg-[#4A2925] text-[#FFF9F2] text-sm font-bold"
            >
              Browse Cakes
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => {
                const effectiveBase = item.product.discount_price ?? item.product.base_price;
                const unitPrice = calculateWeightPrice(effectiveBase, item.weight);
                return (
                  <div
                    key={item.cartKey}
                    className="bg-white rounded-3xl p-4 sm:p-5 border border-[#4A2925]/10 flex flex-col sm:flex-row gap-4 items-center"
                  >
                    <img
                      src={item.product.images?.[0]}
                      alt={item.product.name}
                      referrerPolicy="no-referrer"
                      className="w-28 h-28 rounded-2xl object-cover shrink-0 bg-[#F8C8D8]/20"
                    />
                    <div className="flex-1 w-full space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/product/${item.product.slug}`}
                            className="font-serif text-lg font-bold text-[#4A2925] hover:text-[#B88D3E]"
                          >
                            {item.product.name}
                          </Link>
                          <p className="text-xs text-[#4A2925]/70">
                            {item.flavor} &middot; {item.eggPreference} &middot; Delivery: {item.deliveryDate}
                          </p>
                          {item.cakeMessage && (
                            <p className="text-xs text-[#B88D3E] font-semibold mt-0.5">
                              Message: "{item.cakeMessage}"
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.cartKey)}
                          aria-label="Remove item"
                          className="p-2 text-red-600 hover:bg-red-50 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={item.weight}
                            onChange={(e) => updateWeight(item.cartKey, e.target.value)}
                            className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-1.5 text-xs font-bold"
                          >
                            {(item.product.available_weights || ['0.5 KG', '1 KG', '1.5 KG', '2 KG']).map(
                              (w) => (
                                <option key={w} value={w}>
                                  {w}
                                </option>
                              )
                            )}
                          </select>

                          <div className="inline-flex items-center rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                              className="p-1.5"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                              className="p-1.5"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <span className="text-lg font-bold text-[#4A2925] tabular-nums">
                          {formatINR(unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 h-fit space-y-5">
              <h2 className="font-serif text-xl font-bold text-[#4A2925]">Order Summary</h2>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label className="text-xs font-bold flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#B88D3E]" /> Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="e.g. MITHAAS10"
                    className="flex-1 rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs uppercase"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    Apply
                  </button>
                </div>
                {couponMsg && (
                  <p className={`text-xs font-semibold ${couponMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                    {couponMsg.text}
                  </p>
                )}
                {coupon && (
                  <div className="flex items-center justify-between text-xs bg-[#F8C8D8]/40 px-3 py-2 rounded-xl">
                    <span className="font-bold">Applied: {coupon.code}</span>
                    <button type="button" onClick={removeCoupon} className="text-red-700 font-bold">
                      Remove
                    </button>
                  </div>
                )}
              </form>

              <div className="space-y-2.5 text-sm border-t border-[#4A2925]/10 pt-4 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#4A2925]/75">Subtotal</span>
                  <span className="font-semibold">{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#4A2925]/75">
                    Delivery Charge {subtotal >= settings.free_delivery_threshold ? '(Free)' : ''}
                  </span>
                  <span className="font-semibold">
                    {deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}
                  </span>
                </div>
                {subtotal < settings.free_delivery_threshold && (
                  <p className="text-[11px] text-[#B88D3E]">
                    Add {formatINR(settings.free_delivery_threshold - subtotal)} more for FREE delivery.
                  </p>
                )}
                <div className="flex justify-between text-lg font-bold border-t border-[#4A2925]/10 pt-3">
                  <span>Final Total</span>
                  <span>{formatINR(total)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="block w-full text-center py-3.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D]"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
