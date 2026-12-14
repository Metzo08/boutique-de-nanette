import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Pool } from 'pg';
import { ElegancyDatabase, ProductItem } from './types';
import { buildInitialDatabase } from './seedData';

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_VERCEL ? path.join('/tmp', 'elegancy-data') : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'elegancy-db.json');

let memoryCache: ElegancyDatabase | null = null;
let pgPool: Pool | null = null;
let pgStatus: { connected: boolean; database: string; note: string } = {
  connected: false,
  database: 'nenette_db',
  note: 'Initialisation...',
};

function getPgPool(): Pool | null {
  const connStr =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.STORAGE_DATABASE_URL ||
    process.env.STORAGE_POSTGRES_URL;
  if (!connStr) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: connStr,
      max: 5,
      connectionTimeoutMillis: 4000,
      ssl: connStr.includes('neon.tech') || connStr.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pgPool;
}

export function getDbStatus() {
  return pgStatus;
}

export async function syncLoadFromPostgres(): Promise<ElegancyDatabase> {
  const pool = getPgPool();
  if (!pool) {
    pgStatus = { connected: false, database: 'nenette_db', note: 'Mode local JSON (DATABASE_URL absent)' };
    return readDb();
  }
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS elegancy_store_state (
        id VARCHAR(32) PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    const res = await pool.query(`SELECT payload FROM elegancy_store_state WHERE id = 'main' LIMIT 1`);
    pgStatus = { connected: true, database: 'nenette_db', note: 'PostgreSQL 17 connecté' };
    if (res.rows[0]?.payload) {
      memoryCache = res.rows[0].payload as ElegancyDatabase;
      return memoryCache;
    }
    const localDb = readDb();
    await pool.query(
      `INSERT INTO elegancy_store_state (id, payload, updated_at) VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify(localDb)]
    );
    return localDb;
  } catch (err) {
    pgStatus = {
      connected: false,
      database: 'nenette_db',
      note: `Repli JSON (vérifiez mot de passe postgres dans .env.local : ${err instanceof Error ? err.message.slice(0, 60) : 'connexion'})`,
    };
    return readDb();
  }
}

export function readDb(): ElegancyDatabase {
  if (memoryCache) return memoryCache;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      memoryCache = JSON.parse(raw) as ElegancyDatabase;
      return memoryCache;
    }
  } catch {
    // fallback to seed
  }
  const initial = buildInitialDatabase();
  writeDb(initial);
  return initial;
}

export function writeDb(db: ElegancyDatabase): void {
  memoryCache = db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // En environnement serverless lecture seule, la mémoire vive reste active
  }
  const pool = getPgPool();
  if (pool) {
    pool
      .query(
        `CREATE TABLE IF NOT EXISTS elegancy_store_state (
           id VARCHAR(32) PRIMARY KEY,
           payload JSONB NOT NULL,
           updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
         )`
      )
      .then(() =>
        pool.query(
          `INSERT INTO elegancy_store_state (id, payload, updated_at) VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [JSON.stringify(db)]
        )
      )
      .then(() => {
        pgStatus = { connected: true, database: 'nenette_db', note: 'PostgreSQL 17 synchronisé' };
      })
      .catch(() => {
        // Repli JSON déjà écrit
      });
  }
}

export function getProductTotalStock(p: ProductItem): number {
  return (p.variants || []).reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0);
}

export function getEffectivePrice(p: ProductItem, priceOverride?: number): number {
  if (priceOverride && priceOverride > 0) return priceOverride;
  if (p.promoPrice && p.promoPrice > 0 && p.promoPrice < p.salePrice) return p.promoPrice;
  return p.salePrice;
}

export function computeDashboardAnalytics(db: ElegancyDatabase) {
  const validSales = db.sales.filter((s) => s.status === 'VALIDEE');
  const totalRevenue = validSales.reduce((s, x) => s + x.totalAmount, 0);
  const totalGrossProfit = validSales.reduce(
    (s, x) => s + x.items.reduce((ls, i) => ls + i.lineProfit, 0),
    0
  );
  const totalExpenses = db.expenses.reduce((s, e) => s + e.amount, 0);
  const netOperatingProfit = totalGrossProfit - totalExpenses;
  const totalUnitsSold = validSales.reduce(
    (s, x) => s + x.items.reduce((ls, i) => ls + i.quantity, 0),
    0
  );

  let totalStockUnits = 0;
  let stockPurchaseValue = 0;
  let stockSaleValue = 0;
  const lowStockAlerts: Array<{ productId: string; name: string; stock: number; threshold: number; state: 'ALERTE' | 'EPUISE' }> = [];

  for (const p of db.products) {
    const qty = getProductTotalStock(p);
    totalStockUnits += qty;
    stockPurchaseValue += qty * p.purchasePrice;
    stockSaleValue += qty * getEffectivePrice(p);
    if (qty === 0) {
      lowStockAlerts.push({ productId: p.id, name: p.name, stock: 0, threshold: p.alertThreshold, state: 'EPUISE' });
    } else if (qty <= p.alertThreshold) {
      lowStockAlerts.push({ productId: p.id, name: p.name, stock: qty, threshold: p.alertThreshold, state: 'ALERTE' });
    }
  }

  const totalReceivables = db.customers.reduce((s, c) => s + Math.max(0, c.balanceDue), 0);
  const totalAdvances = db.customers.reduce((s, c) => s + Math.max(0, c.advanceBalance), 0);
  const pendingOrdersCount = db.orders.filter(
    (o) => !['LIVREE', 'ANNULEE', 'RETOURNEE'].includes(o.status)
  ).length;

  // Rentabilité & ventes par produit
  const productPerfMap = new Map<string, { productId: string; name: string; sku: string; categorySlug: string; purchasePrice: number; salePrice: number; unitsSold: number; revenue: number; profit: number; stock: number }>();
  for (const p of db.products) {
    productPerfMap.set(p.id, {
      productId: p.id,
      name: p.name,
      sku: p.sku,
      categorySlug: p.categorySlug,
      purchasePrice: p.purchasePrice,
      salePrice: getEffectivePrice(p),
      unitsSold: 0,
      revenue: 0,
      profit: 0,
      stock: getProductTotalStock(p),
    });
  }
  for (const s of validSales) {
    for (const item of s.items) {
      const entry = productPerfMap.get(item.productId);
      if (entry) {
        entry.unitsSold += item.quantity;
        entry.revenue += item.unitSalePrice * item.quantity;
        entry.profit += item.lineProfit;
      }
    }
  }
  const productPerformance = Array.from(productPerfMap.values()).sort((a, b) => b.profit - a.profit);
  const topSelling = [...productPerformance].sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 5);
  const slowMoving = [...productPerformance].filter((p) => p.unitsSold === 0 && p.stock > 0).slice(0, 5);

  // Ventes par catégorie
  const categoryRevenueMap = new Map<string, { slug: string; name: string; revenue: number; profit: number; units: number }>();
  for (const c of db.categories) {
    categoryRevenueMap.set(c.slug, { slug: c.slug, name: c.name, revenue: 0, profit: 0, units: 0 });
  }
  for (const pp of productPerformance) {
    const cat = categoryRevenueMap.get(pp.categorySlug);
    if (cat) {
      cat.revenue += pp.revenue;
      cat.profit += pp.profit;
      cat.units += pp.unitsSold;
    }
  }

  // Suggestions intelligentes de réapprovisionnement (Module 12)
  const restockSuggestions = lowStockAlerts.map((a) => ({
    productName: a.name,
    currentStock: a.stock,
    recommendedOrder: Math.max(5, a.threshold * 2),
    message:
      a.stock === 0
        ? `${a.name} est en rupture totale (0 unité). Un réapprovisionnement prioritaire de ${Math.max(5, a.threshold * 2)} unités est recommandé.`
        : `${a.name} n’a plus que ${a.stock} unité(s) en stock (seuil : ${a.threshold}). Un réapprovisionnement de ${Math.max(5, a.threshold * 2)} unités est conseillé.`,
  }));

  // Caisse théorique
  const cashIn = db.cashSession.movements.filter((m) => m.type === 'ENTREE').reduce((s, m) => s + m.amount, 0);
  const cashOut = db.cashSession.movements.filter((m) => m.type === 'SORTIE').reduce((s, m) => s + m.amount, 0);
  const theoreticalCash = db.cashSession.openingBalance + cashIn - cashOut;

  return {
    kpis: {
      totalRevenue,
      totalGrossProfit,
      netOperatingProfit,
      salesCount: validSales.length,
      totalStockUnits,
      totalUnitsSold,
      stockPurchaseValue,
      stockSaleValue,
      totalReceivables,
      totalAdvances,
      totalExpenses,
      pendingOrdersCount,
      supplierDebt: db.suppliers.reduce((s, sup) => s + Math.max(0, sup.balanceDue), 0),
      theoreticalCash,
    },
    lowStockAlerts,
    productPerformance,
    topSelling,
    slowMoving,
    categoryBreakdown: Array.from(categoryRevenueMap.values()),
    restockSuggestions,
  };
}

export function answerManagerQuestion(db: ElegancyDatabase, question: string): string {
  const q = question.toLowerCase();
  const a = computeDashboardAnalytics(db);
  const fmt = (n: number) => `${new Intl.NumberFormat('fr-FR').format(Math.round(n))} FCFA`;

  if (q.includes('vendu') && (q.includes('aujourd') || q.includes('jour'))) {
    const today = new Date().toISOString().slice(0, 10);
    const todaySales = db.sales.filter((s) => s.status === 'VALIDEE' && s.createdAt.startsWith(today));
    const sum = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);
    return `Aujourd’hui (${today}), la boutique a enregistré ${todaySales.length} vente(s) pour un chiffre d’affaires de ${fmt(sum)}.`;
  }
  if (q.includes('bénéfice') || q.includes('benefice') || q.includes('rentab') || q.includes('gagné')) {
    const top = a.productPerformance.slice(0, 3).map((p, i) => `${i + 1}. ${p.name} (${fmt(p.profit)})`).join(' · ');
    return `Bénéfice brut commercial : ${fmt(a.kpis.totalGrossProfit)} sur un chiffre d’affaires de ${fmt(a.kpis.totalRevenue)}. Après ${fmt(a.kpis.totalExpenses)} de dépenses, le résultat opérationnel net est de ${fmt(a.kpis.netOperatingProfit)}. Produits les plus rentables : ${top}.`;
  }
  if (q.includes('doiv') || q.includes('dette') || q.includes('créance') || q.includes('creance') || q.includes('impay')) {
    const debtors = db.customers.filter((c) => c.balanceDue > 0);
    if (debtors.length === 0) return 'Aucune cliente ne doit actuellement d’argent à la boutique.';
    const list = debtors.map((c) => `${c.fullName} (${c.phone}) : ${fmt(c.balanceDue)}`).join(' · ');
    return `${debtors.length} cliente(s) ont un solde restant dû pour un total de ${fmt(a.kpis.totalReceivables)} : ${list}.`;
  }
  if (q.includes('avance')) {
    const adv = db.customers.filter((c) => c.advanceBalance > 0);
    if (adv.length === 0) return 'Aucune avance cliente en cours.';
    return `Total des avances clientes disponibles : ${fmt(a.kpis.totalAdvances)} (${adv.map((c) => `${c.fullName} : ${fmt(c.advanceBalance)}`).join(' · ')}).`;
  }
  if (q.includes('commander') || q.includes('réappro') || q.includes('reappro') || q.includes('alerte') || q.includes('épuis')) {
    if (a.restockSuggestions.length === 0) return 'Tous vos articles disposent actuellement d’un stock supérieur à leur seuil d’alerte.';
    return `Suggestions de réapprovisionnement (${a.restockSuggestions.length}) : ${a.restockSuggestions.map((r) => r.message).join(' ')}`;
  }
  if (q.includes('stock') || q.includes('valeur')) {
    return `Stock disponible : ${a.kpis.totalStockUnits} articles répartis sur ${db.products.length} références. Valeur au coût d’achat : ${fmt(a.kpis.stockPurchaseValue)} (potentiel de vente : ${fmt(a.kpis.stockSaleValue)}).`;
  }
  return `Synthèse Élégancy Ndiapaly : CA ${fmt(a.kpis.totalRevenue)} · Bénéfice brut ${fmt(a.kpis.totalGrossProfit)} · Résultat net ${fmt(a.kpis.netOperatingProfit)} · Stock ${a.kpis.totalStockUnits} unités (${fmt(a.kpis.stockPurchaseValue)}) · Créances clients ${fmt(a.kpis.totalReceivables)} · Commandes en attente : ${a.kpis.pendingOrdersCount}.`;
}

export function addAudit(db: ElegancyDatabase, actor: string, action: string, details: string) {
  db.auditLogs.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actor,
    action,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 200) db.auditLogs = db.auditLogs.slice(0, 200);
}
