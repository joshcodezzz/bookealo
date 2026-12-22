"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";

const FIELD = "h-[52px] w-full rounded-[12px] border border-line bg-ground px-4 text-[17px] text-ink outline-none placeholder:text-sub focus:border-ink";

export function Field({ label, id, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        {label}
      </label>
      <input id={id} className={`${FIELD} ${className}`} {...props} />
    </div>
  );
}

/** Contraseña que se puede mirar mientras se escribe: así no hace falta pedirla dos veces. */
export function PasswordField({ label = "Contraseña", id = "password", hint, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label?: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        {label}
      </label>
      <div className="relative">
        <input id={id} name="password" type={shown ? "text" : "password"} className={`${FIELD} pr-24`} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
        <button type="button" onClick={() => setShown((v) => !v)} aria-pressed={shown} className="absolute inset-y-0 right-1 min-w-[84px] rounded-[10px] text-[15px] font-medium text-sub hover:text-ink">
          {shown ? "Ocultar" : "Ver"}
        </button>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[14px] text-sub">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormMessage({ tone, children }: { tone: "bad" | "good" | "plain"; children: ReactNode }) {
  const look = tone === "bad" ? "bg-bad/[0.12] text-bad" : tone === "good" ? "bg-good/[0.14] text-good" : "bg-raised";
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`rounded-[12px] px-4 py-3 text-[15px] font-medium ${look}`}>
      {children}
    </p>
  );
}
