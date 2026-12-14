"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  parseOrderAccess,
  readOrderAccess,
  saveOrderAccess,
  subscribeOrderAccess,
} from "@/lib/order-access";

/** Acepta el código con o sin "PED-" y en minúsculas. */
function normalizeCode(value: string) {
  const clean = value.replace(/\s+/g, "").toUpperCase();

  return /^[A-Z0-9]{10}$/.test(clean) ? `PED-${clean}` : clean;
}

const inputClass = (invalid: boolean) =>
  `h-12 w-full rounded-xl border bg-background px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring ${
    invalid ? "border-destructive" : "border-border"
  }`;

export default function TrackForm() {
  const router = useRouter();

  // Último pedido guardado en este navegador (vacío en el servidor).
  const raw = useSyncExternalStore(
    subscribeOrderAccess,
    readOrderAccess,
    () => ""
  );
  const saved = parseOrderAccess(raw);

  // null = el cliente todavía no escribió: se muestra lo guardado.
  const [typedCode, setCode] = useState<string | null>(null);
  const [typedPhone, setPhone] = useState<string | null>(null);
  const code = typedCode ?? saved?.code ?? "";
  const phone = typedPhone ?? saved?.phone ?? "";

  const [errors, setErrors] = useState<{ code?: string; phone?: string }>({});

  function onSubmit(event: FormEvent) {
    event.preventDefault();

    const normalized = normalizeCode(code);
    const digits = phone.replace(/\D/g, "");
    const next: { code?: string; phone?: string } = {};

    if (!/^PED-[A-Z0-9]{10}$/.test(normalized)) {
      next.code = "Escribe el código de tu pedido. Ejemplo: PED-K7M4QX92AB";
    }

    if (digits.length < 7 || digits.length > 15) {
      next.phone = "Escribe el teléfono con el que hiciste el pedido.";
    }

    setErrors(next);
    if (next.code || next.phone) return;

    saveOrderAccess(normalized, phone.trim());
    router.push(`/pedido/${encodeURIComponent(normalized)}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div>
        <label htmlFor="tr-code" className="mb-2 block text-small font-semibold">
          Código del pedido
        </label>

        <input
          id="tr-code"
          type="text"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          maxLength={20}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="PED-XXXXXXXXXX"
          aria-invalid={Boolean(errors.code)}
          className={inputClass(Boolean(errors.code))}
        />

        {errors.code && (
          <p className="mt-2 text-small text-destructive">{errors.code}</p>
        )}
      </div>

      <div>
        <label htmlFor="tr-phone" className="mb-2 block text-small font-semibold">
          Teléfono del pedido
        </label>

        <input
          id="tr-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(event) =>
            setPhone(event.target.value.replace(/[^\d+\s-]/g, ""))
          }
          maxLength={20}
          autoComplete="tel"
          placeholder="Ej: 71234567"
          aria-invalid={Boolean(errors.phone)}
          className={inputClass(Boolean(errors.phone))}
        />

        {errors.phone && (
          <p className="mt-2 text-small text-destructive">{errors.phone}</p>
        )}
      </div>

      <button
        type="submit"
        className="flex h-14 w-full items-center justify-center rounded-xl bg-primary text-button text-primary-foreground hover:opacity-90"
      >
        Buscar mi pedido
      </button>
    </form>
  );
}