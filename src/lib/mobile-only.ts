// ============================================================
//  Modo movil (se activa por landing en el panel: Landings -> Acciones ->
//  "Modo movil"). Si esta activo, una visita desde PC a la pagina principal
//  recibe un aviso "solo disponible en celular" generado en el servidor: no se
//  envia la landing, ni sus imagenes, ni scripts, ni pixeles. Celulares,
//  tablets y robots de anuncios/previews (Meta, TikTok, Google, WhatsApp...)
//  ven la landing normal. Si el panel no responde, la landing se muestra.
//  La proteccion anticopia es independiente y siempre esta activa.
// ============================================================

const CACHE_MS = 30_000;
let cached: { value: boolean; at: number } | null = null;

function env(name: string): string {
  return String((typeof process !== "undefined" && process.env?.[name]) || (import.meta.env as Record<string, string | undefined>)[name] || "").trim();
}

async function mobileOnlyEnabled(): Promise<boolean> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const panel = (env("PUBLIC_PANEL_API_URL") || env("PANEL_API_URL") || "https://ecompanel.qorebase.net").replace(/\/$/, "");
  const slug = env("PUBLIC_PRODUCT_SLUG") || env("NEXT_PUBLIC_PRODUCT_SLUG");
  if (!slug) return false;
  try {
    const res = await fetch(`${panel}/api/landings/status?slug=${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(1_500) });
    const data = (await res.json()) as { mobileOnly?: boolean };
    cached = { value: data?.mobileOnly === true, at: Date.now() };
  } catch {
    cached = { value: cached?.value ?? false, at: Date.now() };
  }
  return cached.value;
}

const BOTS = /facebookexternalhit|facebot|facebookcatalog|meta-externalagent|meta-externalfetcher|bytespider|tiktok|googlebot|adsbot-google|mediapartners-google|google-inspectiontool|googleother|apis-google|bingbot|whatsapp|telegrambot|twitterbot|slackbot|linkedinbot|pinterest|applebot|discordbot|snapchat/i;
const MOBILE = /android|iphone|ipod|ipad|mobile|silk|kindle|blackberry|bb10|opera mini|iemobile|windows phone|webos/i;
/** iPadOS se presenta como Mac de escritorio: el aviso deja una cookie si detecta pantalla tactil. */
const TOUCH_COOKIE = "ecv_touch";

function allowed(request: Request): boolean {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOTS.test(ua)) return true;
  if (request.headers.get("sec-ch-ua-mobile") === "?1") return true;
  if (MOBILE.test(ua)) return true;
  const cookie = request.headers.get("cookie") || "";
  if (/macintosh/i.test(ua) && new RegExp(`(?:^|;\\s*)${TOUCH_COOKIE}=1(?:;|$)`).test(cookie)) return true;
  return false;
}

function desktopNotice(host: string): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Disponible solo en celular</title>
<style>
*{box-sizing:border-box;margin:0}body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#0b0f14;color:#e5e7eb;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center;-webkit-user-select:none;user-select:none}
.card{max-width:440px;padding:40px 28px;border:1px solid #1f2937;border-radius:20px;background:#111827}
.icon{width:64px;height:64px;margin:0 auto 20px;color:#2dd4bf}
h1{font-size:24px;font-weight:800;line-height:1.25;color:#fff}
p{margin-top:12px;font-size:15px;line-height:1.6;color:#9ca3af}
.url{display:inline-block;margin-top:20px;padding:10px 16px;border-radius:12px;background:#0b0f14;border:1px solid #1f2937;font-weight:700;color:#5eead4;font-size:14px;word-break:break-all}
</style></head>
<body><main class="card">
<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M11 18h2"/></svg>
<h1>Disponible solo en celular</h1>
<p>Esta tienda esta disenada para comprar desde el telefono. Abre este enlace en tu celular para ver la oferta y hacer tu pedido.</p>
<div class="url">${host.replace(/[^a-z0-9.:-]/gi, "")}</div>
</main>
<script>
(function(){try{
if(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent)&&document.cookie.indexOf("${TOUCH_COOKIE}=1")===-1){document.cookie="${TOUCH_COOKIE}=1; path=/; max-age=2592000; samesite=lax";location.reload();}
document.addEventListener("contextmenu",function(e){e.preventDefault()});
}catch(e){}})();
</script>
</body></html>`;
}

/** Devuelve el aviso para PC si corresponde; null para seguir con la landing normal. */
export async function mobileOnlyResponse(request: Request, pathname: string): Promise<Response | null> {
  if (pathname !== "/" || request.method !== "GET") return null;
  if (allowed(request) || !(await mobileOnlyEnabled())) return null;
  return new Response(desktopNotice(new URL(request.url).host), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      Vary: "User-Agent",
      "X-Robots-Tag": "noindex",
    },
  });
}
