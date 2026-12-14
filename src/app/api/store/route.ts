import { NextResponse } from 'next/server';
import { readDb, getProductTotalStock } from '@/lib/storeEngine';

export async function GET() {
  const db = readDb();
  const visibleCategories = db.categories
    .filter((c) => c.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // Ne jamais exposer les prix d'achat ni les données privées sur l'API publique
  const publicProducts = db.products
    .filter((p) => p.status !== 'MASQUE')
    .map((p) => {
      const totalStock = getProductTotalStock(p);
      return {
        id: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        categorySlug: p.categorySlug,
        subCategory: p.subCategory,
        description: p.description,
        salePrice: p.salePrice,
        promoPrice: p.promoPrice ?? null,
        status: totalStock === 0 ? 'EPUISE' : p.status,
        totalStock,
        isFeatured: p.isFeatured,
        isNew: p.isNew,
        images: p.images,
        attributes: p.attributes,
        variants: p.variants,
        createdAt: p.createdAt,
      };
    });

  return NextResponse.json({
    settings: db.settings,
    categories: visibleCategories,
    products: publicProducts,
    promotions: db.promotions.filter((pr) => pr.isActive),
  });
}
