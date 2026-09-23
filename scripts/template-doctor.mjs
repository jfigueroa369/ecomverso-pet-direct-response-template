import { existsSync, readFileSync } from 'node:fs';
const required = ['package.json','astro.config.mjs','src/pages/index.astro','src/pages/api/health.ts','src/pages/api/order.ts','src/config/manifest.ts'];
const missing = required.filter((file) => !existsSync(file));
if (missing.length) { console.error('Faltan archivos:', missing.join(', ')); process.exit(1); }
const page = readFileSync('src/pages/index.astro','utf8');
for (const token of ['data-open-checkout','/api/order','manifest.media.hero']) if (!page.includes(token)) { console.error('Falta contrato visual:', token); process.exit(1); }
const runtimeConfig = readFileSync('src/lib/runtime-config.ts','utf8');
for (const token of ['process.env.PANEL_API_URL','process.env.NEXT_PUBLIC_PRODUCT_SLUG','process.env.ORDER_TOKEN']) if (!runtimeConfig.includes(token)) { console.error('Falta compatibilidad de runtime:', token); process.exit(1); }
const health = readFileSync('src/pages/api/health.ts','utf8');
if (!health.includes('orderProxyReady') || !health.includes("...(orderProxyReady ? ['order-proxy'] : [])")) { console.error('Health reporta capacidades de checkout sin verificar configuración.'); process.exit(1); }
console.log('Pet Direct Response template: OK');
