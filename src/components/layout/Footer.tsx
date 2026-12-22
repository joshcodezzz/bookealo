import Link from "next/link";
import { HOME_BY_ROLE } from "@/components/layout/nav";
import type { SessionInfo } from "@/lib/session-types";

type Column = { title: string; links: { href: string; label: string }[] };

function columnsFor(session: SessionInfo | null): Column[] {
  const account: Column["links"] = !session
    ? [
        { href: "/login", label: "Iniciar sesión" },
        { href: "/registro", label: "Crear cuenta" },
      ]
    : session.role === "customer"
      ? [
          { href: "/mis-reservas", label: "Mis reservas" },
          { href: "/perfil", label: "Mi perfil" },
        ]
      : [{ href: HOME_BY_ROLE[session.role], label: "Mi panel" }];
  const business: Column["links"] =
    session?.role === "business_owner"
      ? [{ href: "/panel", label: "Panel de negocio" }]
      : session?.role === "super_admin"
        ? [{ href: "/admin/solicitudes", label: "Solicitudes" }]
        : [{ href: "/publicar", label: "Publica tu negocio" }];
  return [
    {
      title: "Explorar",
      links: [
        { href: "/", label: "Inicio" },
        { href: "/?hoy=1", label: "Libres hoy" },
      ],
    },
    { title: "Tu cuenta", links: account },
    { title: "Para negocios", links: business },
    {
      title: "Bookealo",
      links: [
        { href: "/acerca", label: "Qué es Bookealo" },
        { href: "/contacto", label: "Contacto" },
        { href: "/terminos", label: "Términos de uso" },
        { href: "/privacidad", label: "Privacidad" },
      ],
    },
  ];
}

/** Pie de página. `raised` deja lugar para la barra de la próxima reserva en el teléfono. */
export function Footer({ session, year, raised }: { session: SessionInfo | null; year: number; raised: boolean }) {
  return (
    <footer className={`bg-[#1d1d1f] text-[14px] leading-[1.43] text-[#86868b] min-[900px]:pb-5 ${raised ? "pb-[calc(172px+var(--sab))]" : "pb-[calc(96px+var(--sab))]"}`}>
      <div className="mx-auto max-w-[1024px] px-6 pt-5 min-[900px]:px-[22px]">
        <p className="border-b border-white/[0.16] pb-4">Pagas directo al negocio, en el lugar. Los precios están en dólares y los pone cada negocio.</p>
        <div className="grid grid-cols-2 gap-6 py-6 min-[900px]:grid-cols-4">
          {columnsFor(session).map((column) => (
            <div key={column.title}>
              <h2 className="mb-2 font-semibold text-[#f5f5f7]/90">{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-flex min-h-[44px] items-center text-[#86868b] hover:text-[#f5f5f7] hover:underline min-[900px]:min-h-[32px]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 border-t border-white/[0.16] py-4 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
          <p>Copyright © {year} Bookealo. Todos los derechos reservados.</p>
          <p className="text-[#f5f5f7]/80">Panamá</p>
        </div>
      </div>
    </footer>
  );
}
