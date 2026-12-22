import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { BusinessMediaRow, Database } from "@/types/database";

/** Galería pública de un negocio, con la misma etiqueta de caché que el catálogo. */
export const getBusinessMedia = unstable_cache(
  async (businessId: string): Promise<BusinessMediaRow[]> => {
    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createClient<Database>(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data } = await supabase
      .from("business_media")
      .select("id, business_id, kind, storage_path, url, title, position, created_at")
      .eq("business_id", businessId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    return data ?? [];
  },
  ["business-media-v1"],
  { revalidate: 300, tags: [CATALOG_TAG] },
);
