"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CloseIcon } from "@/components/ui/Icons";
import { createClient } from "@/lib/supabase/client";

/**
 * Panel en vivo: escucha las reservas de los servicios del dueño (Supabase Realtime, filtrado por
 * RLS) y, cuando entra una nueva, suena un aviso, muestra un banner y refresca el panel.
 * Los cambios de estado (por ejemplo, un cliente que cancela) solo refrescan, sin sonido.
 *
 * El sonido se genera con Web Audio (sin archivos). iPad y iPhone solo dejan sonar audio después de
 * un toque del usuario, así que el contexto de audio se desbloquea con el primer toque en la página.
 */

type LiveService = { id: string; name: string };

type BookingChange = {
  id: string;
  service_id: string;
  start_time: string;
  status: string;
  source: string | null;
  guest_name: string | null;
};

type Alert = { id: string; title: string; detail: string };

const SOUND_KEY = "bk-live-sound";

// Preferencia de sonido guardada en este dispositivo (con sonido salvo que se haya silenciado).
const soundListeners = new Set<() => void>();
function readSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}
function writeSound(on: boolean) {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Sin almacenamiento: vale solo para esta visita.
  }
  soundListeners.forEach((listener) => listener());
}
function subscribeSound(listener: () => void) {
  soundListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    soundListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
const ALERT_MS = 9000;

function formatSlot(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = new Intl.DateTimeFormat("es-PA", {
    timeZone: "America/Panama",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
  const time = new Intl.DateTimeFormat("es-PA", {
    timeZone: "America/Panama",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `${day}, ${time.replace(/\s/g, " ")}`;
}

/** Dos notas cortas con caída suave: se oye en un local con ruido sin ser estridente. */
function playChime(ctx: AudioContext) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  [
    { freq: 1318.5, at: 0 },
    { freq: 1760, at: 0.14 },
  ].forEach(({ freq, at }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(1, now + at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.9);
    osc.connect(gain).connect(master);
    osc.start(now + at);
    osc.stop(now + at + 0.95);
  });
}

export function LiveBookingAlerts({ services }: { services: LiveService[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [connected, setConnected] = useState(false);
  const soundOn = useSyncExternalStore(subscribeSound, readSound, () => true);
  const audioRef = useRef<AudioContext | null>(null);
  const unseenRef = useRef(0);
  const baseTitleRef = useRef<string | null>(null);

  const serviceKey = services.map((s) => s.id).join(",");
  const namesRef = useRef(new Map<string, string>());
  useEffect(() => {
    namesRef.current = new Map(services.map((s) => [s.id, s.name]));
  }, [services]);

  // Desbloquea el audio con el primer toque o tecla (requisito de Safari).
  useEffect(() => {
    const unlock = () => {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioRef.current) audioRef.current = new AudioCtor();
      if (audioRef.current.state === "suspended") void audioRef.current.resume();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Si la pestaña está en segundo plano, el título muestra cuántas reservas nuevas llegaron.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && baseTitleRef.current !== null) {
        document.title = baseTitleRef.current;
        baseTitleRef.current = null;
        unseenRef.current = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const dismiss = useCallback((id: string) => {
    setAlerts((current) => current.filter((a) => a.id !== id));
  }, []);

  const announce = useCallback(
    (row: BookingChange) => {
      const service = namesRef.current.get(row.service_id) ?? "Servicio";
      const pending = row.status === "pending";
      const alert: Alert = {
        id: row.id,
        title: pending ? "Solicitud nueva" : "Reserva nueva",
        detail: [service, formatSlot(row.start_time)].filter(Boolean).join(", "),
      };
      setAlerts((current) => [alert, ...current.filter((a) => a.id !== row.id)].slice(0, 3));
      window.setTimeout(() => dismiss(row.id), ALERT_MS);

      if (readSound() && audioRef.current && audioRef.current.state === "running") {
        playChime(audioRef.current);
      }
      if (typeof navigator.vibrate === "function") navigator.vibrate(120);

      if (document.visibilityState !== "visible") {
        if (baseTitleRef.current === null) baseTitleRef.current = document.title;
        unseenRef.current += 1;
        document.title = `(${unseenRef.current}) ${alert.title}, Bookealo`;
      }
    },
    [dismiss],
  );

  useEffect(() => {
    if (!serviceKey) return;
    const ids = new Set(serviceKey.split(","));
    const supabase = createClient();
    let cancelled = false;
    let refreshTimer: number | undefined;
    const refreshSoon = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => router.refresh(), 250);
    };

    const channel = supabase.channel(`panel-bookings-${serviceKey.slice(0, 36)}`);

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);

      channel
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "bookings", filter: `service_id=in.(${serviceKey})` },
          (change) => {
            const row = (change.new ?? {}) as Partial<BookingChange>;
            if (!row.id || !row.service_id || !ids.has(row.service_id)) return;
            if (
              change.eventType === "INSERT" &&
              row.source !== "manual" &&
              (row.status === "pending" || row.status === "confirmed")
            ) {
              announce(row as BookingChange);
            }
            refreshSoon();
          },
        )
        .subscribe((status) => {
          if (cancelled) return;
          setConnected(status === "SUBSCRIBED");
          // Al reconectar se refresca por si entró algo mientras no había conexión.
          if (status === "SUBSCRIBED") refreshSoon();
        });
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [serviceKey, announce, router]);

  const toggleSound = () => {
    const next = !readSound();
    writeSound(next);
    // Una muestra corta confirma que el sonido funciona en este dispositivo.
    if (next && audioRef.current) {
      void audioRef.current.resume().then(() => audioRef.current && playChime(audioRef.current));
    }
  };

  if (!serviceKey) return null;

  return (
    <>
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(var(--sat)+0.75rem)]"
      >
        {alerts.map((alert) => (
          <div
            key={alert.id}
            role="status"
            className="bk-live-alert pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-line bg-raised py-2 pl-4 pr-1 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.5)]"
          >
            <span className="bk-live-dot h-2.5 w-2.5 shrink-0 rounded-full bg-good" aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                dismiss(alert.id);
                if (pathname === "/panel") window.scrollTo({ top: 0, behavior: "smooth" });
                else router.push("/panel");
              }}
              className="min-w-0 flex-1 text-left"
            >
              <p className="text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{alert.title}</p>
              <p className="mt-0.5 truncate text-[13px] text-sub">{alert.detail}</p>
            </button>
            <button
              type="button"
              onClick={() => dismiss(alert.id)}
              aria-label="Cerrar aviso"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sub transition-colors hover:text-ink"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={soundOn ? "Panel en vivo, sonido activado. Tocar para silenciar" : "Panel en vivo, sonido silenciado. Tocar para activar"}
        className="fixed bottom-[calc(var(--sab)+5.25rem)] right-4 z-[55] flex h-11 items-center gap-2 rounded-full border border-line bg-raised pl-3.5 pr-4 text-[13px] font-medium text-ink shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)] transition-transform duration-150 ease-out active:scale-[0.97] min-[900px]:bottom-[calc(var(--sab)+1.25rem)]"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${connected ? "bg-good" : "bg-sub"}`}
        />
        {connected ? "En vivo" : "Conectando"}
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-[18px] w-[18px] text-sub" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8v4h2.8L10 15V5L6.3 8H3.5Z" />
          {soundOn ? <path d="M13 7.6a3.4 3.4 0 0 1 0 4.8M15.2 5.4a6.5 6.5 0 0 1 0 9.2" /> : <path d="m13.2 8 4 4m0-4-4 4" />}
        </svg>
      </button>
    </>
  );
}
