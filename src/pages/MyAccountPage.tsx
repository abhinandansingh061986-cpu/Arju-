import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../contexts/WishlistContext';
import { useStore } from '../contexts/StoreContext';
import { Address } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { SEO } from '../components/SEO';

export const MyAccountPage: React.FC = () => {
  const { user, token, refreshMe, signOut } = useAuth();
  const { wishlistIds } = useWishlist();
  const { products } = useStore();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<'profile' | 'addresses' | 'wishlist' | 'security'>(
    (searchParams.get('tab') as 'profile' | 'addresses' | 'wishlist' | 'security') || 'profile'
  );

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobile, setMobile] = useState(user?.mobile_number || '');
  const [saveMsg, setSaveMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    full_name: '',
    mobile_number: '',
    address_line: '',
    city: '',
    state: '',
    pin_code: '',
  });

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setMobile(user.mobile_number);
    }
  }, [user]);

  const loadAddresses = async () => {
    if (!token || user?.role !== 'customer') return;
    const res = await fetch('/api/account/addresses', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setAddresses(await res.json());
  };

  useEffect(() => {
    loadAddresses();
  }, [token]);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/account/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ full_name: fullName, mobile_number: mobile }),
    });
    if (res.ok) {
      await refreshMe();
      setSaveMsg('Profile updated.');
      setTimeout(() => setSaveMsg(''), 2000);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/account/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    });
    const data = await res.json();
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg('Password changed successfully.');
    } else {
      setPwdMsg(data.error || 'Could not update password.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/account/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newAddr),
    });
    if (res.ok) {
      setNewAddr({
        label: 'Home',
        full_name: '',
        mobile_number: '',
        address_line: '',
        city: '',
        state: '',
        pin_code: '',
      });
      loadAddresses();
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!token) return;
    await fetch(`/api/account/addresses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadAddresses();
  };

  return (
    <>
      <SEO title="My Account" description="Manage your LELO JI CAKE profile, saved addresses, and wishlist." />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#4A2925]">My Account</h1>
            <p className="text-sm text-[#4A2925]/70">{user?.email}</p>
          </div>
          <div className="flex gap-3">
            <Link
              to="/my-orders"
              className="px-5 py-2.5 rounded-full bg-[#F8C8D8] text-[#4A2925] text-xs font-bold whitespace-nowrap shrink-0"
            >
              My Orders
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="px-5 py-2.5 rounded-full border border-[#4A2925] text-[#4A2925] text-xs font-bold whitespace-nowrap shrink-0"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {(['profile', 'addresses', 'wishlist', 'security'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-full text-xs font-bold capitalize whitespace-nowrap shrink-0 ${
                tab === t ? 'bg-[#4A2925] text-[#FFF9F2]' : 'bg-white border border-[#4A2925]/15'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 max-w-lg space-y-4"
          >
            <div>
              <label className="text-xs font-bold block mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Mobile Number</label>
              <input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold">
              Save Changes
            </button>
            {saveMsg && <p className="text-xs font-bold text-emerald-700">{saveMsg}</p>}
          </form>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Saved Addresses</h2>
              {addresses.length === 0 ? (
                <p className="text-sm text-[#4A2925]/70">No saved addresses yet.</p>
              ) : (
                addresses.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white rounded-2xl p-5 border border-[#4A2925]/10 flex justify-between gap-4"
                  >
                    <div className="text-sm space-y-1">
                      <p className="text-xs font-bold text-[#B88D3E] uppercase">{a.label}</p>
                      <p className="font-bold">
                        {a.full_name} &middot; {a.mobile_number}
                      </p>
                      <p className="text-xs text-[#4A2925]/75">
                        {a.address_line}, {a.city}, {a.state} - {a.pin_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(a.id)}
                      className="text-red-600 p-2 h-fit"
                      aria-label="Delete address"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="bg-white rounded-3xl p-6 border border-[#4A2925]/10 space-y-3 h-fit"
            >
              <h3 className="font-serif text-lg font-bold">Add New Address</h3>
              <input
                required
                placeholder="Label (Home / Office)"
                value={newAddr.label}
                onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Recipient Name"
                value={newAddr.full_name}
                onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Mobile Number"
                value={newAddr.mobile_number}
                onChange={(e) => setNewAddr({ ...newAddr, mobile_number: e.target.value })}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Complete Address"
                value={newAddr.address_line}
                onChange={(e) => setNewAddr({ ...newAddr, address_line: e.target.value })}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="City"
                  value={newAddr.city}
                  onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="State"
                  value={newAddr.state}
                  onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                  className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="PIN"
                  value={newAddr.pin_code}
                  onChange={(e) => setNewAddr({ ...newAddr, pin_code: e.target.value })}
                  className="rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold">
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            {wishlistProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 border border-[#4A2925]/10 text-center">
                <p className="text-sm text-[#4A2925]/70">Your wishlist is empty.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {wishlistProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'security' && (
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 max-w-lg space-y-4"
          >
            <h2 className="font-serif text-xl font-bold">Change Password</h2>
            <div>
              <label className="text-xs font-bold block mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] text-xs font-bold">
              Update Password
            </button>
            {pwdMsg && <p className="text-xs font-semibold text-[#B88D3E]">{pwdMsg}</p>}
          </form>
        )}
      </div>
    </>
  );
};
