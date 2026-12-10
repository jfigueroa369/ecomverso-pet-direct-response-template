# Imagenes IA de la landing (fal.ai via panel)

Unico flujo para las imagenes IA de esta landing: ingredientes, pasos de uso,
hero, comparativas, escenas y producto sin fondo. No uses la API de OpenAI ni
pidas API keys en el chat.

```text
Claude (este repo) -> npm run img -> panel /api/agent/images -> fal.ai
                                   -> Cloudinary ecomversity/<slug>/NN-ai-<name>
                                   -> costo registrado en el panel
```

- La API key de fal.ai vive solo en el panel. Este repo usa
  `ECOMPANEL_AGENT_TOKEN`, configurada una vez por equipo: panel -> Landings ->
  Trabajar en local -> "Configurar imagenes IA en este equipo". Si falta o
  vencio, pide al propietario repetir ese paso. No busques otras claves.

## Los 3 modelos permitidos

| Uso | Modelo | Costo |
| --- | --- | --- |
| Sin producto (ingredientes, fondos, escenas, ambientes) | Z-Image Turbo | US$0.005 |
| Producto integrado por la IA (`--ref` con la foto real) | FLUX.2 edit | US$0.024 (+US$0.012 por cada referencia extra) |
| Quitar fondo a la foto real (`--task remove-background`) | Bria RMBG | US$0.018 |

No hay borradores ni modelos caros. `premium` (Nano Banana, US$0.04) esta
deshabilitado; solo el propietario puede activarlo en el panel.

## Reglas que aplica el panel (no se pueden saltar)

- `--quality premium` -> rechazado (salvo que el propietario lo habilite).
- Generar y recortar en la misma llamada (`--cut`) -> rechazado.
- Con `--ref`: 1 imagen por llamada y maximo 2 referencias.
- Sin `--ref`: maximo `--count 2`.
- Maximo 2 intentos por pieza (mismo `--name`) en 30 dias.
- Presupuesto por landing: US$0.40 en 30 dias (`LANDING_AGENT_LANDING_USD`).
- Tope por empresa: US$2 en 24 h (`LANDING_AGENT_DAILY_USD`); 60 llamadas/hora.

## Como gastar lo minimo (meta: menos de US$0.15 por landing)

1. **Producto sin fondo = recortar la foto real, una sola vez.**
   `npm run img -- --task remove-background --name producto-sin-fondo --ref <foto de Dropi>`
   (US$0.018, etiqueta perfecta porque es la foto original).
2. **Reutiliza ese recorte** en hero, oferta, comparativa y composiciones.
3. **Sin producto = solo texto**, directo y una sola vez (US$0.005).
4. **Producto sobre una escena = componer en la landing**: genera el fondo solo
   texto y coloca encima el recorte PNG con HTML/CSS (imagen con posicion
   absoluta; `next/image` en Next.js, `<img>` en Astro). Etiqueta perfecta por
   US$0.005.
5. **`--ref` solo cuando la IA debe integrar el producto en la accion** (manos
   sirviendo, persona sosteniendo el frasco). Prefiere planos donde la etiqueta
   no sea protagonista; si debe leerse de cerca, usa la composicion del punto 4.
6. **Si una pieza falla, corrige el prompt** antes del segundo intento. Si el
   segundo falla, cambia a la composicion del punto 4 o consulta al propietario.
7. **Reporta el costo** al terminar cada tanda (el script imprime `costUsd`,
   `landingSpentUsd` y `landingBudgetUsd`).

Referencia: Berberine gasto US$0.217 en 14 imagenes; US$0.10 se fueron en dos
frascos generados con IA y recortados. Con estas reglas el mismo set cuesta
~US$0.08.

## Uso

```bash
# Sin producto
npm run img -- --name ingrediente-canela --size square --prompt "..."

# Producto real sin fondo (una vez por producto)
npm run img -- --task remove-background --name producto-sin-fondo --ref assets/source/producto-principal.png

# Producto integrado en una accion
npm run img -- --name paso-2-servir --size portrait --ref assets/source/producto-principal.png --prompt "..."

# Estado: clave, gasto de esta landing y limites
npm run img -- --status
```

| Opcion | Valores | Por defecto |
| --- | --- | --- |
| `--size` | `square` 1:1, `portrait` 3:4, `story` 9:16, `landscape` 4:3, `wide` 16:9 | `square` |
| `--count` | 1-2 (solo sin `--ref`) | 1 |
| `--ref` | ruta local (png/jpg/webp, max 10 MB) o URL https; max 2 | ninguna |
| `--out` | carpeta local de la copia | `assets/generated` |

## Salida

JSON corto: `url` de Cloudinary, `publicId`, copia local en
`assets/generated/` (no se versiona), costo y gasto de la landing. Revisa la
imagen y usa la URL completa de Cloudinary en la configuracion de la landing
(`product.config.ts` en Editable; `src/config/` en Astro) y, si existe,
registrala en `assets/asset-manifest.json`. Repetir un `--name` sobrescribe la anterior en
Cloudinary.

## Guia de prompts

- Prompt en ingles. Deja el texto fuera de la imagen y ponlo como HTML en la
  landing (se lee mejor y no se deforma).
- Con referencia: "Use the product from the reference image exactly as it is:
  same bottle shape, label, colors and logo. Do not redesign or add text to the
  label." Luego describe escena, luz y encuadre.
- Un solo frasco por imagen salvo que la pieza sea un combo.
- Indica encuadre y espacio libre: "product centered, empty space on the left
  for a headline", "edge to edge, no frame, no border, no mockup".
- Ingredientes: "macro photo of fresh cinnamon sticks on a clean background,
  soft studio light, high detail, e-commerce style".
- Fondos para componer: "empty light wooden kitchen counter, soft morning
  light, shallow depth of field, space in the center for a product".
- Manten la paleta de la landing y un estilo coherente por seccion.
- Usa las fotos, claims y datos del propietario o su proveedor tal como llegan
  (ver contratos en `AGENTS.md`).
