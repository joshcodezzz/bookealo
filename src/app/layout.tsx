import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import {
  AppShell,
  type NextBookingPreview,
} from "@/components/layout/AppShell";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL } from "@/lib/site";
import type { ProfileRow } from "@/types/database";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME}: reservas en línea en Panamá`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  // La imagen la genera src/app/opengraph-image.tsx para todas las páginas.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "es_PA",
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

type RawNextBooking = {
  id: string;
  start_time: string;
  services: {
    name: string;
    businesses: {
      id: string;
      name: string;
      cover_image_url: string | null;
    } | null;
  } | null;
};

async function loadShellExtras(
  userId: string | null,
  profile: ProfileRow | null,
): Promise<{ navBadgeCount: number; nextBooking: NextBookingPreview | null }> {
  if (!userId || !profile) {
    return { navBadgeCount: 0, nextBooking: null };
  }

  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  if (profile.role === "customer") {
    const { data } = await supabase
      .from("bookings")
      .select(
        `
        id,
        start_time,
        services (
          name,
          businesses (
            id,
            name,
            cover_image_url
          )
        )
      `,
      )
      .eq("customer_id", userId)
      .in("status", ["pending", "confirmed"])
      .gte("start_time", nowIso)
      .order("start_time", { ascending: true });

    const list = (data ?? []) as unknown as RawNextBooking[];
    const first = list[0];
    return {
      navBadgeCount: list.length,
      nextBooking: first
        ? {
            id: first.id,
            businessId: first.services?.businesses?.id ?? null,
            businessName: first.services?.businesses?.name ?? "Negocio",
            businessCoverUrl:
              first.services?.businesses?.cover_image_url ?? null,
            serviceName: first.services?.name ?? "Servicio",
            startTime: first.start_time,
          }
        : null,
    };
  }

  if (profile.role === "business_owner") {
    const { data: business } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", userId)
      // Si una cuenta tiene más de un negocio, el panel usa el más antiguo en vez de fallar.
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!business) return { navBadgeCount: 0, nextBooking: null };

    const { data: services } = await supabase
      .from("services")
      .select("id")
      .eq("business_id", business.id);

    const serviceIds = (services ?? []).map((s) => s.id);
    if (serviceIds.length === 0) return { navBadgeCount: 0, nextBooking: null };

    const { count } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .in("service_id", serviceIds)
      .eq("status", "pending")
      .gte("end_time", nowIso);

    return { navBadgeCount: count ?? 0, nextBooking: null };
  }

  return { navBadgeCount: 0, nextBooking: null };
}

/** Conversaciones con un mensaje del otro lado que el usuario todavía no abrió. */
async function loadUnreadMessages(
  userId: string | null,
  profile: ProfileRow | null,
): Promise<number> {
  if (!userId || !profile || profile.role === "super_admin") return 0;

  const supabase = await createClient();
  // RLS ya limita el resultado a las conversaciones del usuario.
  const { data, error } = await supabase
    .from("conversations")
    .select(
      "customer_id, last_message_at, last_sender_id, customer_read_at, owner_read_at",
    )
    .not("last_message_at", "is", null)
    .order("last_message_at", { ascending: false })
    .limit(200);
  if (error || !data) return 0;

  return data.filter((c) => {
    if (!c.last_message_at || c.last_sender_id === userId) return false;
    const readAt =
      c.customer_id === userId ? c.customer_read_at : c.owner_read_at;
    return (
      !readAt ||
      new Date(readAt).getTime() < new Date(c.last_message_at).getTime()
    );
  }).length;
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { user, profile } = await getAuthContext();
  const [{ navBadgeCount, nextBooking }, unreadMessages] = await Promise.all([
    loadShellExtras(user?.id ?? null, profile),
    loadUnreadMessages(user?.id ?? null, profile),
  ]);

  return (
    <html
      lang="es"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Aplica el modo día antes de pintar si la persona lo eligió; si no, queda el modo noche. */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("bk-theme")==="light"){document.documentElement.dataset.theme="light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#f5f5f7")}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-black text-[#f5f5f7]">
        <AppShell
          userEmail={user?.email ?? null}
          profile={profile}
          navBadgeCount={navBadgeCount}
          unreadMessages={unreadMessages}
          nextBooking={nextBooking}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
