import React from 'react';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

export const PrivacyPolicyPage: React.FC = () => {
  const { settings } = useStore();
  return (
    <>
      <SEO title="Privacy Policy" description="Privacy Policy for LELO JI CAKE." />
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-5">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925]">Privacy Policy</h1>
        <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-4 text-sm text-[#4A2925]/85 leading-relaxed">
          <p>
            <strong>{settings.store_name}</strong> respects your privacy. We collect only the contact,
            delivery address, and order details necessary to prepare and deliver your cakes accurately.
          </p>
          <p>
            Customer passwords are protected using salted cryptographic hashing, and online gateway
            transactions (when enabled) are handled directly by certified payment processors without
            storing raw card credentials on our servers.
          </p>
          <p>
            We never sell or rent customer contact information to third parties.
          </p>
        </div>
      </div>
    </>
  );
};

export const TermsPage: React.FC = () => {
  const { settings } = useStore();
  return (
    <>
      <SEO title="Terms & Conditions" description="Terms and Conditions for LELO JI CAKE." />
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-5">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925]">
          Terms &amp; Conditions
        </h1>
        <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-4 text-sm text-[#4A2925]/85 leading-relaxed">
          <p>
            By placing an order on <strong>{settings.store_name}</strong>, you confirm that your
            delivery address, PIN code, and recipient mobile number are accurate.
          </p>
          <p>
            All cakes are freshly baked and handcrafted. Slight artistic variations in piping, floral
            placement, and decorative finishes may occur on custom and designer cakes.
          </p>
          <p>
            Delivery slots represent estimated arrival windows and may adjust slightly during
            festivals or severe weather.
          </p>
        </div>
      </div>
    </>
  );
};

export const RefundPolicyPage: React.FC = () => {
  return (
    <>
      <SEO
        title="Refund & Cancellation Policy"
        description="Refund and Cancellation Policy for LELO JI CAKE."
      />
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-5">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925]">
          Refund &amp; Cancellation Policy
        </h1>
        <div className="bg-white rounded-3xl p-8 border border-[#4A2925]/10 space-y-4 text-sm text-[#4A2925]/85 leading-relaxed">
          <p>
            Standard catalog cake orders may be cancelled at least 12 hours prior to the scheduled
            delivery slot for a full refund.
          </p>
          <p>
            Custom designer and multi-tier wedding cake orders require a minimum of 24 hours advance
            notice for cancellation or rescheduling, as fresh ingredients and toppers are prepared in
            advance.
          </p>
          <p>
            If your order arrives damaged or incorrect, please share photos with your Order ID via
            our Contact page within 2 hours of delivery for immediate resolution.
          </p>
        </div>
      </div>
    </>
  );
};
