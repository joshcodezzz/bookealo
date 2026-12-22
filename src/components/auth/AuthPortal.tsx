import type { ReactNode } from "react";
import { Sky } from "@/components/sky/Sky";

/** Entrar y crear cuenta: la bahía de Panamá a esta misma hora, con el formulario encima. */
export function AuthPortal({ children }: { children: ReactNode }) {
  return (
    <section id="cielo" className="relative isolate flex min-h-[max(100svh,720px)] items-start justify-center px-5 pb-32 pt-[calc(var(--header)+var(--sat)+clamp(24px,7vh,88px))] min-[900px]:justify-end min-[900px]:px-[max(40px,calc((100vw-1280px)/2+40px))]">
      <Sky className="-z-10" />
      <div className="bk-rise w-full max-w-[440px] rounded-[22px] bg-panel p-6 shadow-[0_40px_90px_-20px_rgb(5_10_40/0.6)] ring-1 ring-line sm:p-8">{children}</div>
    </section>
  );
}
