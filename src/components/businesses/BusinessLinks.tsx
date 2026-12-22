"use client";

import Link from "next/link";
import { startConversationAction } from "@/actions/chat";
import { Button } from "@/components/ui/Button";
import { ChatIcon, ChevronLeftIcon } from "@/components/ui/Icons";
import { useHomeHref } from "@/lib/client/home-store";
import { useSession } from "@/lib/client/session";

/** Vuelve a la lista tal como se dejó: con la misma búsqueda, zona y categoría. */
export function BackLink() {
  return (
    <Link href={useHomeHref()} className="bk-rise bk-tx bk-hit inline-flex items-center gap-1.5 text-[15px] text-[#86868b] hover:text-[#f5f5f7]">
      <ChevronLeftIcon className="h-4 w-4" />
      Volver
    </Link>
  );
}

/** El chat solo se ofrece a clientes y visitantes; un dueño o un administrador no se escriben a sí mismos. */
export function MessageButton({ businessId }: { businessId: string }) {
  const { session } = useSession();
  if (session && session.role !== "customer") return null;
  return (
    <form action={startConversationAction.bind(null, businessId)} className="absolute bottom-4 left-4 z-20 min-[900px]:bottom-6 min-[900px]:left-6">
      <Button type="submit" variant="glass" size="lg">
        <ChatIcon className="h-[18px] w-[18px]" />
        Escribir al negocio
      </Button>
    </form>
  );
}
