import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Banner,
  Category,
  ContactInquiry,
  Coupon,
  CustomCakeRequest,
  formatINR,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'custom'
  | 'customers'
  | 'marketing'
  | 'reviews'
  | 'settings';

interface DashboardData {
  kpis: {
    totalOrders: number;
    totalRevenue: number;
    totalCustomers: number;
    totalProducts: number;
  };
  orders: Order[];
  products: Product[];
  categories: Category[];
  customers: UserProfile[];
  coupons: Coupon[];
  banners: Banner[];
  reviews: Review[];
  customRequests: CustomCakeRequest[];
  inquiries: ContactInquiry[];
  settings: StoreSettings;
  supabase?: {
    configured: boolean;
    schemaReady: boolean;
    hasServiceRoleKey: boolean;
    projectUrl: string;
    error?: string;
  };
}

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  'pending',
  'awaiting_verification',
  'paid',
  'failed',
  'refunded',
];

export const AdminDashboardPage: React.FC = () => {
  const { token, isAdmin, setAdminToken, signOut } = useAuth();
  const { refreshStore } = useStore();

  const [statusLoading, setStatusLoading] = useState(true);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [hasClaimedPasscode, setHasClaimedPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<DashboardData | null>(null);
  const [feedback, setFeedback] = useState('');

  // Product form state
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    category_id: '',
    short_description: '',
    description: '',
    base_price: '',
    discount_price: '',
    image_url: '/src/assets/images/cake_birthday_pastel_1796890469638.jpg',
    is_best_seller: false,
    is_new_arrival: true,
  });

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Coupon & Banner form state
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discount_type: 'percentage',
    discount_value: '10',
    min_order_amount: '500',
  });
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    badge_text: '',
    cta_text: 'Shop Now',
    cta_link: '/shop',
    image_url: '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg',
  });

  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);

  const checkAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const st = await res.json();
        setHasEnvPasscode(Boolean(st.hasEnvPasscode));
        setHasClaimedPasscode(Boolean(st.hasClaimedPasscode));
      }
    } finally {
      setStatusLoading(false);
    }
  }, [token]);

  const loadDashboard = useCallback(async () => {
    if (!token || !isAdmin) return;
    const res = await fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const d = (await res.json()) as DashboardData;
      setData(d);
      setSettingsForm(d.settings);
      if (!prodForm.category_id && d.categories.length > 0) {
        setProdForm((f) => ({ ...f, category_id: d.categories[0].id }));
      }
    }
  }, [token, isAdmin]);

  useEffect(() => {
    checkAdminStatus();
  }, [checkAdminStatus]);

  useEffect(() => {
    if (isAdmin) loadDashboard();
  }, [isAdmin, loadDashboard]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2500);
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const isBootstrap = !hasEnvPasscode && !hasClaimedPasscode;
    const endpoint = isBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: passcodeInput }),
    });
    const out = await res.json();
    if (!res.ok || !out.token) {
      setAuthError(out.error || 'Authentication failed.');
      return;
    }
    setPasscodeInput('');
    setAdminToken(out.token);
  };

  const handleImageUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: String(reader.result), filename: file.name }),
      });
      const out = await res.json();
      if (res.ok && out.url) {
        setProdForm((f) => ({ ...f, image_url: out.url }));
        showNotice('Product image uploaded.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const payload = {
      name: prodForm.name,
      category_id: prodForm.category_id,
      short_description: prodForm.short_description,
      description: prodForm.description || prodForm.short_description,
      base_price: Number(prodForm.base_price),
      discount_price: prodForm.discount_price ? Number(prodForm.discount_price) : null,
      images: [prodForm.image_url],
      is_best_seller: prodForm.is_best_seller,
      is_new_arrival: prodForm.is_new_arrival,
    };

    const url = editingProdId ? `/api/admin/products/${editingProdId}` : '/api/admin/products';
    const method = editingProdId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setEditingProdId(null);
      setProdForm({
        name: '',
        category_id: data?.categories[0]?.id || '',
        short_description: '',
        description: '',
        base_price: '',
        discount_price: '',
        image_url: '/src/assets/images/cake_birthday_pastel_1796890469638.jpg',
        is_best_seller: false,
        is_new_arrival: true,
      });
      await Promise.all([loadDashboard(), refreshStore()]);
      showNotice(editingProdId ? 'Product updated.' : 'Product added.');
    } else {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not save product.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not remove product.');
      return;
    }
    await Promise.all([loadDashboard(), refreshStore()]);
    showNotice('Product removed.');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !catName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: catName, description: catDesc }),
    });
    if (res.ok) {
      setCatName('');
      setCatDesc('');
      await Promise.all([loadDashboard(), refreshStore()]);
      showNotice('Category added.');
    } else {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not add category.');
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    patch: { order_status?: OrderStatus; payment_status?: PaymentStatus }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not update order.');
      return;
    }
    await loadDashboard();
    showNotice('Order updated.');
  };

  const handleCustomStatusUpdate = async (id: string, status: CustomCakeRequest['status']) => {
    if (!token) return;
    const res = await fetch(`/api/admin/custom-cakes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not update status.');
      return;
    }
    await loadDashboard();
    showNotice('Custom cake status updated.');
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(couponForm),
    });
    if (res.ok) {
      setCouponForm({
        code: '',
        description: '',
        discount_type: 'percentage',
        discount_value: '10',
        min_order_amount: '500',
      });
      await loadDashboard();
      showNotice('Coupon created.');
    } else {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not create coupon.');
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/banners', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(bannerForm),
    });
    if (res.ok) {
      setBannerForm({
        title: '',
        subtitle: '',
        badge_text: '',
        cta_text: 'Shop Now',
        cta_link: '/shop',
        image_url: '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg',
      });
      await Promise.all([loadDashboard(), refreshStore()]);
      showNotice('Homepage banner added.');
    } else {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not add banner.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !settingsForm) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(settingsForm),
    });
    if (res.ok) {
      await Promise.all([loadDashboard(), refreshStore()]);
      showNotice('Store settings saved.');
    } else {
      const errOut = await res.json().catch(() => ({}));
      showNotice(errOut.error || 'Could not save store settings.');
    }
  };

  if (statusLoading) {
    return <div className="py-24 text-center text-[#4A2925]">Loading Admin Portal...</div>;
  }

  if (!isAdmin) {
    const needsSetup = !hasEnvPasscode && !hasClaimedPasscode;
    return (
      <>
        <SEO title="Admin Login" description="Protected LELO JI CAKE Admin Dashboard." />
        <div className="max-w-md mx-auto px-4 py-16">
          <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/15 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#F8C8D8] mx-auto flex items-center justify-center">
                <Lock className="w-6 h-6 text-[#4A2925]" />
              </div>
              <h1 className="font-serif text-2xl font-bold text-[#4A2925]">
                {needsSetup ? 'First-Run Admin Setup' : 'Admin Dashboard Login'}
              </h1>
              <p className="text-xs text-[#4A2925]/70">
                {needsSetup
                  ? 'Set your store administrator passcode to claim and lock this dashboard.'
                  : 'Enter your administrator passcode to access store management.'}
              </p>
            </div>

            <form onSubmit={handleAdminAuth} className="space-y-4">
              <div>
                <label className="text-xs font-bold block mb-1">
                  {needsSetup ? 'Create Admin Passcode (min 6 chars)' : 'Admin Passcode'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
                />
              </div>
              {authError && <p className="text-xs font-bold text-red-600">{authError}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D]"
              >
                {needsSetup ? 'Claim Admin Access' : 'Unlock Dashboard'}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SEO title="Admin Dashboard" description="Manage LELO JI CAKE store operations." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-[#B88D3E]" />
            <div>
              <h1 className="font-serif text-3xl font-bold text-[#4A2925]">Admin Dashboard</h1>
              <p className="text-xs text-[#4A2925]/70">
                Catalog, Orders, Custom Cakes, Coupons, Reviews &amp; Store Settings
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {feedback && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                {feedback}
              </span>
            )}
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2 rounded-full border border-[#4A2925] text-xs font-bold"
            >
              Lock &amp; Logout
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-[#4A2925]/10 pb-4">
          {(
            [
              ['overview', 'Overview'],
              ['products', 'Products & Categories'],
              ['orders', 'Orders'],
              ['custom', 'Custom Cakes'],
              ['customers', 'Customers & Messages'],
              ['marketing', 'Coupons & Banners'],
              ['reviews', 'Reviews'],
              ['settings', 'Website Settings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                tab === id
                  ? 'bg-[#4A2925] text-[#FFF9F2]'
                  : 'bg-white border border-[#4A2925]/15 text-[#4A2925] hover:bg-[#F8C8D8]/30'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {data?.supabase?.configured && (!data.supabase.schemaReady || !data.supabase.hasServiceRoleKey) && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-xs text-amber-950 space-y-1">
            <p className="font-bold">Complete Your Supabase Database Setup</p>
            {!data.supabase.schemaReady && (
              <p>
                1. Open your Supabase SQL Editor and run the <code className="font-mono font-bold">supabase/schema.sql</code> script from this workspace to create all tables, security policies, and initial cakes.
              </p>
            )}
            {!data.supabase.hasServiceRoleKey && (
              <p>
                {data.supabase.schemaReady ? '1.' : '2.'} Add <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> in AI Studio Secrets so the Admin Dashboard can read all orders and update products/settings directly in Supabase.
              </p>
            )}
          </div>
        )}

        {!data ? (
          <p className="text-sm text-[#4A2925]/70">Loading store data...</p>
        ) : (
          <>
            {/* OVERVIEW */}
            {tab === 'overview' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                  <div className="bg-white rounded-2xl p-5 border border-[#4A2925]/10">
                    <p className="text-xs text-[#4A2925]/65 font-semibold">Total Orders</p>
                    <p className="text-3xl font-bold mt-1">{data.kpis.totalOrders}</p>
                  </div>
                  <div className="bg-white rounded-2xl p-5 border border-[#4A2925]/10">
                    <p className="text-xs text-[#4A2925]/65 font-semibold">Total Revenue</p>
                    <p className="text-3xl font-bold mt-1">{formatINR(data.kpis.totalRevenue)}</p>
                  </div>
                  <div className="bg-white rounded-2xl p-5 border border-[#4A2925]/10">
                    <p className="text-xs text-[#4A2925]/65 font-semibold">Total Customers</p>
                    <p className="text-3xl font-bold mt-1">{data.kpis.totalCustomers}</p>
                  </div>
                  <div className="bg-white rounded-2xl p-5 border border-[#4A2925]/10">
                    <p className="text-xs text-[#4A2925]/65 font-semibold">Total Products</p>
                    <p className="text-3xl font-bold mt-1">{data.kpis.totalProducts}</p>
                  </div>
                </div>

                {/* Sales Overview by Status */}
                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-4">
                  <h2 className="font-serif text-xl font-bold">Sales &amp; Fulfillment Overview</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
                    {ORDER_STATUSES.map((st) => {
                      const count = data.orders.filter((o) => o.order_status === st).length;
                      return (
                        <div key={st} className="rounded-2xl bg-[#FFF9F2] p-3.5 border border-[#4A2925]/10">
                          <p className="text-[11px] font-semibold text-[#4A2925]/70">{st}</p>
                          <p className="text-xl font-bold mt-1">{count}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 overflow-x-auto">
                  <h2 className="font-serif text-xl font-bold mb-4">Recent Orders</h2>
                  {data.orders.length === 0 ? (
                    <p className="text-sm text-[#4A2925]/65">No orders placed yet.</p>
                  ) : (
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-[#4A2925]/10 text-[#4A2925]/65">
                          <th className="py-2 pr-4">Order ID</th>
                          <th className="py-2 pr-4">Customer</th>
                          <th className="py-2 pr-4">Amount</th>
                          <th className="py-2 pr-4">Payment</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.orders.slice(0, 8).map((o) => (
                          <tr key={o.id} className="border-b border-[#4A2925]/5">
                            <td className="py-2.5 pr-4 font-mono font-bold text-[#B88D3E]">
                              {o.order_number}
                            </td>
                            <td className="py-2.5 pr-4">{o.customer_name}</td>
                            <td className="py-2.5 pr-4 font-bold">{formatINR(o.total_amount)}</td>
                            <td className="py-2.5 pr-4">
                              {o.payment_method} ({o.payment_status})
                            </td>
                            <td className="py-2.5 font-semibold">{o.order_status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* PRODUCTS & CATEGORIES */}
            {tab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <form
                  onSubmit={handleSaveProduct}
                  className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3 h-fit"
                >
                  <h2 className="font-serif text-xl font-bold">
                    {editingProdId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  <input
                    required
                    placeholder="Cake Name *"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                  <select
                    value={prodForm.category_id}
                    onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Short Description *"
                    value={prodForm.short_description}
                    onChange={(e) => setProdForm({ ...prodForm, short_description: e.target.value })}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={2}
                    placeholder="Full Description"
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      placeholder="Base Price (0.5 KG)"
                      value={prodForm.base_price}
                      onChange={(e) => setProdForm({ ...prodForm, base_price: e.target.value })}
                      className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Discount Price"
                      value={prodForm.discount_price}
                      onChange={(e) => setProdForm({ ...prodForm, discount_price: e.target.value })}
                      className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <input
                      placeholder="Image URL"
                      value={prodForm.image_url}
                      onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                    />
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#B88D3E] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Cake Image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleImageUpload(file);
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex gap-4 text-xs font-semibold">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={prodForm.is_best_seller}
                        onChange={(e) =>
                          setProdForm({ ...prodForm, is_best_seller: e.target.checked })
                        }
                      />
                      Best Seller
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={prodForm.is_new_arrival}
                        onChange={(e) =>
                          setProdForm({ ...prodForm, is_new_arrival: e.target.checked })
                        }
                      />
                      New Arrival
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {editingProdId ? 'Save Changes' : 'Add Product'}
                    </button>
                    {editingProdId && (
                      <button
                        type="button"
                        onClick={() => setEditingProdId(null)}
                        className="px-4 py-2.5 rounded-xl border border-[#4A2925]/20 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3">
                    <h2 className="font-serif text-xl font-bold">Catalog ({data.products.length})</h2>
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                      {data.products.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FFF9F2] border border-[#4A2925]/10"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="w-12 h-12 rounded-xl object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{p.name}</p>
                              <p className="text-xs text-[#4A2925]/70 tabular-nums">
                                {p.category_name} &middot; {formatINR(p.discount_price ?? p.base_price)}{' '}
                                {p.discount_price ? `(MRP ${formatINR(p.base_price)})` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProdId(p.id);
                                setProdForm({
                                  name: p.name,
                                  category_id: p.category_id,
                                  short_description: p.short_description,
                                  description: p.description,
                                  base_price: String(p.base_price),
                                  discount_price: p.discount_price ? String(p.discount_price) : '',
                                  image_url: p.images[0] || '',
                                  is_best_seller: p.is_best_seller,
                                  is_new_arrival: p.is_new_arrival,
                                });
                              }}
                              className="p-2 text-[#4A2925] hover:bg-white rounded-lg"
                              aria-label="Edit product"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="p-2 text-red-600 hover:bg-white rounded-lg"
                              aria-label="Delete product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Categories */}
                  <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-4">
                    <h2 className="font-serif text-xl font-bold">Categories ({data.categories.length})</h2>
                    <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
                      <input
                        required
                        placeholder="Category Name"
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        className="flex-1 min-w-[160px] rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Short Description"
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
                      >
                        Add Category
                      </button>
                    </form>
                    <div className="flex flex-wrap gap-2">
                      {data.categories.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFF9F2] border border-[#4A2925]/10 text-xs font-semibold"
                        >
                          {c.name}
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/categories/${c.id}`, {
                                method: 'DELETE',
                                headers: { Authorization: `Bearer ${token}` },
                              });
                              await Promise.all([loadDashboard(), refreshStore()]);
                            }}
                            className="text-red-600"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ORDERS */}
            {tab === 'orders' && (
              <div className="space-y-4">
                {data.orders.length === 0 ? (
                  <div className="bg-white rounded-3xl p-10 text-center border border-[#4A2925]/10 text-sm text-[#4A2925]/70">
                    No customer orders placed yet.
                  </div>
                ) : (
                  data.orders.map((o) => (
                    <div
                      key={o.id}
                      className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3"
                    >
                      <div className="flex flex-wrap justify-between gap-4 border-b border-[#4A2925]/10 pb-3">
                        <div>
                          <p className="font-mono text-sm font-bold text-[#B88D3E]">{o.order_number}</p>
                          <p className="text-sm font-bold">
                            {o.customer_name} &middot; {o.mobile_number} &middot; {o.email}
                          </p>
                          <p className="text-xs text-[#4A2925]/75">
                            {o.delivery_address}, {o.city}, {o.state} - {o.pin_code}
                          </p>
                          <p className="text-xs text-[#4A2925]/70">
                            Slot: {o.delivery_date} ({o.delivery_slot})
                            {o.upi_reference ? ` · UTR: ${o.upi_reference}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-lg font-bold tabular-nums">
                            {formatINR(o.total_amount)}
                          </span>
                          <select
                            value={o.order_status}
                            onChange={(e) =>
                              handleOrderUpdate(o.id, {
                                order_status: e.target.value as OrderStatus,
                              })
                            }
                            className="rounded-xl border border-[#4A2925]/20 bg-[#FFF9F2] px-3 py-1.5 text-xs font-bold"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                          <select
                            value={o.payment_status}
                            onChange={(e) =>
                              handleOrderUpdate(o.id, {
                                payment_status: e.target.value as PaymentStatus,
                              })
                            }
                            className="rounded-xl border border-[#4A2925]/20 bg-[#FFF9F2] px-3 py-1.5 text-xs font-bold"
                          >
                            {PAYMENT_STATUSES.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="text-xs text-[#4A2925]/80 space-y-1">
                        {o.items.map((item) => (
                          <p key={item.id}>
                            {item.product_name} ({item.weight}, {item.egg_preference}) &times;{' '}
                            {item.quantity}
                            {item.cake_message ? ` — Message: "${item.cake_message}"` : ''}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* CUSTOM CAKES */}
            {tab === 'custom' && (
              <div className="space-y-4">
                {data.customRequests.length === 0 ? (
                  <div className="bg-white rounded-3xl p-10 text-center border border-[#4A2925]/10 text-sm text-[#4A2925]/70">
                    No custom cake enquiries submitted yet.
                  </div>
                ) : (
                  data.customRequests.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 flex flex-col sm:flex-row justify-between gap-4"
                    >
                      <div className="space-y-1 text-sm">
                        <p className="font-bold">
                          {req.customer_name} &middot; {req.mobile_number} &middot; {req.email}
                        </p>
                        <p className="text-xs text-[#4A2925]/80">
                          {req.cake_shape} &middot; {req.flavor} &middot; {req.weight} &middot;{' '}
                          {req.frosting_color} &middot; Delivery: {req.delivery_date}
                        </p>
                        {req.cake_message && (
                          <p className="text-xs text-[#B88D3E]">Message: "{req.cake_message}"</p>
                        )}
                        {req.special_instructions && (
                          <p className="text-xs text-[#4A2925]/70">
                            Notes: {req.special_instructions}
                          </p>
                        )}
                        {req.reference_image_url && (
                          <a
                            href={req.reference_image_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-xs font-bold text-[#B88D3E] underline"
                          >
                            View Uploaded Reference Image &rarr;
                          </a>
                        )}
                      </div>
                      <select
                        value={req.status}
                        onChange={(e) =>
                          handleCustomStatusUpdate(
                            req.id,
                            e.target.value as CustomCakeRequest['status']
                          )
                        }
                        className="h-fit rounded-xl border border-[#4A2925]/20 bg-[#FFF9F2] px-3 py-2 text-xs font-bold"
                      >
                        {['New', 'Quoted', 'Confirmed', 'Completed', 'Cancelled'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* CUSTOMERS & CONTACT MESSAGES */}
            {tab === 'customers' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3">
                  <h2 className="font-serif text-xl font-bold">
                    Registered Customers ({data.customers.length})
                  </h2>
                  {data.customers.length === 0 ? (
                    <p className="text-xs text-[#4A2925]/70">No customers registered yet.</p>
                  ) : (
                    data.customers.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-2xl bg-[#FFF9F2] text-xs flex justify-between"
                      >
                        <div>
                          <p className="font-bold">{c.full_name}</p>
                          <p className="text-[#4A2925]/70">{c.email}</p>
                        </div>
                        <span className="font-semibold">{c.mobile_number}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3">
                  <h2 className="font-serif text-xl font-bold">
                    Contact Inquiries ({data.inquiries.length})
                  </h2>
                  {data.inquiries.length === 0 ? (
                    <p className="text-xs text-[#4A2925]/70">No messages received yet.</p>
                  ) : (
                    data.inquiries.map((inq) => (
                      <div key={inq.id} className="p-3 rounded-2xl bg-[#FFF9F2] text-xs space-y-1">
                        <p className="font-bold">
                          {inq.subject} &mdash; {inq.name} ({inq.email})
                        </p>
                        <p className="text-[#4A2925]/80">{inq.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* COUPONS & BANNERS */}
            {tab === 'marketing' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-4">
                  <h2 className="font-serif text-xl font-bold">Coupon Management</h2>
                  <form onSubmit={handleAddCoupon} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        placeholder="Code (e.g. DIWALI20)"
                        value={couponForm.code}
                        onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs uppercase"
                      />
                      <select
                        value={couponForm.discount_type}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, discount_type: e.target.value })
                        }
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="flat">Flat INR (₹)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        required
                        placeholder="Discount Value"
                        value={couponForm.discount_value}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, discount_value: e.target.value })
                        }
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                      <input
                        type="number"
                        placeholder="Min Order (INR)"
                        value={couponForm.min_order_amount}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, min_order_amount: e.target.value })
                        }
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                    </div>
                    <input
                      placeholder="Description"
                      value={couponForm.description}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, description: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
                    >
                      Create Coupon
                    </button>
                  </form>

                  <div className="space-y-2 pt-2">
                    {data.coupons.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#FFF9F2] text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#B88D3E]">{c.code}</span>
                          <p className="text-[#4A2925]/70">{c.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/coupons/${c.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            await loadDashboard();
                          }}
                          className="text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Homepage Banners */}
                <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-4">
                  <h2 className="font-serif text-xl font-bold">Homepage Banners</h2>
                  <form onSubmit={handleAddBanner} className="space-y-2.5">
                    <input
                      required
                      placeholder="Banner Title *"
                      value={bannerForm.title}
                      onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                    />
                    <input
                      placeholder="Subtitle"
                      value={bannerForm.subtitle}
                      onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Kicker Label"
                        value={bannerForm.badge_text}
                        onChange={(e) =>
                          setBannerForm({ ...bannerForm, badge_text: e.target.value })
                        }
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="CTA Link (/shop)"
                        value={bannerForm.cta_link}
                        onChange={(e) => setBannerForm({ ...bannerForm, cta_link: e.target.value })}
                        className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
                    >
                      Add Banner
                    </button>
                  </form>

                  <div className="space-y-2 pt-2">
                    {data.banners.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#FFF9F2] text-xs"
                      >
                        <div>
                          <p className="font-bold">{b.title}</p>
                          <p className="text-[#4A2925]/70">{b.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/banners/${b.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            await Promise.all([loadDashboard(), refreshStore()]);
                          }}
                          className="text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* REVIEWS */}
            {tab === 'reviews' && (
              <div className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3">
                <h2 className="font-serif text-xl font-bold">Customer Reviews Moderation</h2>
                {data.reviews.length === 0 ? (
                  <p className="text-sm text-[#4A2925]/70">
                    No customer reviews have been submitted yet.
                  </p>
                ) : (
                  data.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#FFF9F2] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          {rev.customer_name} &middot; {rev.rating}/5 &middot; {rev.product_name}
                        </p>
                        <p className="text-[#4A2925]/80 mt-0.5">"{rev.comment}"</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/reviews/${rev.id}`, {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ is_approved: !rev.is_approved }),
                            });
                            await Promise.all([loadDashboard(), refreshStore()]);
                          }}
                          className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${
                            rev.is_approved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-[#4A2925] text-[#FFF9F2]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {rev.is_approved ? 'Approved' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/reviews/${rev.id}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            await Promise.all([loadDashboard(), refreshStore()]);
                          }}
                          className="p-2 text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* WEBSITE SETTINGS */}
            {tab === 'settings' && settingsForm && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 max-w-3xl space-y-4"
              >
                <h2 className="font-serif text-2xl font-bold">Website &amp; WhatsApp Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Store Name</label>
                    <input
                      value={settingsForm.store_name}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, store_name: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Tagline</label>
                    <input
                      value={settingsForm.tagline}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, tagline: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Announcement Bar Text</label>
                  <input
                    value={settingsForm.announcement_text}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, announcement_text: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">
                      WhatsApp Number (with country code, e.g. 9198XXXXXXXX)
                    </label>
                    <input
                      value={settingsForm.whatsapp_number}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })
                      }
                      placeholder="91..."
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Support Phone</label>
                    <input
                      value={settingsForm.support_phone}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, support_phone: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Support Email</label>
                    <input
                      value={settingsForm.support_email}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, support_email: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Store UPI ID</label>
                    <input
                      value={settingsForm.upi_id}
                      onChange={(e) => setSettingsForm({ ...settingsForm, upi_id: e.target.value })}
                      placeholder="merchant@upi"
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Instagram Handle</label>
                    <input
                      value={settingsForm.instagram_handle}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, instagram_handle: e.target.value })
                      }
                      placeholder="@lelojicake"
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Store Address</label>
                    <input
                      value={settingsForm.store_address}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, store_address: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold block mb-1">Free Delivery Threshold (₹)</label>
                    <input
                      type="number"
                      value={settingsForm.free_delivery_threshold}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          free_delivery_threshold: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">Delivery Charge (₹)</label>
                    <input
                      type="number"
                      value={settingsForm.delivery_charge}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          delivery_charge: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-bold pt-1">
                  <input
                    type="checkbox"
                    checked={settingsForm.payment_gateway_enabled}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        payment_gateway_enabled: e.target.checked,
                      })
                    }
                  />
                  Enable Online Payment Gateway (Requires RAZORPAY_KEY_ID &amp; RAZORPAY_KEY_SECRET)
                </label>

                <button
                  type="submit"
                  className="px-7 py-3 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-sm font-bold"
                >
                  Save Website Settings
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </>
  );
};
