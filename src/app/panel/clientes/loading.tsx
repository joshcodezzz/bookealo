export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando clientes" className="space-y-6">
      <div className="space-y-3">
        <div className="h-3 w-28 rounded bg-[#161618]" />
        <div className="h-12 w-56 rounded-xl bg-[#1a1a1c]" />
      </div>
      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[92px] animate-pulse rounded-[20px] border border-white/[0.08] bg-[#111113]"
          />
        ))}
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[72px] animate-pulse rounded-[18px] border border-white/[0.08] bg-[#111113]"
          />
        ))}
      </div>
    </div>
  );
}
