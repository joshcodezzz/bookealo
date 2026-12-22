import { FAQ } from "@/lib/faq";

export function Questions() {
  return (
    <section aria-labelledby="preguntas" className="wrap grid gap-x-16 gap-y-6 py-20 min-[900px]:grid-cols-[1fr_1.6fr] min-[900px]:py-28">
      <h2 id="preguntas" className="display text-[clamp(28px,4vw,52px)]">
        Lo que todos preguntan
      </h2>
      <div className="divide-y divide-line border-y border-line">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group/faq">
            <summary className="wide flex min-h-[64px] list-none items-center justify-between gap-6 py-4 text-[18px] font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 transition-transform duration-200 group-open/faq:rotate-45" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </summary>
            <p className="max-w-[62ch] pb-6 text-[17px] text-sub">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
