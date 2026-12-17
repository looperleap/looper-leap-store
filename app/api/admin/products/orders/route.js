import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// This legacy endpoint used a shared ADMIN_PASSWORD header. The current
// dashboard uses the verified Supabase Auth allowlist endpoint instead.
function retired() {
  return NextResponse.json(
    { error: 'This legacy endpoint has been retired. Use /api/admin/orders.' },
    { status: 410 }
  );
}

export async function GET() {
  return retired();
}

export async function PATCH() {
  return retired();
}
