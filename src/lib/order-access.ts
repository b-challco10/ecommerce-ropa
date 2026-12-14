/*
 * Guarda en el navegador (localStorage) el código y teléfono del último pedido,
 * para no pedirlos otra vez, incluso si el cliente cierra la página.
 */
import { LAST_ORDER_KEY } from "@/lib/checkout";

const listeners = new Set<() => void>();
let memory = "";

export function readOrderAccess() {
  try {
    return window.localStorage.getItem(LAST_ORDER_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function saveOrderAccess(code: string, phone: string) {
  const value = JSON.stringify({ code: code.toUpperCase(), phone });
  memory = value;

  try {
    window.localStorage.setItem(LAST_ORDER_KEY, value);
  } catch {
    // Sin almacenamiento: se conserva mientras la página siga abierta.
  }

  listeners.forEach((listener) => listener());
}

export function subscribeOrderAccess(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Código y teléfono guardados, o null si no hay. */
export function parseOrderAccess(
  raw: string
): { code: string; phone: string } | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw) as { code?: unknown; phone?: unknown };

    if (
      typeof data.code === "string" &&
      typeof data.phone === "string" &&
      data.phone.trim()
    ) {
      return { code: data.code.toUpperCase(), phone: data.phone.trim() };
    }
  } catch {
    // Valor dañado: se ignora.
  }

  return null;
}

/** Teléfono guardado para ese código, o null si no hay. */
export function phoneFor(raw: string, code: string): string | null {
  const saved = parseOrderAccess(raw);

  return saved && saved.code === code.toUpperCase() ? saved.phone : null;
}