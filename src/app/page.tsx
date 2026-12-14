'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, Sparkles, MapPin, ShieldCheck, Truck, Gem } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';
import { useShop } from '@/components/ShopProvider';
import { ProductCard } from '@/components/ProductCard';

const GOOGLE_MAPS_EMBED =
  'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3859.0218053047715!2d-17.459362024891607!3d14.711358985787987!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMTTCsDQyJzQwLjkiTiAxN8KwMjcnMjQuNCJX!5e0!3m2!1sfr!2ssn!4v1797266166853!5m2!1sfr!2ssn';

const MARQUEE_ITEMS = [
  'ÉLÉGANCY NDIAPALY · DAKAR',
  'ROBES & TISSUS D’EXCEPTION',
  'VOILES DE CÉRÉMONIE DUBAÏ KASHKHA',
  'MAROQUINERIE CUIR GRAINÉ',
  'PARFUMS DE PRESTIGE QISSATI',
  'COMMANDES WHATSAPP +221 77 014 87 35',
  'LIVRAISON EXPRESS DAKAR 24H & MONDE',
];

export default function HomePage() {
  const { loading, categories, products, settings } = useShop();

  // Sélection éditoriale curatée : 8 pièces phares seulement sur l'accueil (mélange robes, sacs, parfum, voiles)
  const featured = React.useMemo(() => {
    const picks = products.filter((p) => p.isFeatured);
    return (picks.length >= 8 ? picks : products).slice(0, 8);
  }, [products]);

  const waUrl = `https://wa.me/${settings?.whatsappPhone || '221770148735'}?text=${encodeURIComponent(
    'Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE), je souhaite découvrir vos pièces disponibles.'
  )}`;

  return (
    <SiteShell>
      {/* 1. HERO ÉDITORIAL HAUTE COUTURE */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F0E0D] via-[#1C1814] to-[#0D0C0B] text-ivory">
        <div className="pointer-events-none absolute -top-24 -right-20 w-[460px] h-[460px] rounded-full bg-gold/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-[400px] h-[400px] rounded-full bg-gold/10 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5 sm:space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 backdrop-blur-md border border-gold/40 text-gold text-[10.5px] uppercase tracking-[0.22em] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Maison de Mode · Dakar 2027
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[66px] font-medium leading-[1.02] tracking-tight text-ivory">
              L’élégance commence <span className="italic text-gold">avec vous.</span>
            </h1>

            <p className="text-sm sm:text-base text-ivory/75 max-w-xl leading-relaxed">
              Chez <strong className="text-ivory font-semibold">Nanette MBENGUE</strong> à Sicap Liberté 2, découvrez des robes et tissus haute tenue, des sacs cabas en cuir grainé, des voiles de cérémonie Dubaï Kashkha et des parfums de prestige.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/boutique"
                className="btn-gold-shimmer inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-obsidian text-xs uppercase tracking-[0.16em] font-bold shadow-xl shadow-gold/20"
              >
                Explorer la boutique <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-emerald-400/50 bg-emerald-600/20 backdrop-blur-sm text-emerald-100 text-xs uppercase tracking-[0.14em] font-bold hover:bg-emerald-600 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Commander sur WhatsApp
              </a>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-5 pt-6 border-t border-white/15">
              <div>
                <div className="font-editorial text-xl sm:text-2xl text-gold font-semibold">Dakar 24h</div>
                <div className="text-ivory/60 text-[10.5px] mt-0.5">Livraison & retrait villa</div>
              </div>
              <div>
                <div className="font-editorial text-xl sm:text-2xl text-gold font-semibold">Wave · OM</div>
                <div className="text-ivory/60 text-[10.5px] mt-0.5">Paiement simple & sûr</div>
              </div>
              <div>
                <div className="font-editorial text-xl sm:text-2xl text-gold font-semibold">{products.length || 32} Pièces</div>
                <div className="text-ivory/60 text-[10.5px] mt-0.5">Sélection exclusive</div>
              </div>
            </div>
          </div>

          {/* Composition éditoriale 3 visuels luxe */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-12 gap-3 sm:gap-4 items-stretch">
              <Link
                href="/collections/vetements"
                className="col-span-7 relative rounded-2xl overflow-hidden border border-gold/40 shadow-2xl aspect-[3/4] group"
              >
                <img
                  src="/products/robe-fuchsia-haniqa-luxe.jpg"
                  alt="Robe Signature Haniqa Élégancy Ndiapaly"
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/75 via-transparent to-transparent" />
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-obsidian/75 backdrop-blur-md border border-gold/40 text-gold text-[10px] uppercase tracking-widest font-semibold">
                    Robes & Tissus
                  </span>
                </div>
              </Link>

              <div className="col-span-5 flex flex-col gap-3 sm:gap-4">
                <Link
                  href="/collections/accessoires"
                  className="relative flex-1 rounded-2xl overflow-hidden border border-gold/30 shadow-xl group min-h-[150px]"
                >
                  <img
                    src="/products/luxe-30-voile-dore-champagne.jpg"
                    alt="Voiles de Cérémonie Dubaï Kashkha"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[10px] uppercase tracking-widest text-ivory font-semibold">
                    Voiles Dubaï
                  </div>
                </Link>

                <Link
                  href="/collections/sacs"
                  className="relative flex-1 rounded-2xl overflow-hidden border border-gold/30 shadow-xl group min-h-[150px]"
                >
                  <img
                    src="/products/luxe-24-sac-cabas-beige.jpg"
                    alt="Maroquinerie Cuir Grainé"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[10px] uppercase tracking-widest text-ivory font-semibold">
                    Sacs Cuir
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BANDEAU DÉFILANT LUXE (MARQUEE) */}
      <div className="bg-champagne/90 border-y border-gold/30 py-3 overflow-hidden">
        <div className="animate-marquee flex items-center gap-8 text-[11px] uppercase tracking-[0.24em] font-semibold text-obsidian/80">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((txt, idx) => (
            <span key={idx} className="inline-flex items-center gap-8 whitespace-nowrap">
              <span>{txt}</span>
              <span className="text-gold-dark">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* 3. NOS 4 UNIVERS (LIENS VERS LES PAGES COLLECTIONS DÉDIÉES) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 w-full">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-gold-dark font-semibold">Nos Univers</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-obsidian mt-1">
              Explorez chaque collection
            </h2>
          </div>
          <Link
            href="/boutique"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] font-bold text-gold-dark hover:text-obsidian transition-colors"
          >
            Tout le catalogue <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/collections/${cat.slug}`}
              className="group relative rounded-2xl overflow-hidden aspect-[3/4] border border-champagne hover:border-gold shadow-sm hover:shadow-2xl transition-all duration-500"
            >
              <img
                src={cat.imageUrl}
                alt={cat.name}
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 text-ivory">
                <div className="font-editorial text-xl sm:text-2xl font-semibold leading-tight">{cat.name}</div>
                <div className="text-[10.5px] text-ivory/75 mt-1 line-clamp-1">{cat.subCategories.join(' · ')}</div>
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-gold font-bold mt-2.5 group-hover:translate-x-1 transition-transform">
                  Découvrir <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. SÉLECTION COUPS DE CŒUR (8 PIÈCES PHARES UNIQUEMENT — PAS DE MUR INTERMINABLE) */}
      <section className="bg-white/70 border-y border-champagne/80 py-14 sm:py-16 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-gold-dark font-semibold">Sélection de Nanette</p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-obsidian mt-1">
                Coups de cœur de la saison
              </h2>
            </div>
            <Link
              href="/boutique"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-obsidian text-ivory text-xs uppercase tracking-[0.14em] font-bold hover:bg-gold hover:text-obsidian transition-colors"
            >
              Voir les {products.length || 32} articles <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="rounded-2xl bg-champagne/60 aspect-[3/4] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {featured.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          <div className="text-center mt-10">
            <Link
              href="/boutique"
              className="btn-gold-shimmer inline-flex items-center gap-2 px-8 py-4 rounded-full text-obsidian text-xs uppercase tracking-[0.18em] font-bold shadow-lg"
            >
              Explorer toute la boutique ({products.length || 32} pièces) <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. EXPÉRIENCE TISSU & STYLE + ENGAGEMENTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 w-full">
        <div className="bg-obsidian text-ivory rounded-3xl overflow-hidden grid lg:grid-cols-12 border border-gold/30 shadow-2xl">
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-5">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-gold font-bold">
              <Gem className="w-3.5 h-3.5" /> Concept Exclusif Élégancy Ndiapaly
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight">
              Visualisez le style porté avant d’acheter votre tissu.
            </h2>
            <p className="text-xs sm:text-sm text-ivory/75 leading-relaxed">
              Pour chaque tissu et voile de cérémonie Dubaï disponible chez Nanette MBENGUE, notre fiche produit vous présente d’abord un <strong className="text-gold">exemple du rendu porté</strong>, puis la <strong className="text-ivory">photo réelle du tissu en boutique</strong> en un seul clic. Vous commandez en toute confiance, sur le site ou par WhatsApp.
            </p>
            <div className="grid sm:grid-cols-3 gap-4 pt-3">
              <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
                <ShieldCheck className="w-5 h-5 text-gold mb-2" />
                <div className="text-xs font-bold">Qualité Certifiée</div>
                <div className="text-[11px] text-ivory/65 mt-0.5">Sélection Dubaï, Paris & Dakar</div>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
                <Truck className="w-5 h-5 text-gold mb-2" />
                <div className="text-xs font-bold">Livraison 24h</div>
                <div className="text-[11px] text-ivory/65 mt-0.5">Dakar & envois internationaux</div>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
                <MessageCircle className="w-5 h-5 text-emerald-400 mb-2" />
                <div className="text-xs font-bold">Conseil Direct</div>
                <div className="text-[11px] text-ivory/65 mt-0.5">WhatsApp +221 77 014 87 35</div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[280px]">
            <img
              src="/products/luxe-35-chale-bronze-dentelle.jpg"
              alt="Voile de cérémonie bronze dentelle strass"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* 6. APERÇU LOCALISATION EXACTE & CONTACT */}
      <section className="bg-champagne/60 border-t border-champagne py-14 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.24em] text-gold-dark font-semibold">Showroom Dakar</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-obsidian">
              Rendez-nous visite à Sicap Liberté 2
            </h2>
            <p className="text-xs sm:text-sm text-anthracite/75 leading-relaxed">
              Villa n° 1529, Sicap Liberté 2, Dakar. Retrait gratuit sur place, essayage privé et conseils personnalisés du lundi au samedi de 09h30 à 20h30.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-obsidian text-ivory text-xs uppercase tracking-[0.14em] font-bold hover:bg-gold hover:text-obsidian transition-colors"
              >
                <MapPin className="w-4 h-4" /> Voir nos 3 lignes & itinéraire
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-champagne shadow-lg bg-white h-[300px]">
            <iframe
              title="Localisation précise Élégancy Ndiapaly chez Nanette MBENGUE"
              src={GOOGLE_MAPS_EMBED}
              className="w-full h-full border-0"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
