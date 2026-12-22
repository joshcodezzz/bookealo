"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ShieldIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-12">
      <EmptyState
        icon={<ShieldIcon className="h-5 w-5" />}
        title="Ocurrió un problema inesperado"
        description="No pudimos cargar esta pantalla. Puedes intentar recargar o volver al inicio."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={reset}>Intentar de nuevo</Button>
            <Link
              href="/"
              className="bk-tx inline-flex h-11 items-center justify-center rounded-full border border-line bg-raised px-6 text-[14px] font-medium text-ink hover:bg-raised2"
            >
              Volver al inicio
            </Link>
          </div>
        }
      />
    </div>
  );
}
