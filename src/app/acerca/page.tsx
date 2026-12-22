import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { FEATURED_DAYS, FEATURED_PRICE_USD } from "@/lib/featured";
import { PRO_DAYS, PRO_PRICE_USD } from "@/lib/plans";
import { emailsReady } from "@/lib/reminders/email";

export const metadata: Metadata = {
  title: "Qué es Bookealo",
  description:
    "Cómo funciona Bookealo: ves precios y horas libres de gente y lugares en Panamá, y reservas sin llamar y sin crear cuenta.",
  alternates: { canonical: "/acerca" },
};

const sections: LegalSection[] = [
  {
    title: "Qué hacemos",
    body: (
      <>
        <p>
          En Bookealo se reservan por hora personas y lugares de Panamá: técnicos, limpieza, acarreos, músicos y
          fotógrafos para eventos, canchas, barberías, spas, clases y servicios para mascotas.
        </p>
        <p>
          Cada servicio lo presta el negocio. Bookealo se encarga de que puedas ver los horarios libres, reservar
          sin llamar y recibir la confirmación.
        </p>
      </>
    ),
  },
  {
    title: "Para clientes",
    body: (
      <ul>
        <li>Escribes lo que necesitas y cuándo («el aire no enfría, mañana a las 9») o entras por categoría.</li>
        <li>Tocas una hora libre y dejas tu nombre y tu teléfono. No hace falta una cuenta.</li>
        <li>
          Pagas directo al negocio, en el lugar. Reservar no tiene costo, y con una cuenta ves y cancelas todo en{" "}
          <Link href="/mis-reservas">Mis reservas</Link>.
        </li>
      </ul>
    ),
  },
  {
    title: "Para negocios",
    body: (
      <>
        <ul>
          <li>
            Publicar es gratis y no cobramos comisión. Envías la solicitud en <Link href="/publicar">Publica tu negocio</Link> y
            una persona la revisa a mano.
          </li>
          <li>El panel muestra las reservas en vivo, los horarios, los clientes y las métricas.</li>
          <li>Cada reserva nueva le llega al dueño al instante, en su panel{emailsReady() ? " y por correo" : ""}.</li>
        </ul>
        <p>
          Lo opcional se paga aparte. Plan Pro: ${PRO_PRICE_USD} por {PRO_DAYS} días, con métricas completas. Destacado: $
          {FEATURED_PRICE_USD} por {FEATURED_DAYS} días; el negocio sube dentro de las búsquedas que ya coinciden y
          siempre lleva la etiqueta «Destacado».
        </p>
      </>
    ),
  },
  {
    title: "Dónde operamos",
    body: (
      <p>
        Ciudad de Panamá y alrededores. Algunos negocios reales aparecen como fichas informativas mientras se
        unen: muestran su contacto, pero todavía no reciben reservas en línea ni muestran precios.
      </p>
    ),
  },
  {
    title: "Tus datos",
    body: (
      <p>
        Guardamos solo lo necesario para que la reserva funcione. El detalle está en{" "}
        <Link href="/privacidad">Privacidad</Link> y las condiciones en <Link href="/terminos">Términos de uso</Link>.
        Para cualquier pregunta, ve a <Link href="/contacto">Contacto</Link>.
      </p>
    ),
  },
];

export default function AcercaPage() {
  return (
    <LegalPage
      eyebrow="Bookealo"
      title="Qué es Bookealo"
      subtitle="Gente y lugares de Panamá que se reservan por hora, con el precio a la vista."
      updated="22 de diciembre de 2026"
      sections={sections}
    />
  );
}
