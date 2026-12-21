'use client';

import { useEffect } from 'react';
import { trackEcommerceEvent } from '@/lib/analytics.mjs';

export default function ProductViewTracker({ product }) {
  useEffect(() => {
    if (!product) return;
    const price = Number(product.is_on_sale && product.sale_price != null ? product.sale_price : product.mrp ?? product.sale_price ?? 0);
    trackEcommerceEvent('view_item', {
      currency: 'INR',
      value: Number.isFinite(price) ? price : 0,
      items: [{
        item_id: product.sku || product.id || product.slug,
        item_name: product.name,
        item_category: product.category,
        price,
        quantity: 1,
      }],
    });
  }, [product?.id, product?.slug, product?.name, product?.category, product?.mrp, product?.sale_price, product?.is_on_sale]);
  return null;
}
