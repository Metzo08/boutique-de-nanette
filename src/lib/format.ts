export function formatXOF(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(Number(amount) || 0))} FCFA`;
}

export function buildWhatsappProductUrl(params: {
  phone: string;
  productName: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}): string {
  const cleanPhone = params.phone.replace(/[^0-9]/g, '');
  const total = params.unitPrice * params.quantity;
  const text = [
    `Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE),`,
    `Je souhaite commander cet article :`,
    `• Produit : ${params.productName}`,
    `• Référence : ${params.sku}`,
    `• Variante : ${params.variantLabel}`,
    `• Quantité : ${params.quantity}`,
    `• Prix unitaire : ${formatXOF(params.unitPrice)}`,
    `• Total : ${formatXOF(total)}`,
    ``,
    `Merci de me confirmer la disponibilité et la livraison.`,
  ].join('\n');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

export function buildWhatsappCartUrl(params: {
  phone: string;
  orderRef?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  paymentMethod?: string;
  deliveryFee?: number;
  discount?: number;
  items: Array<{ productName: string; variantLabel: string; quantity: number; unitPrice: number }>;
}): string {
  const cleanPhone = params.phone.replace(/[^0-9]/g, '');
  const subtotal = params.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const total = Math.max(0, subtotal - (params.discount || 0)) + (params.deliveryFee || 0);
  const lines = [
    `Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE),`,
    params.orderRef ? `Nouvelle commande n° ${params.orderRef} :` : `Je souhaite commander mon panier :`,
    ...params.items.map(
      (i) => `• ${i.quantity}x ${i.productName} (${i.variantLabel}) : ${formatXOF(i.unitPrice * i.quantity)}`
    ),
    params.discount ? `• Remise appliquée : -${formatXOF(params.discount)}` : null,
    params.deliveryFee ? `• Livraison : ${formatXOF(params.deliveryFee)}` : null,
    `• TOTAL À PAYER : ${formatXOF(total)}`,
    params.customerName ? `• Cliente : ${params.customerName}` : null,
    params.customerPhone ? `• Téléphone : ${params.customerPhone}` : null,
    params.deliveryAddress ? `• Adresse : ${params.deliveryAddress}` : null,
    params.paymentMethod ? `• Paiement souhaité : ${params.paymentMethod}` : null,
  ].filter(Boolean);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
