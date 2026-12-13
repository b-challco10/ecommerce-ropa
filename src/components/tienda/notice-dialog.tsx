"use client";

import { useEffect, useId, useRef } from "react";
import { CircleCheck, CircleX, Info } from "lucide-react";

type Variant = "success" | "error" | "info";

type Props = {
  open: boolean;
  variant?: Variant;
  title: string;
  message: string;
  actionLabel?: string;
  onClose: () => void;
};

const STYLES = {
  success: { Icon: CircleCheck, circle: "bg-success/15 text-success" },
  error: { Icon: CircleX, circle: "bg-destructive/15 text-destructive" },
  info: { Icon: Info, circle: "bg-primary-tint text-primary" },
} as const;

/** Ventana de aviso centrada, con un solo botón. Se cierra con el botón, Escape o tocando fuera. */
export default function NoticeDialog({
  open,
  variant = "info",
  title,
  message,
  actionLabel = "Aceptar",
  onClose,
}: Props) {
  const titleId = useId();
  const messageId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);

  // Siempre se usa la última función de cierre, sin reiniciar el efecto de abajo.
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    buttonRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      } else if (event.key === "Tab") {
        // Hay un solo botón: el foco se queda dentro de la ventana.
        event.preventDefault();
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const { Icon, circle } = STYLES[variant];

  return (
    <div
      className="fixed inset-0 z-[80] flex animate-in items-center justify-center bg-black/60 p-4 duration-150 fade-in"
      onClick={() => onClose()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm animate-in rounded-2xl bg-background p-6 text-center shadow-2xl duration-150 fade-in zoom-in-95"
      >
        <span
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${circle}`}
        >
          <Icon size={30} strokeWidth={1.75} />
        </span>

        <h2 id={titleId} className="mt-4 text-xl font-bold">
          {title}
        </h2>

        <p id={messageId} className="mt-2 text-base text-foreground">
          {message}
        </p>

        <button
          ref={buttonRef}
          type="button"
          onClick={() => onClose()}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}