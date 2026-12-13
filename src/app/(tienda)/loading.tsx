/** Marcador de carga de las páginas de la tienda (debe ser siempre igual, sin datos ni hora). */
export default function StoreLoading() {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="mx-auto max-w-7xl animate-pulse px-4 pt-6 sm:px-6 lg:pt-10"
    >
      <div className="h-8 w-48 rounded-lg bg-muted" />

      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index}>
            <div className="aspect-[3/4] rounded-2xl bg-card" />
            <div className="mt-3 h-4 w-3/4 rounded bg-card" />
            <div className="mt-2 h-4 w-1/3 rounded bg-card" />
          </div>
        ))}
      </div>
    </div>
  );
}