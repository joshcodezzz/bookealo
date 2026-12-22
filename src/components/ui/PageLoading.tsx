/** Espera de las pantallas con sesión: el título y tres filas, del mismo tamaño que lo que viene. */
export function PageLoading() {
  return (
    <div role="status" className="animate-pulse space-y-8">
      <span className="sr-only">Cargando</span>
      <div className="h-12 w-72 max-w-full rounded-[12px] bg-raised" />
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-[16px] bg-raised" />
        ))}
      </div>
    </div>
  );
}
