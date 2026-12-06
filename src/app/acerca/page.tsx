import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { FEATURED_DAYS, FEATURED_PRICE_USD } from "@/lib/featured";
import { PRO_DAYS, PRO_PRICE_USD } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Qué es Bookealo",
  description:
    "Bookealo es una plataforma de reservas en línea en Panamá: canchas, barberías, spas, clases y más servicios por horario.",
  alternates: { canonical: "/acerca" },
};

const sections: LegalSection[] = [
  {
    title: "Qué hacemos",
    body: (
      <>
        <p>
          Bookealo es una plataforma de reservas en línea para Panamá. Conecta a personas con negocios y
          profesionales independientes que trabajan por horario: canchas de fútbol y pádel, barberías, salones,
          spas, clases, limpieza, servicios para mascotas y más.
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
        <li>Buscas por categoría o escribes lo que necesitas, y ves qué negocios tienen horario hoy.</li>
        <li>Eliges el servicio, el día y la hora, y reservas con tu nombre y teléfono.</li>
        <li>
          Ves y cancelas tus reservas en <Link href="/mis-reservas">Mis reservas</Link>. Reservar no tiene costo.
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
            Publicar el negocio es gratis. Envías la solicitud en <Link href="/publicar">Publica tu negocio</Link> y
            una persona la revisa a mano.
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
      subtitle="Reservas en línea para negocios que trabajan por horario en Panamá."
      updated="6 de diciembre de 2026"
      sections={sections}
    />
  );
}
