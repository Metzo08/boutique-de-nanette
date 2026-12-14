export type UserRole = 'SUPER_ADMIN' | 'GESTIONNAIRE' | 'VENDEUSE' | 'STOCK' | 'COMPTABLE';

export interface BoutiqueSettings {
  shopName: string;
  subtitle: string;
  ownerName: string;
  address: string;
  city: string;
  country: string;
  whatsappPhone: string; // format international sans + ex: 221776026783 ou numéro de Nanette
  displayPhone: string;
  email: string;
  currency: 'XOF';
  deliveryFeeDakar: number;
  deliveryFeeInternational: number;
  promoBanner: string;
}

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
  subCategories: string[];
}

export interface ProductVariantItem {
  id: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  priceOverride?: number;
}

export interface ProductItem {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  subCategory: string;
  description: string;
  purchasePrice: number; // Coût d'achat unitaire (XOF)
  salePrice: number; // Prix de vente public (XOF)
  promoPrice?: number | null;
  alertThreshold: number;
  status: 'DISPONIBLE' | 'EPUISE' | 'MASQUE';
  isFeatured: boolean;
  isNew: boolean;
  images: string[];
  attributes: Record<string, string>;
  variants: ProductVariantItem[];
  createdAt: string;
}

export interface CustomerItem {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  loyaltyPoints: number;
  totalPurchased: number;
  totalPaid: number;
  balanceDue: number; // Créance boutique sur la cliente
  advanceBalance: number; // Avance versée par la cliente
  nextDueDate?: string;
  createdAt: string;
}

export interface SaleLineItem {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitSalePrice: number;
  unitPurchaseCost: number; // Figé au moment de la vente
  lineProfit: number;
}

export interface SaleRecord {
  id: string;
  reference: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  channel: 'POS' | 'EN_LIGNE' | 'WHATSAPP';
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentMethod: 'ESPECES' | 'WAVE' | 'ORANGE_MONEY' | 'VIREMENT' | 'PARTIEL' | 'CREDIT' | 'AVANCE';
  status: 'VALIDEE' | 'ANNULEE' | 'RETOURNEE';
  items: SaleLineItem[];
  actor: string;
  createdAt: string;
}

export type OrderStatus =
  | 'NOUVELLE'
  | 'EN_ATTENTE_CONFIRMATION'
  | 'CONFIRMEE'
  | 'EN_PREPARATION'
  | 'PRETE'
  | 'EN_LIVRAISON'
  | 'LIVREE'
  | 'ANNULEE'
  | 'RETOURNEE';

export interface OnlineOrderItem {
  id: string;
  reference: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryMode: 'LIVRAISON_DAKAR' | 'LIVRAISON_INTERNATIONALE' | 'RETRAIT_BOUTIQUE';
  deliveryFee: number;
  paymentMethod: 'WAVE' | 'ORANGE_MONEY' | 'PAIEMENT_LIVRAISON' | 'ESPECES_BOUTIQUE' | 'PARTIEL' | 'WHATSAPP';
  source: 'SITE_WEB' | 'WHATSAPP';
  promoCode?: string;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  status: OrderStatus;
  courierName?: string;
  notes?: string;
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    quantity: number;
    unitSalePrice: number;
  }>;
  createdAt: string;
}

export interface StockMovementItem {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  type: 'ENTREE' | 'VENTE' | 'RETOUR' | 'ENDOMMAGE' | 'PERTE' | 'INVENTAIRE';
  quantity: number; // positif ou négatif
  reason: string;
  actor: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  reference: string;
  customerId?: string;
  customerName: string;
  saleId?: string;
  amount: number;
  method: string;
  kind: 'VENTE' | 'REGLEMENT_CREANCE' | 'AVANCE' | 'REMBOURSEMENT';
  note: string;
  actor: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  label: string;
  category:
    | 'LOYER'
    | 'ELECTRICITE'
    | 'INTERNET'
    | 'TRANSPORT'
    | 'LIVRAISON'
    | 'PUBLICITE'
    | 'EMBALLAGE'
    | 'SALAIRES'
    | 'DIVERS';
  amount: number;
  paymentMethod: string;
  actor: string;
  date: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  phone: string;
  address: string;
  productsNote: string;
  totalPurchased: number;
  totalPaid: number;
  balanceDue: number;
}

export interface CashSession {
  date: string;
  openingBalance: number;
  status: 'OUVERTE' | 'CLOTUREE';
  actualClosing?: number;
  movements: Array<{
    id: string;
    type: 'ENTREE' | 'SORTIE';
    amount: number;
    label: string;
    actor: string;
    createdAt: string;
  }>;
}

export interface PromotionCode {
  code: string;
  label: string;
  discountPct: number;
  minAmount: number;
  isActive: boolean;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  totpSecret: string;
  totpEnabled: boolean;
  isActive: boolean;
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface ElegancyDatabase {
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
  promotions: PromotionCode[];
  users: AdminUserRecord[];
  auditLogs: AuditLogRecord[];
}
