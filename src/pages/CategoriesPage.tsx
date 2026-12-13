import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { SEO } from '../components/SEO';

export const CategoriesPage: React.FC = () => {
  const { categories } = useStore();

  return (
    <>
      <SEO
        title="Cake Categories"
        description="Explore Birthday, Chocolate, Black Forest, Red Velvet, Pineapple, Wedding, Photo, Designer, Cupcakes, and Anniversary cakes."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Browse By Occasion &amp; Flavour
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            All Cake Categories
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group bg-white rounded-3xl overflow-hidden border border-[#4A2925]/10 hover:shadow-lg transition-all flex flex-col"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#F8C8D8]/20">
                <img
                  src={cat.image_url}
                  alt={cat.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#4A2925] group-hover:text-[#B88D3E]">
                    {cat.name}
                  </h2>
                  <p className="text-sm text-[#4A2925]/75 mt-1.5">{cat.description}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A2925] mt-4">
                  Explore {cat.name} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
};
