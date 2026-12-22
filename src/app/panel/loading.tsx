import { ListSkeleton } from "@/components/ui/States";

export default function PanelLoading() {
  return (
    <div className="space-y-8">
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-28 rounded bg-raised" />
        <div className="h-12 w-64 rounded-xl bg-raised" />
      </div>
      <div className="flex gap-3">
        <div className="h-11 w-40 animate-pulse rounded-full bg-raised" />
        <div className="h-11 w-40 animate-pulse rounded-full bg-raised" />
      </div>
      <ListSkeleton count={3} />
    </div>
  );
}
