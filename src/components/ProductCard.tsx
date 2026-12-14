'use client';

import React from 'react';
import { Heart, MessageCircle, ShoppingBag } from 'lucide-react';
import { useShop, effectivePrice, type PublicProduct } from '@/components/ShopProvider';
import { formatXOF, buildWhatsappProductUrl } from '@/lib/format';

interface ProductCardProps {
  product: PublicProduct;
}

export function ProductCard({ product: p }: ProductCardProps) {
  const { settings, favorites, toggleFavorite, openProduct, addToCart } = useShop();
  const price = effectivePrice(p);
  const isFav = favorites.includes(p.id);
  const soldOut = p.totalStock === 0 || p.status === 'EPUISE';
  const firstVar = p.variants.find((v) => v.stock > 0) || p.variants[0];
  const hasStylePreview = Boolean(p.attributes?.['Présentation']);
  const hasPromo = Boolean(p.promoPrice && p.promoPrice < p.salePrice);
  const discountPct = hasPromo && p.promoPrice ? Math.round(((p.salePrice - p.promoPrice) / p.salePrice) * 100) : 0;

  return (
    <article className="group bg-white rounded-2xl border border-champagne/80 overflow-hidden flex flex-col hover:shadow-2xl hover:shadow-obsidian/10 hover:border-gold/50 transition-all duration-500">
      <div className="relative aspect-[3/4] bg-champagne/30 overflow-hidden">
        <img
          src={p.images[0] || '/brand/logo-elegancy-ndiapaly.svg'}
          alt={p.name}
          loading="lazy"
          onClick={() => openProduct(p)}
          className="w-full h-full object-cover object-top cursor-pointer group-hover:scale-105 transition-transform duration-700 ease-out"
        />

        {/* Badges minimalistes en haut à gauche */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {hasPromo ? (
            <span className="px-2 py-0.5 rounded-full bg-rose-700 text-white text-[9.5px] uppercase tracking-wider font-bold shadow-sm">
              -{discountPct}%
            </span>
          ) : p.isNew ? (
            <span className="px-2 py-0.5 rounded-full bg-obsidian/85 backdrop-blur-sm text-ivory text-[9.5px] uppercase tracking-wider font-semibold">
              Nouveau
            </span>
          ) : null}
          {soldOut && (
            <span className="px-2 py-0.5 rounded-full bg-neutral-900/90 text-amber-300 text-[9.5px] uppercase tracking-wider font-semibold">
              Épuisé
            </span>
          )}
        </div>

        {/* Bouton favori */}
        <button
          type="button"
          onClick={() => toggleFavorite(p.id)}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:scale-110 transition-transform"
          aria-label="Ajouter aux favoris"
        >
          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-600 text-rose-600' : 'text-obsidian'}`} />
        </button>

        {/* Pastille discrète Tissu & Style porté */}
        {hasStylePreview && (
          <div className="absolute bottom-2 left-2 right-2 pointer-events-none">
            <span className="inline-block max-w-full truncate px-2.5 py-0.5 rounded-full bg-obsidian/75 backdrop-blur-md text-gold text-[9px] sm:text-[10px] font-semibold tracking-wide">
              ✦ Style porté · Tissu dispo
            </span>
          </div>
        )}
      </div>

      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="text-[9.5px] uppercase tracking-[0.16em] text-gold-dark font-semibold truncate">
            {p.brand}
          </div>
          <h3
            onClick={() => openProduct(p)}
            className="font-editorial text-base sm:text-lg font-semibold text-obsidian mt-0.5 cursor-pointer hover:text-gold-dark line-clamp-2 leading-snug"
          >
            {p.name}
          </h3>
          <div className="flex flex-wrap items-baseline gap-1.5 mt-1.5">
            <span className="text-xs sm:text-sm font-bold text-obsidian">{formatXOF(price)}</span>
            {hasPromo && (
              <span className="text-[11px] text-anthracite/45 line-through">{formatXOF(p.salePrice)}</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-champagne/60">
          <button
            type="button"
            disabled={soldOut || !firstVar}
            onClick={() => {
              if (p.variants.length > 1) {
                openProduct(p);
              } else if (firstVar) {
                addToCart(p, firstVar, 1);
              }
            }}
            className="py-2 px-2 rounded-xl bg-obsidian text-ivory text-[10.5px] sm:text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-gold hover:text-obsidian disabled:opacity-40 transition-colors"
          >
            <ShoppingBag className="w-3 h-3 shrink-0" />
            <span>{p.variants.length > 1 ? 'Choisir' : 'Panier'}</span>
          </button>
          <a
            href={
              settings && firstVar
                ? buildWhatsappProductUrl({
                    phone: settings.whatsappPhone,
                    productName: p.name,
                    sku: p.sku,
                    variantLabel: `${firstVar.size} · ${firstVar.color}`,
                    quantity: 1,
                    unitPrice: price,
                  })
                : 'https://wa.me/221770148735'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 px-2 rounded-xl bg-emerald-700 text-white text-[10.5px] sm:text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-emerald-800 transition-colors"
          >
            <MessageCircle className="w-3 h-3 shrink-0" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </article>
  );
}
