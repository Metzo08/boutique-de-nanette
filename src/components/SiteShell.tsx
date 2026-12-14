'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingBag,
  MessageCircle,
  Lock,
  Menu,
  X,
  Home,
  Store,
  MapPin,
  Plus,
  Minus,
  Check,
  Phone,
} from 'lucide-react';
import { ElegancyLogo } from '@/components/ElegancyLogo';
import { useShop, effectivePrice } from '@/components/ShopProvider';
import { formatXOF, buildWhatsappProductUrl } from '@/lib/format';
import type { PromotionCode } from '@/lib/types';

const NAV_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/boutique', label: 'Boutique' },
  { href: '/collections/vetements', label: 'Vêtements' },
  { href: '/collections/sacs', label: 'Sacs' },
  { href: '/collections/parfums', label: 'Parfums' },
  { href: '/collections/accessoires', label: 'Voiles' },
  { href: '/contact', label: 'Contact' },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    settings,
    promotions,
    cart,
    cartOpen,
    setCartOpen,
    activeProduct,
    openProduct,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useShop();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Product detail modal state
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [detailQty, setDetailQty] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  // Checkout state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<
    'LIVRAISON_DAKAR' | 'RETRAIT_BOUTIQUE' | 'LIVRAISON_INTERNATIONALE'
  >('LIVRAISON_DAKAR');
  const [paymentMethod, setPaymentMethod] = useState<
    'WAVE' | 'ORANGE_MONEY' | 'LIVRAISON' | 'ESPECES' | 'PAIEMENT_PARTIEL' | 'WHATSAPP'
  >('WAVE');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromotionCode | null>(null);
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState<{ ref: string; whatsappUrl: string } | null>(null);

  useEffect(() => {
    if (activeProduct) {
      const firstAvail = activeProduct.variants.find((v) => v.stock > 0) || activeProduct.variants[0];
      setSelectedVariantId(firstAvail?.id || '');
      setDetailQty(1);
      setActiveImgIdx(0);
    }
  }, [activeProduct]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const totalItems = cart.reduce((s, c) => s + c.quantity, 0);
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

  const waPhone = settings?.whatsappPhone || '221770148735';
  const whatsappDirectUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    'Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE), je souhaite découvrir vos collections ou passer commande.'
  )}`;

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
      clearCart();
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

  return (
    <div className="min-h-screen bg-ivory text-anthracite flex flex-col pb-16 md:pb-0">
      {/* Barre supérieure fine */}
      <div className="bg-obsidian text-ivory text-[11px] py-2 px-3 text-center tracking-wide border-b border-gold/15">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span className="text-ivory/85">
            Livraison Dakar 24h · Sicap Liberté 2, Villa n° 1529 · Code -10% : <strong className="text-gold">NANETTE10</strong>
          </span>
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline"
          >
            <MessageCircle className="w-3.5 h-3.5" /> +221 77 014 87 35
          </a>
        </div>
      </div>

      {/* Header 1 seule ligne impeccable */}
      <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur-md border-b border-champagne/90 shadow-sm shadow-obsidian/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-xl border border-champagne text-obsidian hover:bg-champagne/60 transition-colors"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link href="/" className="shrink-0">
              <ElegancyLogo compact />
            </Link>
          </div>

          {/* Navigation desktop sur 1 seule ligne sans wrap */}
          <nav className="hidden lg:flex items-center gap-6 text-[11.5px] uppercase tracking-[0.16em] font-semibold">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap py-1.5 border-b-2 transition-colors ${
                    active
                      ? 'border-gold text-gold-dark'
                      : 'border-transparent text-obsidian/80 hover:text-gold-dark hover:border-gold/40'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Actions droite */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-obsidian/20 text-[11px] font-semibold uppercase tracking-wider hover:bg-obsidian hover:text-ivory transition-colors whitespace-nowrap"
              title="Administration & ERP Commercial"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Gestion</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setCartOpen(true);
                setOrderSuccess(null);
              }}
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-obsidian text-ivory text-xs font-semibold hover:bg-anthracite transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-gold" />
              <span className="hidden sm:inline">Panier</span>
              {totalItems > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-gold text-obsidian text-[11px] font-bold flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Menu Tiroir Mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm lg:hidden flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-80 max-w-[85vw] bg-ivory h-full shadow-2xl flex flex-col justify-between p-6 overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-champagne">
                <ElegancyLogo compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full hover:bg-champagne"
                  aria-label="Fermer le menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-1">
                {NAV_LINKS.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                        active ? 'bg-obsidian text-gold' : 'text-obsidian hover:bg-champagne/70'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  href="/admin"
                  className="mt-2 px-4 py-3 rounded-xl border border-champagne text-xs uppercase tracking-wider font-semibold text-anthracite flex items-center gap-2 hover:bg-champagne/60"
                >
                  <Lock className="w-4 h-4 text-gold-dark" /> Espace Gestion & ERP
                </Link>
              </nav>
            </div>

            <div className="pt-6 border-t border-champagne space-y-2.5 text-xs">
              <div className="text-[10px] uppercase tracking-widest text-gold-dark font-bold">Lignes directes Nanette MBENGUE</div>
              <a href="https://wa.me/221770148735" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-emerald-700 font-semibold">
                <MessageCircle className="w-4 h-4" /> +221 77 014 87 35 (Commandes)
              </a>
              <a href="tel:+221775160467" className="flex items-center gap-2 text-obsidian font-medium">
                <Phone className="w-4 h-4 text-gold-dark" /> +221 77 516 04 67 (Service Client)
              </a>
              <a href="tel:+221775399991" className="flex items-center gap-2 text-obsidian font-medium">
                <Phone className="w-4 h-4 text-gold-dark" /> +221 77 539 99 91 (Livraisons)
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Contenu de la page */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Footer Luxe */}
      <footer className="bg-obsidian text-ivory/80 py-14 px-4 border-t border-gold/25">
        <div className="max-w-7xl mx-auto grid md:grid-cols-12 gap-8 text-xs">
          <div className="md:col-span-5 space-y-3">
            <ElegancyLogo variant="light" compact />
            <p className="text-ivory/65 leading-relaxed max-w-sm pt-1">
              Maison de mode féminine haut de gamme à Dakar : robes et tissus d’exception, sacs en cuir grainé, pochettes signature, voiles de cérémonie Dubaï Kashkha et parfums de prestige.
            </p>
            <p className="text-ivory/55">Sicap Liberté 2, Villa n° 1529, Dakar, Sénégal</p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="text-[10px] uppercase tracking-[0.22em] text-gold font-bold">Navigation</div>
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <Link key={item.href} href={item.href} className="text-ivory/75 hover:text-gold transition-colors">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="text-[10px] uppercase tracking-[0.22em] text-gold font-bold">Lignes Directes Nanette MBENGUE</div>
            <div className="space-y-2 text-ivory/80">
              <div>
                <span className="text-emerald-400 font-semibold">Commandes WhatsApp :</span>{' '}
                <a href="https://wa.me/221770148735" target="_blank" rel="noopener noreferrer" className="hover:underline">
                  +221 77 014 87 35
                </a>
              </div>
              <div>
                <span className="text-gold font-semibold">Service Client & Conseils :</span>{' '}
                <a href="tel:+221775160467" className="hover:underline">+221 77 516 04 67</a>
              </div>
              <div>
                <span className="text-gold font-semibold">Livraisons & Partenariats :</span>{' '}
                <a href="tel:+221775399991" className="hover:underline">+221 77 539 99 91</a>
              </div>
            </div>
            <div className="pt-3 flex items-center gap-4">
              <Link href="/admin" className="text-gold hover:underline font-semibold">
                Espace Gestion & ERP
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Bouton flottant WhatsApp (desktop uniquement, sur mobile il est dans la barre du bas) */}
      <a
        href={whatsappDirectUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden md:inline-flex fixed bottom-6 right-6 z-40 items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 text-white shadow-2xl hover:bg-emerald-700 transition-transform hover:scale-105 text-xs font-bold"
      >
        <MessageCircle className="w-4 h-4" />
        <span>Commander sur WhatsApp</span>
      </a>

      {/* Barre de navigation Mobile App-Like (en bas d'écran) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-ivory/95 backdrop-blur-lg border-t border-champagne shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="grid grid-cols-5 h-16">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
              pathname === '/' ? 'text-gold-dark' : 'text-anthracite/70'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Accueil</span>
          </Link>
          <Link
            href="/boutique"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
              pathname.startsWith('/boutique') || pathname.startsWith('/collections') ? 'text-gold-dark' : 'text-anthracite/70'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Boutique</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setCartOpen(true);
              setOrderSuccess(null);
            }}
            className="relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-obsidian"
          >
            <div className="relative">
              <ShoppingBag className="w-4 h-4 text-gold-dark" />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-obsidian text-gold text-[9px] font-bold flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </div>
            <span>Panier</span>
          </button>
          <Link
            href="/contact"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
              pathname === '/contact' ? 'text-gold-dark' : 'text-anthracite/70'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>Contact</span>
          </Link>
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-emerald-700"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
        </div>
      </nav>

      {/* MODALE FICHE PRODUIT DÉTAILLÉE */}
      {activeProduct && (() => {
        const currentVariant =
          activeProduct.variants.find((v) => v.id === selectedVariantId) || activeProduct.variants[0];
        const unitPrice = effectivePrice(activeProduct, currentVariant);
        const outOfStock = !currentVariant || currentVariant.stock <= 0;
        const waUrl = currentVariant
          ? buildWhatsappProductUrl({
              phone: waPhone,
              productName: activeProduct.name,
              sku: activeProduct.sku,
              variantLabel: `${currentVariant.size} · ${currentVariant.color}`,
              quantity: detailQty,
              unitPrice,
            })
          : whatsappDirectUrl;

        return (
          <div
            className="fixed inset-0 z-50 bg-obsidian/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) openProduct(null);
            }}
          >
            <div className="bg-ivory rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl grid md:grid-cols-2 my-auto border border-champagne max-h-[92vh] overflow-y-auto">
              <div className="bg-champagne/40 p-4 flex flex-col gap-3">
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-white">
                  <img
                    src={activeProduct.images[activeImgIdx] || activeProduct.images[0]}
                    alt={activeProduct.name}
                    className="w-full h-full object-cover object-top"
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
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.images.map((img, i) => (
                      <button
                        key={img}
                        type="button"
                        onClick={() => setActiveImgIdx(i)}
                        className={`flex flex-col items-center gap-1 p-1 rounded-xl border-2 transition ${
                          activeImgIdx === i ? 'border-gold bg-white' : 'border-transparent hover:border-champagne'
                        }`}
                      >
                        <img src={img} alt="" className="w-14 h-14 rounded-lg object-cover" />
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

              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.2em] text-gold-dark font-semibold">
                      {activeProduct.brand} · Réf. {activeProduct.sku}
                    </span>
                    <button
                      type="button"
                      onClick={() => openProduct(null)}
                      className="p-1.5 rounded-full hover:bg-champagne"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-obsidian mt-1">{activeProduct.name}</h2>
                  {Boolean(activeProduct.attributes?.['Présentation']) && (
                    <div className="mt-2.5 rounded-xl bg-champagne/60 border border-gold/40 px-3.5 py-2.5 text-xs text-obsidian leading-relaxed">
                      <span className="font-semibold text-gold-dark">Rendu du tissu et inspiration style :</span> la photo portée illustre le style élégant que ce tissu disponible en boutique peut donner. Cliquez sur la vignette <span className="font-semibold">« Tissu réel »</span> pour voir l’article original pris en boutique.
                    </div>
                  )}
                  <div className="flex items-baseline gap-3 mt-3">
                    <span className="text-2xl font-bold text-obsidian">{formatXOF(unitPrice)}</span>
                    {activeProduct.promoPrice && activeProduct.promoPrice < activeProduct.salePrice && (
                      <span className="text-sm text-anthracite/50 line-through">{formatXOF(activeProduct.salePrice)}</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-anthracite/80 mt-3 leading-relaxed">{activeProduct.description}</p>

                  {Object.keys(activeProduct.attributes || {}).length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-2 bg-white rounded-xl p-3 border border-champagne text-xs">
                      {Object.entries(activeProduct.attributes).map(([k, v]) => (
                        <div key={k}>
                          <span className="text-anthracite/55">{k} : </span>
                          <span className="font-semibold text-obsidian">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4">
                    <label className="text-xs font-semibold uppercase tracking-wider text-obsidian block mb-2">
                      Choisir taille / coloris
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {activeProduct.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          disabled={v.stock <= 0}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                            selectedVariantId === v.id
                              ? 'bg-obsidian text-ivory border-obsidian'
                              : 'bg-white border-champagne hover:border-gold'
                          } disabled:opacity-35 disabled:line-through`}
                        >
                          {v.size} · {v.color} ({v.stock})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-obsidian">Quantité</span>
                    <div className="inline-flex items-center border border-champagne rounded-full bg-white">
                      <button type="button" onClick={() => setDetailQty((q) => Math.max(1, q - 1))} className="p-2 hover:text-gold-dark">
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-sm font-bold">{detailQty}</span>
                      <button
                        type="button"
                        onClick={() => setDetailQty((q) => Math.min(currentVariant?.stock || 1, q + 1))}
                        className="p-2 hover:text-gold-dark"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-champagne">
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => currentVariant && addToCart(activeProduct, currentVariant, detailQty)}
                    className="w-full py-3.5 rounded-xl bg-obsidian text-ivory text-xs uppercase tracking-[0.16em] font-bold hover:bg-anthracite disabled:opacity-40 transition-colors"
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

      {/* TIROIR PANIER & COMMANDE */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <div className="bg-ivory w-full max-w-lg h-full flex flex-col shadow-2xl">
            <div className="p-5 border-b border-champagne flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-obsidian">Votre Panier</h2>
                <p className="text-xs text-anthracite/65">{totalItems} article(s) sélectionné(s)</p>
              </div>
              <button type="button" onClick={() => setCartOpen(false)} className="p-2 rounded-full hover:bg-champagne">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {orderSuccess ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <h3 className="font-editorial text-2xl font-semibold text-obsidian">Commande enregistrée</h3>
                  <p className="text-xs text-anthracite/80">
                    Référence : <strong className="text-obsidian">{orderSuccess.ref}</strong>. L’équipe de Nanette MBENGUE vous contactera très rapidement.
                  </p>
                  <a
                    href={orderSuccess.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                  >
                    <MessageCircle className="w-4 h-4" /> Confirmer sur WhatsApp
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <ShoppingBag className="w-10 h-10 text-gold-dark/50 mx-auto" />
                  <p className="font-editorial text-2xl text-obsidian">Votre panier est vide</p>
                  <p className="text-xs text-anthracite/65">Explorez nos robes, sacs, parfums et voiles de cérémonie.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div key={item.variantId} className="flex gap-3 bg-white p-3 rounded-xl border border-champagne">
                        <img src={item.image} alt={item.name} className="w-16 h-20 object-cover rounded-lg" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-obsidian truncate">{item.name}</div>
                          <div className="text-[11px] text-anthracite/60">{item.variantLabel}</div>
                          <div className="text-xs font-bold text-gold-dark mt-1">{formatXOF(item.unitPrice)}</div>
                          <div className="flex items-center justify-between mt-2">
                            <div className="inline-flex items-center border border-champagne rounded-full">
                              <button type="button" onClick={() => updateCartQty(item.variantId, -1)} className="px-2 py-0.5">
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2 text-xs font-bold">{item.quantity}</span>
                              <button type="button" onClick={() => updateCartQty(item.variantId, 1)} className="px-2 py-0.5">
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <button type="button" onClick={() => removeFromCart(item.variantId)} className="text-[11px] text-rose-700 hover:underline">
                              Retirer
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Code promo */}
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
                      className="px-4 py-2 rounded-xl bg-obsidian text-ivory text-xs font-semibold"
                    >
                      Appliquer
                    </button>
                  </div>

                  {/* Formulaire cliente */}
                  <div className="space-y-3 bg-white p-4 rounded-2xl border border-champagne">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-obsidian">Informations de livraison</h3>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nom et prénom *"
                      className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Téléphone / WhatsApp * (ex: 77 000 00 00)"
                      className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs"
                    />
                    <select
                      value={deliveryMode}
                      onChange={(e) => setDeliveryMode(e.target.value as typeof deliveryMode)}
                      className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs bg-white"
                    >
                      <option value="LIVRAISON_DAKAR">Livraison Express Dakar (+{formatXOF(settings?.deliveryFeeDakar || 2000)})</option>
                      <option value="RETRAIT_BOUTIQUE">Retrait Boutique Sicap Liberté 2 (Gratuit)</option>
                      <option value="LIVRAISON_INTERNATIONALE">Livraison Internationale (+{formatXOF(settings?.deliveryFeeInternational || 15000)})</option>
                    </select>
                    {deliveryMode !== 'RETRAIT_BOUTIQUE' && (
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Adresse précise de livraison *"
                        className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs"
                      />
                    )}
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                      className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs bg-white"
                    >
                      <option value="WAVE">Wave Sénégal</option>
                      <option value="ORANGE_MONEY">Orange Money</option>
                      <option value="LIVRAISON">Paiement à la livraison</option>
                      <option value="ESPECES">Espèces à la boutique</option>
                      <option value="PAIEMENT_PARTIEL">Paiement partiel / Avance</option>
                    </select>
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Note ou précision (facultatif)"
                      className="w-full px-3 py-2.5 rounded-xl border border-champagne text-xs"
                    />
                  </div>

                  {orderError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                      {orderError}
                    </div>
                  )}

                  {/* Récapitulatif montants */}
                  <div className="bg-champagne/60 rounded-2xl p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Sous-total</span>
                      <span className="font-semibold">{formatXOF(cartSubtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Remise ({appliedPromo?.code})</span>
                        <span>-{formatXOF(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Livraison</span>
                      <span className="font-semibold">{deliveryFee === 0 ? 'Gratuit' : formatXOF(deliveryFee)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-obsidian pt-2 border-t border-obsidian/15">
                      <span>Total à payer</span>
                      <span>{formatXOF(cartTotal)}</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && !orderSuccess && (
              <div className="p-4 border-t border-champagne bg-white space-y-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitOrder(false)}
                  className="w-full py-3 rounded-xl bg-obsidian text-ivory text-xs uppercase tracking-[0.15em] font-bold hover:bg-anthracite disabled:opacity-50"
                >
                  {submitting ? 'Validation...' : `Confirmer la commande · ${formatXOF(cartTotal)}`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitOrder(true)}
                  className="w-full py-3 rounded-xl bg-emerald-700 text-white text-xs uppercase tracking-[0.14em] font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4" /> Commander directement par WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
