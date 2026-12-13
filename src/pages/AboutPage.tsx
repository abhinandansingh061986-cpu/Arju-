import React from 'react';
import { Link } from 'react-router-dom';
import { Award, ChefHat, Heart } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

export const AboutPage: React.FC = () => {
  const { settings } = useStore();

  return (
    <>
      <SEO
        title="About Us"
        description="Learn the story behind LELO JI CAKE — Har Celebration Mein Mithaas!"
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="text-center space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Our Patisserie Story
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#4A2925]">
            {settings.store_name}
          </h1>
          <p className="text-base text-[#4A2925]/80 max-w-2xl mx-auto">
            {settings.tagline} — Every celebration deserves a centerpiece crafted from pure ingredients, balanced sweetness, and warm hospitality.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-white rounded-3xl p-6 sm:p-10 border border-[#4A2925]/10">
          <img
            src="/src/assets/images/cake_wedding_floral_1796890471094.jpg"
            alt="Handcrafted tier cake at LELO JI CAKE"
            referrerPolicy="no-referrer"
            className="rounded-2xl w-full aspect-[4/3] object-cover"
          />
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#4A2925]">
              Baked Fresh Daily With Love
            </h2>
            <p className="text-sm text-[#4A2925]/80 leading-relaxed">
              From midnight birthday surprises to grand multi-tier wedding receptions, LELO JI CAKE blends classic patisserie technique with flavors cherished across Indian homes—silky Belgian chocolate truffle, floral red velvet, caramelized pineapple, and rich eggless sponges.
            </p>
            <div className="grid grid-cols-3 gap-3 pt-2 text-center">
              <div className="p-3 rounded-2xl bg-[#FFF9F2]">
                <ChefHat className="w-5 h-5 mx-auto text-[#B88D3E]" />
                <p className="text-xs font-bold mt-1">Freshly Baked</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#FFF9F2]">
                <Award className="w-5 h-5 mx-auto text-[#B88D3E]" />
                <p className="text-xs font-bold mt-1">Fine Cocoa</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#FFF9F2]">
                <Heart className="w-5 h-5 mx-auto text-[#B88D3E]" />
                <p className="text-xs font-bold mt-1">100% Eggless Option</p>
              </div>
            </div>
            <Link
              to="/shop"
              className="inline-block px-6 py-3 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
            >
              Explore Our Cakes
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};
