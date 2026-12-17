import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
const dateKey = date => date.toISOString().slice(0, 10);

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Analytics service is not configured.' }, { status: 503 });

  try {
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - 29);
    from.setHours(0, 0, 0, 0);

    // Core store metrics must remain available even while optional Project 8
    // marketing tables are awaiting their reviewed database migration.
    const [ordersResult, productsResult, usersResult, campaignsResult, subscribersResult] = await Promise.all([
      supabaseAdmin.from('orders').select('id,total_amount,status,payment_method,payment_status,created_at').gte('created_at', from.toISOString()).order('created_at', { ascending: true }).limit(10000),
      supabaseAdmin.from('products').select('id,category,stock_qty,is_active').limit(5000),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin.from('marketing_campaigns').select('id,is_active,usage_count,usage_limit').limit(1000),
      supabaseAdmin.from('newsletter_subscribers').select('id,is_subscribed').limit(5000)
    ]);

    const coreError = ordersResult.error || productsResult.error || usersResult.error;
    if (coreError) return NextResponse.json({ error: 'Could not load core store analytics. Check the orders, products and Auth configuration.' }, { status: 503 });

    const orders = ordersResult.data || [];
    const products = productsResult.data || [];
    const customers = usersResult.data?.users || [];
    const marketingReady = !campaignsResult.error && !subscribersResult.error;
    const campaigns = campaignsResult.data || [];
    const subscribers = subscribersResult.data || [];
    const validOrders = orders.filter(order => order.status !== 'Cancelled');
    const revenue = validOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);

    const daily = new Map();
    for (let i = 0; i < 30; i++) {
      const day = new Date(from);
      day.setDate(day.getDate() + i);
      daily.set(dateKey(day), { date: dateKey(day), orders: 0, revenue: 0 });
    }

    const statuses = {};
    const categories = {};
    for (const order of orders) {
      const status = order.status || 'Placed';
      statuses[status] = (statuses[status] || 0) + 1;
      const row = daily.get(dateKey(new Date(order.created_at)));
      if (row) {
        row.orders++;
        if (status !== 'Cancelled') row.revenue += Number(order.total_amount || 0);
      }
    }
    for (const product of products) {
      const category = product.category || 'Uncategorised';
      categories[category] = (categories[category] || 0) + 1;
    }

    return NextResponse.json({
      period: { from: from.toISOString(), to: now.toISOString(), days: 30 },
      availability: { core: true, marketing: marketingReady },
      summary: {
        orders: orders.length,
        activeOrders: validOrders.length,
        cancelledOrders: orders.length - validOrders.length,
        revenue: Number(revenue.toFixed(2)),
        averageOrderValue: validOrders.length ? Number((revenue / validOrders.length).toFixed(2)) : 0,
        customers: customers.length,
        products: products.length,
        activeProducts: products.filter(product => product.is_active !== false).length,
        lowStockProducts: products.filter(product => Number(product.stock_qty || 0) <= 5).length,
        activeCampaigns: marketingReady ? campaigns.filter(campaign => campaign.is_active).length : null,
        newsletterSubscribers: marketingReady ? subscribers.filter(subscriber => subscriber.is_subscribed).length : null
      },
      daily: [...daily.values()],
      statusCounts: statuses,
      byCategory: categories,
      paymentCounts: {
        COD: orders.filter(order => (order.payment_method || 'COD') === 'COD').length,
        ONLINE: orders.filter(order => order.payment_method === 'ONLINE').length,
        paidOnline: orders.filter(order => order.payment_method === 'ONLINE' && order.payment_status === 'Paid').length
      }
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch {
    return NextResponse.json({ error: 'Analytics could not be generated.' }, { status: 500 });
  }
}
