import type { Metadata } from "next";
import TrackForm from "@/components/tienda/track-form";

export const metadata: Metadata = {
  title: "Seguir mi pedido",
  robots: { index: false, follow: false },
};

export default function SeguimientoPage() {
  return (
    <div className="mx-auto max-w-md px-4 pb-20 pt-8 sm:px-6 lg:pt-12">
      <h1 className="text-title">Seguir mi pedido</h1>

      <p className="mb-6 mt-2 text-body text-muted-foreground">
        Escribe el código que recibiste al hacer tu pedido y el teléfono que
        usaste.
      </p>

      <TrackForm />
    </div>
  );
}