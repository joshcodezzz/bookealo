import type { UserRole } from "@/types/database";

export type NextBookingPreview = {
  id: string;
  businessId: string | null;
  businessName: string;
  serviceName: string;
  startTime: string;
};

/** Lo que el encabezado necesita saber de quien visita. Nunca incluye teléfono ni ids internos. */
export type SessionInfo = {
  role: UserRole;
  name: string;
  email: string | null;
  /** Reservas por venir (cliente) o por confirmar (dueño) */
  bookings: number;
  unread: number;
  next: NextBookingPreview | null;
};
