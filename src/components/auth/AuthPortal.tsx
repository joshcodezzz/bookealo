import type { ReactNode } from "react";

/**
 * Escenario del inicio de sesión: una luz suave detrás del emblema plano de Bookealo.
 * El fondo es decorativo: no recibe clics ni foco. El formulario va como `children`.
 */
export function AuthPortal({ children }: { children: ReactNode }) {
  return (
    <div className="bk-stage">
      <div aria-hidden="true" className="bk-stage-bg">
        <div className="bk-stage-floor" />
        <div className="bk-stage-vignette" />
      </div>

      <div className="relative z-[1]">
        <div aria-hidden="true" className="bk-key">
          <span className="bk-key-letter">B</span>
          <span className="bk-key-live" />
        </div>
        {children}
      </div>
    </div>
  );
}
