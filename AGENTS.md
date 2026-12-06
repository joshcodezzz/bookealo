<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Reglas de Bookealo

Bookealo es un marketplace de reservas para Panamá (Next.js 16 + Supabase). Todo el texto visible va en español de Panamá, en tono claro y sin tecnicismos.

## Antes de dar algo por terminado

- `npx tsc --noEmit -p .`, `npx eslint src` y `npm test` sin errores.
- Si cambias lógica de reservas, horarios, CRM o búsqueda, agrega o ajusta su prueba en `src/lib/__tests__/`.
- Mira la pantalla en modo noche y en modo día, en escritorio (1280 px) y en teléfono (390 px).

## Seguridad y datos personales

- La clave `service_role` de Supabase solo se usa en el servidor: `/api/reminders/send` y los avisos/retornos de pago en `/api/pagos/*`, siempre después de verificar con el proveedor (firma de Yappy, consulta a Tilopay). Nunca en el navegador ni en variables `NEXT_PUBLIC_*`.
- Pagos: el precio lo fija la base de datos (`start_plan_payment`) y solo el servidor confirma un pago (`settle_plan_payment`). Nunca activar un plan con lo que llega en la dirección de retorno sin verificarlo.
- Cada tabla nueva lleva RLS activado y sus políticas en la misma migración. Los cambios de estructura van como migración, no como SQL suelto.
- Toda acción del servidor comprueba sesión y rol antes de tocar datos, y valida longitudes de lo que recibe.
- La IA (búsqueda y sugerencias) nunca recibe nombres, correos, teléfonos ni ids de usuario.
- El origen de cada reserva (`bookings.source`) lo fija la base de datos; no se puede cambiar desde la app.
- Nada de tarjetas reales: `/pago-demo` es una demostración y `PAYMENT_DEMO_ENABLED` debe estar apagado antes de lanzar.

## Diseño

- Colores en el código: usa los del modo noche ya existentes (`text-[#f5f5f7]`, `text-[#86868b]`, `bg-[#111113]`, `bg-[#1a1a1c]`, `border-white/[0.09]`, azul `#0071e3`/`#2997ff`…). El modo día los cambia con la capa generada al final de `src/app/globals.css`. Si usas un color nuevo, agrégale su equivalente claro a esa capa; si no, en modo día se verá mal.
- Texto sobre fotos: `text-white`, nunca `text-[#f5f5f7]` (ese cambia a oscuro en modo día).
- Ley de Hick: como máximo dos acciones por bloque y cinco categorías visibles antes de "Más".
- Botones y enlaces táctiles de al menos 44 px. Respetar `prefers-reduced-motion`.
- Teléfono: si un control se ve más chico que 44 px, agrégale la clase `bk-hit` (área táctil invisible). Los campos van a 16 px en pantallas táctiles, o el iPhone hace zoom. Usa `min-h-dvh`, no `min-h-screen`, y respeta `var(--sat)`/`var(--sab)` en lo que va pegado arriba o abajo.
- No usar marcas, imágenes ni textos de terceros (Apple, X, etc.): de las referencias solo se toma la estructura.

## Destacado y avisos

- Destacado (USD 25 por 30 días): la colocación la decide solo `promoteFeatured` (`src/lib/featured.ts`). Un destacado solo sube dentro de una lista que ya coincide con lo que se busca, como máximo uno por cada seis resultados, nunca una ficha informativa, y siempre con la etiqueta «Destacado». No agregar secciones nuevas de anuncios ni ponerlos en la hoja de reserva, «Mis reservas» o los correos.
- `featured_until` solo lo cambian `settle_plan_payment` (pago verificado) y `admin_set_featured` (super admin). El precio lo fija `start_plan_payment`.
- Correos (Resend): la base agenda los avisos en `booking_reminders` y Supabase llama a `/api/reminders/send` con la clave de Vault. Para cambiar el dominio, actualiza el secreto `reminders_endpoint` en Vault.
- Aviso al dueño: en cuanto entra una reserva o solicitud (que no sea manual), `queue_booking_emails` agenda un correo y un WhatsApp al teléfono del negocio, y los envía al instante. El WhatsApp solo sale si están `WHATSAPP_*` y la plantilla `WHATSAPP_OWNER_TEMPLATE` (ver `src/lib/reminders/whatsapp.ts`).
- Panel en vivo: `LiveBookingAlerts` (en `src/app/panel/layout.tsx`) escucha `bookings` por Realtime. RLS decide qué recibe cada dueño; no agregar a la publicación tablas con datos que el dueño no pueda leer.

## Agentes y buscadores

- Una sola fuente de datos públicos: `src/lib/site.ts` (dirección, nombre, contacto). Al comprar dominio, define `NEXT_PUBLIC_SITE_URL`; el correo público se cambia con `NEXT_PUBLIC_CONTACT_EMAIL` y el teléfono se agrega con `NEXT_PUBLIC_CONTACT_PHONE`.
- Markdown para agentes: con `Accept: text/markdown`, `src/proxy.ts` reescribe a `/api/agent/markdown` (contenido en `src/lib/agent/markdown.ts`). Una página pública nueva va en `MARKDOWN_PAGES` y en el sitemap (`src/lib/agent/sitemap.ts`); una pantalla con sesión, en `HTML_ONLY_PREFIXES`. Una ruta que no existe responde 404 en Markdown.
- El Markdown, `llms.txt` y el JSON-LD (`src/lib/agent/jsonld.ts`) solo llevan datos públicos y reales: nunca clientes, nunca precios ni horarios de fichas informativas.
- `/about`, `/contact`, `/privacy` y `/terms` son reescrituras (`next.config.ts`) de las páginas en español.

## Negocios reales

- Un negocio real que no se ha unido solo puede aparecer como ficha informativa: sin precios ni horarios inventados y sin poder reservar.

### Diseño y movimiento (unslop, Impeccable, Emil Kowalski, taste-skill)

- Movimiento: entrar o salir con ease-out (`--spring-smooth`), nunca ease-in ni rebote. UI por debajo de 300ms; hojas y diálogos hasta 420ms.
- Solo el encabezado de cada página entra una vez al cargar (`bk-rise`, 360ms, 8px). Las tarjetas y filas no aparecen al hacer scroll. Sin parallax, sin brillos que siguen al cursor y sin inclinación. Única excepción: el login (`AuthPortal`), que se ve pocas veces. Su entrada ocurre una sola vez, nada se repite en bucle, y la luz y el emblema siguen al cursor con suavidad; el bucle se detiene solo al asentarse.
- Hover: una tarjeta enlazada sube 2px; los botones cambian de color, sin crecer. Al presionar, `scale(0.97–0.985)`.
- No se anima lo que se usa decenas de veces al día (barra inferior, atajos).
- Movimiento reducido: nada se desplaza, pero los cambios de color y de estado se siguen viendo.
- Etiquetas en tipo oración, sin mayúsculas ni tracking ancho; texto secundario con contraste AA (mínimo `rgba(245,245,247,0.6)` en noche).
- Superficies planas con línea fina; sin cristal con brillo interior, gradientes decorativos, emoji ni violeta. Copy concreto, sin "en segundos", "fácil", signos de exclamación.
