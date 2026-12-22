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
- `npx next build`: las páginas públicas tienen que seguir estáticas (ver «Velocidad»).

## Seguridad y datos personales

- La clave `service_role` de Supabase solo se usa en el servidor: `/api/reminders/send` y los avisos/retornos de pago en `/api/pagos/*`, siempre después de verificar con el proveedor (firma de Yappy, consulta a Tilopay). Nunca en el navegador ni en variables `NEXT_PUBLIC_*`.
- Pagos: el precio lo fija la base de datos (`start_plan_payment`) y solo el servidor confirma un pago (`settle_plan_payment`). Nunca activar un plan con lo que llega en la dirección de retorno sin verificarlo.
- Cada tabla nueva lleva RLS activado y sus políticas en la misma migración. Los cambios de estructura van como migración, no como SQL suelto.
- Toda acción del servidor comprueba sesión y rol antes de tocar datos, y valida longitudes de lo que recibe.
- La IA (búsqueda y sugerencias) nunca recibe correos, teléfonos ni ids de usuario.
- El origen de cada reserva (`bookings.source`) lo fija la base de datos; no se puede cambiar desde la app.
- Nada de tarjetas reales: `/pago-demo` es una demostración y está apagada con `PAYMENT_DEMO_ENABLED = false`.

## Diseño: el tiempo es el producto

- La identidad sale de una idea: reservar es elegir una hora. La portada muestra la bahía de Panamá a la hora real, la página se ve de día o de noche según esa hora, y cada turno lleva un disco con el cielo de ese momento. Todo sale de una sola tabla: `src/lib/sky.ts`. No agregues otra paleta.
- Color: usa los nombres del tema (`bg-ground`, `bg-panel`, `bg-raised`, `text-ink`, `text-sub`, `border-line`, `text-bad`, `text-good`, `text-warn`, `bg-accent text-onaccent`). Están definidos para los dos modos en `src/app/globals.css`. Nada de hex sueltos en los componentes: se verían mal en uno de los modos.
- Cada categoría tiene su color (`CATEGORY_TONE`), el mismo del fondo de sus fotos. Encima va siempre su `ink`, que ya cumple contraste.
- Letra: una sola familia variable, Bookealo Sans (derivada de Mona Sans, licencia en `src/app/fonts/OFL.txt`). Titulares con `display` (ancha), nombres y precios con `wide`, texto normal sin clase. Mínimo 14 px. No usar cifras tabulares: en esta letra llevan el cero tachado.
- Sin antetítulos, sin mayúsculas sostenidas, sin «A · B · C», sin flechas en los enlaces, sin tarjetas idénticas en fila. Las listas de horas son filas con una línea, no tarjetas.
- Texto: español de Panamá, frases cortas, sin «plataforma», «gestión» ni tecnicismos. Un botón dice lo que pasa al tocarlo («Reservar por $45»). Sin signos de exclamación.
- Ley de Hick: una acción principal por pantalla y nunca un paso que se pueda adivinar. Tocar una hora libre abre la reserva con todo elegido; no agregar pantallas intermedias.
- Áreas táctiles de 44 px (`bk-hit` si el control se ve más chico) y campos de 16 px o más, o el iPhone hace zoom. Respeta `var(--sat)` y `var(--sab)`.
- Movimiento: ease-out, menos de 300 ms (hojas hasta 380). Nada aparece al hacer scroll ni se repite en bucle, salvo el agua y las nubes de la portada, que se detienen fuera de pantalla y con movimiento reducido. La foto de un negocio se convierte en su portada al abrirlo (`ViewTransition` con `portada-<id>`): ese nombre no puede repetirse en la misma página.
- Fotos de demostración: renders propios en `public/renders/<nombre>-{320,640,1280}.avif`. Las fotos de los dueños pasan por `Cover`, que las sirve al tamaño justo.

## Velocidad

- Las páginas públicas son estáticas y salen de la red de entrega. **No leer cookies, cabeceras ni la hora en su código de servidor** (tampoco en `src/app/layout.tsx`): una sola lectura las vuelve dinámicas y se pierde todo. Compruébalo en la tabla de `next build`: `/`, `/buscar`, `/categoria/*` y `/negocios/*` deben salir con ○ o ●.
- En el marco común (cabecera, ancho, pie, barra inferior) usa `useRoutePath()`, nunca `usePathname()`: Vercel rehace la portada como «/index» y el marco saldría con las clases de otra página. Solo se ve en Vercel y un minuto después de publicar.
- La hora, el modo y los colores del cielo los pone `src/lib/boot-script.ts` antes de pintar. La sesión se lee en el navegador con `useSession()` y solo para mostrar cosas; los permisos se comprueban siempre en el servidor.
- Un solo catálogo: `getCatalog()` hace una consulta (`get_public_catalog`), guardada 60 s con la etiqueta `catalog`. Las horas libres se calculan en el navegador con `src/lib/slots.ts`; el servidor las repite antes de guardar y hay una prueba que compara las dos cuentas.
- Si cambias algo público (negocios, servicios, horarios), llama a `refreshCatalog()`; después de una reserva, a `markCatalogStale()`. No uses `revalidatePath("/")`.
- Lo que no se ve al abrir se descarga después: el dibujo del cielo, la hoja de reserva y el buscador.

## Buscador

- El motor corre en el navegador (`src/lib/search/`): conceptos con palabras panameñas (`concepts.ts`), fechas y horas en español (`time.ts`), zonas y vecinas (`zones.ts`) y resultados con turnos que de verdad están libres (`engine.ts`).
- La IA (`/api/ai-search`) solo entra si `needsHelp` dice que no se entendió. Elige números de la lista pública de servicios; nunca escribe texto que vea la persona, y `parseReading` descarta lo que no exista. La frase va sin correos ni teléfonos.
- Cuando una frase real falle, agrégala al banco de `src/lib/__tests__/search.test.ts` y arregla el concepto; no pongas excepciones en la interfaz.
- Si no hay nada exacto se dice por qué (hora, zona, precio o nadie lo ofrece) y se muestra lo más cercano. Nunca fingir una coincidencia.

## Reserva sin cuenta

- `/reserva/<id>`: el id es la llave (UUID aleatorio). Las funciones `get_guest_booking` y `cancel_guest_booking` solo tocan reservas sin cuenta y nunca devuelven teléfono ni apellido. No enlazar esa dirección desde páginas públicas ni agregarla al sitemap.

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

## Negocios reales y de demostración

- Un negocio real que no se ha unido solo puede aparecer como ficha informativa: sin precios ni horarios inventados y sin poder reservar.
- Los ficticios llevan `businesses.is_demo = true`. La app lo dice en su página, en la reserva y en el boleto, y los deja fuera de buscadores y del sitemap. No quitar ese aviso. Antes de lanzar, ocultarlos o borrarlos.
