"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  CART_KEY,
  MAX_LINES,
  MAX_QTY,
  parseCart,
  type CartItem,
} from "@/lib/cart";

/* ---------- Almacenamiento en el dispositivo ---------- */

const listeners = new Set<() => void>();
// Respaldo por si el navegador bloquea localStorage (modo privado, por ejemplo).
let memoryCart: string | null = null;

function readRaw() {
  try {
    return window.localStorage.getItem(CART_KEY) ?? memoryCart ?? "";
  } catch {
    return memoryCart ?? "";
  }
}

function writeRaw(value: string) {
  memoryCart = value;

  try {
    window.localStorage.setItem(CART_KEY, value);
  } catch {
    // Sin almacenamiento: el carrito se mantiene mientras la página siga abierta.
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  // Mantiene sincronizadas las demás pestañas abiertas.
  function onStorage(event: StorageEvent) {
    if (event.key === CART_KEY || event.key === null) listener();
  }

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/* ---------- Contexto ---------- */

type CartContextValue = {
  items: CartItem[];
  /** Total de unidades (para el contador del navbar). */
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Agrega unidades sin pasar de `max` (lo disponible en stock). */
  add: (variantId: string, quantity: number, max: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  /** Reduce las cantidades que superen el límite indicado por variante. */
  limitQuantities: (limits: Record<string, number>) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  // En el servidor y en la primera carga el carrito se ve vacío (sin errores de hidratación).
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  const items = useMemo(() => parseCart(raw), [raw]);
  const [isOpen, setIsOpen] = useState(false);

  const count = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items]
  );

  // Siempre parte de lo guardado en este momento, no de un valor viejo.
  const update = useCallback((change: (current: CartItem[]) => CartItem[]) => {
    writeRaw(JSON.stringify(change(parseCart(readRaw()))));
  }, []);

  const add = useCallback(
    (variantId: string, quantity: number, max: number) => {
      update((current) => {
        const existing = current.find((item) => item.variantId === variantId);
        const limit = Math.max(1, Math.min(max, MAX_QTY));
        const next = Math.min((existing?.quantity ?? 0) + quantity, limit);

        if (existing) {
          return current.map((item) =>
            item.variantId === variantId ? { ...item, quantity: next } : item
          );
        }

        if (current.length >= MAX_LINES) return current;

        return [...current, { variantId, quantity: next }];
      });

      setIsOpen(true);
    },
    [update]
  );

  const setQuantity = useCallback(
    (variantId: string, quantity: number) => {
      const safe = Math.min(Math.max(1, Math.floor(quantity)), MAX_QTY);

      update((current) =>
        current.map((item) =>
          item.variantId === variantId ? { ...item, quantity: safe } : item
        )
      );
    },
    [update]
  );

  const limitQuantities = useCallback(
    (limits: Record<string, number>) => {
      update((current) =>
        current.map((item) => {
          const limit = limits[item.variantId];

          return limit !== undefined && limit >= 1 && item.quantity > limit
            ? { ...item, quantity: limit }
            : item;
        })
      );
    },
    [update]
  );

  const remove = useCallback(
    (variantId: string) => {
      update((current) =>
        current.filter((item) => item.variantId !== variantId)
      );
    },
    [update]
  );

  const clear = useCallback(() => update(() => []), [update]);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count,
      isOpen,
      openCart,
      closeCart,
      add,
      setQuantity,
      limitQuantities,
      remove,
      clear,
    }),
    [
      items,
      count,
      isOpen,
      openCart,
      closeCart,
      add,
      setQuantity,
      limitQuantities,
      remove,
      clear,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart debe usarse dentro de CartProvider.");
  }

  return context;
}