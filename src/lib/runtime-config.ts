/**
 * Runtime-compatible configuration for Astro services provisioned by either
 * the current Astro contract (PUBLIC_*) or the legacy Next.js workflow names.
 * ORDER_TOKEN is intentionally server-only and is never returned to markup.
 */
export function getPanelApiUrl(): string {
  return String(
    process.env.PUBLIC_PANEL_API_URL ||
      process.env.PANEL_API_URL ||
      import.meta.env.PUBLIC_PANEL_API_URL ||
      "",
  )
    .trim()
    .replace(/\/$/, "");
}

export function getOrderToken(): string {
  return String(process.env.ORDER_TOKEN || import.meta.env.ORDER_TOKEN || "").trim();
}

export function getProductSlug(): string {
  return String(
    process.env.PUBLIC_PRODUCT_SLUG ||
      process.env.NEXT_PUBLIC_PRODUCT_SLUG ||
      import.meta.env.PUBLIC_PRODUCT_SLUG ||
      "producto-ejemplo",
  ).trim();
}
