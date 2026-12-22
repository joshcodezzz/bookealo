"use client";

import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  footer?: ReactNode;
  /**
   * La abre como <dialog>: el teclado y los lectores de pantalla se quedan dentro. En el panel del dueño
   * no se usa, porque ahí los avisos de reserva nueva tienen que verse por encima de la hoja.
   */
  trapFocus?: boolean;
  children: ReactNode;
};

/** Hoja que sube desde abajo en el teléfono y entra por la derecha en escritorio. */
export function Sheet({ open, onClose, title, subtitle, headerExtra, footer, trapFocus = false, children }: SheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    // La página de atrás no se desplaza. El hueco de la barra de desplazamiento se rellena para que no salte.
    const { style, clientWidth } = document.documentElement;
    const gap = window.innerWidth - clientWidth;
    const previous = [style.overflow, style.paddingRight];
    style.overflow = "hidden";
    if (gap > 0) style.paddingRight = `${gap}px`;
    return () => {
      [style.overflow, style.paddingRight] = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !trapFocus) return;
    dialogRef.current?.showModal();
    // El foco empieza en la hoja, no en el botón de cerrar.
    panelRef.current?.focus({ preventScroll: true });
  }, [open, trapFocus]);

  useEffect(() => {
    if (!open || trapFocus) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, trapFocus, onClose]);

  // En el teléfono la hoja se cierra deslizándola hacia abajo desde su cabecera, como en iOS.
  const onDragStart = (event: PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia("(min-width: 900px)").matches) return;
    if ((event.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    drag.current = { y: event.clientY, t: event.timeStamp, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (panelRef.current) panelRef.current.style.transition = "none";
  };

  const onDragMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !panelRef.current) return;
    const dy = event.clientY - drag.current.y;
    // Hacia arriba ofrece resistencia; hacia abajo sigue al dedo.
    drag.current.dy = dy > 0 ? dy : dy / 6;
    panelRef.current.style.transform = `translateY(${drag.current.dy}px)`;
  };

  const onDragEnd = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!state || !panel) return;
    const velocity = state.dy / Math.max(1, event.timeStamp - state.t);
    const shouldClose = state.dy > 120 || (state.dy > 24 && velocity > 0.5);
    panel.style.transition = "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";
    if (shouldClose) {
      panel.style.transform = "translateY(100%)";
      window.setTimeout(onClose, 220);
    } else {
      panel.style.transform = "";
    }
  };

  if (!open) return null;

  const label = title ? { "aria-labelledby": titleId } : { "aria-label": "Panel de detalles" };
  const content = (
    <>
      <div className="bk-backdrop fixed inset-0 bg-black/75 backdrop-blur-md" onClick={onClose} />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="bk-sheet-panel fixed inset-x-0 bottom-0 top-[calc(var(--sat)+16px)] mx-auto flex max-w-[600px] flex-col overflow-hidden rounded-t-[24px] border border-white/10 bg-[#111113] shadow-[0_24px_80px_rgba(0,0,0,0.8)] outline-none min-[900px]:inset-y-0 min-[900px]:left-auto min-[900px]:right-0 min-[900px]:top-0 min-[900px]:mx-0 min-[900px]:w-[480px] min-[900px]:max-w-full min-[900px]:rounded-l-[24px] min-[900px]:rounded-tr-none min-[900px]:border-y-0 min-[900px]:border-r-0"
      >
        <div
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          className="relative touch-none select-none border-b border-white/[0.09] bg-[#161618] px-6 pb-5 pt-3.5 min-[900px]:touch-auto min-[900px]:select-auto min-[900px]:pt-6"
        >
          <div className="mx-auto mb-3.5 h-[4px] w-9 rounded-full bg-white/25 min-[900px]:hidden" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="bk-tx bk-hit absolute right-5 top-5 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-white/[0.08] text-[#86868b] hover:bg-white/[0.14] hover:text-[#f5f5f7]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>

          {headerExtra}
          {title && (
            <h2 id={titleId} className="pr-10 text-2xl font-semibold leading-[1.2] tracking-[-0.028em] text-[#f5f5f7]">
              {title}
            </h2>
          )}
          {subtitle && <p className="mt-1 text-[15px] text-[#86868b]">{subtitle}</p>}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-[calc(32px+var(--sab))]">{children}</div>

        {footer && <div className="bk-glass-nav border-t border-white/[0.09] px-6 pb-[calc(var(--sab)+16px)] pt-4">{footer}</div>}
      </div>
    </>
  );

  if (!trapFocus) {
    return (
      <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" {...label}>
        {content}
      </div>
    );
  }
  return (
    <dialog
      ref={dialogRef}
      {...label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-[#f5f5f7] backdrop:bg-transparent"
    >
      {content}
    </dialog>
  );
}
