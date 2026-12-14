'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { useShop, effectivePrice } from '@/components/ShopProvider';
import { ProductCard } from '@/components/ProductCard';

export default function CollectionPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || '');
  const { loading, categories, products } = useShop();
  const [selectedSub, setSelectedSub] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'new' | 'price_asc' | 'price_desc'>('new');

  const category = categories.find((c) => c.slug === slug);

  const items = useMemo(() => {
    let list = products.filter((p) => p.categorySlug === slug);
    if (selectedSub !== 'all') {
      list = list.filter((p) => p.subCategory === selectedSub);
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    return list;
  }, [products, slug, selectedSub, sortBy]);

  const subCategories = useMemo(() => {
    const set = new Set<string>();
    products.filter((p) => p.categorySlug === slug).forEach((p) => set.add(p.subCategory));
    return Array.from(set);
  }, [products, slug]);

  return (
    <SiteShell>
      {/* Bannière éditoriale Collection */}
      <section className="relative bg-obsidian text-ivory py-12 sm:py-16 px-4 overflow-hidden border-b border-gold/25">
        {category?.imageUrl && (
          <img
            src={category.imageUrl}
            alt={category.name}
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[2px]"
          />
        )}
        <div className="relative max-w-7xl mx-auto space-y-3">
          <Link
            href="/boutique"
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-gold font-semibold hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour à toute la boutique
          </Link>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium">
            {category?.name || 'Collection Élégancy Ndiapaly'}
          </h1>
          <p className="text-xs sm:text-sm text-ivory/75 max-w-2xl leading-relaxed">
            {category?.description || 'Découvrez nos pièces soigneusement sélectionnées chez Nanette MBENGUE.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 w-full flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedSub('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                selectedSub === 'all' ? 'bg-obsidian text-gold' : 'bg-white border border-champagne text-obsidian'
              }`}
            >
              Tous ({products.filter((p) => p.categorySlug === slug).length})
            </button>
            {subCategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSub(sub)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedSub === sub ? 'bg-obsidian text-gold' : 'bg-white border border-champagne text-obsidian'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 bg-white border border-champagne rounded-full px-3 py-1.5 text-xs">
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

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="rounded-2xl bg-champagne/60 aspect-[3/4] animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-champagne">
            <p className="font-editorial text-2xl text-obsidian">Aucune pièce disponible dans cette sélection.</p>
            <Link
              href="/boutique"
              className="inline-block mt-4 px-6 py-2.5 rounded-full bg-obsidian text-ivory text-xs uppercase tracking-wider font-semibold"
            >
              Voir toute la boutique
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </SiteShell>
  );
}
