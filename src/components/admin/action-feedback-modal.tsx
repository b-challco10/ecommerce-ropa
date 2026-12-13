"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";

type Props = {
  message: string;
  success: boolean;
  onClose: () => void;
};

export default function ActionFeedbackModal({
  message,
  success,
  onClose,
}: Props) {
  if (!message) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div
        role={success ? "status" : "alert"}
        aria-live="polite"
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar notificación"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={21} />
        </button>

        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
              success
                ? "bg-emerald-100 text-emerald-600"
                : "bg-red-100 text-red-600"
            }`}
          >
            {success ? <CheckCircle2 size={34} /> : <AlertCircle size={34} />}
          </div>

          <h3 className="text-lg font-bold text-slate-800">
            {success ? "¡Operación exitosa!" : "No se pudo completar"}
          </h3>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {message}
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 min-h-11 w-full rounded-lg bg-[#087FE5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066dcc]"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
