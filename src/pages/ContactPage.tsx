import React, { useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

export const ContactPage: React.FC = () => {
  const { settings } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone, subject, message }),
    });
    if (res.ok) {
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      setStatus('Thank you! Your message has been received by our bakery team.');
    } else {
      setStatus('Unable to send message right now.');
    }
  };

  return (
    <>
      <SEO title="Contact Us" description="Get in touch with LELO JI CAKE for orders and custom inquiries." />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            We Are Here To Help
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            Contact Us
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-5 h-fit">
            <h2 className="font-serif text-2xl font-bold text-[#4A2925]">Bakery Information</h2>
            {settings.store_address && (
              <div className="flex items-start gap-3 text-sm">
                <MapPin className="w-5 h-5 text-[#B88D3E] shrink-0" />
                <span>{settings.store_address}</span>
              </div>
            )}
            {settings.support_phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="w-5 h-5 text-[#B88D3E] shrink-0" />
                <span>{settings.support_phone}</span>
              </div>
            )}
            {settings.support_email && (
              <div className="flex items-center gap-3 text-sm">
                <Mail className="w-5 h-5 text-[#B88D3E] shrink-0" />
                <span>{settings.support_email}</span>
              </div>
            )}
            {!settings.store_address && !settings.support_phone && !settings.support_email && (
              <p className="text-xs text-[#4A2925]/70">
                Store contact phone, email, and address can be configured anytime in{' '}
                <strong>Admin Dashboard &rarr; Settings</strong>.
              </p>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-4"
          >
            <input
              required
              placeholder="Your Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email Address *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
            />
            <input
              placeholder="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Subject *"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
            />
            <textarea
              required
              rows={4}
              placeholder="Your Message *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm"
            >
              Send Message
            </button>
            {status && <p className="text-xs font-bold text-emerald-700">{status}</p>}
          </form>
        </div>
      </div>
    </>
  );
};
