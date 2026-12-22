import Link from "next/link";
import { SearchIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";

export default function NotFound() {
  return (
    <div className="py-12">
      <EmptyState
        icon={<SearchIcon className="h-5 w-5" />}
        heading="h1"
        title="Esta página no existe"
        description="Puede que el enlace esté incompleto o que la hayamos movido."
        action={
          <Link href="/" className="bk-cta h-11 px-6 text-[15px]">
            Volver al inicio
          </Link>
        }
      />
    </div>
  );
}
