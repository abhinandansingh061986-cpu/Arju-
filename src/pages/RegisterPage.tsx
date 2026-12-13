import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SEO } from '../components/SEO';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ error: boolean; text: string } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          mobile_number: mobileNumber.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ error: true, text: data.error || 'Registration failed.' });
      } else if (data.requiresEmailConfirmation) {
        setMsg({
          error: false,
          text:
            data.message ||
            'Account created! Please check your email to confirm your address before signing in.',
        });
      } else if (!data.token) {
        setMsg({ error: true, text: data.error || 'Registration failed.' });
      } else {
        setSession(data.token, data.user);
        navigate('/account');
      }
    } catch {
      setMsg({ error: true, text: 'Unable to register right now.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SEO title="Register" description="Create your LELO JI CAKE customer account." />
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-5">
          <div className="text-center">
            <h1 className="font-serif text-3xl font-bold text-[#4A2925]">Create Account</h1>
            <p className="text-xs text-[#4A2925]/70 mt-1">
              Save delivery addresses and track every celebration order
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="text-xs font-bold block mb-1">Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Mobile Number *</label>
              <input
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Password (min 6 characters) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>

            {msg && (
              <p className={`text-xs font-semibold ${msg.error ? 'text-red-600' : 'text-emerald-700'}`}>
                {msg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D]"
            >
              {loading ? 'Creating Account...' : 'Sign Up'}
            </button>
          </form>

          <p className="text-center text-xs pt-2 border-t border-[#4A2925]/10">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#B88D3E] hover:underline">
              Login
            </Link>
          </p>
        </div>
      </div>
    </>
  );
};
