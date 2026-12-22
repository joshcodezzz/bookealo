import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { Earnings } from "@/components/home/Earnings";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { APPLICATION_STATUS_LABELS, QUALITY_RULES } from "@/lib/applications";
import { getAuthContext } from "@/lib/auth";
import { formatPanamaDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Publica tus horas",
  description: "Trabaja por tu cuenta en Panamá con tu precio y tu horario. Publicar es gratis y sin comisión.",
  alternates: { canonical: "/publicar" },
};

const STEPS = [
  { title: "Cuéntanos qué haces", text: "Tu servicio, tu zona, lo que cobras y tres fotos de tu trabajo. Son unos minutos." },
  { title: "Una persona la revisa", text: "Si falta algo, te decimos qué. Así la gente que reserva sabe que eres real." },
  { title: "Abre tus horas", text: "Eliges cuándo trabajas y cuánto cuesta cada servicio. Cada reserva te llega al momento." },
];

const DOUBTS = [
  { q: "¿Me van a cobrar comisión?", a: "No. Lo que cobras es tuyo completo. Si algún día quieres métricas o salir destacado, eso se paga aparte y es opcional." },
  { q: "Ya tengo WhatsApp", a: "Sigue usándolo. Bookealo te manda a la gente con la hora y el precio ya acordados, y tú la atiendes como siempre." },
  { q: "Mi trabajo no tiene precio fijo", a: "Publica una visita de diagnóstico o cobra por hora. El resto lo acuerdas allá." },
];

function QualityRules() {
  return (
    <section aria-labelledby="revisamos">
      <h2 id="revisamos" className="display text-[clamp(26px,3.4vw,44px)]">Qué revisamos</h2>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {QUALITY_RULES.map((rule) => (
          <li key={rule.title} className="py-5">
            <p className="wide text-[18px] font-semibold">{rule.title}</p>
            <p className="mt-1.5 text-[16px] text-sub">{rule.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function PublicarPage() {
  const { user, profile } = await getAuthContext();

  // Sin sesión: qué gana, cómo funciona y las dudas de siempre; después crea su cuenta, que será la del dueño.
  if (!user || !profile) {
    return (
      <div className="space-y-20 min-[900px]:space-y-28">
        <div>
          <PageHeader title="Publica tus horas" subtitle="Pones tu precio y cuándo trabajas. La gente reserva sola y tú dejas de contestar «¿cuánto cobras?» todo el día. Publicar es gratis y no cobramos comisión." />
          <Earnings page />
        </div>

        <section aria-labelledby="pasos">
          <h2 id="pasos" className="display text-[clamp(26px,3.4vw,44px)]">Cómo empiezas</h2>
          <ol className="mt-6 grid gap-x-10 gap-y-7 min-[900px]:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-line pt-5">
                <h3 className="wide text-[20px] font-semibold">
                  {index + 1}. {step.title}
                </h3>
                <p className="mt-1.5 text-[16px] text-sub">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-x-16 gap-y-16 min-[900px]:grid-cols-2">
          <section aria-labelledby="dudas">
            <h2 id="dudas" className="display text-[clamp(26px,3.4vw,44px)]">Lo que preguntan antes</h2>
            <dl className="mt-6 divide-y divide-line border-y border-line">
              {DOUBTS.map(({ q, a: answer }) => (
                <div key={q} className="py-5">
                  <dt className="wide text-[18px] font-semibold">{q}</dt>
                  <dd className="mt-1.5 text-[16px] text-sub">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
          <QualityRules />
        </div>

        <p className="text-[18px]">
          <Link href="/registro?next=%2Fpublicar" className="bk-pill mr-5">
            Empezar gratis
          </Link>
          <Link href="/login?next=%2Fpublicar" className="bk-ul">
            Ya tengo cuenta
          </Link>
        </p>
      </div>
    );
  }

  const header = <PageHeader title="Publica tus horas" subtitle="Cuéntanos qué haces. Una persona revisa cada solicitud para que todo lo que se vea en Bookealo sea real." />;

  if (profile.role !== "customer") {
    return (
      <div className="space-y-6">
        {header}
        <Card className="max-w-2xl rounded-[24px] p-6 sm:p-8">
          <h2 className="text-[21px] font-semibold tracking-[-0.01em] text-ink">
            {profile.role === "business_owner" ? "Tu cuenta ya administra un negocio" : "Esta es una cuenta de administración"}
          </h2>
          <p className="mt-2 text-[15px] leading-[1.5] text-sub">
            {profile.role === "business_owner"
              ? "Por ahora cada cuenta administra un solo negocio. Para publicar otro, usa una cuenta distinta."
              : "Las solicitudes se revisan desde el panel de administración."}
          </p>
          <Link href={profile.role === "business_owner" ? "/panel" : "/admin/solicitudes"} className="bk-pill mt-6 inline-flex">
            {profile.role === "business_owner" ? "Ir a mi panel" : "Ver solicitudes"}
          </Link>
        </Card>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: latest, error } = await supabase
    .from("business_applications")
    .select("id, status, business_name, review_note, created_at")
    .eq("applicant_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const pending = latest?.status === "pending";

  return (
    <div className="space-y-6">
      {header}

      {error && (
        <p role="alert" className="rounded-[14px] border border-bad/40 px-4 py-3 text-[14px] text-bad">
          No pudimos cargar el estado de tu solicitud. Recarga la página.
        </p>
      )}

      {latest && (
        <Card className="rounded-[24px] p-6 sm:p-8">
          <p className="text-[13px] font-medium text-sub">
            Solicitud de {latest.business_name} enviada el {formatPanamaDate(latest.created_at)}
          </p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-ink">
            {APPLICATION_STATUS_LABELS[latest.status]}
          </h2>
          <p className="mt-2 text-[15px] leading-[1.5] text-sub">
            {pending
              ? "La estamos revisando. Cuando haya una respuesta la verás aquí."
              : latest.status === "rejected"
                ? "Corrige lo que se indica abajo y envíala de nuevo."
                : "Tu negocio fue aprobado."}
          </p>
          {latest.status === "rejected" && latest.review_note && (
            <p className="mt-4 rounded-[14px] border border-warn/30 bg-warn/[0.1] px-4 py-3 text-[15px] leading-[1.5] text-warn">
              {latest.review_note}
            </p>
          )}
        </Card>
      )}

      {!pending && (
        <div className="grid grid-cols-1 gap-6 min-[900px]:grid-cols-[1fr_1.4fr] min-[900px]:gap-14">
          <QualityRules />
          <Card className="rounded-[24px] p-6 sm:p-8">
            <h2 className="mb-5 text-[21px] font-semibold tracking-[-0.01em] text-ink">Tu solicitud</h2>
            <ApplicationForm userId={user.id} />
          </Card>
        </div>
      )}
    </div>
  );
}
