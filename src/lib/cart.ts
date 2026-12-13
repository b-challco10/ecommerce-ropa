/* Tipos y utilidades del carrito. Solo se guarda la variante y la cantidad. */

export const CART_KEY = "ecommerce-cart-v1";
export const MAX_LINES = 50;
export const MAX_QTY = 100;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CartItem = {
  variantId: string;
  quantity: number;
};

/** Datos para mostrar una línea del carrito (los trae el servidor). */
export type CartLineDetail = {
  variantId: string;
  productId: string;
  name: string;
  size: string;
  color: string;
  imageUrl: string | null;
  unitPrice: number;
  available: number;
};

export type CartDetailsResult = {
  ok: boolean;
  lines: CartLineDetail[];
};

/** Lee el carrito guardado y descarta todo lo que no sea válido. */
export function parseCart(raw: string): CartItem[] {
  if (!raw) return [];

  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];

    const seen = new Set<string>();
    const items: CartItem[] = [];

    for (const entry of data) {
      if (typeof entry !== "object" || entry === null) continue;

      const { variantId, quantity } = entry as Record<string, unknown>;

      if (
        typeof variantId !== "string" ||
        !UUID_RE.test(variantId) ||
        seen.has(variantId)
      ) {
        continue;
      }

      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 1) continue;

      seen.add(variantId);
      items.push({ variantId, quantity: Math.min(qty, MAX_QTY) });

      if (items.length >= MAX_LINES) break;
    }

    return items;
  } catch {
    return [];
  }
}