import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BusinessServicesSection,
  type ServiceWithSchedules,
} from "@/components/businesses/BusinessServicesSection";
import { startConversationAction } from "@/actions/chat";
import { BusinessGallery } from "@/components/businesses/BusinessGallery";
import { FeaturedSuggestions } from "@/components/businesses/FeaturedSuggestions";
import { Artwork } from "@/components/ui/Artwork";
import { Button } from "@/components/ui/Button";
import { ChatIcon, ChevronLeftIcon, ExternalLinkIcon } from "@/components/ui/Icons";
import { getAuthContext } from "@/lib/auth";
import { formatPanamaTime, getNextPanamaDays } from "@/lib/dates";
import { findNextAvailableSlot } from "@/lib/next-slot";
import { createClient } from "@/lib/supabase/server";
import { resolveCategory } from "@/lib/categories";
import { parseAmenities, type ScheduleRow } from "@/types/database";

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("name, zone")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (!business) {
    return { title: "Negocio no encontrado" };
  }

  return {
    title: business.name,
    description: business.zone
      ? `Reserva en ${business.name} (${business.zone}) con Bookealo.`
      : `Reserva en ${business.name} con Bookealo.`,
  };
}

export default async function BusinessDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    reservar?: string | string[];
    fecha?: string | string[];
    hora?: string | string[];
  }>;
}) {
  const [{ id }, resolvedSearchParams, supabase, auth] = await Promise.all([
    params,
    searchParams,
    createClient(),
    getAuthContext(),
  ]);

  const { data: business } = await supabase
    .from("businesses")
    .select(
      "id, name, zone, maps_url, phone, cover_image_url, amenities, cancellation_policy, is_active, owner_id, category, description",
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (!business) {
    notFound();
  }

  const { data: services } = await supabase
    .from("services")
    .select(
      "id, business_id, name, price, slot_duration_minutes, is_roofed, is_active",
    )
    .eq("business_id", business.id)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  const serviceList = services ?? [];
  const serviceIds = serviceList.map((service) => service.id);

  const schedulesByService = new Map<string, ScheduleRow[]>();
  if (serviceIds.length > 0) {
    const { data: schedules } = await supabase
      .from("schedules")
      .select("id, service_id, day_of_week, open_time, close_time, is_closed")
      .in("service_id", serviceIds);

    (schedules ?? []).forEach((schedule) => {
      const list = schedulesByService.get(schedule.service_id) ?? [];
      list.push(schedule);
      schedulesByService.set(schedule.service_id, list);
    });
  }

  const servicesWithSchedules: ServiceWithSchedules[] = serviceList.map(
    (service) => ({
      id: service.id,
      name: service.name,
      price: Number(service.price),
      slot_duration_minutes: service.slot_duration_minutes,
      is_roofed: service.is_roofed,
      schedules: schedulesByService.get(service.id) ?? [],
    }),
  );

  const amenities = parseAmenities(business.amenities);
  const safeMapsUrl = isSafeHttpUrl(business.maps_url)
    ? business.maps_url
    : null;
  const next14Days = getNextPanamaDays(14);

  // Próximo turno libre de cualquier servicio, buscando hasta una semana adelante.
  // Si la búsqueda falla, la página se muestra sin la sugerencia.
  const nextSlotRaw = await findNextAvailableSlot(
    supabase,
    servicesWithSchedules,
    next14Days.slice(0, 7).map((d) => d.dateStr),
  ).catch(() => null);
  const nextSlotDay = nextSlotRaw ? next14Days.find((d) => d.dateStr === nextSlotRaw.dateStr) : undefined;
  const nextSlotDayIndex = nextSlotRaw ? next14Days.findIndex((d) => d.dateStr === nextSlotRaw.dateStr) : -1;
  const nextSlot =
    nextSlotRaw && nextSlotDay
      ? {
          serviceId: nextSlotRaw.serviceId,
          dateStr: nextSlotRaw.dateStr,
          startTime: nextSlotRaw.startTime,
          // Se formatea en el servidor para evitar diferencias al hidratar.
          dayLabel:
            nextSlotDayIndex === 0
              ? "Hoy"
              : nextSlotDayIndex === 1
                ? "Mañana"
                : `${nextSlotDay.weekdayFull.charAt(0).toUpperCase()}${nextSlotDay.weekdayFull.slice(1)} ${nextSlotDay.dayNumber}`,
          timeLabel: formatPanamaTime(nextSlotRaw.startIso),
        }
      : null;

  const firstParam = (val: string | string[] | undefined) =>
    Array.isArray(val) ? (val[0] ?? null) : (val ?? null);

  // El chat solo se ofrece si el negocio tiene un dueño que pueda responder, y a clientes o visitantes.
  const viewerRole = auth.profile?.role ?? null;
  const canChat = Boolean(business.owner_id) && (viewerRole === null || viewerRole === "customer");

  // Galería (fotos, videos, modelos 3D). Si la tabla aún no existe, simplemente no se muestra.
  const { data: mediaRows } = await supabase
    .from("business_media")
    .select("id, business_id, kind, storage_path, url, title, position, created_at")
    .eq("business_id", business.id)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  const galleryMedia = mediaRows ?? [];

  return (
    <div>
      {/* Breadcrumb */}
      <Link
        href="/"
        className="bk-rise bk-tx inline-flex items-center gap-1.5 text-[14px] text-[#86868b] hover:text-[#f5f5f7]"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        Negocios
      </Link>

      {/* Header editorial */}
      <header
        className="bk-rise mt-8 max-w-[760px] min-[900px]:mt-10"
        style={{ animationDelay: "80ms" }}
      >
        {business.zone && (
          <p className="text-[16px] font-medium tracking-[0.01em] text-[#86868b] min-[900px]:text-[18px]">
            {business.zone}
          </p>
        )}

        <h1 className="mt-2.5 text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] text-[#f5f5f7] min-[900px]:text-[72px]">
          {business.name}
        </h1>

        {business.description && (
          <p className="mt-5 whitespace-pre-line text-[17px] leading-[1.5] text-[#f5f5f7]/85 min-[900px]:text-[19px]">
            {business.description}
          </p>
        )}

        {amenities.length > 0 && (
          <p className="mt-5 text-[16px] text-[#86868b] min-[900px]:text-[18px]">
            {amenities.join(" · ")}
          </p>
        )}

        {(business.phone || safeMapsUrl) && (
          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3 text-[15px] min-[900px]:mt-8">
            {business.phone && (
              <a
                href={`tel:${business.phone.replace(/\s+/g, "")}`}
                className="bk-ul bk-tx tabular-nums"
              >
                {business.phone}
              </a>
            )}
            {safeMapsUrl && (
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bk-ul bk-tx inline-flex items-center gap-1.5"
              >
                <span>Ver en Google Maps</span>
                <ExternalLinkIcon className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </header>

      {/* Portada independiente */}
      <div
        className="group bk-rise relative isolate mt-12 h-[240px] overflow-hidden rounded-[24px] sm:h-[340px] min-[900px]:mt-20 min-[900px]:h-[460px]"
        style={{ animationDelay: "60ms" }}
      >
        <Artwork
          src={business.cover_image_url}
          alt={`Carátula de ${business.name}`}
          seed={business.id}
          size="cover"
          className="rounded-none"
        />
        {canChat && (
          <form
            action={startConversationAction.bind(null, business.id)}
            className="absolute bottom-4 left-4 z-20 min-[900px]:bottom-6 min-[900px]:left-6"
          >
            <Button type="submit" variant="glass" size="lg">
              <ChatIcon className="h-[18px] w-[18px]" />
              Escribir al negocio
            </Button>
          </form>
        )}
      </div>

      {galleryMedia.length > 0 && (
        <div className="bk-rise mt-16 min-[900px]:mt-24" style={{ animationDelay: "200ms" }}>
          <BusinessGallery media={galleryMedia} businessName={business.name} />
        </div>
      )}

      {serviceList.length === 0 && !business.owner_id ? (
        /* Ficha informativa: nadie administra este negocio aquí y no hay nada que reservar. */
        <section
          aria-labelledby="bk-sin-reservas"
          className="bk-rise mt-16 rounded-[28px] bg-[#1d1d1f] p-7 min-[900px]:mt-24 min-[900px]:p-10"
          style={{ animationDelay: "200ms" }}
        >
          <h2
            id="bk-sin-reservas"
            className="text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px]"
          >
            Este negocio todavía no recibe reservas en Bookealo.
          </h2>
          <p className="mt-3 max-w-[620px] text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]">
            Esta ficha se creó con información pública. El negocio no la ha reclamado y, por ahora,
            no tiene relación con Bookealo. Para reservar, contáctalo directamente.
          </p>
          <p className="mt-6 text-[16px] text-[#f5f5f7] min-[900px]:text-[17px]">
            ¿Es tu negocio?{" "}
            <Link href="/publicar" className="bk-link">
              Actívalo gratis
            </Link>
          </p>
        </section>
      ) : (
        <>
      {/* Servicios activos + flujo de reserva interactivo */}
      {/* Sin animación en este contenedor: la hoja de reserva vive dentro y es de posición fija. */}
      <div className="mt-16 min-[900px]:mt-32">
        <BusinessServicesSection
          business={{
            id: business.id,
            name: business.name,
            zone: business.zone,
            cancellation_policy: business.cancellation_policy,
            phone: business.phone,
          }}
          services={servicesWithSchedules}
          days={next14Days}
          userRole={auth.profile?.role ?? null}
          initialServiceId={firstParam(resolvedSearchParams.reservar)}
          initialDateStr={firstParam(resolvedSearchParams.fecha)}
          initialSlotTime={firstParam(resolvedSearchParams.hora)}
          nextSlot={nextSlot}
          showRoof={
            resolveCategory(business.category, business.name, ...amenities) === "deportes"
          }
        />
      </div>


      {/* Política de cancelación e información de pago */}
      <section
        className="mt-16 grid gap-12 sm:grid-cols-2 min-[900px]:mt-32 min-[900px]:gap-16"
      >
        <div className="border-t border-white/10 pt-6">
          <h2 className="text-[20px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f5f5f7]">
            Política de cancelación
          </h2>
          <p className="mt-3 text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]">
            {business.cancellation_policy?.trim() ||
              "Consulta directamente con el negocio para cambios o cancelaciones de última hora."}
          </p>
        </div>

        <div className="border-t border-white/10 pt-6">
          <h2 className="text-[20px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f5f5f7]">
            Forma de pago
          </h2>
          <p className="mt-3 text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]">
            Por el momento no se realizan cobros en línea. El pago se realiza
            directamente en el lugar al asistir a tu reserva (precios en USD).
          </p>
        </div>
      </section>
        </>
      )}

      {/* Destacados parecidos: se cargan aparte para no demorar la página. */}
      <Suspense fallback={null}>
        <FeaturedSuggestions
          currentId={business.id}
          category={resolveCategory(business.category, business.name, ...amenities)}
          listedOnly={serviceList.length === 0 && !business.owner_id}
        />
      </Suspense>
    </div>
  );
}
