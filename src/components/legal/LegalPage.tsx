import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/PageHeader";

export type LegalSection = { title: string; body: ReactNode };

/** Plantilla de las páginas de lectura. Las secciones se numeran solo en las legales, para poder citarlas. */
export function LegalPage({
  title,
  subtitle,
  updated,
  sections,
  numbered = false,
}: {
  title: string;
  subtitle: string;
  updated: string;
  sections: LegalSection[];
  numbered?: boolean;
}) {
  return (
    <article className="max-w-[720px]">
      <PageHeader title={title} subtitle={subtitle} />
      <div className="space-y-10">
        {sections.map((section, index) => (
          <section key={section.title} aria-labelledby={`legal-${index}`}>
            <h2 id={`legal-${index}`} className="wide text-[22px] font-semibold leading-tight">
              {numbered ? `${index + 1}. ` : ""}
              {section.title}
            </h2>
            <div className="mt-3 space-y-3 text-[17px] leading-[1.55] [&_a]:underline [&_a]:decoration-ink/35 [&_a]:underline-offset-4 [&_a:hover]:decoration-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">{section.body}</div>
          </section>
        ))}
      </div>
      <p className="mt-12 text-[15px] text-sub">Última actualización: {updated}</p>
    </article>
  );
}
