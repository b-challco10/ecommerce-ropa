"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import NoticeDialog from "@/components/tienda/notice-dialog";
import { prepareProofImage } from "@/lib/image-compress";

type Props = {
  code: string;
  phone: string;
  onUploaded: () => void;
};

type Notice = {
  variant: "success" | "error";
  title: string;
  message: string;
};

export default function ProofUploader({ code, phone, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Libera la vista previa al salir.
  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function setNewPreview(next: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);

    const url = next ? URL.createObjectURL(next) : null;
    previewRef.current = url;
    setPreview(url);
    setFile(next);
  }

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = "";

    if (!picked) return;

    try {
      setNewPreview(await prepareProofImage(picked));
    } catch (cause) {
      setNewPreview(null);
      setNotice({
        variant: "error",
        title: "No pudimos leer la imagen",
        message:
          cause instanceof Error
            ? cause.message
            : "Intenta con otra captura o foto de tu comprobante.",
      });
    }
  }

  async function send() {
    if (!file || busy) return;

    setBusy(true);

    try {
      const body = new FormData();
      body.set("code", code);
      body.set("phone", phone);
      body.set("file", file);

      const response = await fetch("/api/comprobante", {
        method: "POST",
        body,
      });

      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !result?.ok) {
        setNotice({
          variant: "error",
          title: "No se pudo enviar",
          message:
            result?.error ??
            "No pudimos enviar tu comprobante. Intenta de nuevo.",
        });
        return;
      }

      setNewPreview(null);
      setDone(true);
      setNotice({
        variant: "success",
        title: "¡Comprobante enviado!",
        message:
          "El vendedor lo revisará y confirmará tu pago. Puedes volver a esta página cuando quieras para ver el estado de tu pedido.",
      });
      onUploaded();
    } catch {
      setNotice({
        variant: "error",
        title: "Sin conexión",
        message:
          "No pudimos enviar tu comprobante. Revisa tu internet e intenta de nuevo.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={onPick}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {preview && file ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
            {/* Vista previa local: no pasa por el optimizador de imágenes */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Vista previa del comprobante"
              className="h-20 w-16 shrink-0 rounded-lg object-cover"
            />

            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">Comprobante listo</p>
              <p className="text-small text-muted-foreground">
                {Math.max(1, Math.round(file.size / 1024))} KB
              </p>
            </div>

            <button
              type="button"
              onClick={() => setNewPreview(null)}
              disabled={busy}
              aria-label="Quitar imagen"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted disabled:opacity-40"
            >
              <X size={20} />
            </button>
          </div>

          <button
            type="button"
            onClick={send}
            disabled={busy}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <>
                <LoaderCircle size={20} className="animate-spin" />
                Enviando…
              </>
            ) : (
              "Enviar comprobante"
            )}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background text-base font-semibold hover:bg-muted"
        >
          <ImagePlus size={20} />
          {done ? "Subir otra captura" : "Subir captura del pago"}
        </button>
      )}

      <NoticeDialog
        open={notice !== null}
        variant={notice?.variant ?? "info"}
        title={notice?.title ?? ""}
        message={notice?.message ?? ""}
        onClose={() => setNotice(null)}
      />
    </div>
  );
}