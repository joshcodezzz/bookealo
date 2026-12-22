import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/PageHeader";

export type LegalSection = { title: string; body: ReactNode };

/** Plantilla común de las páginas legales: título, fecha y secciones numeradas. */
export function LegalPage({
  title,
  subtitle,
  updated,
  sections,
  eyebrow = "Legal",
}: {
  title: string;
  subtitle: string;
  updated: string;
  sections: LegalSection[];
  /** Texto sobre el título; las páginas legales usan "Legal". */
  eyebrow?: string;
}) {
  return (
    <div className="mx-auto max-w-[720px]">
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <p className="-mt-6 mb-10 text-[14px] text-[#86868b]">Última actualización: {updated}</p>
      <div className="space-y-9">
        {sections.map((section, index) => (
          <section key={section.title} aria-labelledby={`legal-${index}`}>
            <h2
              id={`legal-${index}`}
              className="text-[21px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#f5f5f7]"
            >
              {index + 1}. {section.title}
            </h2>
            <div className="mt-3 space-y-3 text-[16px] leading-[1.55] text-[#f5f5f7]/80 [&_a]:text-[var(--link)] [&_a]:underline [&_a]:decoration-[color-mix(in_oklab,var(--link)_45%,transparent)] [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
              {section.body}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
