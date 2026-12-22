import type { ReactNode } from "react";
import { BookingsIcon, CalendarIcon, ChartIcon, ChatIcon, ClockIcon, GridIcon, HomeIcon, SearchIcon, ShieldIcon, UserIcon, UsersIcon } from "@/components/ui/Icons";
import type { SessionInfo } from "@/lib/session-types";
import type { UserRole } from "@/types/database";

export type NavItem = {
  href: string;
  label: string;
  /** Nombre corto para la barra del teléfono */
  short?: string;
  icon?: ReactNode;
  exact?: boolean;
  badge?: number;
};

export const HOME_BY_ROLE: Record<UserRole, string> = { customer: "/mis-reservas", business_owner: "/panel", super_admin: "/admin" };

const ICON = "h-[22px] w-[22px]";
const HOME: NavItem = { href: "/", label: "Inicio", icon: <HomeIcon className={ICON} />, exact: true };

export function isActive(pathname: string, item: NavItem): boolean {
  return pathname === item.href || (!item.exact && item.href !== "/" && pathname.startsWith(`${item.href}/`));
}

/** Enlaces de la barra superior en escritorio. */
export function headerNav(session: SessionInfo | null): NavItem[] {
  if (!session) return [HOME, { href: "/acerca", label: "Cómo funciona" }, { href: "/publicar", label: "Publica tu negocio" }];
  return session.role === "business_owner" || session.role === "super_admin" ? [...tabNav(session), { ...HOME, label: "Explorar" }] : tabNav(session);
}

/** Barra inferior del teléfono: como máximo seis cosas, en el orden en que se usan. */
export function tabNav(session: SessionInfo | null): NavItem[] {
  switch (session?.role) {
    case "business_owner":
      return [
        { href: "/panel", label: "Reservas", icon: <CalendarIcon className={ICON} />, exact: true, badge: session.bookings },
        { href: "/panel/servicios", label: "Servicios", icon: <GridIcon className={ICON} /> },
        { href: "/panel/horarios", label: "Horarios", icon: <ClockIcon className={ICON} /> },
        { href: "/panel/clientes", label: "Clientes", icon: <UsersIcon className={ICON} /> },
        { href: "/mensajes", label: "Mensajes", icon: <ChatIcon className={ICON} />, badge: session.unread },
        { href: "/panel/metricas", label: "Métricas", icon: <ChartIcon className={ICON} /> },
      ];
    case "super_admin":
      return [{ href: "/admin", label: "Administración", short: "Admin", icon: <ShieldIcon className={ICON} /> }];
    case "customer":
      return [
        HOME,
        { href: "/mis-reservas", label: "Mis reservas", short: "Reservas", icon: <BookingsIcon className={ICON} />, badge: session.bookings },
        { href: "/mensajes", label: "Mensajes", icon: <ChatIcon className={ICON} />, badge: session.unread },
        { href: "/perfil", label: "Mi perfil", short: "Perfil", icon: <UserIcon className={ICON} /> },
      ];
    default:
      return [HOME, { href: "/#buscar", label: "Buscar", icon: <SearchIcon className={ICON} /> }, { href: "/mis-reservas", label: "Reservas", icon: <BookingsIcon className={ICON} /> }];
  }
}
