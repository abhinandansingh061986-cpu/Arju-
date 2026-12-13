import React, { useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';

export const WhatsAppWidget: React.FC = () => {
  const { settings } = useStore();
  const [open, setOpen] = useState(false);

  const cleanPhone = (settings.whatsapp_number || '').replace(/[^0-9]/g, '');

  const buildUrl = (message: string) =>
    `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

  const quickTopics = [
    {
      label: 'Ask about cakes',
      text: `Hello ${settings.store_name}! I would like to know more about your cake flavours and availability.`,
    },
    {
      label: 'Custom cake enquiry',
      text: `Hello ${settings.store_name}! I would like to request a custom designer cake.`,
    },
    {
      label: 'Customer support & order help',
      text: `Hello ${settings.store_name}! I need assistance with my cake order.`,
    },
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-72 sm:w-80 rounded-3xl bg-white shadow-2xl border border-[#4A2925]/15 overflow-hidden">
          <div className="bg-[#4A2925] text-[#FFF9F2] px-5 py-4 flex items-center justify-between">
            <div>
              <p className="font-serif font-bold text-base">{settings.store_name}</p>
              <p className="text-[11px] text-[#D6AD60]">WhatsApp Bakery Concierge</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp concierge"
              className="p-1 rounded-full hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2.5 bg-[#FFF9F2]">
            {cleanPhone ? (
              <>
                <p className="text-xs text-[#4A2925]/75">
                  Choose an enquiry topic to open a direct WhatsApp chat:
                </p>
                {quickTopics.map((topic) => (
                  <a
                    key={topic.label}
                    href={buildUrl(topic.text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-[#4A2925]/15 hover:border-[#25D366] text-left text-xs font-semibold text-[#4A2925] transition-colors"
                  >
                    <span>{topic.label}</span>
                    <Send className="w-3.5 h-3.5 text-[#25D366]" />
                  </a>
                ))}
              </>
            ) : (
              <p className="text-xs text-[#4A2925]/75 leading-relaxed">
                WhatsApp number is not configured yet. Store administrators can add it under{' '}
                <strong>Admin Dashboard &rarr; Settings</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="WhatsApp Enquiry"
        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#25D366] text-white shadow-xl hover:scale-105 transition-transform flex items-center justify-center"
      >
        <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" />
      </button>
    </div>
  );
};
