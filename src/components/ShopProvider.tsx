'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { BoutiqueSettings, CategoryItem, ProductVariantItem, PromotionCode } from '@/lib/types';

export interface PublicProduct {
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
  isFeatured: boolean;
  isNew: boolean;
  images: string[];
  attributes: Record<string, string>;
  variants: ProductVariantItem[];
  totalStock: number;
}

export interface CartEntry {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  image: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export function effectivePrice(product: PublicProduct, variant?: ProductVariantItem): number {
  if (variant?.priceOverride) return variant.priceOverride;
  if (product.promoPrice && product.promoPrice < product.salePrice) return product.promoPrice;
  return product.salePrice;
}

interface ShopContextValue {
  loading: boolean;
  settings: BoutiqueSettings | null;
  categories: CategoryItem[];
  products: PublicProduct[];
  promotions: PromotionCode[];
  cart: CartEntry[];
  favorites: string[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  activeProduct: PublicProduct | null;
  openProduct: (p: PublicProduct | null) => void;
  addToCart: (p: PublicProduct, variant: ProductVariantItem, qty?: number) => void;
  updateCartQty: (variantId: string, delta: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string) => void;
  refreshStore: () => Promise<void>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<BoutiqueSettings | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [promotions, setPromotions] = useState<PromotionCode[]>([]);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<PublicProduct | null>(null);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      const data = await res.json();
      setSettings(data.settings || null);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setPromotions(data.promotions || []);
    } catch (err) {
      console.error('Store load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
    try {
      const savedCart = localStorage.getItem('elegancy_cart_v2');
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedFavs = localStorage.getItem('elegancy_favs_v2');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
    } catch {
      // ignore storage errors
    }
  }, [refreshStore]);

  useEffect(() => {
    try {
      localStorage.setItem('elegancy_cart_v2', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('elegancy_favs_v2', JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const addToCart = useCallback((product: PublicProduct, variant: ProductVariantItem, qty = 1) => {
    const unitPrice = effectivePrice(product, variant);
    setCart((prev) => {
      const existing = prev.find((c) => c.variantId === variant.id);
      if (existing) {
        return prev.map((c) =>
          c.variantId === variant.id
            ? { ...c, quantity: Math.min(c.maxStock, c.quantity + qty) }
            : c
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          sku: variant.sku || product.sku,
          name: product.name,
          image: product.images[0] || '/brand/logo-elegancy-ndiapaly.svg',
          variantLabel: `${variant.size} · ${variant.color}`,
          unitPrice,
          quantity: Math.min(Math.max(1, variant.stock), qty),
          maxStock: Math.max(1, variant.stock),
        },
      ];
    });
    setActiveProduct(null);
    setCartOpen(true);
  }, []);

  const updateCartQty = useCallback((variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.variantId === variantId
            ? { ...c, quantity: Math.min(c.maxStock, Math.max(0, c.quantity + delta)) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((c) => c.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleFavorite = useCallback((productId: string) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  return (
    <ShopContext.Provider
      value={{
        loading,
        settings,
        categories,
        products,
        promotions,
        cart,
        favorites,
        cartOpen,
        setCartOpen,
        activeProduct,
        openProduct: setActiveProduct,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleFavorite,
        refreshStore,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside ShopProvider');
  return ctx;
}
