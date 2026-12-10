#!/usr/bin/env node
// ============================================================
//  Imágenes IA para esta landing (fal.ai a través del panel Ecomverso).
//
//  npm run img -- --name ingrediente-canela --prompt "..." [--ref archivo-o-url]...
//                 [--size square|portrait|story|landscape|wide]
//                 [--count 1-2, solo sin --ref]   (calidad standard; premium solo si el propietario lo habilita)
//  npm run img -- --task remove-background --name producto-sin-fondo --ref assets/source/producto.png
//  npm run img -- --status
//
//  El panel guarda la API key de fal.ai, sube el resultado a Cloudinary
//  (ecomversity/<slug>/NN-ai-<name>) y registra el costo. Aquí solo se usa la
//  "clave de agente" (ECOMPANEL_AGENT_TOKEN), configurada una vez por equipo
//  desde Landings → Trabajar en local → Configurar imágenes IA.
//  Detalle y guía de prompts: docs/IMAGENES-IA.md
// ============================================================
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, resolve } from "node:path";

const root = process.cwd();

function parseArgs(argv) {
  const out = { ref: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    const isFlag = next === undefined || next.startsWith("--");
    if (key === "ref") { if (!isFlag) { out.ref.push(next); i++; } continue; }
    out[key] = isFlag ? true : next;
    if (!isFlag) i++;
  }
  return out;
}

function readEnvFile(file) {
  const values = {};
  if (!existsSync(file)) return values;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) values[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return values;
}

/** Lee una variable de usuario de Windows aunque el proceso se abriera antes de configurarla. */
function windowsUserEnv(name) {
  if (process.platform !== "win32") return "";
  try {
    return execFileSync("powershell", ["-NoProfile", "-Command", `[Environment]::GetEnvironmentVariable('${name}','User')`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch { return ""; }
}

const localEnv = { ...readEnvFile(resolve(root, ".env")), ...readEnvFile(resolve(root, ".env.local")) };
const env = (name) => process.env[name] || localEnv[name] || windowsUserEnv(name);

function landingSlug(args) {
  if (args.slug) return String(args.slug);
  const fromEnv = env("NEXT_PUBLIC_PRODUCT_SLUG") || env("PUBLIC_PRODUCT_SLUG");
  if (fromEnv && fromEnv !== "producto-ejemplo") return fromEnv;
  try {
    const manifest = JSON.parse(readFileSync(resolve(root, "assets", "asset-manifest.json"), "utf8"));
    if (manifest.landingSlug && manifest.landingSlug !== "producto-ejemplo") return manifest.landingSlug;
  } catch { /* sin manifiesto */ }
  return basename(root);
}

const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
function toReference(value) {
  if (/^https:\/\//i.test(value)) return value;
  const file = resolve(root, value);
  if (!existsSync(file)) throw new Error(`No existe la referencia ${value}`);
  const mime = MIME[extname(file).toLowerCase()];
  if (!mime) throw new Error(`Formato no soportado (${value}): usa png, jpg o webp.`);
  const buf = readFileSync(file);
  if (buf.length > 10 * 1024 * 1024) throw new Error(`${value} pesa más de 10 MB; redúcela antes de usarla.`);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = (env("ECOMPANEL_URL") || "https://ecompanel.qorebase.net").replace(/\/$/, "");
  const token = env("ECOMPANEL_AGENT_TOKEN");
  if (!token) {
    throw new Error("Falta la clave de agente (ECOMPANEL_AGENT_TOKEN). Pide al propietario: panel → Landings → Trabajar en local → \"Configurar imágenes IA en este equipo\" y ejecutar el comando en PowerShell. No uses API keys en el chat.");
  }
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  if (args.status) {
    const res = await fetch(`${base}/api/agent/images?slug=${encodeURIComponent(landingSlug(args))}`, { headers });
    console.log(JSON.stringify(await res.json(), null, 2));
    return;
  }

  const task = args.task === "remove-background" ? "remove-background" : "generate";
  const name = String(args.name || "").trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error("--name es obligatorio, en minúsculas con guiones (ej. ingrediente-canela).");
  const prompt = typeof args.prompt === "string" ? args.prompt : "";
  if (task === "generate" && !prompt) throw new Error("--prompt es obligatorio.");

  const body = {
    slug: landingSlug(args),
    name,
    prompt,
    references: args.ref.map(toReference),
    size: args.size || "square",
    quality: args.quality || "standard",
    count: Math.max(1, Math.min(4, Number(args.count) || 1)),
    removeBackground: false, // prohibido generar y recortar: usa --task remove-background sobre la foto real
    task,
  };
  const res = await fetch(`${base}/api/agent/images`, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);

  const outDir = resolve(root, String(args.out || "assets/generated"));
  mkdirSync(outDir, { recursive: true });
  const saved = [];
  for (const [i, image] of data.images.entries()) {
    const file = resolve(outDir, `${name}${data.images.length > 1 ? `-${i + 1}` : ""}.png`);
    const img = await fetch(image.url);
    if (img.ok) writeFileSync(file, Buffer.from(await img.arrayBuffer()));
    saved.push({ url: image.url, publicId: image.publicId, file: file.replace(root, ".").replace(/\\/g, "/") });
  }
  // Salida corta a propósito: no imprimir base64 ni respuestas completas (ahorra tokens).
  console.log(JSON.stringify({ ok: true, slug: body.slug, model: data.model, costUsd: data.costUsd, landingSpentUsd: data.landingSpentUsd, landingBudgetUsd: data.landingBudgetUsd, spentTodayUsd: data.spentTodayUsd, images: saved }, null, 2));
}

main().catch((error) => {
  console.error(`ai-image: ${error.message}`);
  process.exit(1);
});
