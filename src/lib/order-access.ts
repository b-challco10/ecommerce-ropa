/*
 * Guarda en la pestaña (sessionStorage) el código y teléfono del pedido,
 * para no pedir el teléfono otra vez. Se borra al cerrar la pestaña.
 */
import { LAST_ORDER_KEY } from "@/lib/checkout";

const listeners = new Set<() => void>();
let memory = "";

export function readOrderAccess() {
  try {
    return window.sessionStorage.getItem(LAST_ORDER_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function saveOrderAccess(code: string, phone: string) {
  const value = JSON.stringify({ code: code.toUpperCase(), phone });
  memory = value;

  try {
    window.sessionStorage.setItem(LAST_ORDER_KEY, value);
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

/** Teléfono guardado para ese código, o null si no hay. */
export function phoneFor(raw: string, code: string): string | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw) as { code?: unknown; phone?: unknown };

    if (
      typeof data.code === "string" &&
      typeof data.phone === "string" &&
      data.code.toUpperCase() === code.toUpperCase() &&
      data.phone.trim()
    ) {
      return data.phone.trim();
    }
  } catch {
    // Valor dañado: se ignora.
  }

  return null;
}