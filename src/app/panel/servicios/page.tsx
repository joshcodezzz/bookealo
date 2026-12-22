import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { OwnerServicesManager } from "@/components/panel/OwnerServicesManager";
import { GridIcon } from "@/components/ui/Icons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { requireRole } from "@/lib/auth";
import { resolveCategory } from "@/lib/categories";
import { translateError } from "@/lib/errors";
import { getOwnerBusinessAndServices } from "@/lib/owner";

export const metadata: Metadata = {
  title: "Servicios",
};

export default async function PanelServiciosPage() {
  const { user } = await requireRole(["business_owner"], "/panel/servicios");
  const { business, services, error } = await getOwnerBusinessAndServices(
    user.id,
  );

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Servicios"
          subtitle="Lo que la gente puede reservar contigo."
        />
        <ErrorState
          title="No pudimos cargar tus servicios"
          message={translateError(error)}
        />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Servicios"
          subtitle="Lo que la gente puede reservar contigo."
        />
        <EmptyState
          icon={<GridIcon className="h-5 w-5" />}
          title="Aún no tienes un negocio asignado"
          description="Cuando tu cuenta tenga un negocio, aquí vas a crear tus servicios."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Servicios"
        subtitle="Lo que la gente puede reservar contigo: nombre, precio y cuánto dura."
      />
      <OwnerServicesManager services={services} courts={resolveCategory(business.category, business.name) === "deportes"} />
    </div>
  );
}
