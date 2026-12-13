import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Lock, ShieldAlert, Truck } from 'lucide-react';
import { Address, formatINR, getTomorrowDateString, Order, PaymentMethod } from '../types/store';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const TIME_SLOTS = [
  '10:00 AM - 01:00 PM',
  '01:00 PM - 04:00 PM',
  '04:00 PM - 07:00 PM',
  '07:00 PM - 10:00 PM',
  'Midnight (11:30 PM - 12:15 AM)',
];

export const CheckoutPage: React.FC = () => {
  const { items, coupon, subtotal, deliveryCharge, discountAmount, total, clearCart } = useCart();
  const { user, token } = useAuth();
  const { settings } = useStore();

  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(items[0]?.deliveryDate || getTomorrowDateString());
  const [deliverySlot, setDeliverySlot] = useState(TIME_SLOTS[1]);
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [upiReference, setUpiReference] = useState('');

  const [placingOrder, setPlacingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const isGatewayReady = Boolean(
    settings.gateway_configured && settings.razorpay_key_id && settings.payment_gateway_enabled
  );

  useEffect(() => {
    if (user) {
      setFullName((v) => v || user.full_name);
      setMobileNumber((v) => v || user.mobile_number);
      setEmail((v) => v || user.email);
    }
    if (token && user?.role === 'customer') {
      fetch('/api/account/addresses', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => setSavedAddresses(data || []))
        .catch(() => {});
    }
  }, [user, token]);

  const applySavedAddress = (addr: Address) => {
    setFullName(addr.full_name);
    setMobileNumber(addr.mobile_number);
    setAddress(addr.address_line);
    setCity(addr.city);
    setStateName(addr.state);
    setPinCode(addr.pin_code);
  };

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (paymentMethod === 'RAZORPAY' && !isGatewayReady) {
      setErrorMsg('Online Payment Gateway is not configured yet. Please select COD or UPI.');
      return;
    }

    if (paymentMethod === 'UPI' && settings.upi_id && !upiReference.trim()) {
      setErrorMsg('Please enter your UPI Transaction / UTR Reference ID.');
      return;
    }

    setPlacingOrder(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          customer_name: fullName.trim(),
          mobile_number: mobileNumber.trim(),
          email: email.trim(),
          delivery_address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pin_code: pinCode.trim(),
          delivery_date: deliveryDate,
          delivery_slot: deliverySlot,
          order_notes: orderNotes.trim(),
          payment_method: paymentMethod,
          coupon_code: coupon?.code || null,
          upi_reference: upiReference.trim() || null,
          items: items.map((i) => ({
            product_id: i.product.id,
            weight: i.weight,
            flavor: i.flavor,
            egg_preference: i.eggPreference,
            cake_message: i.cakeMessage,
            delivery_date: i.deliveryDate,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.order) {
        throw new Error(data.error || 'Could not place order.');
      }

      const createdOrder: Order = data.order;

      if (paymentMethod === 'RAZORPAY') {
        if (!data.razorpay_order_id) {
          throw new Error('Payment gateway order ID was not issued.');
        }
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Unable to load Razorpay Checkout SDK.');
        }

        const rzp = new window.Razorpay({
          key: settings.razorpay_key_id,
          amount: Math.round(createdOrder.total_amount * 100),
          currency: 'INR',
          name: settings.store_name,
          description: `Order ${createdOrder.order_number}`,
          order_id: data.razorpay_order_id,
          prefill: { name: fullName, email, contact: mobileNumber },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const vRes = await fetch('/api/orders/verify-razorpay', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ order_id: createdOrder.id, ...response }),
            });
            const vData = await vRes.json();
            if (!vRes.ok || !vData.verified) {
              setErrorMsg('Payment signature verification failed. Contact support with your Order ID.');
              return;
            }
            clearCart();
            setConfirmedOrder(vData.order);
          },
        });
        rzp.open();
        setPlacingOrder(false);
        return;
      }

      clearCart();
      setConfirmedOrder(createdOrder);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-[#4A2925]/10 text-center space-y-4">
          <CheckCircle2 className="w-16 h-16 text-emerald-700 mx-auto" />
          <h1 className="font-serif text-3xl font-bold text-[#4A2925]">Order Confirmed!</h1>
          <p className="text-sm text-[#4A2925]/75">
            Thank you for celebrating with <strong>{settings.store_name}</strong>.
          </p>

          <div className="bg-[#FFF9F2] rounded-2xl p-5 text-left text-sm space-y-2 border border-[#4A2925]/10">
            <p>
              <strong>Order ID:</strong>{' '}
              <span className="font-mono font-bold text-[#B88D3E]">{confirmedOrder.order_number}</span>
            </p>
            <p>
              <strong>Delivery:</strong> {confirmedOrder.delivery_date} ({confirmedOrder.delivery_slot})
            </p>
            <p className="tabular-nums">
              <strong>Total Amount:</strong> {formatINR(confirmedOrder.total_amount)}
            </p>
            <p>
              <strong>Payment:</strong> {confirmedOrder.payment_method} ({confirmedOrder.payment_status})
            </p>
            <p>
              <strong>Order Status:</strong> {confirmedOrder.order_status}
            </p>
            {Array.isArray(confirmedOrder.items) && confirmedOrder.items.length > 0 && (
              <div className="pt-3 mt-2 border-t border-[#4A2925]/10 space-y-2">
                <p className="font-bold text-[#4A2925]">Ordered Items:</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-start justify-between gap-3 text-xs text-[#4A2925]/85"
                  >
                    <div>
                      <p className="font-semibold text-[#4A2925]">
                        {item.product_name} &times; {item.quantity}
                      </p>
                      <p className="text-[#4A2925]/65">
                        {item.weight} &middot; {item.flavor} &middot; {item.egg_preference}
                        {item.cake_message ? ` · "${item.cake_message}"` : ''}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatINR(item.line_total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to={`/track-order?order=${confirmedOrder.order_number}`}
              className="px-6 py-3 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
            >
              Track Order
            </Link>
            <Link
              to="/shop"
              className="px-6 py-3 rounded-full border border-[#4A2925] text-[#4A2925] text-xs font-bold"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <SEO title="Checkout" description="Complete your cake delivery details and payment securely." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mb-8">
          Secure Checkout
        </h1>

        {items.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-[#4A2925]/10">
            <p className="text-sm text-[#4A2925]/75 mb-4">Your cart is currently empty.</p>
            <Link to="/shop" className="px-6 py-3 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-bold">
              Shop Cakes
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {savedAddresses.length > 0 && (
                <div className="bg-white rounded-3xl p-5 border border-[#4A2925]/10">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B88D3E] mb-3">
                    Quick Fill Saved Address
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className="px-3.5 py-2 rounded-xl bg-[#FFF9F2] border border-[#4A2925]/15 hover:border-[#4A2925] text-xs font-semibold text-left"
                      >
                        <strong>{addr.label}:</strong> {addr.address_line}, {addr.city}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 space-y-4">
                <h2 className="font-serif text-xl font-bold text-[#4A2925] flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#B88D3E]" /> Delivery Information
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Full Name *</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Mobile Number *</label>
                    <input
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Complete Delivery Address *</label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat No., Building, Street, Landmark"
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">City *</label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">State *</label>
                    <input
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">PIN Code *</label>
                    <input
                      required
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Delivery Date *</label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split('T')[0]}
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Delivery Time Slot *</label>
                    <select
                      value={deliverySlot}
                      onChange={(e) => setDeliverySlot(e.target.value)}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot}>{slot}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Order Notes (Optional)</label>
                  <input
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Gate instructions, surprise call note, candles..."
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 space-y-4">
                <h2 className="font-serif text-xl font-bold text-[#4A2925] flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#B88D3E]" /> Payment Method
                </h2>

                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-4 rounded-2xl border border-[#4A2925]/15 bg-[#FFF9F2] cursor-pointer">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="mt-1 accent-[#4A2925]"
                    />
                    <div>
                      <p className="text-sm font-bold">Cash on Delivery (COD)</p>
                      <p className="text-xs text-[#4A2925]/70">
                        Pay in cash or UPI at the doorstep upon delivery.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-4 rounded-2xl border border-[#4A2925]/15 bg-[#FFF9F2] cursor-pointer">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'UPI'}
                      onChange={() => setPaymentMethod('UPI')}
                      className="mt-1 accent-[#4A2925]"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-bold">UPI Transfer</p>
                      {settings.upi_id ? (
                        <div className="mt-2 space-y-2">
                          <p className="text-xs text-[#4A2925]/80">
                            Transfer <strong>{formatINR(total)}</strong> to UPI ID:{' '}
                            <span className="font-mono font-bold text-[#4A2925] bg-white px-2 py-0.5 rounded">
                              {settings.upi_id}
                            </span>
                          </p>
                          <input
                            value={upiReference}
                            onChange={(e) => setUpiReference(e.target.value)}
                            placeholder="Enter 12-digit UPI UTR / Reference No."
                            className="w-full rounded-xl border border-[#4A2925]/15 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-[#4A2925]/65 mt-1">
                          Store UPI ID can be configured by an admin in Admin Dashboard &rarr; Settings.
                        </p>
                      )}
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-4 rounded-2xl border border-[#4A2925]/15 ${
                      isGatewayReady ? 'bg-[#FFF9F2] cursor-pointer' : 'bg-gray-50 opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      disabled={!isGatewayReady}
                      checked={paymentMethod === 'RAZORPAY'}
                      onChange={() => setPaymentMethod('RAZORPAY')}
                      className="mt-1 accent-[#4A2925]"
                    />
                    <div>
                      <p className="text-sm font-bold">Online Payment Gateway (Cards / Netbanking / UPI)</p>
                      {!isGatewayReady ? (
                        <p className="text-xs text-amber-800 flex items-center gap-1 mt-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Disabled until valid Razorpay credentials are configured in Secrets &amp; Admin Settings.
                        </p>
                      ) : (
                        <p className="text-xs text-[#4A2925]/70">
                          Verified secure checkout powered by Razorpay.
                        </p>
                      )}
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 h-fit space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#4A2925]">Summary</h2>
              <div className="space-y-2 text-xs max-h-48 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.cartKey} className="flex justify-between gap-2 py-1 border-b border-[#4A2925]/10">
                    <span>
                      {item.product.name} ({item.weight}) &times; {item.quantity}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm pt-2 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({coupon?.code})</span>
                    <span>-{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-[#4A2925]/10 pt-3">
                  <span>Total Payable</span>
                  <span>{formatINR(total)}</span>
                </div>
              </div>

              {errorMsg && <p className="text-xs font-bold text-red-600">{errorMsg}</p>}

              <button
                type="submit"
                disabled={placingOrder}
                className="w-full py-3.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D] inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                {placingOrder ? 'Placing Order...' : 'Place Order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
};
