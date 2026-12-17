import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Liveness only: deliberately does not disclose environment, database, or gateway configuration.
export async function GET() {
  return NextResponse.json({ status: 'ok', service: 'looper-leap-store', timestamp: new Date().toISOString() }, {
    status: 200,
    headers: { 'Cache-Control': 'no-store, max-age=0' }
  });
}
