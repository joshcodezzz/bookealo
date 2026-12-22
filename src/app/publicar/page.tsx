import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PublishPanel } from "@/components/applications/PublishPanel";
import { PageHeader } from "@/components/layout/PageHeader";
import { CalendarIcon, ClockIcon, UsersIcon } from "@/components/ui/Icons";
import { QUALITY_RULES } from "@/lib/applications";
import { FEATURED_PRICE_USD } from "@/lib/featured";
import { PRO_PRICE_USD } from "@/lib/plans";
import { emailsReady } from "@/lib/reminders/email";

export const metadata: Metadata = {
  title: "Publica tu negocio",
  description: "Recibe reservas con tu precio y tu horario en Panamá. Publicar es gratis y no cobramos comisión.",
  alternates: { canonical: "/publicar" },
};

const ICON = "h-9 w-9";

const BENEFITS: { icon: ReactNode; lead: string; rest: string }[] = [
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" className={`${ICON} text-[#34c470]`}>
        <circle cx="12" cy="12" r="9.2" />
        <path d="M14.9 9.2c-.5-1-1.5-1.5-2.9-1.5-1.6 0-2.8.8-2.8 2.1 0 3 5.8 1.4 5.8 4.4 0 1.3-1.3 2.1-3 2.1-1.5 0-2.7-.6-3.1-1.7M12 6v1.7M12 16.3V18" />
      </svg>
    ),
    lead: "Gratis y sin comisión.",
    rest: "Lo que cobras es tuyo completo.",
  },
  { icon: <ClockIcon className={`${ICON} text-[#2997ff]`} strokeWidth={1.4} />, lead: "Reservan solos.", rest: "Ven tu precio y tus horas libres, sin preguntarte «¿cuánto cobras?»." },
  { icon: <CalendarIcon className={`${ICON} text-[#ff9f0a]`} strokeWidth={1.4} />, lead: "Te enteras al momento.", rest: emailsReady() ? "Cada reserva llega a tu panel y a tu correo." : "Cada reserva aparece sola en tu panel, con sonido." },
  { icon: <UsersIcon className={`${ICON} text-[#2997ff]`} strokeWidth={1.4} />, lead: "Tu propio enlace.", rest: "Ponlo en Instagram o WhatsApp y que reserven desde ahí." },
];

const STEPS = [
  { title: "Cuéntanos qué haces", text: "Tu servicio, tu zona, lo que cobras y tres fotos de tu trabajo." },
  { title: "Una persona la revisa", text: "Si falta algo, te decimos qué. Así la gente que reserva sabe que eres real." },
  { title: "Abre tus horas", text: "Eliges cuándo trabajas y desde ese momento te pueden reservar." },
];

const DOUBTS = [
  { q: "¿Me van a cobrar comisión?", a: `No. Aparecer y recibir reservas es gratis. Si algún día quieres métricas completas ($${PRO_PRICE_USD} al mes) o salir destacado ($${FEATURED_PRICE_USD} al mes), es opcional.` },
  { q: "Ya tengo WhatsApp", a: "Sigue usándolo. Bookealo te manda a la gente con la hora y el precio ya acordados." },
  { q: "Mi trabajo no tiene precio fijo", a: "Publica una visita de diagnóstico o cobra por hora. El resto lo acuerdas allá." },
];

const HEADING = "text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px]";

/** Primero qué gana quien publica; el formulario se puede llenar sin cuenta y los requisitos van a su lado. */
export default function PublicarPage() {
  return (
    <div>
      <PageHeader title="Recibe reservas sin contestar el teléfono." subtitle="Pones tus servicios, tus precios y tus horas. La gente reserva sola y tú atiendes. Publicar es gratis y no cobramos comisión." />
      <a href="#solicitud" className="bk-pill -mt-4 inline-flex min-[900px]:-mt-5">
        Publicar gratis
      </a>

      <ul className="mt-12 grid gap-x-5 gap-y-6 sm:grid-cols-2 sm:gap-y-5 min-[900px]:mt-16">
        {BENEFITS.map(({ icon, lead, rest }) => (
          <li key={lead} className="flex items-start gap-4 rounded-[28px] bg-[#1d1d1f] max-sm:!bg-transparent sm:flex-col sm:gap-0 sm:p-6">
            <span aria-hidden="true" className="shrink-0">
              {icon}
            </span>
            <p className="text-[19px] font-semibold leading-[1.25] tracking-[-0.012em] text-[#f5f5f7] sm:mt-4">
              {lead} <span className="text-[#86868b]">{rest}</span>
            </p>
          </li>
        ))}
      </ul>

      <section aria-labelledby="pasos" className="mt-16 min-[900px]:mt-24">
        <h2 id="pasos" className={HEADING}>
          Cómo empiezas. <span className="text-[#86868b]">Tres pasos.</span>
        </h2>
        <ol className="mt-6 grid gap-x-8 gap-y-6 min-[900px]:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 border-t border-white/10 pt-5">
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[15px] font-semibold text-[#f5f5f7] tabular-nums">
                {index + 1}
              </span>
              <div>
                <h3 className="text-[17px] font-semibold leading-[1.4] text-[#f5f5f7]">{step.title}</h3>
                <p className="mt-1 text-[16px] leading-[1.5] text-[#86868b]">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div id="solicitud" className="mt-16 grid scroll-mt-20 items-start gap-10 min-[900px]:mt-24 min-[900px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] min-[900px]:gap-12">
        <PublishPanel />
        <section aria-labelledby="revisamos" className="min-[900px]:sticky min-[900px]:top-20">
          <h2 id="revisamos" className={HEADING}>
            Qué revisamos.
          </h2>
          <ul className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {QUALITY_RULES.map((rule) => (
              <li key={rule.title} className="py-4">
                <p className="text-[16px] font-medium text-[#f5f5f7]">{rule.title}</p>
                <p className="mt-1 text-[15px] leading-[1.5] text-[#86868b]">{rule.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="dudas" className="mt-16 min-[900px]:mt-24">
        <h2 id="dudas" className={HEADING}>
          Lo que preguntan antes.
        </h2>
        <dl className="mt-6 grid gap-x-10 gap-y-6 min-[900px]:grid-cols-3">
          {DOUBTS.map(({ q, a }) => (
            <div key={q} className="border-t border-white/10 pt-5">
              <dt className="text-[17px] font-semibold text-[#f5f5f7]">{q}</dt>
              <dd className="mt-1.5 text-[16px] leading-[1.5] text-[#86868b]">{a}</dd>
            </div>
          ))}
        </dl>
        <a href="#solicitud" className="bk-pill mt-10 inline-flex">
          Publicar gratis
        </a>
      </section>
    </div>
  );
}
