import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

function authorized(request) {
const password = request.headers.get('x-admin-password');

return Boolean(
process.env.ADMIN_PASSWORD &&
password === process.env.ADMIN_PASSWORD
);
}

// Get all orders
export async function GET(request) {
try {
if (!authorized(request)) {
return NextResponse.json(
{ error: 'Unauthorized access' },
{ status: 401 }
);
}

if (!supabaseAdmin) {
  return NextResponse.json(
    { error: 'Database is not configured' },
    { status: 503 }
  );
}

const { data, error } = await supabaseAdmin
  .from('orders')
  .select('*')
  .order('created_at', { ascending: false });

if (error) throw error;

return NextResponse.json({ orders: data });

} catch (error) {
console.error('Admin orders error:', error);

return NextResponse.json(
  { error: 'Unable to load orders' },
  { status: 500 }
);

}
}

// Update order status
export async function PATCH(request) {
try {
if (!authorized(request)) {
return NextResponse.json(
{ error: 'Unauthorized access' },
{ status: 401 }
);
}

if (!supabaseAdmin) {
  return NextResponse.json(
    { error: 'Database is not configured' },
    { status: 503 }
  );
}

const body = await request.json();

const allowedStatuses = [
  'Placed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled'
];

if (
  !body.id ||
  !allowedStatuses.includes(body.status)
) {
  return NextResponse.json(
    { error: 'Invalid order ID or status' },
    { status: 400 }
  );
}

const { data, error } = await supabaseAdmin
  .from('orders')
  .update({ status: body.status })
  .eq('id', body.id)
  .select()
  .single();

if (error) throw error;

return NextResponse.json({
  success: true,
  order: data
});

} catch (error) {
console.error('Order update error:', error);

return NextResponse.json(
  { error: 'Unable to update order' },
  { status: 500 }
);

}
}
