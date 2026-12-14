import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readDb, writeDb, getEffectivePrice, addAudit } from '@/lib/storeEngine';
import { buildWhatsappCartUrl } from '@/lib/format';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const deliveryMode = body.deliveryMode || 'LIVRAISON_DAKAR';
    const paymentMethod = body.paymentMethod || 'WHATSAPP';
    const source: 'SITE_WEB' | 'WHATSAPP' = body.source === 'WHATSAPP' ? 'WHATSAPP' : 'SITE_WEB';
    const promoCode = String(body.promoCode || '').trim().toUpperCase();
    const notes = String(body.notes || '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerPhone || rawItems.length === 0) {
      return NextResponse.json(
        { error: 'Nom, téléphone et au moins un article sont obligatoires.' },
        { status: 400 }
      );
    }

    const db = readDb();
    const validatedItems: Array<{
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      quantity: number;
      unitSalePrice: number;
    }> = [];

    // Recalcul strict des prix côté serveur (jamais faire confiance aux prix envoyés par le client)
    let subtotal = 0;
    for (const item of rawItems) {
      const product = db.products.find((p) => p.id === item.productId);
      if (!product) {
        return NextResponse.json({ error: `Produit introuvable (${item.productId}).` }, { status: 400 });
      }
      const variant = product.variants.find((v) => v.id === item.variantId) || product.variants[0];
      const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
      if (!variant || variant.stock < qty) {
        return NextResponse.json(
          { error: `Stock insuffisant pour ${product.name} (${variant ? `${variant.size} · ${variant.color}` : 'variante'}).` },
          { status: 400 }
        );
      }
      const unitSalePrice = getEffectivePrice(product, variant.priceOverride);
      subtotal += unitSalePrice * qty;
      validatedItems.push({
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: `${variant.size} · ${variant.color}`,
        quantity: qty,
        unitSalePrice,
      });
    }

    // Code promo vérifié côté serveur
    let discount = 0;
    if (promoCode) {
      const promo = db.promotions.find((p) => p.isActive && p.code.toUpperCase() === promoCode);
      if (promo && subtotal >= promo.minAmount) {
        discount = Math.round((subtotal * promo.discountPct) / 100);
      }
    }

    const deliveryFee =
      deliveryMode === 'RETRAIT_BOUTIQUE'
        ? 0
        : deliveryMode === 'LIVRAISON_INTERNATIONALE'
          ? db.settings.deliveryFeeInternational
          : db.settings.deliveryFeeDakar;

    const totalAmount = Math.max(0, subtotal - discount) + deliveryFee;

    // Création ou rattachement automatique de la cliente par numéro de téléphone (anti-doublon)
    const normalizedPhone = customerPhone.replace(/\s+/g, '');
    let customer = db.customers.find((c) => c.phone.replace(/\s+/g, '') === normalizedPhone);
    if (!customer) {
      customer = {
        id: `cli-${crypto.randomBytes(4).toString('hex')}`,
        fullName: customerName,
        phone: customerPhone,
        address: deliveryAddress || db.settings.city,
        loyaltyPoints: 0,
        totalPurchased: 0,
        totalPaid: 0,
        balanceDue: 0,
        advanceBalance: 0,
        createdAt: new Date().toISOString(),
      };
      db.customers.unshift(customer);
    }

    const refNumber = String(db.orders.length + 1).padStart(3, '0');
    const orderRef = `CMD-${new Date().getFullYear()}-${refNumber}`;
    const order = {
      id: `ord-${crypto.randomBytes(4).toString('hex')}`,
      reference: orderRef,
      customerId: customer.id,
      customerName,
      customerPhone,
      deliveryAddress: deliveryAddress || 'Retrait boutique Sicap Liberté 2, Villa n° 1529',
      deliveryMode,
      deliveryFee,
      paymentMethod,
      source,
      promoCode: promoCode || undefined,
      discount,
      totalAmount,
      paidAmount: 0,
      status: 'NOUVELLE' as const,
      notes,
      items: validatedItems,
      createdAt: new Date().toISOString(),
    };

    db.orders.unshift(order);
    addAudit(
      db,
      customerName,
      source === 'WHATSAPP' ? 'COMMANDE_WHATSAPP' : 'COMMANDE_EN_LIGNE',
      `Nouvelle commande ${orderRef} (${validatedItems.length} ligne(s), ${totalAmount} FCFA, ${paymentMethod}).`
    );
    writeDb(db);

    const whatsappUrl = buildWhatsappCartUrl({
      phone: db.settings.whatsappPhone,
      orderRef,
      customerName,
      customerPhone,
      deliveryAddress: order.deliveryAddress,
      paymentMethod,
      deliveryFee,
      discount,
      items: validatedItems.map((i) => ({
        productName: i.productName,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
        unitPrice: i.unitSalePrice,
      })),
    });

    return NextResponse.json({ ok: true, order, whatsappUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur lors de la création de la commande.' },
      { status: 500 }
    );
  }
}
