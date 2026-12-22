import { Cover } from "@/components/catalog/Cover";
import { SkyDisc } from "@/components/sky/SkyDisc";
import { skyGradient } from "@/lib/sky";
import { formatMinute } from "@/lib/when";

/** Las tres cosas que pasan al reservar, mostradas con la misma interfaz que se va a usar. */
export function Steps() {
  const chip = "num inline-flex h-8 items-center rounded-full bg-raised px-3 text-[14px] font-medium";
  const frame = "flex h-[196px] flex-col justify-center rounded-[14px] bg-panel p-5 ring-1 ring-line";
  return (
    <section aria-labelledby="como" className="wrap pt-20 min-[900px]:pt-28">
      <h2 id="como" className="display max-w-[16ch] text-[clamp(28px,4vw,52px)]">
        Más rápido que preguntar en el grupo
      </h2>
      <ol className="mt-6 grid gap-x-3 gap-y-10 min-[900px]:mt-9 min-[900px]:grid-cols-3">
        <li className="min-w-0">
          <div aria-hidden="true" className={frame}>
            <p className="rounded-[12px] px-4 py-3.5 text-[16px] ring-1 ring-line2">el aire no enfría, mañana a las 9</p>
            <p className="mt-3.5 flex flex-wrap gap-1.5">
              <span className={chip}>Aire acondicionado</span>
              <span className={chip}>Mañana</span>
              <span className={chip}>{formatMinute(540)}</span>
            </p>
          </div>
          <h3 className="wide mt-5 text-[20px] font-semibold">1. Dilo como lo dirías por WhatsApp</h3>
          <p className="mt-1.5 max-w-[38ch] text-[16px] text-sub">El buscador entiende el problema, el día y la hora. No tienes que saber cómo se llama el servicio.</p>
        </li>
        <li className="min-w-0">
          <div aria-hidden="true" className={frame}>
            <div className="flex items-center gap-3.5">
              <span className="h-14 w-14 overflow-hidden rounded-[10px]">
                <Cover src="/renders/hogar-2" category="hogar" alt="" sizes="64px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="wide block truncate text-[16px] font-semibold">Mantenimiento de aire</span>
                <span className="num block text-[15px] text-sub">$45, 1 h</span>
              </span>
            </div>
            <p className="mt-4 flex gap-1.5 overflow-hidden">
              {[540, 600, 660].map((minute, index) => (
                <span key={minute} className={`num inline-flex h-10 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[14px] font-medium ${index === 0 ? "bg-ink text-ground" : "ring-1 ring-line"}`}>
                  <SkyDisc minute={minute} size={26} />
                  {formatMinute(minute)}
                </span>
              ))}
            </p>
          </div>
          <h3 className="wide mt-5 text-[20px] font-semibold">2. Toca una hora libre</h3>
          <p className="mt-1.5 max-w-[38ch] text-[16px] text-sub">El precio está a la vista y las horas son las que de verdad quedan. Nadie te dice «déjame ver y te aviso».</p>
        </li>
        <li className="min-w-0">
          <div aria-hidden="true" className={`${frame} !justify-start overflow-hidden !p-0`}>
            <div className="flex h-[92px] items-end justify-between px-5 pb-3 text-white" style={{ background: skyGradient(540) }}>
              <span className="display num text-[26px]">{formatMinute(540)}</span>
              <span className="mb-6 h-7 w-7 rounded-full bg-[#fff0c9]" />
            </div>
            <div className="px-5 pt-3.5">
              <p className="wide text-[16px] font-semibold">Solicitud enviada</p>
              <p className="mt-0.5 text-[15px] text-sub">Mantenimiento de aire, mañana</p>
              <p className="mt-2 text-[14px] font-medium underline underline-offset-4">Agregar al calendario</p>
            </div>
          </div>
          <h3 className="wide mt-5 text-[20px] font-semibold">3. Deja tu nombre y tu teléfono</h3>
          <p className="mt-1.5 max-w-[38ch] text-[16px] text-sub">Sin cuenta y sin tarjeta. El negocio confirma, y tú ves o cancelas la reserva desde un enlace.</p>
        </li>
      </ol>
    </section>
  );
}
