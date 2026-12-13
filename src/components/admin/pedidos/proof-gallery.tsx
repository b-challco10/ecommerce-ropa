"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  X,
  ZoomIn,
} from "lucide-react";

export type ProofItem = {
  id: string;
  url: string | null;
  isImage: boolean;
  dateLabel: string;
};

type ImageProof = ProofItem & { url: string };

export default function ProofGallery({ proofs }: { proofs: ProofItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const images = proofs.filter(
    (proof): proof is ImageProof => proof.isImage && proof.url !== null
  );
  const total = images.length;
  const current = openIndex !== null ? images[openIndex] : undefined;
  const isOpen = openIndex !== null;

  // Teclado y scroll mientras la imagen está ampliada.
  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenIndex(null);
      if (total > 1 && event.key === "ArrowRight") {
        setOpenIndex((i) => (i === null ? i : (i + 1) % total));
      }
      if (total > 1 && event.key === "ArrowLeft") {
        setOpenIndex((i) => (i === null ? i : (i - 1 + total) % total));
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, total]);

  function move(direction: number) {
    setOpenIndex((i) => (i === null ? i : (i + direction + total) % total));
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {proofs.map((proof) => {
          const imageIndex = images.findIndex((item) => item.id === proof.id);

          return (
            <li key={proof.id}>
              {proof.url && proof.isImage ? (
                <button
                  type="button"
                  onClick={() => setOpenIndex(imageIndex)}
                  aria-label={`Ampliar comprobante del ${proof.dateLabel}`}
                  className="group relative block aspect-[3/4] w-full overflow-hidden rounded-xl border border-border bg-muted"
                >
                  {/* Enlace temporal firmado: no pasa por el optimizador de imágenes */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proof.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />

                  <span className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-background text-foreground shadow">
                    <ZoomIn size={18} />
                  </span>

                  <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1.5 text-xs font-medium text-white">
                    {proof.dateLabel}
                  </span>
                </button>
              ) : proof.url ? (
                <a
                  href={proof.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted p-3 text-center text-sm font-semibold hover:bg-background"
                >
                  <FileText size={28} />
                  Abrir archivo
                  <span className="text-xs font-normal text-muted-foreground">
                    {proof.dateLabel}
                  </span>
                </a>
              ) : (
                <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl border border-dashed border-border p-3 text-center text-sm text-muted-foreground">
                  No se pudo cargar este comprobante
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Comprobante ampliado"
          onClick={() => setOpenIndex(null)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setOpenIndex(null)}
            aria-label="Cerrar"
            className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-background text-foreground"
          >
            <X size={22} />
          </button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.url}
            alt="Comprobante de pago ampliado"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[80dvh] max-w-full rounded-lg object-contain"
          />

          <div
            onClick={(event) => event.stopPropagation()}
            className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 p-4 text-sm text-white"
          >
            <span>{current.dateLabel}</span>

            <a
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 underline underline-offset-4"
            >
              <ExternalLink size={14} />
              Abrir original
            </a>
          </div>

          {total > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  move(-1);
                }}
                aria-label="Comprobante anterior"
                className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground"
              >
                <ChevronLeft size={24} />
              </button>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  move(1);
                }}
                aria-label="Comprobante siguiente"
                className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}