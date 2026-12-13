"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";

type Props = {
  children: ReactNode;
  activeCount: number;
  resultsCount: number;
  clearHref: string;
};

export default function CatalogFilterDrawer({
  children,
  activeCount,
  resultsCount,
  clearHref,
}: Props) {
  const [open, setOpen] = useState(false);

  // Cerrar con Escape y bloquear el scroll de la página mientras está abierto.
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-muted text-base font-semibold text-foreground"
      >
        <SlidersHorizontal size={20} />
        Filtrar
        {activeCount > 0 && (
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-small font-bold text-primary-foreground">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Cerrar filtros"
            onClick={() => setOpen(false)}
            className="absolute inset-0 animate-in bg-black/50 fade-in duration-200"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtros"
            className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] animate-in flex-col rounded-t-3xl bg-background shadow-2xl duration-200 slide-in-from-bottom"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-xl font-bold">Filtros</h2>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar filtros"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground"
              >
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>

            <div className="flex gap-3 border-t border-border px-5 py-4">
              <Link
                href={clearHref}
                scroll={false}
                className="flex h-12 flex-1 items-center justify-center rounded-xl border border-border text-base font-semibold text-foreground"
              >
                Limpiar
              </Link>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-12 flex-[2] rounded-xl bg-primary text-base font-semibold text-primary-foreground"
              >
                Ver {resultsCount}{" "}
                {resultsCount === 1 ? "resultado" : "resultados"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}