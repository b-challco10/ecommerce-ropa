"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Si se indica, se muestra un campo de texto opcional (por ejemplo, el motivo). */
  noteLabel?: string;
  busy?: boolean;
  onConfirm: (note: string) => void;
  onCancel: () => void;
};

export default function ConfirmDialog(props: Props) {
  // El cuerpo se monta solo al abrir: el campo de motivo siempre empieza vacío.
  if (!props.open) return null;

  return <DialogBody {...props} />;
}

function DialogBody({
  title,
  message,
  confirmLabel,
  cancelLabel = "Volver",
  destructive = false,
  noteLabel,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const messageId = useId();
  const noteId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancelHandler = useRef(onCancel);
  const [note, setNote] = useState("");

  useEffect(() => {
    cancelHandler.current = onCancel;
  });

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    // El foco empieza en "Volver", el botón seguro.
    cancelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelHandler.current();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-card p-6 text-card-foreground shadow-2xl"
      >
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>

        <p id={messageId} className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {message}
        </p>

        {noteLabel && (
          <div className="mt-4">
            <label htmlFor={noteId} className="mb-1.5 block text-sm font-semibold">
              {noteLabel}
            </label>

            <textarea
              id={noteId}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={300}
              disabled={busy}
              className="w-full resize-none rounded-xl border border-border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex h-12 items-center justify-center rounded-xl border border-border px-6 text-sm font-semibold hover:bg-muted disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={() => onConfirm(note)}
            disabled={busy}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 ${
              destructive ? "bg-destructive" : "bg-primary"
            }`}
          >
            {busy && <LoaderCircle size={18} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}