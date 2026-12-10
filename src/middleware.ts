import { defineMiddleware } from "astro:middleware";
import { mobileOnlyResponse } from "./lib/mobile-only";

/** Modo movil (panel): en PC la pagina principal devuelve solo un aviso. */
export const onRequest = defineMiddleware(async (context, next) => {
  return (await mobileOnlyResponse(context.request, context.url.pathname)) ?? next();
});
