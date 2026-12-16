import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Please sign in before placing an order.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Database not connected. Complete Supabase setup first.' }, { status: 503 });

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const body = await request.json();
    if (!body.items?.length || !body.phone || !body.address || !body.pincode) {
      return NextResponse.json({ error: 'Complete required delivery details.' }, { status: 400 });
    }
    if (body.payment_method === 'ONLINE') return NextResponse.json({ error: 'Online payment is not configured. Choose Cash on Delivery.' }, { status: 400 });

    const user = authData.user;
    const customerName = user.user_metadata?.full_name || body.customer_name || '';
    if (!customerName) return NextResponse.json({ error: 'Your account name is missing. Update your account profile.' }, { status: 400 });

    const order = {
      customer_name: customerName,
      email: user.email || '',
      phone: user.user_metadata?.phone || body.phone,
      address: body.address,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
      items: body.items,
      total_amount: body.total_amount,
      payment_method: 'COD',
      status: 'Placed'
    };
    const { data, error } = await supabaseAdmin.from('orders').insert(order).select().single();
    if (error) throw error;
    return NextResponse.json({ order: data });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Order failed' }, { status: 500 });
  }
}
