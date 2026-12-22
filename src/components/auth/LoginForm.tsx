"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthActionState } from "@/actions/auth";
import { Field, FormMessage, PasswordField } from "@/components/auth/fields";

const initialState: AuthActionState = {};

export function LoginForm({ nextPath }: { nextPath: string | null }) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);
  const registerHref = nextPath ? `/registro?next=${encodeURIComponent(nextPath)}` : "/registro";

  return (
    <>
      <h1 className="display text-[36px]">Entrar</h1>
      <form action={formAction} className="mt-6 space-y-4">
        {nextPath && !state.error ? <FormMessage tone="plain">Entra para seguir donde ibas.</FormMessage> : null}
        {state.error ? <FormMessage tone="bad">{state.error}</FormMessage> : null}
        {nextPath && <input type="hidden" name="next" value={nextPath} />}
        <Field id="email" name="email" type="email" label="Correo" autoComplete="email" required />
        <PasswordField autoComplete="current-password" required />
        <button type="submit" disabled={isPending} className="bk-cta !mt-6 h-14 w-full text-[17px] disabled:opacity-60">
          {isPending ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <p className="mt-6 text-[16px] text-sub">
        ¿Primera vez?{" "}
        <Link href={registerHref} className="bk-ul font-medium text-ink">
          Crea tu cuenta
        </Link>
        . Para reservar no la necesitas.
      </p>
    </>
  );
}
