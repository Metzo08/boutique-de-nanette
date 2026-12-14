'use client';

import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Heart } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { useShop, effectivePrice } from '@/components/ShopProvider';
import { ProductCard } from '@/components/ProductCard';

export default function BoutiquePage() {
  const { loading, categories, products, favorites } = useShop();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPromo, setOnlyPromo] = useState(false);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [sortBy, setSortBy] = useState<'new' | 'price_asc' | 'price_desc'>('new');

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (onlyPromo) {
      list = list.filter((p) => Boolean(p.promoPrice && p.promoPrice < p.salePrice));
    }
    if (onlyFavs) {
      list = list.filter((p) => favorites.includes(p.id));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.subCategory.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    return list;
  }, [products, selectedCategory, onlyPromo, onlyFavs, favorites, searchQuery, sortBy]);

  return (
    <SiteShell>
      {/* En-tête éditorial Boutique */}
      <section className="bg-obsidian text-ivory py-10 sm:py-12 px-4 border-b border-gold/25">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-gold font-semibold">Catalogue Complet</p>
            <h1 className="font-editorial text-3xl sm:text-5xl font-medium mt-1">La Boutique Élégancy Ndiapaly</h1>
          </div>
          <p className="text-xs text-ivory/70 max-w-md">
            {filteredProducts.length} pièce(s) disponible(s) en temps réel chez Nanette MBENGUE (Sicap Liberté 2, Dakar).
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 w-full flex-1">
        {/* Barre de recherche & filtres */}
        <div className="bg-white border border-champagne rounded-2xl p-4 mb-8 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-anthracite/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une robe, un sac, un voile, un parfum..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-ivory border border-champagne text-xs sm:text-sm focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyPromo((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  onlyPromo ? 'bg-rose-700 text-white border-rose-700' : 'bg-ivory border-champagne hover:border-gold'
                }`}
              >
                Promotions
              </button>
              <button
                type="button"
                onClick={() => setOnlyFavs((v) => !v)}
                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  onlyFavs ? 'bg-obsidian text-gold border-obsidian' : 'bg-ivory border-champagne hover:border-gold'
                }`}
              >
                <Heart className="w-3.5 h-3.5" /> Favoris ({favorites.length})
              </button>
              <div className="inline-flex items-center gap-1.5 bg-ivory border border-champagne rounded-full px-3 py-1.5 text-xs">
                <SlidersHorizontal className="w-3.5 h-3.5 text-gold-dark" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="bg-transparent focus:outline-none font-medium"
                >
                  <option value="new">Nouveautés</option>
                  <option value="price_asc">Prix croissant</option>
                  <option value="price_desc">Prix décroissant</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                selectedCategory === 'all' ? 'bg-obsidian text-gold' : 'bg-champagne/60 text-obsidian hover:bg-champagne'
              }`}
            >
              Tout ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedCategory === cat.slug
                    ? 'bg-obsidian text-gold'
                    : 'bg-champagne/60 text-obsidian hover:bg-champagne'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="rounded-2xl bg-champagne/60 aspect-[3/4] animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-champagne">
            <p className="font-editorial text-2xl text-obsidian">Aucun article ne correspond à vos filtres.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setOnlyPromo(false);
                setOnlyFavs(false);
              }}
              className="mt-4 px-6 py-2.5 rounded-full bg-obsidian text-ivory text-xs uppercase tracking-wider font-semibold"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </SiteShell>
  );
}
