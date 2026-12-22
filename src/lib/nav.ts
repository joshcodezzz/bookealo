import type { SessionInfo } from "@/lib/session-types";
import type { UserRole } from "@/types/database";

export type NavIcon = "home" | "search" | "calendar" | "grid" | "clock" | "users" | "chat" | "chart" | "shield" | "user";
export type NavItem = { href: string; label: string; short: string; icon: NavIcon; exact?: boolean; badge?: number };

export const HOME_BY_ROLE: Record<UserRole, string> = { customer: "/mis-reservas", business_owner: "/panel", super_admin: "/admin" };

/** Lo que ve cada quien en la barra: como máximo seis cosas, en el orden en que se usan. */
export function navFor(session: SessionInfo | null): NavItem[] {
  switch (session?.role) {
    case "business_owner":
      return [
        { href: "/panel", label: "Reservas", short: "Reservas", icon: "calendar", exact: true, badge: session.bookings },
        { href: "/panel/servicios", label: "Servicios", short: "Servicios", icon: "grid" },
        { href: "/panel/horarios", label: "Horarios", short: "Horarios", icon: "clock" },
        { href: "/panel/clientes", label: "Clientes", short: "Clientes", icon: "users" },
        { href: "/mensajes", label: "Mensajes", short: "Mensajes", icon: "chat", badge: session.unread },
        { href: "/panel/metricas", label: "Métricas", short: "Métricas", icon: "chart" },
      ];
    case "super_admin":
      return [
        { href: "/admin", label: "Administración", short: "Admin", icon: "shield" },
        { href: "/buscar", label: "Buscar", short: "Buscar", icon: "search" },
      ];
    case "customer":
      return [
        { href: "/", label: "Inicio", short: "Inicio", icon: "home", exact: true },
        { href: "/buscar", label: "Buscar", short: "Buscar", icon: "search" },
        { href: "/mis-reservas", label: "Mis reservas", short: "Reservas", icon: "calendar", badge: session.bookings },
        { href: "/mensajes", label: "Mensajes", short: "Mensajes", icon: "chat", badge: session.unread },
        { href: "/perfil", label: "Mi perfil", short: "Perfil", icon: "user" },
      ];
    default:
      return [
        { href: "/buscar", label: "Buscar", short: "Buscar", icon: "search" },
        { href: "/publicar", label: "Publica tus horas", short: "Publicar", icon: "calendar" },
      ];
  }
}

export function isActive(pathname: string, item: Pick<NavItem, "href" | "exact">): boolean {
  if (item.exact || item.href === "/") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
