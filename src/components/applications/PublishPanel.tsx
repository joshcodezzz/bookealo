"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getMyApplicationAction, type MyApplication } from "@/actions/applications";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { APPLICATION_STATUS_LABELS } from "@/lib/applications";
import { readDraft } from "@/lib/client/draft";
import { useSession } from "@/lib/client/session";
import { longDate, momentAt } from "@/lib/when";

const CARD = "rounded-[28px] bg-[#1d1d1f] p-6 min-[560px]:p-8";
const TITLE = "text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7]";
const TEXT = "mt-2 text-[16px] leading-[1.5] text-[#86868b]";

type Mine = { userId: string; latest: MyApplication | null } | { error: string };

/** El formulario, o en qué va la solicitud si ya se envió. La página es la misma para todos; esto depende de quién la mira. */
export function PublishPanel() {
  const { status, session } = useSession();
  const [mine, setMine] = useState<Mine | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const isCustomer = session?.role === "customer";

  const load = useCallback(() => getMyApplicationAction().then(setMine, () => setMine({ error: "No hay conexión. Recarga la página." })), []);

  useEffect(() => {
    if (!isCustomer) return;
    void load().then(() => {
      // Al volver de crear la cuenta se retoma donde se dejó.
      if (readDraft().businessName) boxRef.current?.scrollIntoView({ block: "start" });
    });
  }, [isCustomer, load]);

  if (session && !isCustomer) {
    const owner = session.role === "business_owner";
    return (
      <div className={CARD}>
        <h2 className={TITLE}>{owner ? "Tu cuenta ya administra un negocio" : "Esta es una cuenta de administración"}</h2>
        <p className={TEXT}>{owner ? "Por ahora cada cuenta administra un solo negocio. Para publicar otro, usa una cuenta distinta." : "Las solicitudes se revisan desde el panel de administración."}</p>
        <Link href={owner ? "/panel" : "/admin/solicitudes"} className="bk-pill mt-6 inline-flex">
          {owner ? "Ir a mi panel" : "Ver solicitudes"}
        </Link>
      </div>
    );
  }

  const latest = mine && "latest" in mine ? mine.latest : null;
  const waiting = status === "unknown" || (isCustomer && !mine);

  return (
    <div ref={boxRef} className="scroll-mt-20 space-y-5">
      {mine && "error" in mine ? (
        <p role="alert" className="rounded-[14px] border border-[#ff6961]/40 px-4 py-3 text-[15px] text-[#ff6961]">
          {mine.error}
        </p>
      ) : null}
      {latest ? (
        <div className={CARD}>
          <p className="text-[15px] text-[#86868b]">
            {latest.name}, enviada el {longDate(momentAt(Date.parse(latest.sentAt)).date).toLowerCase()}
          </p>
          <h2 className={`mt-1 ${TITLE}`}>{APPLICATION_STATUS_LABELS[latest.status]}</h2>
          <p className={TEXT}>{latest.status === "pending" ? "La estamos revisando. La respuesta te sale aquí mismo." : latest.status === "rejected" ? "Corrige lo que se indica y envíala de nuevo." : "Tu negocio fue aprobado."}</p>
          {latest.status === "rejected" && latest.note ? <p className="mt-4 rounded-[14px] border border-[#ff9f0a]/30 bg-[rgba(255,159,10,0.1)] px-4 py-3 text-[16px] leading-[1.5] text-[#ffb340]">{latest.note}</p> : null}
        </div>
      ) : null}
      {latest?.status === "pending" ? null : (
        <div className={CARD} aria-busy={waiting}>
          <h2 className={`mb-6 ${TITLE}`}>
            Tu solicitud. <span className="text-[#86868b]">Unos cinco minutos.</span>
          </h2>
          {waiting ? <div className="h-[720px] animate-pulse rounded-[20px] bg-white/[0.04]" /> : <ApplicationForm userId={mine && "userId" in mine ? mine.userId : null} onSent={() => void load()} />}
        </div>
      )}
    </div>
  );
}
