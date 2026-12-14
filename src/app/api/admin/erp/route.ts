import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import {
  readDb,
  writeDb,
  syncLoadFromPostgres,
  getDbStatus,
  computeDashboardAnalytics,
  answerManagerQuestion,
  getEffectivePrice,
  getProductTotalStock,
  addAudit,
} from '@/lib/storeEngine';
import { SESSION_COOKIE, verifySession } from '@/lib/auth';

async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySession(token);
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Authentification requise.' }, { status: 401 });

  const db = await syncLoadFromPostgres();
  const analytics = computeDashboardAnalytics(db);
  return NextResponse.json({
    user: session,
    dbStatus: getDbStatus(),
    analytics,
    settings: db.settings,
    categories: db.categories,
    products: db.products,
    customers: db.customers,
    sales: db.sales,
    orders: db.orders,
    stockMovements: db.stockMovements.slice(0, 80),
    payments: db.payments.slice(0, 80),
    expenses: db.expenses,
    suppliers: db.suppliers,
    cashSession: db.cashSession,
    promotions: db.promotions,
    auditLogs: db.auditLogs.slice(0, 60),
    users: db.users.map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      totpEnabled: u.totpEnabled,
      isActive: u.isActive,
    })),
  });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Authentification requise.' }, { status: 401 });

  try {
    const body = await req.json();
    const action = String(body.action || '');
    const db = readDb();
    const actor = session.fullName;

    if (action === 'ASK_AI') {
      const answer = answerManagerQuestion(db, String(body.question || ''));
      return NextResponse.json({ ok: true, answer });
    }

    if (action === 'CREATE_PRODUCT') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE', 'STOCK'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante pour créer un produit.' }, { status: 403 });
      }
      const name = String(body.name || '').trim();
      const purchasePrice = Math.max(0, Number(body.purchasePrice) || 0);
      const salePrice = Math.max(0, Number(body.salePrice) || 0);
      const promoPrice = body.promoPrice ? Math.max(0, Number(body.promoPrice)) : null;
      if (!name || salePrice <= 0) {
        return NextResponse.json({ error: 'Nom et prix de vente valides obligatoires.' }, { status: 400 });
      }
      const slugBase = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const id = `prod-${crypto.randomBytes(3).toString('hex')}`;
      const sku = `EN-${String(db.products.length + 1).padStart(3, '0')}`;
      const rawVariants = Array.isArray(body.variants) && body.variants.length > 0
        ? body.variants
        : [{ size: body.size || 'Unique', color: body.color || 'Noir', stock: Number(body.stock) || 5 }];

      const variants = rawVariants.map((v: { size?: string; color?: string; stock?: number }, idx: number) => ({
        id: `var-${id}-${idx + 1}`,
        sku: `${sku}-${idx + 1}`,
        size: String(v.size || 'Unique'),
        color: String(v.color || 'Standard'),
        stock: Math.max(0, Number(v.stock) || 0),
      }));

      const image = String(body.imageUrl || '/brand/elegancy-ndiapaly-affiche.jpg').trim();
      const product = {
        id,
        sku,
        slug: `${slugBase}-${crypto.randomBytes(2).toString('hex')}`,
        name,
        brand: String(body.brand || 'Élégancy Ndiapaly'),
        categorySlug: String(body.categorySlug || 'vetements'),
        subCategory: String(body.subCategory || 'Collection'),
        description: String(body.description || 'Pièce sélectionnée Élégancy Ndiapaly chez Nanette MBENGUE.'),
        purchasePrice,
        salePrice,
        promoPrice,
        alertThreshold: Math.max(1, Number(body.alertThreshold) || 3),
        status: 'DISPONIBLE' as const,
        isFeatured: Boolean(body.isFeatured),
        isNew: true,
        images: [image],
        attributes: {},
        variants,
        createdAt: new Date().toISOString(),
      };

      db.products.unshift(product);
      for (const v of variants) {
        if (v.stock > 0) {
          db.stockMovements.unshift({
            id: `mv-${crypto.randomBytes(4).toString('hex')}`,
            productId: product.id,
            productName: product.name,
            variantId: v.id,
            variantLabel: `${v.size} · ${v.color}`,
            type: 'ENTREE',
            quantity: v.stock,
            reason: 'Enregistrement initial produit',
            actor,
            createdAt: new Date().toISOString(),
          });
        }
      }
      addAudit(db, actor, 'AJOUT_PRODUIT', `Produit ${name} (${sku}) publié (${getProductTotalStock(product)} unités).`);
      writeDb(db);
      return NextResponse.json({ ok: true, product });
    }

    if (action === 'ADJUST_STOCK') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE', 'STOCK'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante.' }, { status: 403 });
      }
      const product = db.products.find((p) => p.id === body.productId);
      const variant = product?.variants.find((v) => v.id === body.variantId);
      if (!product || !variant) return NextResponse.json({ error: 'Produit/variante introuvable.' }, { status: 404 });
      const delta = Number(body.delta) || 0;
      const type = body.type || (delta >= 0 ? 'ENTREE' : 'INVENTAIRE');
      variant.stock = Math.max(0, variant.stock + delta);
      product.status = getProductTotalStock(product) === 0 ? 'EPUISE' : 'DISPONIBLE';
      db.stockMovements.unshift({
        id: `mv-${crypto.randomBytes(4).toString('hex')}`,
        productId: product.id,
        productName: product.name,
        variantId: variant.id,
        variantLabel: `${variant.size} · ${variant.color}`,
        type,
        quantity: delta,
        reason: String(body.reason || 'Ajustement manuel de stock'),
        actor,
        createdAt: new Date().toISOString(),
      });
      addAudit(db, actor, 'MOUVEMENT_STOCK', `${product.name} (${variant.size} · ${variant.color}) : ${delta >= 0 ? '+' : ''}${delta} (${type}).`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'CREATE_POS_SALE') {
      const itemsInput = Array.isArray(body.items) ? body.items : [];
      if (itemsInput.length === 0) return NextResponse.json({ error: 'Ajoutez au moins un article.' }, { status: 400 });

      const saleItems = [];
      let subtotal = 0;
      for (const it of itemsInput) {
        const product = db.products.find((p) => p.id === it.productId);
        const variant = product?.variants.find((v) => v.id === it.variantId) || product?.variants[0];
        const qty = Math.max(1, Number(it.quantity) || 1);
        if (!product || !variant) return NextResponse.json({ error: 'Article introuvable.' }, { status: 400 });
        if (variant.stock < qty) {
          return NextResponse.json({ error: `Stock insuffisant pour ${product.name} (${variant.size} · ${variant.color}).` }, { status: 400 });
        }
        const unitSalePrice = getEffectivePrice(product, variant.priceOverride);
        const unitPurchaseCost = product.purchasePrice; // Figé à la vente (Section 17)
        subtotal += unitSalePrice * qty;
        saleItems.push({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: `${variant.size} · ${variant.color}`,
          quantity: qty,
          unitSalePrice,
          unitPurchaseCost,
          lineProfit: (unitSalePrice - unitPurchaseCost) * qty,
        });
      }

      const discount = Math.max(0, Math.min(subtotal, Number(body.discount) || 0));
      const totalAmount = subtotal - discount;
      const paymentMethod = body.paymentMethod || 'ESPECES';
      let paidAmount =
        paymentMethod === 'CREDIT'
          ? 0
          : paymentMethod === 'PARTIEL'
            ? Math.max(0, Math.min(totalAmount, Number(body.paidAmount) || 0))
            : totalAmount;

      let customer = db.customers.find((c) => c.id === body.customerId);
      const customerName = customer?.fullName || String(body.customerName || 'Cliente comptoir').trim();
      const customerPhone = customer?.phone || String(body.customerPhone || '').trim();

      // Si utilisation d'une avance cliente existante
      if (paymentMethod === 'AVANCE' && customer) {
        const usedAdvance = Math.min(customer.advanceBalance, totalAmount);
        customer.advanceBalance -= usedAdvance;
        paidAmount = usedAdvance;
      }

      const balanceDue = Math.max(0, totalAmount - paidAmount);

      // Décrémentation atomique du stock + journalisation mouvements
      const saleRef = `VTE-${new Date().getFullYear()}-${String(db.sales.length + 1).padStart(3, '0')}`;
      for (const si of saleItems) {
        const prod = db.products.find((p) => p.id === si.productId)!;
        const vari = prod.variants.find((v) => v.id === si.variantId)!;
        vari.stock = Math.max(0, vari.stock - si.quantity);
        prod.status = getProductTotalStock(prod) === 0 ? 'EPUISE' : 'DISPONIBLE';
        db.stockMovements.unshift({
          id: `mv-${crypto.randomBytes(4).toString('hex')}`,
          productId: prod.id,
          productName: prod.name,
          variantId: vari.id,
          variantLabel: si.variantLabel,
          type: 'VENTE',
          quantity: -si.quantity,
          reason: `Vente POS ${saleRef} (${customerName})`,
          actor,
          createdAt: new Date().toISOString(),
        });
      }

      const sale = {
        id: `sale-${crypto.randomBytes(4).toString('hex')}`,
        reference: saleRef,
        customerId: customer?.id,
        customerName,
        customerPhone,
        channel: 'POS' as const,
        subtotal,
        discount,
        totalAmount,
        paidAmount,
        balanceDue,
        paymentMethod,
        status: 'VALIDEE' as const,
        items: saleItems,
        actor,
        createdAt: new Date().toISOString(),
      };
      db.sales.unshift(sale);

      if (customer) {
        customer.totalPurchased += totalAmount;
        customer.totalPaid += paidAmount;
        customer.balanceDue += balanceDue;
        customer.loyaltyPoints += Math.floor(totalAmount / 1000);
      }

      if (paidAmount > 0 && paymentMethod !== 'AVANCE') {
        db.payments.unshift({
          id: `pay-${crypto.randomBytes(4).toString('hex')}`,
          reference: `REG-${new Date().getFullYear()}-${String(db.payments.length + 1).padStart(3, '0')}`,
          customerId: customer?.id,
          customerName,
          saleId: sale.id,
          amount: paidAmount,
          method: paymentMethod,
          kind: 'VENTE',
          note: `Paiement sur ${saleRef}`,
          actor,
          createdAt: new Date().toISOString(),
        });
        db.cashSession.movements.unshift({
          id: `cm-${crypto.randomBytes(4).toString('hex')}`,
          type: 'ENTREE',
          amount: paidAmount,
          label: `Encaissement ${saleRef} (${paymentMethod})`,
          actor,
          createdAt: new Date().toISOString(),
        });
      }

      addAudit(db, actor, 'VENTE_POS', `Vente ${saleRef} : ${totalAmount} FCFA (payé ${paidAmount} FCFA, reste dû ${balanceDue} FCFA).`);
      writeDb(db);
      return NextResponse.json({ ok: true, sale });
    }

    if (action === 'UPDATE_ORDER_STATUS') {
      const order = db.orders.find((o) => o.id === body.orderId);
      if (!order) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
      const prevStatus = order.status;
      order.status = body.status;
      if (body.courierName !== undefined) order.courierName = String(body.courierName);

      // Si passage en CONFIRMEE depuis NOUVELLE/EN_ATTENTE : convertir en vente + décrémenter le stock
      if (
        (body.status === 'CONFIRMEE' || body.status === 'LIVREE') &&
        ['NOUVELLE', 'EN_ATTENTE_CONFIRMATION'].includes(prevStatus)
      ) {
        const saleItems = [];
        for (const it of order.items) {
          const prod = db.products.find((p) => p.id === it.productId);
          const vari = prod?.variants.find((v) => v.id === it.variantId);
          if (prod && vari) {
            vari.stock = Math.max(0, vari.stock - it.quantity);
            prod.status = getProductTotalStock(prod) === 0 ? 'EPUISE' : 'DISPONIBLE';
            db.stockMovements.unshift({
              id: `mv-${crypto.randomBytes(4).toString('hex')}`,
              productId: prod.id,
              productName: prod.name,
              variantId: vari.id,
              variantLabel: it.variantLabel,
              type: 'VENTE',
              quantity: -it.quantity,
              reason: `Confirmation commande ${order.reference}`,
              actor,
              createdAt: new Date().toISOString(),
            });
            saleItems.push({
              productId: prod.id,
              variantId: vari.id,
              productName: prod.name,
              variantLabel: it.variantLabel,
              quantity: it.quantity,
              unitSalePrice: it.unitSalePrice,
              unitPurchaseCost: prod.purchasePrice,
              lineProfit: (it.unitSalePrice - prod.purchasePrice) * it.quantity,
            });
          }
        }
        const saleRef = `VTE-${new Date().getFullYear()}-${String(db.sales.length + 1).padStart(3, '0')}`;
        const paid = body.status === 'LIVREE' ? order.totalAmount : 0;
        db.sales.unshift({
          id: `sale-${crypto.randomBytes(4).toString('hex')}`,
          reference: saleRef,
          customerId: order.customerId,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          channel: order.source === 'WHATSAPP' ? 'WHATSAPP' : 'EN_LIGNE',
          subtotal: order.totalAmount + order.discount - order.deliveryFee,
          discount: order.discount,
          totalAmount: order.totalAmount,
          paidAmount: paid,
          balanceDue: Math.max(0, order.totalAmount - paid),
          paymentMethod: order.paymentMethod === 'WAVE' ? 'WAVE' : order.paymentMethod === 'ORANGE_MONEY' ? 'ORANGE_MONEY' : 'ESPECES',
          status: 'VALIDEE',
          items: saleItems,
          actor,
          createdAt: new Date().toISOString(),
        });
      }

      addAudit(db, actor, 'STATUT_COMMANDE', `Commande ${order.reference} passée de ${prevStatus} à ${order.status}.`);
      writeDb(db);
      return NextResponse.json({ ok: true, order });
    }

    if (action === 'ADD_CUSTOMER') {
      const fullName = String(body.fullName || '').trim();
      const phone = String(body.phone || '').trim();
      if (!fullName || !phone) return NextResponse.json({ error: 'Nom et téléphone obligatoires.' }, { status: 400 });
      const exists = db.customers.find((c) => c.phone.replace(/\s+/g, '') === phone.replace(/\s+/g, ''));
      if (exists) return NextResponse.json({ error: 'Une cliente avec ce numéro existe déjà.' }, { status: 409 });
      const customer = {
        id: `cli-${crypto.randomBytes(4).toString('hex')}`,
        fullName,
        phone,
        email: String(body.email || ''),
        address: String(body.address || ''),
        notes: String(body.notes || ''),
        loyaltyPoints: 0,
        totalPurchased: 0,
        totalPaid: 0,
        balanceDue: 0,
        advanceBalance: 0,
        createdAt: new Date().toISOString(),
      };
      db.customers.unshift(customer);
      addAudit(db, actor, 'NOUVELLE_CLIENTE', `Fiche cliente créée : ${fullName} (${phone}).`);
      writeDb(db);
      return NextResponse.json({ ok: true, customer });
    }

    if (action === 'SETTLE_DEBT' || action === 'ADD_ADVANCE') {
      const customer = db.customers.find((c) => c.id === body.customerId);
      const amount = Math.max(0, Number(body.amount) || 0);
      if (!customer || amount <= 0) return NextResponse.json({ error: 'Cliente et montant valide requis.' }, { status: 400 });
      const method = String(body.method || 'WAVE');

      if (action === 'SETTLE_DEBT') {
        const applied = Math.min(customer.balanceDue, amount);
        customer.balanceDue = Math.max(0, customer.balanceDue - applied);
        customer.totalPaid += applied;
        if (amount > applied) {
          customer.advanceBalance += amount - applied;
        }
      } else {
        customer.advanceBalance += amount;
      }

      const payRef = `REG-${new Date().getFullYear()}-${String(db.payments.length + 1).padStart(3, '0')}`;
      db.payments.unshift({
        id: `pay-${crypto.randomBytes(4).toString('hex')}`,
        reference: payRef,
        customerId: customer.id,
        customerName: customer.fullName,
        amount,
        method,
        kind: action === 'SETTLE_DEBT' ? 'REGLEMENT_CREANCE' : 'AVANCE',
        note: String(body.note || (action === 'SETTLE_DEBT' ? 'Règlement créance cliente' : 'Dépôt avance cliente')),
        actor,
        createdAt: new Date().toISOString(),
      });
      db.cashSession.movements.unshift({
        id: `cm-${crypto.randomBytes(4).toString('hex')}`,
        type: 'ENTREE',
        amount,
        label: `${action === 'SETTLE_DEBT' ? 'Règlement créance' : 'Avance'} ${customer.fullName} (${method})`,
        actor,
        createdAt: new Date().toISOString(),
      });
      addAudit(db, actor, action, `${customer.fullName} : ${amount} FCFA via ${method} (${payRef}).`);
      writeDb(db);
      return NextResponse.json({ ok: true, customer, payRef });
    }

    if (action === 'ADD_EXPENSE') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE', 'COMPTABLE'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante.' }, { status: 403 });
      }
      const label = String(body.label || '').trim();
      const amount = Math.max(0, Number(body.amount) || 0);
      if (!label || amount <= 0) return NextResponse.json({ error: 'Libellé et montant requis.' }, { status: 400 });
      const expense = {
        id: `exp-${crypto.randomBytes(4).toString('hex')}`,
        label,
        category: body.category || 'DIVERS',
        amount,
        paymentMethod: String(body.paymentMethod || 'ESPECES'),
        actor,
        date: new Date().toISOString().slice(0, 10),
      };
      db.expenses.unshift(expense);
      db.cashSession.movements.unshift({
        id: `cm-${crypto.randomBytes(4).toString('hex')}`,
        type: 'SORTIE',
        amount,
        label: `Dépense : ${label}`,
        actor,
        createdAt: new Date().toISOString(),
      });
      addAudit(db, actor, 'DEPENSE', `${label} (${expense.category}) : ${amount} FCFA.`);
      writeDb(db);
      return NextResponse.json({ ok: true, expense });
    }

    if (action === 'CLOSE_CASH') {
      const actualClosing = Math.max(0, Number(body.actualClosing) || 0);
      db.cashSession.actualClosing = actualClosing;
      db.cashSession.status = 'CLOTUREE';
      addAudit(db, actor, 'CLOTURE_CAISSE', `Clôture caisse ${db.cashSession.date} : solde réel déclaré ${actualClosing} FCFA.`);
      writeDb(db);
      return NextResponse.json({ ok: true, cashSession: db.cashSession });
    }

    if (action === 'UPDATE_PRODUCT') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE', 'STOCK'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante.' }, { status: 403 });
      }
      const p = db.products.find((item) => item.id === body.productId);
      if (!p) return NextResponse.json({ error: 'Produit introuvable.' }, { status: 404 });
      if (body.name) p.name = String(body.name).trim();
      if (body.brand !== undefined) p.brand = String(body.brand).trim();
      if (body.categorySlug) p.categorySlug = String(body.categorySlug);
      if (body.subCategory !== undefined) p.subCategory = String(body.subCategory);
      if (body.description !== undefined) p.description = String(body.description);
      if (body.purchasePrice !== undefined) p.purchasePrice = Math.max(0, Number(body.purchasePrice) || 0);
      if (body.salePrice !== undefined) p.salePrice = Math.max(0, Number(body.salePrice) || 0);
      if (body.promoPrice !== undefined) p.promoPrice = body.promoPrice ? Math.max(0, Number(body.promoPrice)) : null;
      if (body.status) p.status = body.status;
      if (body.imageUrl && String(body.imageUrl).trim()) {
        p.images = [String(body.imageUrl).trim(), ...p.images.filter((img) => img !== String(body.imageUrl).trim())];
      }
      addAudit(db, actor, 'MODIFICATION_PRODUIT', `Produit modifié : ${p.name} (${p.salePrice} FCFA).`);
      writeDb(db);
      return NextResponse.json({ ok: true, product: p });
    }

    if (action === 'DELETE_PRODUCT') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante pour supprimer un produit.' }, { status: 403 });
      }
      const idx = db.products.findIndex((item) => item.id === body.productId);
      if (idx === -1) return NextResponse.json({ error: 'Produit introuvable.' }, { status: 404 });
      const [removed] = db.products.splice(idx, 1);
      addAudit(db, actor, 'SUPPRESSION_PRODUIT', `Produit supprimé : ${removed.name} (${removed.sku}).`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'ADD_VARIANT') {
      const p = db.products.find((item) => item.id === body.productId);
      if (!p) return NextResponse.json({ error: 'Produit introuvable.' }, { status: 404 });
      const size = String(body.size || 'Unique').trim();
      const color = String(body.color || 'Standard').trim();
      const stock = Math.max(0, Number(body.stock) || 0);
      const v = {
        id: `var-${p.id}-${crypto.randomBytes(2).toString('hex')}`,
        sku: `${p.sku}-${p.variants.length + 1}`,
        size,
        color,
        stock,
      };
      p.variants.push(v);
      p.status = getProductTotalStock(p) === 0 ? 'EPUISE' : 'DISPONIBLE';
      addAudit(db, actor, 'AJOUT_VARIANTE', `${p.name} : variante ${size} · ${color} (${stock} u).`);
      writeDb(db);
      return NextResponse.json({ ok: true, variant: v });
    }

    if (action === 'UPDATE_CUSTOMER') {
      const c = db.customers.find((x) => x.id === body.customerId);
      if (!c) return NextResponse.json({ error: 'Cliente introuvable.' }, { status: 404 });
      if (body.fullName) c.fullName = String(body.fullName).trim();
      if (body.phone) c.phone = String(body.phone).trim();
      if (body.address !== undefined) c.address = String(body.address).trim();
      if (body.notes !== undefined) c.notes = String(body.notes).trim();
      addAudit(db, actor, 'MODIFICATION_CLIENTE', `Fiche cliente mise à jour : ${c.fullName}.`);
      writeDb(db);
      return NextResponse.json({ ok: true, customer: c });
    }

    if (action === 'DELETE_CUSTOMER') {
      const idx = db.customers.findIndex((x) => x.id === body.customerId);
      if (idx === -1) return NextResponse.json({ error: 'Cliente introuvable.' }, { status: 404 });
      if (db.customers[idx].balanceDue > 0) {
        return NextResponse.json({ error: 'Impossible de supprimer une cliente ayant une créance impayée.' }, { status: 400 });
      }
      const [removed] = db.customers.splice(idx, 1);
      addAudit(db, actor, 'SUPPRESSION_CLIENTE', `Fiche cliente supprimée : ${removed.fullName}.`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'DELETE_ORDER') {
      const idx = db.orders.findIndex((x) => x.id === body.orderId);
      if (idx === -1) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
      const [removed] = db.orders.splice(idx, 1);
      addAudit(db, actor, 'SUPPRESSION_COMMANDE', `Commande supprimée : ${removed.reference}.`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'DELETE_EXPENSE') {
      const idx = db.expenses.findIndex((x) => x.id === body.expenseId);
      if (idx === -1) return NextResponse.json({ error: 'Dépense introuvable.' }, { status: 404 });
      const [removed] = db.expenses.splice(idx, 1);
      addAudit(db, actor, 'SUPPRESSION_DEPENSE', `Dépense supprimée : ${removed.label} (${removed.amount} FCFA).`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'ADD_SUPPLIER') {
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').trim();
      if (!name) return NextResponse.json({ error: 'Nom fournisseur obligatoire.' }, { status: 400 });
      const sup = {
        id: `sup-${crypto.randomBytes(3).toString('hex')}`,
        name,
        phone,
        address: String(body.address || ''),
        productsNote: String(body.productsNote || ''),
        totalPurchased: Math.max(0, Number(body.totalPurchased) || 0),
        totalPaid: Math.max(0, Number(body.totalPaid) || 0),
        balanceDue: Math.max(0, (Number(body.totalPurchased) || 0) - (Number(body.totalPaid) || 0)),
      };
      db.suppliers.unshift(sup);
      addAudit(db, actor, 'AJOUT_FOURNISSEUR', `Fournisseur ajouté : ${name}.`);
      writeDb(db);
      return NextResponse.json({ ok: true, supplier: sup });
    }

    if (action === 'DELETE_SUPPLIER') {
      const idx = db.suppliers.findIndex((x) => x.id === body.supplierId);
      if (idx === -1) return NextResponse.json({ error: 'Fournisseur introuvable.' }, { status: 404 });
      const [removed] = db.suppliers.splice(idx, 1);
      addAudit(db, actor, 'SUPPRESSION_FOURNISSEUR', `Fournisseur supprimé : ${removed.name}.`);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (action === 'UPDATE_SETTINGS') {
      if (!['SUPER_ADMIN', 'GESTIONNAIRE'].includes(session.role)) {
        return NextResponse.json({ error: 'Permission insuffisante.' }, { status: 403 });
      }
      if (body.whatsappPhone) db.settings.whatsappPhone = String(body.whatsappPhone).replace(/[^0-9]/g, '');
      if (body.displayPhone) db.settings.displayPhone = String(body.displayPhone);
      if (body.promoBanner) db.settings.promoBanner = String(body.promoBanner);
      addAudit(db, actor, 'PARAMETRES', 'Mise à jour des paramètres boutique / WhatsApp.');
      writeDb(db);
      return NextResponse.json({ ok: true, settings: db.settings });
    }

    return NextResponse.json({ error: 'Action ERP inconnue.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur ERP.' },
      { status: 500 }
    );
  }
}
