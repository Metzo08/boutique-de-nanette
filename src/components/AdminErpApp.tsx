'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  TrendingUp,
  Wallet,
  Receipt,
  ClipboardList,
  Sparkles,
  LogOut,
  ShieldCheck,
  Lock,
  Plus,
  Download,
  MessageCircle,
  AlertTriangle,
  ArrowLeft,
  Settings,
  Pencil,
  Trash2,
  Upload,
  Database,
} from 'lucide-react';
import type {
  BoutiqueSettings,
  CashSession,
  CategoryItem,
  CustomerItem,
  ExpenseRecord,
  OnlineOrderItem,
  OrderStatus,
  PaymentRecord,
  ProductItem,
  SaleRecord,
  StockMovementItem,
  SupplierRecord,
  AuditLogRecord,
} from '@/lib/types';
import { formatXOF } from '@/lib/format';

type Tab =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'orders'
  | 'customers'
  | 'profitability'
  | 'finance'
  | 'settings';

interface ErpPayload {
  user: { sub: string; username: string; fullName: string; role: string };
  dbStatus?: { connected: boolean; database: string; note: string };
  analytics: {
    kpis: {
      totalRevenue: number;
      totalGrossProfit: number;
      netOperatingProfit: number;
      salesCount: number;
      totalStockUnits: number;
      totalUnitsSold: number;
      stockPurchaseValue: number;
      stockSaleValue: number;
      totalReceivables: number;
      totalAdvances: number;
      totalExpenses: number;
      pendingOrdersCount: number;
      supplierDebt: number;
      theoreticalCash: number;
    };
    lowStockAlerts: Array<{ productId: string; name: string; stock: number; threshold: number; state: 'ALERTE' | 'EPUISE' }>;
    productPerformance: Array<{
      productId: string;
      name: string;
      sku: string;
      categorySlug: string;
      purchasePrice: number;
      salePrice: number;
      unitsSold: number;
      revenue: number;
      profit: number;
      stock: number;
    }>;
    topSelling: Array<{ productId: string; name: string; unitsSold: number; revenue: number; profit: number }>;
    restockSuggestions: Array<{ productName: string; currentStock: number; recommendedOrder: number; message: string }>;
    categoryBreakdown: Array<{ slug: string; name: string; revenue: number; profit: number; units: number }>;
  };
  settings: BoutiqueSettings;
  categories: CategoryItem[];
  products: ProductItem[];
  customers: CustomerItem[];
  sales: SaleRecord[];
  orders: OnlineOrderItem[];
  stockMovements: StockMovementItem[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  suppliers: SupplierRecord[];
  cashSession: CashSession;
  auditLogs: AuditLogRecord[];
}

const ORDER_STATUSES: OrderStatus[] = [
  'NOUVELLE',
  'EN_ATTENTE_CONFIRMATION',
  'CONFIRMEE',
  'EN_PREPARATION',
  'PRETE',
  'EN_LIVRAISON',
  'LIVREE',
  'ANNULEE',
  'RETOURNEE',
];

export default function AdminErpApp() {
  const [checking, setChecking] = useState(true);
  const [data, setData] = useState<ErpPayload | null>(null);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [toast, setToast] = useState('');

  // Login + 2FA
  const [username, setUsername] = useState('nanette');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [twoFaStep, setTwoFaStep] = useState<{ setupRequired: boolean; manualSecret?: string; qrUrl?: string } | null>(null);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Assistant IA
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');

  // POS
  const [posItems, setPosItems] = useState<Array<{ productId: string; variantId: string; name: string; variantLabel: string; price: number; quantity: number }>>([]);
  const [posCustomerId, setPosCustomerId] = useState('');
  const [posMethod, setPosMethod] = useState<'ESPECES' | 'WAVE' | 'ORANGE_MONEY' | 'PARTIEL' | 'CREDIT' | 'AVANCE'>('WAVE');
  const [posPaidAmount, setPosPaidAmount] = useState('');
  const [posDiscount, setPosDiscount] = useState('0');

  // Nouveau produit
  const [newProd, setNewProd] = useState({
    name: '',
    brand: 'Élégancy Ndiapaly',
    categorySlug: 'vetements',
    subCategory: 'Robes',
    purchasePrice: '',
    salePrice: '',
    promoPrice: '',
    size: 'M',
    color: 'Noir',
    stock: '5',
    alertThreshold: '3',
    description: '',
  });

  // Nouvelle cliente & dépense
  const [newCust, setNewCust] = useState({ fullName: '', phone: '', address: '', notes: '' });
  const [newExp, setNewExp] = useState({ label: '', category: 'EMBALLAGE', amount: '', paymentMethod: 'ESPECES' });
  const [cashActual, setCashActual] = useState('');
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingProd, setEditingProd] = useState<ProductItem | null>(null);
  const [editingCust, setEditingCust] = useState<CustomerItem | null>(null);
  const [newSup, setNewSup] = useState({ name: '', phone: '', address: '', productsNote: '', totalPurchased: '', totalPaid: '' });

  const uploadProductPhoto = async (file: File, onUrl: (url: string) => void) => {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const out = await res.json();
      if (!res.ok) {
        notify(out.error || 'Échec du téléversement photo.');
        return;
      }
      onUrl(out.url);
      notify('Photo vérifiée (magic bytes) et téléversée avec succès.');
    } catch {
      notify('Erreur réseau lors du téléversement photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadErp = async () => {
    const res = await fetch('/api/admin/erp');
    if (res.ok) {
      const payload = (await res.json()) as ErpPayload;
      setData(payload);
      setWaPhoneInput(payload.settings.whatsappPhone);
    } else {
      setData(null);
    }
    setChecking(false);
  };

  useEffect(() => {
    void loadErp();
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          ...(twoFaStep ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      const resData = await res.json();
      if (!res.ok) {
        setAuthError(resData.error || 'Échec de connexion.');
        return;
      }
      if (resData.requires2fa) {
        let qrUrl = '';
        if (resData.setupRequired && resData.otpauthUrl) {
          qrUrl = await QRCode.toDataURL(resData.otpauthUrl, { width: 200, margin: 1 });
        }
        setTwoFaStep({
          setupRequired: Boolean(resData.setupRequired),
          manualSecret: resData.manualSecret,
          qrUrl,
        });
        return;
      }
      setTwoFaStep(null);
      setTotpCode('');
      await loadErp();
    } catch {
      setAuthError('Serveur d’authentification injoignable.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setData(null);
    setPassword('');
    setTwoFaStep(null);
  };

  const postErp = async (payload: Record<string, unknown>, successMessage?: string) => {
    const res = await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const out = await res.json();
    if (!res.ok) {
      notify(out.error || 'Opération refusée.');
      return null;
    }
    if (successMessage) notify(successMessage);
    await loadErp();
    return out;
  };

  const exportCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
    const csv = [headers.join(';'), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-obsidian text-ivory flex items-center justify-center text-sm">
        Chargement de l’ERP Élégancy Ndiapaly...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-ivory rounded-2xl p-7 shadow-2xl border border-gold/30 space-y-5">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-obsidian text-gold flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-editorial text-3xl font-semibold text-obsidian">Élégancy Ndiapaly</h1>
            <p className="text-xs text-anthracite/70 mt-1">
              Administration & ERP Commercial · Chez Nanette MBENGUE
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {!twoFaStep ? (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">Identifiant</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-champagne bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Mot de passe</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-champagne bg-white text-sm"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                {twoFaStep.setupRequired && twoFaStep.qrUrl && (
                  <div className="bg-white border border-champagne rounded-xl p-3 text-center space-y-2">
                    <div className="text-xs font-bold text-obsidian">
                      Première connexion : scannez avec Google / Microsoft Authenticator
                    </div>
                    <img src={twoFaStep.qrUrl} alt="QR 2FA" className="mx-auto w-44 h-44 rounded-lg border" />
                    {twoFaStep.manualSecret && (
                      <code className="block text-[11px] font-mono bg-champagne/60 px-2 py-1 rounded">
                        {twoFaStep.manualSecret}
                      </code>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold mb-1">Code Authenticator (6 chiffres)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-4 py-3 rounded-xl border border-champagne bg-white text-center font-mono text-lg tracking-[0.25em] font-bold"
                  />
                </div>
              </div>
            )}

            {authError && <p className="text-xs text-rose-700 font-semibold">{authError}</p>}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-obsidian text-ivory text-xs uppercase tracking-[0.14em] font-bold hover:bg-anthracite disabled:opacity-50"
            >
              {authLoading ? 'Connexion...' : 'Se connecter à l’administration'}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-champagne">
            <Link href="/" className="text-xs text-gold-dark font-semibold hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Retour à la boutique publique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { kpis } = data.analytics;
  const posSubtotal = posItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const posTotal = Math.max(0, posSubtotal - (Number(posDiscount) || 0));

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'pos', label: 'Point de vente (POS)', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'products', label: 'Produits & Stocks', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: `Commandes (${kpis.pendingOrdersCount})`, icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'customers', label: 'Clientes & Créances', icon: <Users className="w-4 h-4" /> },
    { id: 'profitability', label: 'Bénéfices & Rapports', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'finance', label: 'Caisse & Dépenses', icon: <Wallet className="w-4 h-4" /> },
    { id: 'settings', label: 'Paramètres & Audit', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-ivory text-anthracite flex flex-col">
      {/* Top Bar Admin */}
      <header className="bg-obsidian text-ivory px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="font-editorial text-2xl font-semibold">
            Élégancy <span className="text-gold">Ndiapaly</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-gold/20 text-gold text-[10px] font-bold uppercase tracking-wider">
            ERP · {data.user.role}
          </span>
          {data.dbStatus && (
            <span
              title={data.dbStatus.note}
              className={`hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                data.dbStatus.connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              <Database className="w-3 h-3" /> {data.dbStatus.connected ? 'PostgreSQL 17 · nenette_db' : 'nenette_db (repli local)'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="hidden sm:inline text-ivory/75">{data.user.fullName}</span>
          <Link href="/" className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-semibold">
            Voir la boutique
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" /> Quitter
          </button>
        </div>
      </header>

      {toast && (
        <div className="bg-emerald-700 text-white text-xs font-semibold text-center py-2 px-4">
          {toast}
        </div>
      )}

      {/* Navigation ERP — responsive multi-lignes (aucun bouton coupé) */}
      <div className="bg-white border-b border-champagne px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-1.5 py-2.5">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setTab(n.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === n.id ? 'bg-obsidian text-ivory shadow-sm' : 'text-anthracite/80 hover:bg-champagne/60'
              }`}
            >
              {n.icon} {n.label}
            </button>
          ))}
        </div>
      </div>

      <main className="max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-6 flex-1">
        {/* ==================== 1. TABLEAU DE BORD & ASSISTANT IA ==================== */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Chiffre d’affaires', value: formatXOF(kpis.totalRevenue), sub: `${kpis.salesCount} vente(s) validée(s)` },
                { label: 'Bénéfice brut', value: formatXOF(kpis.totalGrossProfit), sub: 'Ventes − Coût d’achat' },
                { label: 'Résultat net', value: formatXOF(kpis.netOperatingProfit), sub: `Après ${formatXOF(kpis.totalExpenses)} dépenses` },
                { label: 'Stock disponible', value: `${kpis.totalStockUnits} articles`, sub: `Valeur achat : ${formatXOF(kpis.stockPurchaseValue)}` },
                { label: 'Créances clientes', value: formatXOF(kpis.totalReceivables), sub: `Avances : ${formatXOF(kpis.totalAdvances)}` },
              ].map((card) => (
                <div key={card.label} className="bg-white rounded-2xl p-4 border border-champagne shadow-sm">
                  <div className="text-[11px] uppercase tracking-wider text-anthracite/60 font-semibold">{card.label}</div>
                  <div className="text-xl font-bold text-obsidian mt-1">{card.value}</div>
                  <div className="text-[11px] text-gold-dark mt-1">{card.sub}</div>
                </div>
              ))}
            </div>

            {/* Assistant IA de gestion */}
            <div className="bg-obsidian text-ivory rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" /> Assistant Intelligent de Gestion — Élégancy Ndiapaly
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!aiQuestion.trim()) return;
                  const out = await postErp({ action: 'ASK_AI', question: aiQuestion });
                  if (out?.answer) setAiAnswer(out.answer);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ex : Quelles clientes doivent encore de l’argent ? Quel est notre bénéfice ? Quelle est la valeur du stock ?"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-ivory placeholder:text-ivory/50"
                />
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-gold text-obsidian text-xs font-bold uppercase tracking-wider">
                  Interroger
                </button>
              </form>
              {aiAnswer && (
                <div className="bg-white/10 border border-gold/30 rounded-xl p-3.5 text-xs leading-relaxed text-ivory">
                  {aiAnswer}
                </div>
              )}
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Alertes Stock & Suggestions réapprovisionnement */}
              <div className="bg-white rounded-2xl p-5 border border-champagne space-y-3">
                <h2 className="font-editorial text-2xl font-semibold text-obsidian flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" /> Alertes stock & réapprovisionnement
                </h2>
                {data.analytics.restockSuggestions.length === 0 ? (
                  <p className="text-xs text-emerald-700 font-semibold">Aucune alerte de stock actuellement.</p>
                ) : (
                  <div className="space-y-2">
                    {data.analytics.restockSuggestions.map((s) => (
                      <div key={s.productName} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                        {s.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top produits & catégories */}
              <div className="bg-white rounded-2xl p-5 border border-champagne space-y-3">
                <h2 className="font-editorial text-2xl font-semibold text-obsidian">Produits les plus vendus</h2>
                <div className="space-y-2">
                  {data.analytics.topSelling.map((p, i) => (
                    <div key={p.productId} className="flex items-center justify-between text-xs py-2 border-b border-champagne/60 last:border-0">
                      <span className="font-semibold text-obsidian">
                        {i + 1}. {p.name}
                      </span>
                      <span className="text-anthracite/75">
                        <strong>{p.unitsSold}</strong> vente(s) · <strong className="text-emerald-700">{formatXOF(p.profit)}</strong> marge
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 2. POINT DE VENTE (POS) ==================== */}
        {tab === 'pos' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-champagne space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Point de vente — Sélection des articles</h2>
              <div className="grid sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {data.products.map((p) => (
                  <div key={p.id} className="border border-champagne rounded-xl p-3 space-y-2">
                    <div className="flex gap-2.5 items-center">
                      <img src={p.images[0]} alt="" className="w-12 h-12 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-obsidian truncate">{p.name}</div>
                        <div className="text-xs text-gold-dark font-bold">{formatXOF(p.promoPrice || p.salePrice)}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {p.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          disabled={v.stock <= 0}
                          onClick={() => {
                            const price = p.promoPrice && p.promoPrice < p.salePrice ? p.promoPrice : p.salePrice;
                            setPosItems((prev) => {
                              const idx = prev.findIndex((x) => x.variantId === v.id);
                              if (idx >= 0) {
                                const cp = [...prev];
                                cp[idx] = { ...cp[idx], quantity: Math.min(v.stock, cp[idx].quantity + 1) };
                                return cp;
                              }
                              return [
                                ...prev,
                                {
                                  productId: p.id,
                                  variantId: v.id,
                                  name: p.name,
                                  variantLabel: `${v.size} · ${v.color}`,
                                  price,
                                  quantity: 1,
                                },
                              ];
                            });
                          }}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-champagne hover:bg-obsidian hover:text-ivory disabled:opacity-35"
                        >
                          + {v.size} · {v.color} ({v.stock})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-champagne space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Ticket de caisse</h2>
              {posItems.length === 0 ? (
                <p className="text-xs text-anthracite/60">Cliquez sur une variante à gauche pour l’ajouter à la vente.</p>
              ) : (
                <div className="space-y-2">
                  {posItems.map((it) => (
                    <div key={it.variantId} className="flex items-center justify-between text-xs bg-champagne/40 p-2.5 rounded-xl">
                      <div>
                        <div className="font-bold text-obsidian">{it.name}</div>
                        <div className="text-[11px] text-anthracite/70">
                          {it.variantLabel} · {it.quantity} × {formatXOF(it.price)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPosItems((prev) => prev.filter((x) => x.variantId !== it.variantId))}
                        className="text-rose-700 font-bold text-xs"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 text-xs pt-2 border-t border-champagne">
                <label className="block font-bold">Cliente (optionnel, obligatoire pour crédit / partiel / avance)</label>
                <select
                  value={posCustomerId}
                  onChange={(e) => setPosCustomerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
                >
                  <option value="">Cliente comptoir anonyme</option>
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.phone}) · Dû: {formatXOF(c.balanceDue)} · Avance: {formatXOF(c.advanceBalance)}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">Remise (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={posDiscount}
                      onChange={(e) => setPosDiscount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-champagne"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Moyen de paiement</label>
                    <select
                      value={posMethod}
                      onChange={(e) => setPosMethod(e.target.value as typeof posMethod)}
                      className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
                    >
                      <option value="WAVE">Wave</option>
                      <option value="ORANGE_MONEY">Orange Money</option>
                      <option value="ESPECES">Espèces</option>
                      <option value="PARTIEL">Paiement partiel (Créance)</option>
                      <option value="CREDIT">Crédit cliente (0 FCFA versé)</option>
                      <option value="AVANCE">Déduire de l’avance cliente</option>
                    </select>
                  </div>
                </div>

                {posMethod === 'PARTIEL' && (
                  <div>
                    <label className="block font-bold mb-1">Montant encaissé aujourd’hui (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={posPaidAmount}
                      onChange={(e) => setPosPaidAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-champagne"
                    />
                  </div>
                )}

                <div className="bg-obsidian text-ivory rounded-xl p-3.5 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider">Total net à encaisser</span>
                  <span className="text-lg font-bold text-gold">{formatXOF(posTotal)}</span>
                </div>

                <button
                  type="button"
                  disabled={posItems.length === 0}
                  onClick={async () => {
                    const out = await postErp(
                      {
                        action: 'CREATE_POS_SALE',
                        items: posItems.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
                        customerId: posCustomerId || undefined,
                        paymentMethod: posMethod,
                        paidAmount: Number(posPaidAmount) || 0,
                        discount: Number(posDiscount) || 0,
                      },
                      'Vente enregistrée : stock, caisse et bénéfices mis à jour automatiquement.'
                    );
                    if (out?.ok) {
                      setPosItems([]);
                      setPosPaidAmount('');
                      setPosDiscount('0');
                    }
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold uppercase tracking-wider hover:bg-emerald-800 disabled:opacity-40"
                >
                  Enregistrer la vente & mettre à jour le stock
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 3. PRODUITS & STOCKS ==================== */}
        {tab === 'products' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const out = await postErp(
                  {
                    action: 'CREATE_PRODUCT',
                    ...newProd,
                    imageUrl: newProdImageUrl || '/products/robe-fuchsia-haniqa-luxe.jpg',
                    purchasePrice: Number(newProd.purchasePrice),
                    salePrice: Number(newProd.salePrice),
                    promoPrice: newProd.promoPrice ? Number(newProd.promoPrice) : null,
                    stock: Number(newProd.stock),
                    alertThreshold: Number(newProd.alertThreshold),
                  },
                  'Nouveau produit publié immédiatement sur la boutique en ligne.'
                );
                if (out?.ok) {
                  setNewProd({
                    name: '',
                    brand: 'Élégancy Ndiapaly',
                    categorySlug: 'vetements',
                    subCategory: 'Robes',
                    purchasePrice: '',
                    salePrice: '',
                    promoPrice: '',
                    size: 'M',
                    color: 'Noir',
                    stock: '5',
                    alertThreshold: '3',
                    description: '',
                  });
                  setNewProdImageUrl('');
                }
              }}
              className="bg-white rounded-2xl p-5 border border-champagne space-y-4"
            >
              <h2 className="font-editorial text-2xl font-semibold text-obsidian flex items-center gap-2">
                <Plus className="w-5 h-5 text-gold-dark" /> Ajouter un nouvel article (publication temps réel)
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  required
                  placeholder="Nom de l’article *"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <select
                  value={newProd.categorySlug}
                  onChange={(e) => setNewProd({ ...newProd, categorySlug: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne bg-white"
                >
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  placeholder="Prix d’achat (FCFA) *"
                  value={newProd.purchasePrice}
                  onChange={(e) => setNewProd({ ...newProd, purchasePrice: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <input
                  required
                  type="number"
                  placeholder="Prix de vente (FCFA) *"
                  value={newProd.salePrice}
                  onChange={(e) => setNewProd({ ...newProd, salePrice: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <input
                  placeholder="Taille / Pointure (ex: M, 39, 100ml)"
                  value={newProd.size}
                  onChange={(e) => setNewProd({ ...newProd, size: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <input
                  placeholder="Couleur (ex: Bordeaux)"
                  value={newProd.color}
                  onChange={(e) => setNewProd({ ...newProd, color: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <input
                  type="number"
                  placeholder="Stock initial"
                  value={newProd.stock}
                  onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-champagne"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-gold-dark bg-champagne/40 text-obsidian font-semibold cursor-pointer hover:bg-champagne">
                  <Upload className="w-3.5 h-3.5 text-gold-dark" />
                  <span>{uploadingPhoto ? 'Téléversement...' : newProdImageUrl ? 'Photo prête ✓' : 'Téléverser photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadProductPhoto(f, setNewProdImageUrl);
                    }}
                  />
                </label>
                <input
                  placeholder="Description commerciale de l’article"
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-xl border border-champagne"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold hover:bg-anthracite">
                  Publier sur la boutique
                </button>
              </div>
            </form>

            <div className="bg-white rounded-2xl p-5 border border-champagne overflow-x-auto">
              <h3 className="font-editorial text-2xl font-semibold text-obsidian mb-4">Catalogue & variantes en stock</h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-champagne text-anthracite/60 uppercase text-[10px]">
                    <th className="py-2 pr-3">Article</th>
                    <th className="py-2 pr-3">Achat</th>
                    <th className="py-2 pr-3">Vente</th>
                    <th className="py-2 pr-3">Marge / u</th>
                    <th className="py-2 pr-3">Variantes & ajustement stock</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => {
                    const effective = p.promoPrice && p.promoPrice < p.salePrice ? p.promoPrice : p.salePrice;
                    const margin = effective - p.purchasePrice;
                    return (
                      <tr key={p.id} className="border-b border-champagne/50">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <img src={p.images[0] || '/brand/elegancy-ndiapaly-affiche.jpg'} alt="" className="w-10 h-12 rounded-lg object-cover shrink-0 border border-champagne" />
                            <div>
                              <div className="font-semibold text-obsidian">{p.name}</div>
                              <div className="text-[10px] text-anthracite/60">{p.sku} · {p.brand}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">{formatXOF(p.purchasePrice)}</td>
                        <td className="py-3 pr-3 font-bold">{formatXOF(effective)}</td>
                        <td className="py-3 pr-3 font-bold text-emerald-700">{formatXOF(margin)}</td>
                        <td className="py-3 flex flex-wrap gap-1.5">
                          {p.variants.map((v) => (
                            <span key={v.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-champagne/60">
                              <span>{v.size} · {v.color} : <strong>{v.stock}</strong></span>
                              <button
                                type="button"
                                onClick={() => postErp({ action: 'ADJUST_STOCK', productId: p.id, variantId: v.id, delta: 1, type: 'ENTREE', reason: 'Réapprovisionnement rapide' }, 'Stock +1 enregistré.')}
                                className="px-1.5 rounded bg-emerald-700 text-white font-bold"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => postErp({ action: 'ADJUST_STOCK', productId: p.id, variantId: v.id, delta: -1, type: 'INVENTAIRE', reason: 'Sortie / inventaire' }, 'Stock -1 enregistré.')}
                                className="px-1.5 rounded bg-rose-700 text-white font-bold"
                              >
                                -
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const size = window.prompt('Nouvelle taille / pointure (ex: L, 39, Unique) :', 'L');
                              if (!size) return;
                              const color = window.prompt('Couleur :', 'Noir') || 'Standard';
                              const stock = Number(window.prompt('Stock initial :', '5') || '0');
                              void postErp({ action: 'ADD_VARIANT', productId: p.id, size, color, stock }, 'Variante ajoutée.');
                            }}
                            className="px-2 py-1 rounded-lg border border-dashed border-gold-dark text-[10px] font-bold text-obsidian hover:bg-champagne"
                          >
                            + Variante
                          </button>
                        </td>
                        <td className="py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingProd(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-champagne text-obsidian font-semibold hover:bg-gold/30"
                            >
                              <Pencil className="w-3 h-3" /> Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Supprimer définitivement « ${p.name} » ?`)) {
                                  void postErp({ action: 'DELETE_PRODUCT', productId: p.id }, 'Produit supprimé.');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-800 font-semibold hover:bg-rose-200"
                            >
                              <Trash2 className="w-3 h-3" /> Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== 4. COMMANDES EN LIGNE & WHATSAPP ==================== */}
        {tab === 'orders' && (
          <div className="bg-white rounded-2xl p-5 border border-champagne space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-obsidian">Commandes en ligne & WhatsApp</h2>
            <div className="space-y-3">
              {data.orders.map((o) => (
                <div key={o.id} className="border border-champagne rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-obsidian">{o.reference}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${o.source === 'WHATSAPP' ? 'bg-emerald-100 text-emerald-800' : 'bg-champagne text-obsidian'}`}>
                        {o.source}
                      </span>
                      <span className="font-bold text-gold-dark">{formatXOF(o.totalAmount)}</span>
                    </div>
                    <div className="text-anthracite/80">
                      <strong>{o.customerName}</strong> · {o.customerPhone} · {o.deliveryAddress}
                    </div>
                    <div className="text-anthracite/60">
                      {o.items.map((i) => `${i.quantity}x ${i.productName} (${i.variantLabel})`).join(' · ')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={o.status}
                      onChange={(e) =>
                        postErp(
                          { action: 'UPDATE_ORDER_STATUS', orderId: o.id, status: e.target.value },
                          `Commande ${o.reference} mise à jour (${e.target.value}).`
                        )
                      }
                      className="px-3 py-2 rounded-xl border border-champagne bg-white font-semibold"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <a
                      href={`https://wa.me/${o.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Bonjour ${o.customerName}, nous confirmons votre commande ${o.reference} chez Élégancy Ndiapaly.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Supprimer la commande ${o.reference} ?`)) {
                          void postErp({ action: 'DELETE_ORDER', orderId: o.id }, 'Commande supprimée.');
                        }
                      }}
                      className="px-2.5 py-2 rounded-xl bg-rose-100 text-rose-800 font-semibold inline-flex items-center gap-1 hover:bg-rose-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== 5. CLIENTES, DETTES, CRÉANCES & AVANCES ==================== */}
        {tab === 'customers' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const out = await postErp({ action: 'ADD_CUSTOMER', ...newCust }, 'Fiche cliente créée.');
                if (out?.ok) setNewCust({ fullName: '', phone: '', address: '', notes: '' });
              }}
              className="bg-white rounded-2xl p-5 border border-champagne grid sm:grid-cols-4 gap-3 text-xs"
            >
              <input required placeholder="Nom & prénom cliente *" value={newCust.fullName} onChange={(e) => setNewCust({ ...newCust, fullName: e.target.value })} className="px-3 py-2 rounded-xl border border-champagne" />
              <input required placeholder="Téléphone *" value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-champagne" />
              <input placeholder="Adresse" value={newCust.address} onChange={(e) => setNewCust({ ...newCust, address: e.target.value })} className="px-3 py-2 rounded-xl border border-champagne" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold">Ajouter cliente</button>
            </form>

            <div className="bg-white rounded-2xl p-5 border border-champagne overflow-x-auto">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian mb-4">Fichier clientes, créances & avances</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-champagne text-anthracite/60 uppercase text-[10px]">
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Total achats</th>
                    <th className="py-2 pr-3">Total payé</th>
                    <th className="py-2 pr-3">Créance due</th>
                    <th className="py-2 pr-3">Avance dispo</th>
                    <th className="py-2">Actions rapides</th>
                  </tr>
                </thead>
                <tbody>
                  {data.customers.map((c) => (
                    <tr key={c.id} className="border-b border-champagne/50">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-obsidian">{c.fullName}</div>
                        <div className="text-[11px] text-anthracite/60">{c.phone} · {c.loyaltyPoints} pts</div>
                      </td>
                      <td className="py-3 pr-3">{formatXOF(c.totalPurchased)}</td>
                      <td className="py-3 pr-3">{formatXOF(c.totalPaid)}</td>
                      <td className="py-3 pr-3 font-bold text-rose-700">{formatXOF(c.balanceDue)}</td>
                      <td className="py-3 pr-3 font-bold text-emerald-700">{formatXOF(c.advanceBalance)}</td>
                      <td className="py-3 flex flex-wrap gap-1.5">
                        {c.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = window.prompt(`Montant versé par ${c.fullName} (solde dû : ${c.balanceDue} FCFA) :`, String(c.balanceDue));
                              const amt = Number(raw);
                              if (amt > 0) postErp({ action: 'SETTLE_DEBT', customerId: c.id, amount: amt, method: 'WAVE' }, 'Règlement enregistré et solde mis à jour.');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                          >
                            Encaisser créance
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const raw = window.prompt(`Montant de l’avance déposée par ${c.fullName} (FCFA) :`, '20000');
                            const amt = Number(raw);
                            if (amt > 0) postErp({ action: 'ADD_ADVANCE', customerId: c.id, amount: amt, method: 'WAVE' }, 'Avance cliente enregistrée.');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-obsidian text-ivory font-semibold"
                        >
                          + Avance
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCust(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-champagne text-obsidian font-semibold inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" /> Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Supprimer la cliente ${c.fullName} ?`)) {
                              void postErp({ action: 'DELETE_CUSTOMER', customerId: c.id }, 'Cliente supprimée.');
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-800 font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== 6. BÉNÉFICES & RAPPORTS ==================== */}
        {tab === 'profitability' && (
          <div className="bg-white rounded-2xl p-5 border border-champagne space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Rentabilité par produit & Exports</h2>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    `rentabilite-elegancy-ndiapaly-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['SKU', 'Produit', 'Prix Achat', 'Prix Vente', 'Marge Unitaire', 'Qté Vendue', 'CA', 'Bénéfice Brut', 'Stock'],
                    data.analytics.productPerformance.map((p) => [
                      p.sku,
                      p.name,
                      p.purchasePrice,
                      p.salePrice,
                      p.salePrice - p.purchasePrice,
                      p.unitsSold,
                      p.revenue,
                      p.profit,
                      p.stock,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian text-ivory text-xs font-bold"
              >
                <Download className="w-4 h-4" /> Exporter Excel (CSV)
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-champagne text-anthracite/60 uppercase text-[10px]">
                    <th className="py-2 pr-3">Produit</th>
                    <th className="py-2 pr-3">Prix achat</th>
                    <th className="py-2 pr-3">Prix vente</th>
                    <th className="py-2 pr-3">Taux marge</th>
                    <th className="py-2 pr-3">Vendus</th>
                    <th className="py-2">Bénéfice total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.analytics.productPerformance.map((p) => {
                    const unitProfit = p.salePrice - p.purchasePrice;
                    const rate = p.salePrice > 0 ? Math.round((unitProfit / p.salePrice) * 100) : 0;
                    return (
                      <tr key={p.productId} className="border-b border-champagne/50">
                        <td className="py-2.5 pr-3 font-semibold text-obsidian">{p.name}</td>
                        <td className="py-2.5 pr-3">{formatXOF(p.purchasePrice)}</td>
                        <td className="py-2.5 pr-3">{formatXOF(p.salePrice)}</td>
                        <td className="py-2.5 pr-3 font-bold text-gold-dark">{rate}%</td>
                        <td className="py-2.5 pr-3">{p.unitsSold}</td>
                        <td className="py-2.5 font-bold text-emerald-700">{formatXOF(p.profit)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== 7. CAISSE, DÉPENSES & FOURNISSEURS ==================== */}
        {tab === 'finance' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-5 border border-champagne space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian flex items-center gap-2">
                <Receipt className="w-5 h-5 text-gold-dark" /> Caisse du {data.cashSession.date} ({data.cashSession.status})
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-champagne/50 rounded-xl p-3">
                  <div className="text-anthracite/60">Solde d’ouverture</div>
                  <div className="text-base font-bold text-obsidian">{formatXOF(data.cashSession.openingBalance)}</div>
                </div>
                <div className="bg-emerald-50 rounded-xl p-3">
                  <div className="text-emerald-800">Solde théorique</div>
                  <div className="text-base font-bold text-emerald-900">{formatXOF(kpis.theoreticalCash)}</div>
                </div>
              </div>
              <div className="flex gap-2 text-xs">
                <input
                  type="number"
                  placeholder="Solde réel compté (FCFA)"
                  value={cashActual}
                  onChange={(e) => setCashActual(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-champagne"
                />
                <button
                  type="button"
                  onClick={() => postErp({ action: 'CLOSE_CASH', actualClosing: Number(cashActual) || kpis.theoreticalCash }, 'Caisse clôturée.')}
                  className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold"
                >
                  Clôturer caisse
                </button>
              </div>
              <div className="space-y-1.5 text-xs max-h-60 overflow-y-auto">
                {data.cashSession.movements.map((m) => (
                  <div key={m.id} className="flex justify-between py-1.5 border-b border-champagne/50">
                    <span>{m.label}</span>
                    <span className={m.type === 'ENTREE' ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                      {m.type === 'ENTREE' ? '+' : '-'}{formatXOF(m.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-champagne space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Dépenses & Fournisseurs</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const out = await postErp({ action: 'ADD_EXPENSE', ...newExp, amount: Number(newExp.amount) }, 'Dépense enregistrée.');
                  if (out?.ok) setNewExp({ label: '', category: 'EMBALLAGE', amount: '', paymentMethod: 'ESPECES' });
                }}
                className="grid grid-cols-2 gap-2 text-xs"
              >
                <input required placeholder="Libellé dépense *" value={newExp.label} onChange={(e) => setNewExp({ ...newExp, label: e.target.value })} className="col-span-2 px-3 py-2 rounded-xl border border-champagne" />
                <select value={newExp.category} onChange={(e) => setNewExp({ ...newExp, category: e.target.value })} className="px-3 py-2 rounded-xl border border-champagne bg-white">
                  {['LOYER', 'ELECTRICITE', 'INTERNET', 'TRANSPORT', 'LIVRAISON', 'PUBLICITE', 'EMBALLAGE', 'SALAIRES', 'DIVERS'].map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <input required type="number" placeholder="Montant (FCFA)" value={newExp.amount} onChange={(e) => setNewExp({ ...newExp, amount: e.target.value })} className="px-3 py-2 rounded-xl border border-champagne" />
                <button type="submit" className="col-span-2 py-2.5 rounded-xl bg-obsidian text-ivory font-bold">Enregistrer la dépense</button>
              </form>
              <div className="space-y-1.5 text-xs">
                {data.expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-champagne/50">
                    <span>{ex.label} ({ex.category})</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-rose-700">{formatXOF(ex.amount)}</span>
                      <button
                        type="button"
                        onClick={() => void postErp({ action: 'DELETE_EXPENSE', expenseId: ex.id }, 'Dépense supprimée.')}
                        className="text-rose-700 hover:text-rose-900"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-champagne space-y-2.5">
                <div className="text-xs font-bold uppercase text-anthracite/60">Fournisseurs (dettes : {formatXOF(kpis.supplierDebt)})</div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const out = await postErp({ action: 'ADD_SUPPLIER', ...newSup, totalPurchased: Number(newSup.totalPurchased) || 0, totalPaid: Number(newSup.totalPaid) || 0 }, 'Fournisseur ajouté.');
                    if (out?.ok) setNewSup({ name: '', phone: '', address: '', productsNote: '', totalPurchased: '', totalPaid: '' });
                  }}
                  className="grid grid-cols-2 gap-1.5 text-xs"
                >
                  <input required placeholder="Nom fournisseur *" value={newSup.name} onChange={(e) => setNewSup({ ...newSup, name: e.target.value })} className="px-2.5 py-1.5 rounded-lg border border-champagne" />
                  <input placeholder="Téléphone" value={newSup.phone} onChange={(e) => setNewSup({ ...newSup, phone: e.target.value })} className="px-2.5 py-1.5 rounded-lg border border-champagne" />
                  <input type="number" placeholder="Total achats (FCFA)" value={newSup.totalPurchased} onChange={(e) => setNewSup({ ...newSup, totalPurchased: e.target.value })} className="px-2.5 py-1.5 rounded-lg border border-champagne" />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-obsidian text-ivory font-bold">+ Fournisseur</button>
                </form>
                {data.suppliers.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b border-champagne/40">
                    <div>
                      <span className="font-semibold">{s.name}</span>
                      {s.phone && <span className="text-anthracite/60 ml-1.5">({s.phone})</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={s.balanceDue > 0 ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}>
                        {s.balanceDue > 0 ? `Dû : ${formatXOF(s.balanceDue)}` : 'Soldé'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void postErp({ action: 'DELETE_SUPPLIER', supplierId: s.id }, 'Fournisseur supprimé.')}
                        className="text-rose-700 hover:text-rose-900"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 8. PARAMÈTRES WHATSAPP & AUDIT ==================== */}
        {tab === 'settings' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-5 border border-champagne space-y-4 text-xs">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Paramètres Boutique & WhatsApp</h2>
              <div>
                <label className="block font-bold mb-1">Numéro WhatsApp de réception des commandes (format 22177...)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={waPhoneInput}
                    onChange={(e) => setWaPhoneInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-champagne"
                  />
                  <button
                    type="button"
                    onClick={() => postErp({ action: 'UPDATE_SETTINGS', whatsappPhone: waPhoneInput, displayPhone: `+${waPhoneInput}` }, 'Numéro WhatsApp mis à jour.')}
                    className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold"
                  >
                    Enregistrer
                  </button>
                </div>
              </div>
              <div className="bg-champagne/50 p-3 rounded-xl space-y-1">
                <div><strong>Enseigne :</strong> {data.settings.shopName} · {data.settings.subtitle}</div>
                <div><strong>Adresse :</strong> {data.settings.address}, {data.settings.city}, {data.settings.country}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-champagne space-y-3 text-xs">
              <h2 className="font-editorial text-2xl font-semibold text-obsidian">Journal d’audit (traçabilité)</h2>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {data.auditLogs.map((a) => (
                  <div key={a.id} className="py-1.5 border-b border-champagne/50">
                    <span className="font-bold text-obsidian">{a.action}</span> · <span>{a.actor}</span>
                    <div className="text-anthracite/70">{a.details}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODALE MODIFIER PRODUIT (AVEC UPLOAD PHOTO) */}
      {editingProd && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingProd(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await postErp(
                {
                  action: 'UPDATE_PRODUCT',
                  productId: editingProd.id,
                  name: editingProd.name,
                  brand: editingProd.brand,
                  categorySlug: editingProd.categorySlug,
                  purchasePrice: editingProd.purchasePrice,
                  salePrice: editingProd.salePrice,
                  promoPrice: editingProd.promoPrice,
                  description: editingProd.description,
                  status: editingProd.status,
                  imageUrl: editingProd.images[0],
                },
                'Produit mis à jour avec succès.'
              );
              if (out?.ok) setEditingProd(null);
            }}
            className="bg-ivory rounded-2xl max-w-lg w-full p-6 space-y-3 shadow-2xl border border-champagne text-xs"
          >
            <h3 className="font-editorial text-2xl font-semibold text-obsidian">Modifier l’article</h3>
            <input
              required
              value={editingProd.name}
              onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
              placeholder="Nom"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold mb-1">Achat (FCFA)</label>
                <input
                  type="number"
                  value={editingProd.purchasePrice}
                  onChange={(e) => setEditingProd({ ...editingProd, purchasePrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Vente (FCFA)</label>
                <input
                  type="number"
                  value={editingProd.salePrice}
                  onChange={(e) => setEditingProd({ ...editingProd, salePrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Promo (FCFA)</label>
                <input
                  type="number"
                  value={editingProd.promoPrice || ''}
                  onChange={(e) => setEditingProd({ ...editingProd, promoPrice: e.target.value ? Number(e.target.value) : null })}
                  className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
                />
              </div>
            </div>
            <textarea
              rows={3}
              value={editingProd.description}
              onChange={(e) => setEditingProd({ ...editingProd, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-champagne bg-white"
            />
            <div className="flex items-center gap-3">
              <img src={editingProd.images[0]} alt="" className="w-14 h-16 rounded-lg object-cover border" />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-gold-dark bg-white font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-gold-dark" /> Changer la photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadProductPhoto(f, (url) => setEditingProd((prev) => (prev ? { ...prev, images: [url, ...prev.images] } : null)));
                  }}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingProd(null)} className="px-4 py-2 rounded-xl border border-champagne font-bold">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold">
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE MODIFIER CLIENTE */}
      {editingCust && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingCust(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await postErp(
                {
                  action: 'UPDATE_CUSTOMER',
                  customerId: editingCust.id,
                  fullName: editingCust.fullName,
                  phone: editingCust.phone,
                  address: editingCust.address,
                  notes: editingCust.notes,
                },
                'Fiche cliente mise à jour.'
              );
              if (out?.ok) setEditingCust(null);
            }}
            className="bg-ivory rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl border border-champagne text-xs"
          >
            <h3 className="font-editorial text-2xl font-semibold text-obsidian">Modifier la fiche cliente</h3>
            <input required value={editingCust.fullName} onChange={(e) => setEditingCust({ ...editingCust, fullName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-champagne bg-white" placeholder="Nom complet" />
            <input required value={editingCust.phone} onChange={(e) => setEditingCust({ ...editingCust, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-champagne bg-white" placeholder="Téléphone" />
            <input value={editingCust.address || ''} onChange={(e) => setEditingCust({ ...editingCust, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-champagne bg-white" placeholder="Adresse" />
            <textarea rows={2} value={editingCust.notes || ''} onChange={(e) => setEditingCust({ ...editingCust, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-champagne bg-white" placeholder="Observations" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingCust(null)} className="px-4 py-2 rounded-xl border border-champagne font-bold">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-obsidian text-ivory font-bold">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
