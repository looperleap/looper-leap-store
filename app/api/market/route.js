import { NextResponse } from 'next/server';
import { MARKET_CONFIG, getMarketFromRequest, getPublicMarket } from '@/lib/market-config';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const selectedCode = getMarketFromRequest(request);
  return NextResponse.json({
    selectedMarket: selectedCode,
    market: getPublicMarket(MARKET_CONFIG[selectedCode]),
    markets: Object.values(MARKET_CONFIG).map(getPublicMarket),
    internationalOrdering: {
      enabled: false,
      reason: 'UAE and Saudi checkout remain closed until country-specific payment, shipping, tax and legal configuration is approved.'
    }
  }, {
    headers: { 'Cache-Control': 'no-store, max-age=0' }
  });
}
