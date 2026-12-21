'use client';

import { useEffect } from 'react';
import { trackEcommerceEvent } from '@/lib/analytics.mjs';

export default function ProductListTracker({ products, category }) {
  useEffect(() => {
    if (!Array.isArray(products) || products.length === 0) return;
    trackEcommerceEvent('view_item_list', {
      currency: 'INR',
      item_list_id: category || 'All',
      item_list_name: category || 'All products',
      items: products.map((product) => ({
        item_id: product.sku || product.id || product.slug,
        item_name: product.name,
        item_category: product.category,
        price: Number(product.is_on_sale && product.sale_price != null ? product.sale_price : product.mrp ?? product.sale_price ?? 0),
        quantity: 1,
      })),
    });
  }, [products, category]);
  return null;
}
