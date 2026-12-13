"use client";

import { usePathname } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import { whatsappUrl } from "@/lib/contact";

type Props = {
  whatsapp: string | null;
  storeName: string;
};

export default function WhatsAppFloat({ whatsapp, storeName }: Props) {
  const pathname = usePathname();

  if (!whatsapp) return null;

  // En la página de producto (celular) hay una barra fija abajo: el botón sube.
  const hayBarraInferior = pathname.startsWith("/producto/");

  const href = whatsappUrl(
    whatsapp,
    `Hola ${storeName}, quisiera más información.`
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      className={`fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-whatsapp-foreground shadow-lg transition hover:scale-105 sm:right-6 lg:bottom-6 ${
        hayBarraInferior
          ? "bottom-[calc(6rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(1rem+env(safe-area-inset-bottom))]"
      }`}
    >
      <MessageSquareText size={26} />
    </a>
  );
}