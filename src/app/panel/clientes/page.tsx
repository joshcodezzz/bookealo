import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CustomersCRM } from "@/components/panel/CustomersCRM";
import { UsersIcon } from "@/components/ui/Icons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { requireRole } from "@/lib/auth";
import { buildCustomers } from "@/lib/crm";
import { translateError } from "@/lib/errors";
import { loadOwnerPanelData } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Clientes",
};

export default async function ClientesPage() {
  const { user } = await requireRole(["business_owner"], "/panel/clientes");
  const { business, bookings, error } = await loadOwnerPanelData(user.id);

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Panel del dueño" title="Clientes" />
        <ErrorState
          title="No pudimos cargar tus clientes"
          message={translateError(error)}
        />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Panel del dueño" title="Clientes" />
        <EmptyState
          icon={<UsersIcon className="h-5 w-5" />}
          title="Aún no tienes un negocio asignado"
          description="Cuando tu negocio esté activo, aquí verás a cada cliente que reserve contigo."
        />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: noteRows } = await supabase
    .from("customer_notes")
    .select("customer_key, note")
    .eq("business_id", business.id);
  const notes = new Map(
    (noteRows ?? []).map((row) => [row.customer_key, row.note]),
  );

  const customers = buildCustomers(bookings, notes);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Panel del dueño"
        title="Clientes"
        subtitle="Quién reserva contigo, cada cuánto viene y lo que debes recordar de cada uno."
      />
      <CustomersCRM customers={customers} />
    </div>
  );
}
