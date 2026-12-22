"use client";

import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import { useRoutePath } from "@/lib/client/route";
import { useSession } from "@/lib/client/session";
import { HOME_BY_ROLE } from "@/lib/nav";

const LINK = "inline-flex min-h-[40px] items-center underline-offset-[0.3em] hover:underline min-[900px]:min-h-0 min-[900px]:py-[5px]";

export function Footer({ year }: { year: number }) {
  const pathname = useRoutePath();
  const { session } = useSession();
  if (pathname === "/login" || pathname === "/registro") return null;

  const columns = [
    { title: "Reservar", links: CATEGORY_ORDER.map((c) => ({ href: `/categoria/${c}`, label: CATEGORIES[c].short })) },
    {
      title: "Tu cuenta",
      links: session
        ? [{ href: HOME_BY_ROLE[session.role], label: session.role === "customer" ? "Mis reservas" : "Mi panel" }]
        : [
            { href: "/login", label: "Entrar" },
            { href: "/registro", label: "Crear cuenta" },
          ],
    },
    {
      title: "Bookealo",
      links: [
        { href: "/publicar", label: "Publica tus horas" },
        { href: "/acerca", label: "Qué es Bookealo" },
        { href: "/contacto", label: "Contacto" },
        { href: "/terminos", label: "Términos" },
        { href: "/privacidad", label: "Privacidad" },
      ],
    },
  ];

  return (
    <footer className="border-t border-line text-[15px] text-sub">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-12 min-[900px]:grid-cols-[1.4fr_1.6fr_1fr_1fr] min-[900px]:py-16">
        <div className="col-span-2 min-[900px]:col-span-1">
          <p className="text-[28px] text-ink">
            <span className="sr-only">Bookealo</span>
            <Wordmark />
          </p>
          <p className="mt-4 max-w-[30ch]">Gente de confianza para tu casa y tus planes, en Ciudad de Panamá.</p>
        </div>
        {columns.map((column, index) => (
          <div key={column.title} className={index === 0 ? "col-span-2 min-[900px]:col-span-1" : ""}>
            <h2 className="mb-2 font-semibold text-ink">{column.title}</h2>
            <ul className={index === 0 ? "grid grid-cols-2 gap-x-6" : ""}>
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={LINK}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="wrap">
        <p className="border-t border-line py-6 text-[14px]">© {year} Bookealo. Los precios los pone cada negocio y se pagan en el lugar.</p>
      </div>
    </footer>
  );
}
