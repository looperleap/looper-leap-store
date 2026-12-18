import { gstSellerConfig } from '@/lib/gst-seller-config.mjs';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
import { isAdminRequest } from '@/lib/admin-auth';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
import { getIndianStateCode } from '@/lib/india-only.mjs';
export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  const { data, error } = await supabaseAdmin.from('invoices').select('id,invoice_number,order_id,invoice_total,created_at,seller_gstin').order('created_at', { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: 'GST invoice storage is not ready. Apply the reviewed Stage 13 migration.' }, { status: 503 });
  return NextResponse.json({ invoices: data || [] });
}
export async function POST(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  const sellerGstin = process.env.GST_SELLER_GSTIN || gstSellerConfig.gstin, sellerName = process.env.GST_SELLER_LEGAL_NAME || gstSellerConfig.legalName;
  const sellerAddress = process.env.GST_SELLER_ADDRESS || gstSellerConfig.registeredAddress;
  const sellerStateCode = process.env.GST_SELLER_STATE_CODE || gstSellerConfig.stateCode;
  const sellerPincode = process.env.GST_SELLER_PINCODE || gstSellerConfig.pincode;
  const pricesIncludeTax = process.env.GST_PRICE_INCLUDES_TAX === undefined
    ? gstSellerConfig.priceIncludesTax
    : process.env.GST_PRICE_INCLUDES_TAX === 'true';
  if (!pricesIncludeTax || !sellerGstin || !sellerName || !sellerAddress || !sellerStateCode || !sellerPincode || sellerGstin.slice(0, 2) !== sellerStateCode) {
    return NextResponse.json({ error: 'Configure seller GSTIN, legal name, registered address, state code, PIN code and confirm GST-inclusive product pricing before issuing invoices.' }, { status: 503 });
  }
  try {
    const parsedBody = await readJsonBodyLimited(request, 8 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Invoice request is too large.' : 'Invalid invoice request.' }, { status: parsedBody.status });
    const body = parsedBody.data, orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
    if (!UUID.test(orderId)) return NextResponse.json({ error: 'Enter a valid order ID.' }, { status: 400 });
    const { data: order, error: orderError } = await supabaseAdmin.from('orders').select('id,status,state').eq('id', orderId).maybeSingle();
    if (orderError || !order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    const customerStateCode = getIndianStateCode(order.state);
    if (!customerStateCode) return NextResponse.json({ error: 'Customer state could not be mapped to a GST state code. Correct the order state before invoicing.' }, { status: 400 });
    const { data, error } = await supabaseAdmin.rpc('create_gst_invoice', {
      p_order_id: orderId, p_seller_gstin: sellerGstin, p_seller_legal_name: sellerName,
      p_seller_address: sellerAddress, p_seller_state_code: sellerStateCode,
      p_seller_pincode: sellerPincode, p_customer_state_code: customerStateCode,
    });
    if (error) {
      console.error('Admin GST invoice creation error:', error);
      return NextResponse.json({ error: 'GST invoice could not be issued. Check HSN/GST details and order status.' }, { status: 409 });
    }
    return NextResponse.json({ success: true, invoice: data });
  } catch { return NextResponse.json({ error: 'Could not issue GST invoice.' }, { status: 500 }); }
}
