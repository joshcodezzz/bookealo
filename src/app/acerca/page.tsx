import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { FEATURED_DAYS, FEATURED_PRICE_USD } from "@/lib/featured";
import { PRO_DAYS, PRO_PRICE_USD } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Qué es Bookealo",
  description:
    "Bookealo junta a gente de confianza que trabaja por hora en Panamá: técnicos, limpieza, acarreos, talento para eventos y más.",
  alternates: { canonical: "/acerca" },
};

const sections: LegalSection[] = [
  {
    title: "Qué hacemos",
    body: (
      <>
        <p>
          Bookealo junta a gente que trabaja por hora en Panamá: técnicos, limpieza, acarreos, músicos y fotógrafos,
          canchas, barberías, spas, clases y mascotas. Ves el precio y las horas libres antes de hablar con nadie, y
          reservas la que te sirva.
        </p>
        <p>
          Cada servicio lo presta el negocio. Bookealo se encarga de que puedas ver las horas libres, reservar sin
          llamar y tener tu reserva en un enlace.
        </p>
      </>
    ),
  },
  {
    title: "Si quieres reservar",
    body: (
      <ul>
        <li>Escribes lo que necesitas y cuándo, con tus palabras, y ves quién puede.</li>
        <li>Tocas una hora libre y dejas tu nombre y tu teléfono. No hace falta cuenta.</li>
        <li>
          La ves o la cancelas desde su enlace, o en <Link href="/mis-reservas">Mis reservas</Link> si tienes cuenta. Reservar no
          tiene costo.
        </li>
      </ul>
    ),
  },
  {
    title: "Si trabajas por hora",
    body: (
      <>
        <ul>
          <li>
            Publicar es gratis y no cobramos comisión. Envías la solicitud en{" "}
            <Link href="/publicar">Publica tus horas</Link> y una persona la revisa.
          </li>
          <li>El panel muestra las reservas en vivo, los horarios, los clientes y las métricas.</li>
          <li>Cada reserva nueva le llega al dueño al instante, en el panel y por correo.</li>
        </ul>
        <p>
          Plan Pro: USD {PRO_PRICE_USD} por {PRO_DAYS} días, con métricas completas. Destacado: USD{" "}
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
        unen: muestran su contacto, pero todavía no reciben reservas en línea ni muestran precios. Los que dicen
        «demostración» son ficticios y están para probar cómo se reserva.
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
      title="Qué es Bookealo"
      subtitle="Gente de confianza para tu casa y tus planes, reservada en un minuto y sin perseguir a nadie por WhatsApp."
      updated="22 de diciembre de 2026"
      sections={sections}
    />
  );
}
