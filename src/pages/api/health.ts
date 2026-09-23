import type { APIRoute } from 'astro';
import { LANDING_CONTRACT_VERSION, LANDING_CORE_VERSION, LANDING_TEMPLATE_KEY } from '../../lib/contract';
import { getOrderToken, getPanelApiUrl } from '../../lib/runtime-config';
export const prerender = false;
export const GET: APIRoute = () => {
  const orderProxyReady = Boolean(getPanelApiUrl() && getOrderToken());
  return Response.json({
    ok: true,
    service: 'ecomverso-landing',
    runtime: 'astro',
    template: LANDING_TEMPLATE_KEY,
    contractVersion: LANDING_CONTRACT_VERSION,
    coreVersion: LANDING_CORE_VERSION,
    readiness: { orderProxy: orderProxyReady },
    // Do not claim the order proxy is available unless both server-side
    // settings exist. The token itself never appears in health output.
    capabilities: [
      'attribution-first-party',
      'tracking-runtime',
      ...(orderProxyReady ? ['order-proxy'] : []),
      'payment-proxy',
      'locations-proxy',
      'cloudinary-manifest',
      'mobile-direct-response',
    ],
  }, { headers: { 'Cache-Control': 'no-store' } });
};
