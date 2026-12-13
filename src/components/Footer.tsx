import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useStore } from '../contexts/StoreContext';

export const Footer: React.FC = () => {
  const { settings } = useStore();

  return (
    <footer className="bg-[#4A2925] text-[#FFF9F2] pt-14 pb-8 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <div className="mb-4">
            <BrandLogo showTagline={true} variant="dark" />
          </div>
          <p className="text-sm text-[#FFF9F2]/80 leading-relaxed mt-2">
            Handcrafted luxury cakes, eggless delicacies, and bespoke celebration centerpieces baked fresh every single day.
          </p>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#D6AD60] mb-4">Explore</h4>
          <ul className="space-y-2.5 text-sm text-[#FFF9F2]/85">
            <li><Link to="/shop" className="hover:text-[#F8C8D8]">All Cakes</Link></li>
            <li><Link to="/categories" className="hover:text-[#F8C8D8]">Cake Categories</Link></li>
            <li><Link to="/custom-cake" className="hover:text-[#F8C8D8]">Custom Cake Designer</Link></li>
            <li><Link to="/track-order" className="hover:text-[#F8C8D8]">Track Your Order</Link></li>
            <li><Link to="/about" className="hover:text-[#F8C8D8]">About Us</Link></li>
            <li><Link to="/admin" className="hover:text-[#D6AD60]">Admin Dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#D6AD60] mb-4">Policies</h4>
          <ul className="space-y-2.5 text-sm text-[#FFF9F2]/85">
            <li><Link to="/privacy-policy" className="hover:text-[#F8C8D8]">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-[#F8C8D8]">Terms &amp; Conditions</Link></li>
            <li><Link to="/refund-policy" className="hover:text-[#F8C8D8]">Refund &amp; Cancellation Policy</Link></li>
            <li><Link to="/contact" className="hover:text-[#F8C8D8]">Contact Support</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#D6AD60] mb-4">Visit &amp; Connect</h4>
          <ul className="space-y-3 text-sm text-[#FFF9F2]/85">
            {settings.store_address ? (
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D6AD60] shrink-0 mt-0.5" />
                <span>{settings.store_address}</span>
              </li>
            ) : (
              <li className="text-xs text-[#FFF9F2]/65">
                Store contact details can be set in Admin Dashboard &rarr; Settings.
              </li>
            )}
            {settings.support_phone && (
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D6AD60] shrink-0" />
                <a href={`tel:${settings.support_phone}`} className="hover:text-[#F8C8D8]">
                  {settings.support_phone}
                </a>
              </li>
            )}
            {settings.support_email && (
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#D6AD60] shrink-0" />
                <a href={`mailto:${settings.support_email}`} className="hover:text-[#F8C8D8]">
                  {settings.support_email}
                </a>
              </li>
            )}
            {settings.instagram_handle && (
              <li className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#D6AD60] shrink-0" />
                <span>@{settings.instagram_handle.replace('@', '')}</span>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FFF9F2]/70">
        <p>&copy; {new Date().getFullYear()} {settings.store_name}. All rights reserved.</p>
        <p className="text-[#D6AD60] font-medium">{settings.tagline}</p>
      </div>
    </footer>
  );
};
