import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SEO } from '../components/SEO';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const from = (location.state as { from?: string })?.from || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ error: boolean; text: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setMsg({ error: true, text: data.error || 'Invalid credentials.' });
      } else {
        setSession(data.token, data.user);
        navigate(from, { replace: true });
      }
    } catch {
      setMsg({ error: true, text: 'Unable to sign in right now.' });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMsg({ error: !res.ok, text: data.message || data.error });
    } catch {
      setMsg({ error: true, text: 'Could not process request.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SEO title="Login" description="Sign in to your LELO JI CAKE customer account." />
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-5">
          <div className="text-center">
            <h1 className="font-serif text-3xl font-bold text-[#4A2925]">
              {forgotMode ? 'Forgot Password' : 'Welcome Back'}
            </h1>
            <p className="text-xs text-[#4A2925]/70 mt-1">
              {forgotMode
                ? 'Enter your registered email address'
                : 'Sign in to manage orders, saved addresses, and wishlist'}
            </p>
          </div>

          <form onSubmit={forgotMode ? handleForgotPassword : handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold block mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
              />
            </div>

            {!forgotMode && (
              <div>
                <label className="text-xs font-bold block mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
                />
              </div>
            )}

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
              {loading ? 'Please wait...' : forgotMode ? 'Request Reset' : 'Login'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-[#4A2925]/10">
            <button
              type="button"
              onClick={() => {
                setForgotMode((p) => !p);
                setMsg(null);
              }}
              className="font-semibold text-[#B88D3E] hover:underline"
            >
              {forgotMode ? 'Back to Login' : 'Forgot Password?'}
            </button>
            <Link to="/register" className="font-bold text-[#4A2925] hover:underline">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};
