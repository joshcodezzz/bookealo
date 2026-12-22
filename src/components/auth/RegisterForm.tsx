"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthActionState } from "@/actions/auth";
import { Field, FormMessage, PasswordField } from "@/components/auth/fields";

const initialState: AuthActionState = {};

export function RegisterForm({ nextPath }: { nextPath: string | null }) {
  const [state, formAction, isPending] = useActionState(registerAction, initialState);
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  return (
    <>
      <h1 className="display text-[36px]">Crea tu cuenta</h1>
      <p className="mt-2.5 text-[16px] text-sub">Para ver tus reservas juntas, escribirle a los negocios o publicar tus horas.</p>
      <form action={formAction} className="mt-6 space-y-4">
        {state.error ? <FormMessage tone="bad">{state.error}</FormMessage> : null}
        {state.success ? <FormMessage tone="good">{state.success}</FormMessage> : null}
        {nextPath && <input type="hidden" name="next" value={nextPath} />}
        <Field id="full_name" name="full_name" label="Nombre y apellido" autoComplete="name" required />
        <Field id="phone" name="phone" type="tel" inputMode="tel" label="WhatsApp o teléfono" placeholder="6000-0000" autoComplete="tel" required />
        <Field id="email" name="email" type="email" label="Correo" autoComplete="email" required />
        <PasswordField autoComplete="new-password" minLength={8} hint="Al menos 8 caracteres." required />
        <button type="submit" disabled={isPending} className="bk-cta !mt-6 h-14 w-full text-[17px] disabled:opacity-60">
          {isPending ? "Creando…" : "Crear cuenta"}
        </button>
      </form>
      <p className="mt-4 text-[14px] leading-normal text-sub">
        Al crearla aceptas los{" "}
        <Link href="/terminos" className="bk-ul">
          términos
        </Link>{" "}
        y la{" "}
        <Link href="/privacidad" className="bk-ul">
          privacidad
        </Link>
        .
      </p>
      <p className="mt-5 text-[16px] text-sub">
        ¿Ya tienes una?{" "}
        <Link href={loginHref} className="bk-ul font-medium text-ink">
          Entra
        </Link>
      </p>
    </>
  );
}
