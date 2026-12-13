import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, XCircle } from 'lucide-react';
import { formatINR, OrderItem, OrderStatus } from '../types/store';
import { SEO } from '../components/SEO';

const STEPS: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Out for Delivery',
  'Delivered',
];

interface TrackedOrder {
  order_number: string;
  customer_name: string;
  delivery_date: string;
  delivery_slot: string;
  city: string;
  state: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: OrderStatus;
  items: OrderItem[];
}

export const TrackOrderPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setTracked(null);

    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_number: orderNumber, mobile_number: mobileNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'No order found.');
      } else {
        setTracked(data);
      }
    } catch {
      setErrorMsg('Unable to check order status right now.');
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = tracked ? STEPS.indexOf(tracked.order_status) : -1;

  return (
    <>
      <SEO title="Track Order" description="Track your LELO JI CAKE order status live." />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Live Delivery Tracker
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            Track Your Order
          </h1>
          <p className="text-sm text-[#4A2925]/70 mt-1">
            Enter your Order ID and registered mobile number.
          </p>
        </div>

        <form
          onSubmit={handleTrack}
          className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8"
        >
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order ID (e.g. LJC-2026-123456)"
            className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
          />
          <input
            required
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="Registered Mobile Number"
            className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm py-2.5 px-4 inline-flex items-center justify-center gap-2 hover:bg-[#6B423D]"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking...' : 'Track Order'}
          </button>
        </form>

        {errorMsg && (
          <div className="bg-red-50 text-red-700 rounded-2xl p-4 text-sm font-semibold text-center">
            {errorMsg}
          </div>
        )}

        {tracked && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 space-y-6">
            <div className="flex flex-wrap justify-between gap-4 border-b border-[#4A2925]/10 pb-4">
              <div>
                <p className="font-mono text-lg font-bold text-[#B88D3E]">{tracked.order_number}</p>
                <p className="text-xs text-[#4A2925]/70">
                  {tracked.customer_name} &middot; {tracked.city}, {tracked.state}
                </p>
                <p className="text-xs text-[#4A2925]/70">
                  Scheduled: {tracked.delivery_date} ({tracked.delivery_slot})
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xl font-bold">{formatINR(tracked.total_amount)}</p>
                <p className="text-xs text-[#4A2925]/70">
                  {tracked.payment_method} &middot; {tracked.payment_status}
                </p>
              </div>
            </div>

            {tracked.order_status === 'Cancelled' ? (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 text-red-700 font-bold text-sm">
                <XCircle className="w-5 h-5" />
                This order has been cancelled.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {STEPS.map((step, i) => {
                  const done = i <= activeIdx;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-2xl border text-center space-y-1.5 ${
                        done
                          ? 'bg-[#F8C8D8]/45 border-[#4A2925] text-[#4A2925]'
                          : 'bg-[#FFF9F2] border-[#4A2925]/10 text-[#4A2925]/45'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-5 h-5 mx-auto ${done ? 'text-[#4A2925]' : 'text-[#4A2925]/25'}`}
                      />
                      <p className="text-xs font-bold">{step}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-1.5 text-xs pt-2 border-t border-[#4A2925]/10">
              <p className="font-bold text-[#4A2925]">Items in Order:</p>
              {tracked.items.map((item, idx) => (
                <p key={idx} className="text-[#4A2925]/80 tabular-nums">
                  {item.product_name} ({item.weight}) &times; {item.quantity} &mdash;{' '}
                  {formatINR(item.line_total)}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
