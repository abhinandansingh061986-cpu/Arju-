import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatINR, Order } from '../types/store';
import { useAuth } from '../contexts/AuthContext';
import { SEO } from '../components/SEO';

export const MyOrdersPage: React.FC = () => {
  const { token } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    fetch('/api/account/orders', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setOrders(data || []))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <>
      <SEO title="My Orders" description="View your LELO JI CAKE order history and delivery status." />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="font-serif text-3xl font-bold text-[#4A2925] mb-8">My Orders</h1>
        {loading ? (
          <p className="text-sm text-[#4A2925]/70">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-[#4A2925]/10">
            <p className="text-sm text-[#4A2925]/75 mb-4">You have not placed any orders yet.</p>
            <Link to="/shop" className="px-6 py-2.5 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-bold">
              Shop Cakes
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4A2925]/10 pb-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#B88D3E]">{order.order_number}</p>
                    <p className="text-xs text-[#4A2925]/65">
                      Ordered {new Date(order.created_at).toLocaleDateString()} &middot; Delivery{' '}
                      {order.delivery_date} ({order.delivery_slot})
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="text-[#4A2925]">{order.order_status}</span>
                    <span className="text-base tabular-nums">{formatINR(order.total_amount)}</span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-[#4A2925]/80">
                  {order.items.map((item) => (
                    <p key={item.id}>
                      {item.product_name} ({item.weight}, {item.egg_preference}) &times;{' '}
                      {item.quantity} &mdash;{' '}
                      <span className="tabular-nums">{formatINR(item.line_total)}</span>
                    </p>
                  ))}
                </div>
                <Link
                  to={`/track-order?order=${order.order_number}`}
                  className="inline-block text-xs font-bold text-[#B88D3E] hover:underline"
                >
                  Track Delivery Status &rarr;
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
