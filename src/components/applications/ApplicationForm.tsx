"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { submitApplicationAction } from "@/actions/applications";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { APPLICATION_LIMITS, APPLICATION_PHOTO_ACCEPT, applicationFolder } from "@/lib/applications";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import { clearDraft, readDraft, saveDraft, type ApplicationDraft } from "@/lib/client/draft";
import { MEDIA_BUCKET, formatBytes, getMediaFormat } from "@/lib/media";
import type { ApplicationPhoto } from "@/types/database";

const FIELD = "w-full rounded-[14px] border border-white/[0.09] bg-[#1a1a1c] px-4 text-[16px] text-[#f5f5f7] placeholder-[#86868b] outline-none transition duration-300 focus:border-white/25 focus:bg-[#222225]";
const LABEL = "block text-[14px] font-medium text-[#f5f5f7]/80";

const L = APPLICATION_LIMITS;

function Counter({ value, min, max }: { value: number; min: number; max: number }) {
  const ok = value >= min && value <= max;
  return (
    <span className={`shrink-0 tabular-nums ${ok || value === 0 ? "text-[#86868b]" : "text-[#ff9f0a]"}`}>
      {value}/{max}
      {value > 0 && value < min ? `, faltan ${min - value}` : ""}
    </span>
  );
}

/**
 * La solicitud para publicar. Se puede llenar sin cuenta: lo escrito queda guardado en el dispositivo y
 * la cuenta se pide al final, para subir las fotos y enviarla.
 */
export function ApplicationForm({ userId, onSent }: { userId: string | null; onSent: () => void }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<ApplicationDraft>(readDraft);
  const [photos, setPhotos] = useState<ApplicationPhoto[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const field = (name: keyof ApplicationDraft) => ({
    id: name,
    name,
    value: draft[name],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const next = { ...draft, [name]: event.target.value };
      setDraft(next);
      saveDraft(next);
    },
  });

  const addPhotos = async (fileList: FileList) => {
    if (!userId) return;
    const files = Array.from(fileList);
    setPhotoError(null);
    const room = L.photosMax - photos.length;
    if (room <= 0) {
      setPhotoError(`Ya tienes ${L.photosMax} fotos, que es el máximo.`);
      return;
    }

    const problems: string[] = [];
    const accepted = files.slice(0, room).filter((file) => {
      const format = getMediaFormat(file.name);
      if (!format || format.kind !== "image") {
        problems.push(`${file.name}: solo JPG, PNG o WebP`);
        return false;
      }
      if (file.size > L.photoMaxBytes) {
        problems.push(`${file.name}: pesa ${formatBytes(file.size)} (máximo ${formatBytes(L.photoMaxBytes)})`);
        return false;
      }
      return true;
    });
    if (files.length > room) problems.push(room === 1 ? "Solo cabe una foto más." : `Solo caben ${room} fotos más.`);

    // El cliente de Supabase pesa: se descarga al subir la primera foto, no con la página.
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const added: ApplicationPhoto[] = [];
    for (let i = 0; i < accepted.length; i += 1) {
      const file = accepted[i];
      const format = getMediaFormat(file.name)!;
      setUploading(`Subiendo ${i + 1} de ${accepted.length}…`);
      const path = `${applicationFolder(userId)}${crypto.randomUUID()}.${format.extension}`;
      const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: format.contentType, cacheControl: "31536000" });
      if (uploadError) {
        problems.push(`${file.name}: ${uploadError.message}`);
        continue;
      }
      added.push({ path, url: supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl });
    }

    setUploading(null);
    if (added.length > 0) setPhotos((current) => [...current, ...added]);
    setPhotoError(problems.length > 0 ? problems.join(". ") : null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!userId) {
      saveDraft(draft);
      router.push("/registro?next=%2Fpublicar");
      return;
    }
    if (photos.length < L.photosMin) {
      setError(`Sube al menos ${L.photosMin} fotos reales de tu negocio.`);
      return;
    }
    setSubmitting(true);
    const result = await submitApplicationAction({ ...draft, photos }).catch(() => null);
    setSubmitting(false);
    if (!result) return setError("No hay conexión. Lo que escribiste sigue guardado; inténtalo otra vez.");
    if (!result.ok) return setError(result.error);
    clearDraft();
    onSent();
  };

  const busy = submitting || uploading !== null;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input {...field("businessName")} label="Nombre del negocio o el tuyo" required minLength={2} maxLength={80} autoComplete="organization" />
        <div className="space-y-2">
          <label htmlFor="category" className={LABEL}>
            Qué ofreces
          </label>
          <span className="relative block">
            <select {...field("category")} required className={`${FIELD} h-12 cursor-pointer appearance-none pr-10`}>
              <option value="" disabled>
                Elige una categoría
              </option>
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIES[c].label}
                </option>
              ))}
            </select>
            <svg aria-hidden="true" viewBox="0 0 12 12" className="pointer-events-none absolute right-4 top-1/2 h-3 w-3 -translate-y-1/2 text-[#86868b]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 4.5 6 8l3.5-3.5" />
            </svg>
          </span>
        </div>
        <Input {...field("zone")} label="Zona" placeholder="Costa del Este" maxLength={80} autoComplete="address-level2" />
        <Input {...field("phone")} label="WhatsApp o teléfono" type="tel" inputMode="tel" placeholder="6000-0000" required minLength={7} maxLength={30} autoComplete="tel" />
      </div>

      <div className="space-y-2">
        <label htmlFor="servicesText" className={LABEL}>
          Servicios y precios
        </label>
        <textarea {...field("servicesText")} required rows={4} minLength={L.servicesMin} maxLength={L.servicesMax} placeholder={"Mantenimiento de aire, $35, 1 hora\nInstalación de split, desde $80"} className={`${FIELD} resize-y py-3 leading-[1.5]`} />
        <p className="flex justify-between gap-3 text-[14px] text-[#86868b]">
          <span>Uno por línea: servicio, precio y duración.</span>
          <Counter value={draft.servicesText.trim().length} min={L.servicesMin} max={L.servicesMax} />
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="description" className={LABEL}>
          Cuéntalo como a un cliente nuevo
        </label>
        <textarea {...field("description")} required rows={5} minLength={L.descriptionMin} maxLength={L.descriptionMax} placeholder="Qué haces, para quién y qué te distingue." className={`${FIELD} resize-y py-3 leading-[1.5]`} />
        <p className="flex justify-between gap-3 text-[14px] text-[#86868b]">
          <span>En tus palabras, desde {L.descriptionMin} letras.</span>
          <Counter value={draft.description.trim().length} min={L.descriptionMin} max={L.descriptionMax} />
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input {...field("instagram")} label="Instagram (opcional)" placeholder="tunegocio" maxLength={31} autoComplete="off" autoCapitalize="none" hint="Nos ayuda a confirmar que eres real." />
        <Input {...field("mapsUrl")} label="Google Maps (opcional)" type="url" placeholder="https://maps.app.goo.gl/…" maxLength={500} autoComplete="off" />
      </div>

      {userId ? (
        <div className="space-y-3">
          <p className={LABEL}>
            Fotos ({photos.length} de {L.photosMin} a {L.photosMax})
          </p>
          <label htmlFor="photos" className={`relative block cursor-pointer rounded-[16px] border border-dashed border-white/20 px-5 py-6 text-center transition-colors hover:border-white/40 ${busy ? "pointer-events-none opacity-60" : ""}`}>
            <span className="block text-[16px] font-medium text-[#f5f5f7]">Toca para elegir fotos</span>
            <span className="mt-1 block text-[14px] text-[#86868b]">JPG, PNG o WebP, hasta {formatBytes(L.photoMaxBytes)} cada una.</span>
            <input ref={fileRef} id="photos" type="file" multiple accept={APPLICATION_PHOTO_ACCEPT} disabled={busy} onChange={(e) => e.target.files && void addPhotos(e.target.files)} className="sr-only" />
          </label>
          <div aria-live="polite" className="min-h-[20px] text-[14px]">
            {uploading && <p className="text-[#86868b]">{uploading}</p>}
            {photoError && <p className="text-[#ff6961]">{photoError}</p>}
          </div>
          {photos.length > 0 && (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {photos.map((photo, index) => (
                <li key={photo.path} className="overflow-hidden rounded-[14px] border border-white/[0.09] bg-[#161618]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={`Foto ${index + 1}`} className="aspect-square w-full object-cover" />
                  <button type="button" disabled={busy} onClick={() => setPhotos((current) => current.filter((p) => p.path !== photo.path))} className="min-h-11 w-full cursor-pointer text-[14px] text-[#ff6961] hover:underline disabled:opacity-50">
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {error && (
        <p role="alert" className="text-[15px] font-medium text-[#ff6961]">
          {error}
        </p>
      )}
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={busy} loading={submitting} className="w-full !text-[16px] sm:w-auto">
          {submitting ? "Enviando…" : userId ? "Enviar solicitud" : "Continuar a las fotos"}
        </Button>
        <p className="text-[14px] leading-[1.5] text-[#86868b]">
          {userId ? (
            "Una persona la revisa antes de publicarla. La respuesta te sale aquí mismo."
          ) : (
            <>
              Sigue crear tu cuenta y subir {L.photosMin} fotos. Lo que escribiste queda guardado en este dispositivo.{" "}
              <Link href="/login?next=%2Fpublicar" className="bk-ul">
                Ya tengo cuenta
              </Link>
            </>
          )}
        </p>
      </div>
    </form>
  );
}
