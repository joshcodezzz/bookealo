import type { ReactNode } from "react";
import { LiveBookingAlerts } from "@/components/panel/LiveBookingAlerts";
import { requireRole } from "@/lib/auth";
import { getOwnerBusinessAndServices } from "@/lib/owner";

export default async function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await requireRole(["business_owner"], "/panel");
  // Las reservas nuevas suenan y aparecen en cualquier página del panel.
  const { services } = await getOwnerBusinessAndServices(user.id);
  return (
    <>
      {children}
      <LiveBookingAlerts services={services.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
