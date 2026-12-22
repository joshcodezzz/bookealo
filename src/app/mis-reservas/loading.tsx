import { ListSkeleton } from "@/components/ui/States";

export default function MisReservasLoading() {
  return (
    <div className="space-y-8">
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-24 rounded bg-raised" />
        <div className="h-12 w-56 rounded-xl bg-raised" />
      </div>
      <div className="flex gap-2">
        <div className="h-9 w-28 animate-pulse rounded-full bg-raised" />
        <div className="h-9 w-28 animate-pulse rounded-full bg-raised" />
      </div>
      <ListSkeleton count={3} />
    </div>
  );
}
