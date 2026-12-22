import type { ReactNode } from "react";
import { bodyPosition, skyGradient } from "@/lib/sky";
import { formatMinute, longDate } from "@/lib/when";

/** Cabecera de la reserva: el cielo de esa hora, con el sol o la luna donde van a estar. */
export function SkyBand({ minute, date, children, tall = false }: { minute: number; date: string | null; children?: ReactNode; tall?: boolean }) {
  const { day, x, y } = bodyPosition(minute);
  return (
    <div className={`relative overflow-hidden text-white ${tall ? "min-h-[188px]" : "min-h-[164px]"} flex flex-col justify-end px-6 pb-5 pt-14`} style={{ background: skyGradient(minute) }}>
      <span
        aria-hidden="true"
        className="absolute h-11 w-11 rounded-full transition-[left,bottom] duration-500 ease-bk"
        style={{
          left: `calc(${58 + x * 26}% - 22px)`,
          bottom: `${18 + y * 46}%`,
          background: day ? "radial-gradient(circle at 38% 34%, #fffaf0, #ffe2a4 60%, #ffc978)" : "radial-gradient(circle at 36% 34%, #ffffff, #dfe5fb 60%, #b9c4ea)",
          boxShadow: day ? "0 0 60px 18px rgb(255 214 140 / 0.5)" : "0 0 50px 10px rgb(190 205 255 / 0.28)",
        }}
      />
      <div className="relative [text-shadow:0_1px_18px_rgb(5_10_40/0.55)]">
        {date ? <p className="text-[17px] font-medium">{longDate(date)}</p> : null}
        <p className="display num mt-1 text-[40px]">{formatMinute(minute)}</p>
        {children}
      </div>
    </div>
  );
}

/** Borde de boleto: medias lunas a los lados y una línea de puntos. */
export function Perforation() {
  return (
    <div aria-hidden="true" className="relative h-6 w-full">
      <span className="absolute -left-3 top-0 h-6 w-6 rounded-full bg-ground" />
      <span className="absolute -right-3 top-0 h-6 w-6 rounded-full bg-ground" />
      <span className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-line" />
    </div>
  );
}

export function calendarHref(input: { title: string; start: number; end: number; place: string; note: string }): string {
  const params = new URLSearchParams({ titulo: input.title, inicio: String(input.start), fin: String(input.end), lugar: input.place, nota: input.note });
  return `/api/calendario?${params.toString()}`;
}

export function whatsappHref(text: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  // Un número local de 7 u 8 dígitos necesita el código de Panamá.
  const to = digits ? (digits.length <= 8 ? `507${digits}` : digits) : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}
