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
- Nada de tarjetas reales: `/pago-demo` es una demostración y está apagada (`PAYMENT_DEMO_ENABLED = false`, responde 404). No encenderla en producción.

## Diseño

- Colores en el código: usa los del modo noche ya existentes (`text-[#f5f5f7]`, `text-[#86868b]`, `bg-[#111113]`, `bg-[#1a1a1c]`, `border-white/[0.09]`, azul `#0071e3`/`#2997ff`…). El modo día los cambia con la capa generada al final de `src/app/globals.css`. Si usas un color nuevo, agrégale su equivalente claro a esa capa; si no, en modo día se verá mal.
- Texto sobre fotos: `text-white`, nunca `text-[#f5f5f7]` (ese cambia a oscuro en modo día).
- Ley de Hick: como máximo dos acciones por bloque y cinco categorías visibles antes de "Más".
- Botones y enlaces táctiles de al menos 44 px. Respetar `prefers-reduced-motion`.
- Teléfono: si un control se ve más chico que 44 px, agrégale la clase `bk-hit` (área táctil invisible). Los campos van a 16 px en pantallas táctiles, o el iPhone hace zoom. Usa `min-h-dvh`, no `min-h-screen`, y respeta `var(--sat)`/`var(--sab)` en lo que va pegado arriba o abajo.
- No usar marcas, imágenes ni textos de terceros (Apple, X, etc.): de las referencias solo se toma la estructura.

- Texto visible de 14 px o más. Solo bajan de ahí los contadores y las etiquetas de la barra inferior del teléfono (12 px).
- Verde = hora libre; azul = buscar o reservar. Entrar y crear cuenta van en gris: para reservar no hacen falta.
- Horas en formato de 12 horas («4:00 p. m.»), fechas como «Martes 22 de diciembre» (nunca `capitalize` sobre una fecha) y precios como «$120». Todo sale de `src/lib/when.ts` y `src/lib/currency.ts`.
- «Techado / al aire libre» solo se dice en canchas (`serviceFacts`).

## Velocidad

- El layout y las páginas públicas (`/`, `/negocios/[id]`, `/publicar`, `/acerca`…) son estáticas y salen de la red de entrega. No pueden leer cookies, cabeceras ni la hora: si una lo hace, todas dejan de serlo y la primera visita vuelve a esperar al servidor. Compruébalo en `npx next build`: deben salir con `○` o `●`.
- La sesión se lee en el navegador con `useSession()` (`/api/session`); los permisos se comprueban siempre en el servidor. Las pantallas con cuenta siguen usando `requireRole`.
- El catálogo público es uno solo (`src/lib/catalog.ts`, guardado 60 segundos). Las horas libres se calculan en el navegador con `src/lib/slots.ts`; hay una prueba que lo compara con la cuenta del servidor, que se repite antes de guardar cada reserva.
- Después de cambiar algo público (servicios, horarios, negocio) llama a `refreshCatalog()`; después de una reserva, a `markCatalogStale()`.
- En el marco común usa `useRoutePath()`, no `usePathname()`: al rehacer la portada, Vercel la pide como «/index» y las clases saldrían mal.
- `src/lib/catalog-bridge.ts` arma el catálogo con las tablas mientras la base no tenga `get_public_catalog` (migración 20261222000000). Al aplicarla se puede borrar.

## Reservar

- Toda hora libre es un `SlotPill`: abre la misma hoja (`openBooking`) con el servicio y la hora elegidos. No agregar pasos ni pantallas intermedias: son dos toques, nombre y teléfono.
- Quien reserva sin cuenta encuentra su reserva en `/mis-reservas` y `/reserva/<id>`, guardada en su dispositivo. Con la migración 20261222000100 el enlace funciona en cualquier teléfono y permite cancelar.
- Los negocios de demostración se dicen donde aparecen (portada, página, hoja de reserva) y no van a buscadores ni al sitemap.

## Buscador

- Corre en el navegador (`src/lib/search`): entiende el problema, el día, la hora, la zona y el precio, y devuelve horas libres. Las formas de pedir cada cosa están en `concepts.ts`; al agregar una, súmale una frase a `search.test.ts`.
- La IA (`/api/ai-search`) solo entra si el motor no entendió (`needsHelp`) y solo puede devolver servicios de la lista. El texto que se ve nunca sale del modelo.

## Portadas

- Quien no ha subido foto lleva un objeto 3D propio según lo que ofrece (`artFor` en `src/lib/art.ts`), sobre el degradado de su categoría (`Artwork`). Los archivos están en `public/renders/<categoría>-<1|2>-{240,480,960}.avif`, con un `.webp` de 480 de respaldo, todos con fondo transparente.

## Destacado y avisos

- Destacado (USD 25 por 30 días): la colocación la decide solo `promoteFeatured` (`src/lib/featured.ts`). Un destacado solo sube dentro de una lista que ya coincide con lo que se busca, como máximo uno por cada seis resultados, nunca una ficha informativa, y siempre con la etiqueta «Destacado». No agregar secciones nuevas de anuncios ni ponerlos en la hoja de reserva, «Mis reservas» o los correos.
- `featured_until` solo lo cambian `settle_plan_payment` (pago verificado) y `admin_set_featured` (super admin). El precio lo fija `start_plan_payment`.
- Correos (Resend): la base agenda los avisos en `booking_reminders` y Supabase llama a `/api/reminders/send` con la clave de Vault. Para cambiar el dominio, actualiza el secreto `reminders_endpoint` en Vault. Las páginas públicas solo prometen correos si `emailsReady()` dice que están configurados.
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
