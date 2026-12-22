import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { siteContact } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contacto",
  description: "A quién escribir en Bookealo: reservas, negocios que quieren publicar y el equipo.",
  alternates: { canonical: "/contacto" },
};

export default function ContactoPage() {
  const { email, phone } = siteContact();

  const sections: LegalSection[] = [
    {
      title: "Sobre una reserva",
      body: (
        <>
          <p>
            Cada servicio lo presta el negocio. Para cambiar la hora, preguntar por el servicio o avisar que llegas
            tarde, usa el teléfono o el chat que aparecen en la página del negocio.
          </p>
          <p>
            Si tienes cuenta, tus reservas están en <Link href="/mis-reservas">Mis reservas</Link>; ahí también
            puedes cancelarlas.
          </p>
        </>
      ),
    },
    {
      title: "Si tienes un negocio",
      body: (
        <p>
          Para aparecer en Bookealo, envía la solicitud en <Link href="/publicar">Publica tu negocio</Link>. Es
          gratis y una persona la revisa; si falta algo, te decimos qué corregir. Si ya tienes cuenta de negocio,
          tu panel muestra tus reservas, horarios y clientes.
        </p>
      ),
    },
    {
      title: "Equipo de Bookealo",
      body: (
        <>
          <p>Para privacidad, tu cuenta, alianzas o prensa, escríbenos:</p>
          <ul>
            {email && (
              <li>
                Correo: <a href={`mailto:${email}`}>{email}</a>
              </li>
            )}
            {phone && (
              <li>
                Teléfono: <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`}>{phone}</a>
              </li>
            )}
          </ul>
          <p>Estamos en Ciudad de Panamá.</p>
        </>
      ),
    },
    {
      title: "Datos personales",
      body: (
        <p>
          Para pedir acceso, corrección o eliminación de tus datos según la Ley 81 de 2019, escribe al correo del
          equipo. El detalle de qué guardamos está en <Link href="/privacidad">Privacidad</Link>.
        </p>
      ),
    },
  ];

  return (
    <LegalPage
      eyebrow="Bookealo"
      title="Contacto"
      subtitle="Escríbele al negocio por tu reserva, o al equipo para todo lo demás."
      updated="6 de diciembre de 2026"
      sections={sections}
    />
  );
}
