'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  ShoppingBag,
  Heart,
  MapPin,
  Phone,
  MessageCircle,
  X,
  Plus,
  Minus,
  Check,
  Sparkles,
  ShieldCheck,
  Truck,
  SlidersHorizontal,
  ArrowRight,
  Lock,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { ElegancyLogo } from '@/components/ElegancyLogo';
import type { BoutiqueSettings, CategoryItem, ProductVariantItem, PromotionCode } from '@/lib/types';
import { formatXOF, buildWhatsappProductUrl, buildWhatsappCartUrl } from '@/lib/format';

interface PublicProduct {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  subCategory: string;
  description: string;
  salePrice: number;
  promoPrice: number | null;
  status: 'DISPONIBLE' | 'EPUISE' | 'MASQUE';
  totalStock: number;
  isFeatured: boolean;
  isNew: boolean;
  images: string[];
  attributes: Record<string, string>;
  variants: ProductVariantItem[];
}

interface CartEntry {
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  variantLabel: string;
  unitPrice: number;
  image: string;
  quantity: number;
  maxStock: number;
}

export default function StorefrontApp() {
  const [settings, setSettings] = useState<BoutiqueSettings | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [promotions, setPromotions] = useState<PromotionCode[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtres catalogue
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPromo, setOnlyPromo] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [sortBy, setSortBy] = useState<'new' | 'price_asc' | 'price_desc'>('new');

  // Modale produit
  const [activeProduct, setActiveProduct] = useState<PublicProduct | null>(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [detailQty, setDetailQty] = useState(1);

  // Panier & Favoris
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Tunnel de commande
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromotionCode | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<'LIVRAISON_DAKAR' | 'RETRAIT_BOUTIQUE' | 'LIVRAISON_INTERNATIONALE'>('LIVRAISON_DAKAR');
  const [paymentMethod, setPaymentMethod] = useState<'WAVE' | 'ORANGE_MONEY' | 'PAIEMENT_LIVRAISON' | 'ESPECES_BOUTIQUE' | 'PARTIEL' | 'WHATSAPP'>('WAVE');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{ ref: string; whatsappUrl: string } | null>(null);
  const [orderError, setOrderError] = useState('');

  useEffect(() => {
    fetch('/api/store')
      .then((r) => r.json())
      .then((data) => {
        setSettings(data.settings);
        setCategories(data.categories || []);
        setProducts(data.products || []);
        setPromotions(data.promotions || []);
      })
      .finally(() => setLoading(false));

    try {
      const savedCart = localStorage.getItem('elegancy_cart_v1');
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedFav = localStorage.getItem('elegancy_fav_v1');
      if (savedFav) setFavorites(JSON.parse(savedFav));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('elegancy_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const effectivePrice = (p: PublicProduct, v?: ProductVariantItem) => {
    if (v?.priceOverride && v.priceOverride > 0) return v.priceOverride;
    if (p.promoPrice && p.promoPrice > 0 && p.promoPrice < p.salePrice) return p.promoPrice;
    return p.salePrice;
  };

  const openProduct = (p: PublicProduct) => {
    setActiveProduct(p);
    setActiveImgIdx(0);
    const firstAvailable = p.variants.find((v) => v.stock > 0) || p.variants[0];
    setSelectedVariantId(firstAvailable?.id || '');
    setDetailQty(1);
  };

  const toggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('elegancy_fav_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const addToCart = (product: PublicProduct, variant: ProductVariantItem, qty: number) => {
    if (variant.stock < 1) return;
    const unitPrice = effectivePrice(product, variant);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === product.id && c.variantId === variant.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: Math.min(variant.stock, copy[idx].quantity + qty),
        };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          sku: product.sku,
          variantLabel: `${variant.size} · ${variant.color}`,
          unitPrice,
          image: product.images[0] || '/brand/elegancy-ndiapaly-affiche.jpg',
          quantity: Math.min(variant.stock, qty),
          maxStock: variant.stock,
        },
      ];
    });
    setActiveProduct(null);
    setCartOpen(true);
  };

  const updateCartQty = (productId: string, variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.productId === productId && c.variantId === variantId
            ? { ...c, quantity: Math.min(c.maxStock, c.quantity + delta) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (onlyPromo) {
      list = list.filter((p) => Boolean(p.promoPrice && p.promoPrice < p.salePrice));
    }
    if (onlyNew) {
      list = list.filter((p) => p.isNew);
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
  }, [products, selectedCategory, onlyPromo, onlyNew, searchQuery, sortBy]);

  const cartSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const deliveryFee =
    deliveryMode === 'RETRAIT_BOUTIQUE'
      ? 0
      : deliveryMode === 'LIVRAISON_INTERNATIONALE'
        ? settings?.deliveryFeeInternational || 15000
        : settings?.deliveryFeeDakar || 2000;
  const discountAmount =
    appliedPromo && cartSubtotal >= appliedPromo.minAmount
      ? Math.round((cartSubtotal * appliedPromo.discountPct) / 100)
      : 0;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount) + (cart.length > 0 ? deliveryFee : 0);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    const found = promotions.find((p) => p.code.toUpperCase() === code && p.isActive);
    if (!found) {
      setOrderError('Code promotionnel invalide ou expiré.');
      setAppliedPromo(null);
      return;
    }
    if (cartSubtotal < found.minAmount) {
      setOrderError(`Ce code nécessite un panier minimum de ${formatXOF(found.minAmount)}.`);
      return;
    }
    setOrderError('');
    setAppliedPromo(found);
  };

  const submitOrder = async (viaWhatsapp: boolean) => {
    setOrderError('');
    if (!customerName.trim() || !customerPhone.trim()) {
      setOrderError('Veuillez renseigner votre nom et votre numéro de téléphone.');
      return;
    }
    if (deliveryMode !== 'RETRAIT_BOUTIQUE' && !deliveryAddress.trim()) {
      setOrderError('Veuillez renseigner votre adresse de livraison.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          deliveryAddress: deliveryAddress || 'Retrait boutique Sicap Liberté 2, Villa n° 1529',
          deliveryMode,
          paymentMethod: viaWhatsapp ? 'WHATSAPP' : paymentMethod,
          source: viaWhatsapp ? 'WHATSAPP' : 'SITE_WEB',
          promoCode: appliedPromo?.code,
          notes: orderNotes,
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderError(data.error || 'Impossible de valider la commande.');
        return;
      }
      setOrderSuccess({ ref: data.order.reference, whatsappUrl: data.whatsappUrl });
      setCart([]);
      setAppliedPromo(null);
      if (viaWhatsapp && data.whatsappUrl) {
        window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setOrderError('Erreur réseau lors de l’envoi de la commande.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDirectUrl = settings
    ? `https://wa.me/${settings.whatsappPhone}?text=${encodeURIComponent(
        'Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE), je souhaite obtenir des informations sur vos collections.'
      )}`
    : '#';

  return (
    <div className="min-h-screen bg-ivory text-anthracite flex flex-col">
      {/* Barre supérieure promotionnelle */}
      <div className="bg-obsidian text-ivory text-[11px] sm:text-xs py-2 px-4 text-center tracking-wide">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span>{settings?.promoBanner || 'Livraison express Dakar 24h · Sicap Liberté 2, Villa n° 1529 · Code -10% : NANETTE10'}</span>
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-gold font-semibold hover:underline"
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Boutique
          </a>
        </div>
      </div>

      {/* Navigation principale */}
      <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur-md border-b border-champagne">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setOnlyPromo(false);
              setOnlyNew(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left group"
          >
            <ElegancyLogo compact />
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-xs uppercase tracking-[0.16em] font-medium">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setOnlyPromo(false);
                setOnlyNew(true);
                document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-gold-dark transition-colors"
            >
              Nouveautés
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setOnlyPromo(false);
                  setOnlyNew(false);
                  document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`hover:text-gold-dark transition-colors ${
                  selectedCategory === cat.slug ? 'text-gold-dark font-semibold' : ''
                }`}
              >
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setOnlyPromo(true);
                setOnlyNew(false);
                document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-rose-700 hover:text-rose-900 font-semibold transition-colors"
            >
              Promotions
            </button>
            <button
              type="button"
              onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-gold-dark transition-colors"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-obsidian/20 text-[11px] font-semibold uppercase tracking-wider hover:bg-obsidian hover:text-ivory transition-colors"
              title="Administration & ERP Commercial"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gestion</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setCartOpen(true);
                setOrderSuccess(null);
              }}
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-obsidian text-ivory text-xs font-semibold hover:bg-anthracite transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-gold" />
              <span className="hidden sm:inline">Panier</span>
              {cart.length > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-gold text-obsidian text-[11px] font-bold flex items-center justify-center">
                  {cart.reduce((s, c) => s + c.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section Editorial Haute Couture 2027 */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#111111] via-[#1B1714] to-[#0E0D0C] text-ivory">
        <div className="pointer-events-none absolute -top-28 -right-24 w-[480px] h-[480px] rounded-full bg-gold/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-gold/10 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 backdrop-blur-md border border-gold/40 text-gold text-[11px] uppercase tracking-[0.22em] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Maison de Mode · Collection 2026 / 2027
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[64px] font-medium leading-[1.03] tracking-tight text-ivory">
              L’élégance commence <span className="italic text-gold">avec vous.</span>
            </h1>

            <p className="text-sm sm:text-base text-ivory/75 max-w-xl leading-relaxed">
              Chez <strong className="text-ivory font-semibold">Nanette MBENGUE</strong> à Sicap Liberté 2, découvrez nos robes et tissus d’exception, sacs en cuir grainé, pochettes signature, voiles de cérémonie Dubaï Kashkha et parfums de prestige.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-obsidian text-xs uppercase tracking-[0.16em] font-bold hover:bg-ivory transition-colors shadow-lg shadow-gold/15"
              >
                Découvrir la collection <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-emerald-400/50 bg-emerald-600/20 backdrop-blur-sm text-emerald-100 text-xs uppercase tracking-[0.14em] font-bold hover:bg-emerald-600 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp : +221 77 014 87 35
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/15 text-xs">
              <div>
                <div className="font-editorial text-2xl text-gold font-semibold">Dakar 24h</div>
                <div className="text-ivory/65 text-[11px] mt-0.5">Livraison & retrait Villa 1529</div>
              </div>
              <div>
                <div className="font-editorial text-2xl text-gold font-semibold">Wave · OM</div>
                <div className="text-ivory/65 text-[11px] mt-0.5">Paiement mobile & espèces</div>
              </div>
              <div>
                <div className="font-editorial text-2xl text-gold font-semibold">Sur-Mesure</div>
                <div className="text-ivory/65 text-[11px] mt-0.5">Tissus & pièces sélectionnées</div>
              </div>
            </div>
          </div>

          {/* Composition éditoriale 3 visuels haute couture */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
              <div className="col-span-7 relative rounded-2xl overflow-hidden border border-gold/40 shadow-2xl aspect-[3/4] group">
                <img
                  src="/products/robe-fuchsia-haniqa-luxe.jpg"
                  alt="Robe Signature Élégancy Ndiapaly"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-transparent" />
                <div className="absolute bottom-3.5 left-3.5 right-3.5">
                  <span className="inline-block px-2.5 py-1 rounded-full bg-obsidian/75 backdrop-blur-md border border-gold/40 text-gold text-[10px] uppercase tracking-widest font-semibold">
                    Pièce Signature · Haniqa
                  </span>
                </div>
              </div>

              <div className="col-span-5 flex flex-col gap-3.5 sm:gap-4">
                <div className="relative flex-1 rounded-2xl overflow-hidden border border-gold/30 shadow-xl group min-h-[160px]">
                  <img
                    src="/products/luxe-30-voile-dore-champagne.jpg"
                    alt="Voile de Cérémonie Dubaï Kashkha"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[10px] uppercase tracking-widest text-ivory font-semibold">
                    Voiles Dubaï
                  </div>
                </div>

                <div className="relative flex-1 rounded-2xl overflow-hidden border border-gold/30 shadow-xl group min-h-[160px]">
                  <img
                    src="/products/luxe-24-sac-cabas-beige.jpg"
                    alt="Maroquinerie Cuir Grainé Élégancy Ndiapaly"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[10px] uppercase tracking-widest text-ivory font-semibold">
                    Maroquinerie Cuir
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Univers / Catégories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-gold-dark font-semibold">Nos Univers</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-obsidian mt-1">
              Explorez les collections
            </h2>
          </div>
          <p className="text-xs text-anthracite/70 max-w-md">
            Stock actualisé en temps réel depuis la boutique de Sicap Liberté 2, Villa n° 1529.
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.slug);
                setOnlyPromo(false);
                setOnlyNew(false);
                document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`group relative rounded-2xl overflow-hidden aspect-[4/5] text-left border transition-all ${
                selectedCategory === cat.slug ? 'border-gold ring-2 ring-gold/40' : 'border-champagne'
              }`}
            >
              <img
                src={cat.imageUrl}
                alt={cat.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/25 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-4 text-ivory">
                <div className="font-editorial text-xl font-semibold leading-tight">{cat.name}</div>
                <div className="text-[11px] text-ivory/75 mt-0.5 line-clamp-1">{cat.subCategories.join(' · ')}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Catalogue filtrable */}
      <section id="catalogue" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 w-full flex-1">
        <div className="bg-champagne/60 border border-champagne rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-anthracite/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une robe, un sac, un parfum, une marque..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-champagne text-sm focus:outline-none focus:border-gold"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyPromo((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  onlyPromo ? 'bg-obsidian text-ivory border-obsidian' : 'bg-white border-champagne hover:border-gold'
                }`}
              >
                Promotions
              </button>
              <button
                type="button"
                onClick={() => setOnlyNew((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  onlyNew ? 'bg-obsidian text-ivory border-obsidian' : 'bg-white border-champagne hover:border-gold'
                }`}
              >
                Nouveautés
              </button>
              <div className="inline-flex items-center gap-1.5 bg-white border border-champagne rounded-full px-3 py-1.5 text-xs">
                <SlidersHorizontal className="w-3.5 h-3.5 text-gold-dark" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'new' | 'price_asc' | 'price_desc')}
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                selectedCategory === 'all' ? 'bg-obsidian text-ivory' : 'bg-white/80 hover:bg-white'
              }`}
            >
              Toute la collection ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  selectedCategory === cat.slug ? 'bg-obsidian text-ivory' : 'bg-white/80 hover:bg-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="rounded-2xl bg-champagne/60 h-96 animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-champagne">
            <p className="font-editorial text-2xl text-obsidian">Aucun article ne correspond à votre recherche.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setOnlyPromo(false);
                setOnlyNew(false);
              }}
              className="mt-4 px-5 py-2.5 rounded-full bg-obsidian text-ivory text-xs uppercase tracking-wider font-semibold"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((p) => {
              const price = effectivePrice(p);
              const isFav = favorites.includes(p.id);
              const soldOut = p.totalStock === 0 || p.status === 'EPUISE';
              const firstVar = p.variants.find((v) => v.stock > 0) || p.variants[0];
              return (
                <article
                  key={p.id}
                  className="group bg-white rounded-2xl border border-champagne overflow-hidden flex flex-col hover:shadow-xl hover:border-gold/50 transition-all duration-300"
                >
                  <div className="relative aspect-[4/5] bg-champagne/40 overflow-hidden">
                    <img
                      src={p.images[0] || '/brand/elegancy-ndiapaly-affiche.jpg'}
                      alt={p.name}
                      onClick={() => openProduct(p)}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                      {p.isNew && (
                        <span className="px-2.5 py-1 rounded-full bg-obsidian/90 text-ivory text-[10px] uppercase tracking-wider font-semibold">
                          Nouveau
                        </span>
                      )}
                      {p.promoPrice && p.promoPrice < p.salePrice && (
                        <span className="px-2.5 py-1 rounded-full bg-rose-700 text-white text-[10px] uppercase tracking-wider font-semibold">
                          Promo
                        </span>
                      )}
                      {soldOut && (
                        <span className="px-2.5 py-1 rounded-full bg-neutral-900/90 text-amber-300 text-[10px] uppercase tracking-wider font-semibold">
                          Épuisé
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(p.id)}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center shadow hover:scale-105 transition"
                      aria-label="Ajouter aux favoris"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-600 text-rose-600' : 'text-obsidian'}`} />
                    </button>
                    {Boolean(p.attributes?.['Présentation']) && (
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 pointer-events-none">
                        <span className="inline-block px-2.5 py-1 rounded-full bg-obsidian/80 backdrop-blur-sm text-gold text-[10px] font-semibold tracking-wide">
                          ✦ Exemple de style · Tissu disponible
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.18em] text-gold-dark font-semibold">
                        {p.brand} · {p.subCategory}
                      </div>
                      <h3
                        onClick={() => openProduct(p)}
                        className="font-editorial text-xl font-semibold text-obsidian mt-1 cursor-pointer hover:text-gold-dark line-clamp-2 leading-snug"
                      >
                        {p.name}
                      </h3>
                      <div className="flex items-baseline gap-2 mt-2">
                        <span className="text-sm font-bold text-obsidian">{formatXOF(price)}</span>
                        {p.promoPrice && p.promoPrice < p.salePrice && (
                          <span className="text-xs text-anthracite/50 line-through">{formatXOF(p.salePrice)}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-anthracite/60 mt-1">
                        {soldOut
                          ? 'Rupture temporaire'
                          : `${p.variants.map((v) => v.size).filter((v, i, a) => a.indexOf(v) === i).join(' · ')} · ${p.totalStock} en stock`}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-champagne/70">
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => openProduct(p)}
                        className="py-2 px-2.5 rounded-xl bg-obsidian text-ivory text-[11px] font-semibold hover:bg-anthracite disabled:opacity-40 transition-colors"
                      >
                        Choisir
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
                            : '#'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-2.5 rounded-xl bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-emerald-800 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Engagements, Contact & Carte Google Maps */}
      <section id="contact" className="bg-champagne/65 border-t border-champagne py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-gold-dark font-semibold">Contact & Localisation</p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-obsidian mt-1">
                Visiter Élégancy Ndiapaly chez Nanette MBENGUE
              </h2>
            </div>
            <p className="text-xs text-anthracite/75 max-w-md">
              Trois lignes directes dédiées pour vos commandes WhatsApp, vos conseils personnalisés et vos livraisons à Dakar ou à l’international.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            {/* 3 lignes téléphoniques + adresse */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="bg-white rounded-2xl p-5 border border-emerald-200 shadow-sm flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-widest text-emerald-700 font-bold">
                    Commandes WhatsApp & Boutique en ligne
                  </div>
                  <a
                    href="https://wa.me/221770148735"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-editorial text-2xl font-semibold text-obsidian hover:text-emerald-700 transition-colors block mt-0.5"
                  >
                    +221 77 014 87 35
                  </a>
                  <p className="text-xs text-anthracite/70 mt-1">
                    Validation instantanée de vos commandes, disponibilités tailles et paiements Wave / Orange Money.
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-champagne shadow-sm flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-obsidian text-gold flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-widest text-gold-dark font-bold">
                    Service Client, Conseils & Essayage Privé
                  </div>
                  <a
                    href="tel:+221775160467"
                    className="font-editorial text-2xl font-semibold text-obsidian hover:text-gold-dark transition-colors block mt-0.5"
                  >
                    +221 77 516 04 67
                  </a>
                  <p className="text-xs text-anthracite/70 mt-1">
                    Rendez-vous essayage à la villa, conseils tissus de cérémonie et réservations clientes.
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-champagne shadow-sm flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-champagne text-obsidian flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5 text-gold-dark" />
                </div>
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-widest text-gold-dark font-bold">
                    Livraisons Dakar, International & Partenariats
                  </div>
                  <a
                    href="tel:+221775399991"
                    className="font-editorial text-2xl font-semibold text-obsidian hover:text-gold-dark transition-colors block mt-0.5"
                  >
                    +221 77 539 99 91
                  </a>
                  <p className="text-xs text-anthracite/70 mt-1">
                    Suivi des livreurs à Dakar (24h), expéditions Europe / Amérique / Afrique et commandes en gros.
                  </p>
                </div>
              </div>

              <div className="bg-obsidian text-ivory rounded-2xl p-5 border border-gold/30 flex items-start gap-4">
                <MapPin className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-ivory text-sm">Sicap Liberté 2, Villa n° 1529, Dakar, Sénégal</div>
                  <div className="inline-flex items-center gap-1.5 text-ivory/70">
                    <Clock className="w-3.5 h-3.5 text-gold" /> Lundi à Samedi : 09h30 – 20h30 · Retrait gratuit sur place
                  </div>
                </div>
              </div>
            </div>

            {/* Carte Google Maps interactive */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne shadow-sm overflow-hidden flex flex-col min-h-[380px]">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-champagne bg-ivory/70">
                <div className="flex items-center gap-2 text-xs font-semibold text-obsidian">
                  <MapPin className="w-4 h-4 text-gold-dark" />
                  <span>Localisation exacte · Sicap Liberté 2, Villa n° 1529, Dakar</span>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Sicap+Libert%C3%A9+2,+Dakar,+S%C3%A9n%C3%A9gal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-gold-dark hover:underline"
                >
                  Itinéraire Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                title="Localisation Élégancy Ndiapaly chez Nanette MBENGUE - Sicap Liberté 2, Villa n° 1529, Dakar"
                src="https://maps.google.com/maps?q=Sicap%20Libert%C3%A9%202,%20Dakar,%20S%C3%A9n%C3%A9gal&t=&z=16&ie=UTF8&iwloc=&output=embed"
                className="w-full flex-1 min-h-[340px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-obsidian text-ivory/80 py-12 px-4 border-t border-gold/20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs">
          <div className="space-y-2.5">
            <ElegancyLogo variant="light" compact />
            <p className="text-ivory/60">
              Sicap Liberté 2, Villa n° 1529, Dakar, Sénégal · Commandes WhatsApp : +221 77 014 87 35
            </p>
            <p className="text-ivory/50 text-[11px]">
              Service Client : +221 77 516 04 67 · Livraisons & Partenariats : +221 77 539 99 91
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline font-semibold"
            >
              <MessageCircle className="w-4 h-4" /> Commander sur WhatsApp
            </a>
            <Link href="/admin" className="text-gold hover:underline font-semibold">
              Espace Gestion & ERP
            </Link>
          </div>
        </div>
      </footer>

      {/* Bouton flottant WhatsApp */}
      <a
        href={whatsappDirectUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 text-white shadow-2xl hover:bg-emerald-700 transition-transform hover:scale-105 text-xs font-bold"
      >
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">Commander par WhatsApp</span>
      </a>

      {/* MODALE FICHE PRODUIT DÉTAILLÉE */}
      {activeProduct && (() => {
        const currentVariant =
          activeProduct.variants.find((v) => v.id === selectedVariantId) || activeProduct.variants[0];
        const unitPrice = effectivePrice(activeProduct, currentVariant);
        const outOfStock = !currentVariant || currentVariant.stock <= 0;
        const waUrl = settings && currentVariant
          ? buildWhatsappProductUrl({
              phone: settings.whatsappPhone,
              productName: activeProduct.name,
              sku: activeProduct.sku,
              variantLabel: `${currentVariant.size} · ${currentVariant.color}`,
              quantity: detailQty,
              unitPrice,
            })
          : '#';

        return (
          <div
            className="fixed inset-0 z-50 bg-obsidian/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveProduct(null);
            }}
          >
            <div className="bg-ivory rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl grid md:grid-cols-2 my-auto border border-champagne">
              <div className="bg-champagne/40 p-4 flex flex-col gap-3">
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-white">
                  <img
                    src={activeProduct.images[activeImgIdx] || activeProduct.images[0]}
                    alt={activeProduct.name}
                    className="w-full h-full object-cover"
                  />
                  {Boolean(activeProduct.attributes?.['Présentation']) && (
                    <div className="absolute bottom-3 left-3 right-3">
                      <span className="inline-block px-3 py-1.5 rounded-full bg-obsidian/85 backdrop-blur-sm text-gold text-[11px] font-semibold tracking-wide shadow">
                        {activeImgIdx === 0
                          ? '✦ Inspiration tenue : exemple de style que ce tissu peut donner'
                          : 'Tissu réel disponible en boutique (Sicap Liberté 2)'}
                      </span>
                    </div>
                  )}
                </div>
                {activeProduct.images.length > 1 && (
                  <div className="flex gap-2.5">
                    {activeProduct.images.map((img, i) => (
                      <button
                        key={img}
                        type="button"
                        onClick={() => setActiveImgIdx(i)}
                        className={`flex flex-col items-center gap-1 p-1 rounded-xl border-2 transition ${
                          activeImgIdx === i ? 'border-gold bg-white' : 'border-transparent hover:border-champagne'
                        }`}
                      >
                        <img src={img} alt="" className="w-16 h-16 rounded-lg object-cover" />
                        {Boolean(activeProduct.attributes?.['Présentation']) && (
                          <span className="text-[10px] font-semibold text-obsidian">
                            {i === 0 ? 'Style porté' : 'Tissu réel'}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.2em] text-gold-dark font-semibold">
                      {activeProduct.brand} · Réf. {activeProduct.sku}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveProduct(null)}
                      className="p-1 rounded-full hover:bg-champagne"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <h2 className="font-editorial text-3xl font-semibold text-obsidian mt-1">{activeProduct.name}</h2>
                  {Boolean(activeProduct.attributes?.['Présentation']) && (
                    <div className="mt-3 rounded-xl bg-champagne/60 border border-gold/40 px-3.5 py-2.5 text-xs text-obsidian leading-relaxed">
                      <span className="font-semibold text-gold-dark">Rendu du tissu et inspiration style :</span> la photo portée illustre le style élégant que ce tissu disponible en boutique peut donner. Cliquez sur la vignette <span className="font-semibold">« Tissu réel »</span> pour visualiser l’article original pris en boutique.
                    </div>
                  )}
                  <div className="flex items-baseline gap-3 mt-3">
                    <span className="text-xl font-bold text-obsidian">{formatXOF(unitPrice)}</span>
                    {activeProduct.promoPrice && activeProduct.promoPrice < activeProduct.salePrice && (
                      <span className="text-sm text-anthracite/50 line-through">{formatXOF(activeProduct.salePrice)}</span>
                    )}
                  </div>
                  <p className="text-sm text-anthracite/80 mt-3 leading-relaxed">{activeProduct.description}</p>

                  {Object.keys(activeProduct.attributes || {}).length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs bg-champagne/50 p-3 rounded-xl">
                      {Object.entries(activeProduct.attributes).map(([k, v]) => (
                        <div key={k}>
                          <span className="text-anthracite/60">{k} : </span>
                          <span className="font-semibold text-obsidian">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-obsidian mb-2">
                      Choisir taille & couleur
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeProduct.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(v.id);
                            setDetailQty(1);
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            selectedVariantId === v.id
                              ? 'bg-obsidian text-ivory border-obsidian'
                              : v.stock === 0
                                ? 'bg-neutral-100 text-neutral-400 border-neutral-200 line-through'
                                : 'bg-white border-champagne hover:border-gold'
                          }`}
                        >
                          {v.size} · {v.color} ({v.stock})
                        </button>
                      ))}
                    </div>
                  </div>

                  {!outOfStock && (
                    <div className="mt-4 flex items-center gap-3">
                      <span className="text-xs font-semibold">Quantité :</span>
                      <div className="inline-flex items-center border border-champagne rounded-full bg-white">
                        <button
                          type="button"
                          onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                          className="p-2 hover:text-gold-dark"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-bold">{detailQty}</span>
                        <button
                          type="button"
                          onClick={() => setDetailQty((q) => Math.min(currentVariant.stock, q + 1))}
                          className="p-2 hover:text-gold-dark"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-xs text-emerald-700 font-medium">
                        {currentVariant.stock} disponible(s)
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-4 border-t border-champagne">
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => currentVariant && addToCart(activeProduct, currentVariant, detailQty)}
                    className="w-full py-3.5 rounded-xl bg-obsidian text-ivory text-xs uppercase tracking-[0.14em] font-bold hover:bg-anthracite disabled:opacity-40 transition-colors"
                  >
                    {outOfStock ? 'Rupture de stock' : `Ajouter au panier · ${formatXOF(unitPrice * detailQty)}`}
                  </button>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-xs uppercase tracking-[0.14em] font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" /> Commander sur WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TIROIR PANIER & COMMANDE (WEB + WHATSAPP) */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-ivory h-full overflow-y-auto p-6 flex flex-col justify-between shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-champagne pb-4">
                <h2 className="font-editorial text-2xl font-semibold text-obsidian">Votre Panier</h2>
                <button type="button" onClick={() => setCartOpen(false)} className="p-1 rounded-full hover:bg-champagne">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {orderSuccess ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <h3 className="font-editorial text-2xl font-semibold text-emerald-900">
                    Commande {orderSuccess.ref} enregistrée
                  </h3>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    Votre commande a été transmise à la boutique Élégancy Ndiapaly (Sicap Liberté 2, Villa n° 1529). Vous pouvez confirmer directement sur WhatsApp avec Nanette MBENGUE.
                  </p>
                  <a
                    href={orderSuccess.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-800"
                  >
                    <MessageCircle className="w-4 h-4" /> Confirmer sur WhatsApp
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <p className="text-sm text-anthracite/70 text-center py-12">
                  Votre panier est vide. Découvrez nos collections pour ajouter vos coups de cœur.
                </p>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div key={`${item.productId}-${item.variantId}`} className="flex gap-3 bg-white p-3 rounded-xl border border-champagne">
                        <img src={item.image} alt={item.productName} className="w-16 h-20 rounded-lg object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-obsidian truncate">{item.productName}</div>
                          <div className="text-[11px] text-anthracite/60">{item.variantLabel}</div>
                          <div className="text-xs font-bold text-gold-dark mt-1">{formatXOF(item.unitPrice)}</div>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, item.variantId, -1)}
                              className="w-6 h-6 rounded-full border border-champagne flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, item.variantId, 1)}
                              className="w-6 h-6 rounded-full border border-champagne flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Code Promo */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Code promo (ex: NANETTE10)"
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-champagne text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-3.5 py-2 rounded-xl bg-obsidian text-ivory text-xs font-semibold"
                    >
                      Appliquer
                    </button>
                  </div>

                  {/* Formulaire cliente */}
                  <div className="space-y-2.5 bg-white p-4 rounded-xl border border-champagne text-xs">
                    <div className="font-bold text-obsidian uppercase tracking-wider text-[11px]">
                      Vos coordonnées & livraison
                    </div>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Votre nom complet *"
                      className="w-full px-3 py-2 rounded-lg border border-champagne"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Téléphone / WhatsApp (ex: +221 77 ...) *"
                      className="w-full px-3 py-2 rounded-lg border border-champagne"
                    />
                    <select
                      value={deliveryMode}
                      onChange={(e) => setDeliveryMode(e.target.value as typeof deliveryMode)}
                      className="w-full px-3 py-2 rounded-lg border border-champagne bg-white"
                    >
                      <option value="LIVRAISON_DAKAR">Livraison Dakar ({formatXOF(settings?.deliveryFeeDakar || 2000)})</option>
                      <option value="RETRAIT_BOUTIQUE">Retrait boutique Sicap Liberté 2, Villa n° 1529 (Gratuit)</option>
                      <option value="LIVRAISON_INTERNATIONALE">Livraison Internationale ({formatXOF(settings?.deliveryFeeInternational || 15000)})</option>
                    </select>
                    {deliveryMode !== 'RETRAIT_BOUTIQUE' && (
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Adresse précise de livraison *"
                        className="w-full px-3 py-2 rounded-lg border border-champagne"
                      />
                    )}
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                      className="w-full px-3 py-2 rounded-lg border border-champagne bg-white"
                    >
                      <option value="WAVE">Wave</option>
                      <option value="ORANGE_MONEY">Orange Money</option>
                      <option value="PAIEMENT_LIVRAISON">Paiement à la livraison</option>
                      <option value="ESPECES_BOUTIQUE">Espèces à la boutique</option>
                      <option value="PARTIEL">Paiement partiel (selon accord boutique)</option>
                    </select>
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Note (heure de livraison souhaitée...)"
                      className="w-full px-3 py-2 rounded-lg border border-champagne"
                    />
                  </div>

                  {/* Récapitulatif montants */}
                  <div className="bg-champagne/60 rounded-xl p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Sous-total</span>
                      <span className="font-semibold">{formatXOF(cartSubtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Remise ({appliedPromo?.code})</span>
                        <span className="font-semibold">-{formatXOF(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Livraison</span>
                      <span className="font-semibold">{deliveryFee === 0 ? 'Gratuite' : formatXOF(deliveryFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-obsidian pt-2 border-t border-champagne">
                      <span>Total à payer</span>
                      <span>{formatXOF(cartTotal)}</span>
                    </div>
                  </div>

                  {orderError && <p className="text-xs text-rose-700 font-semibold">{orderError}</p>}

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitOrder(false)}
                      className="w-full py-3.5 rounded-xl bg-obsidian text-ivory text-xs uppercase tracking-[0.14em] font-bold hover:bg-anthracite disabled:opacity-50"
                    >
                      {submitting ? 'Enregistrement...' : 'Confirmer ma commande'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitOrder(true)}
                      className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-xs uppercase tracking-[0.14em] font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <MessageCircle className="w-4 h-4" /> Commander sur WhatsApp
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
