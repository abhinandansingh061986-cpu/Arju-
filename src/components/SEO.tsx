import React, { useEffect } from 'react';

interface SEOProps {
  title: string;
  description: string;
  structuredData?: Record<string, unknown>;
}

export const SEO: React.FC<SEOProps> = ({ title, description, structuredData }) => {
  useEffect(() => {
    const fullTitle = title.includes('LELO JI CAKE') ? title : `${title} | LELO JI CAKE`;
    document.title = fullTitle;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    const existingScript = document.getElementById('ld-json-seo');
    if (existingScript) existingScript.remove();

    if (structuredData) {
      const script = document.createElement('script');
      script.id = 'ld-json-seo';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(structuredData);
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById('ld-json-seo');
      if (s) s.remove();
    };
  }, [title, description, structuredData]);

  return null;
};
