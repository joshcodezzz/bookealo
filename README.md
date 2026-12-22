# Bookealo

Reserva por hora de gente y lugares en Panamá: técnicos, músicos, limpieza, canchas, clases y más. Quien reserva no necesita cuenta; quien ofrece publica gratis y sin comisión.

Hecho con Next.js 16, React 19, Tailwind 4 y Supabase. Se publica solo en Vercel al unir cambios en `main`.

## Correrlo

```bash
npm install
npm run dev
```

Necesita un `.env.local` con, como mínimo, `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Las demás variables encienden funciones:

| Función | Variables |
| --- | --- |
| Buscador y sugerencias con IA | `AI_API_KEY` (o `DEEPSEEK_API_KEY`), `AI_BASE_URL`, `AI_MODEL` |
| Correos | `RESEND_API_KEY`, `EMAIL_FROM` |
| Recordatorios y avisos | `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` |
| WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE`, `WHATSAPP_OWNER_TEMPLATE` |
| Cobro de planes | `YAPPY_*`, `TILOPAY_*` |
| Dirección del sitio | `NEXT_PUBLIC_SITE_URL` |

Sin ellas la app funciona: el buscador usa su propio motor y los avisos se omiten.

## Dónde está cada cosa

- `src/app`: páginas y rutas. Las públicas son estáticas.
- `src/components/businesses`: la portada y la página de cada negocio.
- `src/components/booking`: reservar, y ver lo reservado.
- `src/lib/search`: el buscador (corre en el navegador).
- `src/lib/slots.ts`: qué horas están libres.
- `src/actions`: todo lo que escribe en la base de datos.
- `supabase/migrations`: estructura de la base de datos, en orden.

## Antes de publicar

```bash
npx tsc --noEmit -p . && npx eslint src && npm test && npx next build
```

Las reglas de diseño, velocidad y seguridad están en `AGENTS.md`.
